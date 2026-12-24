// Sjálfvirkur innlestur kvittana úr tölvupósti (2.12.2026).
// Notandi kveikir á „Setja kvittanir úr tölvupósti sjálfkrafa í bókhaldið“ (receipt_mail.auto_read).
// Þegar appið opnast (og þegar það kemur aftur í forgrunn) eru kvittanir sem bíða lesnar EIN Í EINU með sama
// lestri og skanninn notar. Aðeins lestur sem stenst sömu kröfur og sjálfvirk vistun fyrstu kvittunar fer beint
// í bókhaldið: ≥2 línur, verslun, trúverðug dagsetning, samtala > 0 og sannprófun netþjóns (línur = samtala).
// Annað bíður staðfestingar eins og áður. Hver kvittun er reynd EINU SINNI á tæki (gervigreindarkostnaður):
// mislukkaður lestur er ekki reyndur aftur sjálfkrafa heldur bíður „Lesa inn“.
import { store } from './store.js'
import { parseReceipt } from './receipt.js'

const TRIED_KEY = 'tossa.mailAutoTried'
const tried = () => { try { return new Set(JSON.parse(localStorage.getItem(TRIED_KEY) || '[]')) } catch { return new Set() } }
const markTried = (id) => { try { const s = tried(); s.add(id); localStorage.setItem(TRIED_KEY, JSON.stringify([...s].slice(-200))) } catch {} }
const addYears = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCFullYear(x.getUTCFullYear() + n); return x.toISOString().slice(0, 10) }
const plausibleDate = (d) => { try { const t = new Date(d + 'T12:00:00Z').getTime(), n = Date.now(); return t <= n + 36 * 3600e3 && t >= n - 120 * 86400e3 } catch { return false } }

let running = null

// Skilar { saved, duplicates, waiting, earned } — eða null ef slökkt / ekkert að gera
export function runMailAuto() {
  if (running) return running
  running = (async () => {
    try {
      if (!(await store.mailAuto())) return null
      const pending = (await store.listMailReceipts()).filter(m => !tried().has(m.id))
      if (!pending.length) return null
      const prods = await (store.getRewardMatchList ? store.getRewardMatchList() : Promise.resolve([])).catch(() => [])
      let saved = 0, duplicates = 0, waiting = 0, earned = 0
      // Elsta fyrst, svo bókhaldið raðist eins og kvittanirnar bárust
      for (const m of pending.slice().reverse()) {
        markTried(m.id)
        try {
          const file = await store.getMailReceiptFile(m)
          const res = await parseReceipt(file, () => {}, prods)
          const lines = (res.items || []).filter(x => x && (x.name || '').trim())
          const ok = !res.failed && lines.length >= 2 && res.total != null && Number(res.total) > 0
            && (res.store || '').trim() && /^\d{4}-\d{2}-\d{2}$/.test(res.date || '') && plausibleDate(res.date)
            && res.check && res.check.ok === true
            && !res.foreign // erlendur gjaldmiðill: notandinn staðfestir í skannanum
          if (!ok) { waiting++; continue }
          const payload = {
            store: res.store.trim(), purchased_at: res.date, total: Number(res.total),
            items: lines.map(x => ({ name: x.name.trim(), qty: Number(x.qty) > 0 ? Number(x.qty) : 1, price: x.price == null || x.price === '' ? null : Number(x.price), reward_product_id: x.reward_product_id || null, warranty_until: x.warranty_years ? addYears(res.date, x.warranty_years) : null })),
            return_until: null, archive: res.archive || null,
            receipt_no: res.receipt_no || null, register: res.register || null, receipt_time: res.time || null, vat_total: res.vat_total ?? null, scan_id: res.scan_id || null,
          }
          const existing = await store.checkDuplicatePurchase(payload)
          if (existing) { await store.finishMailReceipt(m, 'dismissed', existing.id || null); duplicates++; continue }
          const r = await store.addPurchase({ ...payload, list_id: null })
          await store.finishMailReceipt(m, 'done', (r && r.id) || null)
          saved++; earned += Number(r && r.earned) || 0
        } catch (e) { waiting++ }
      }
      return { saved, duplicates, waiting, earned }
    } catch (e) { return null }
    finally { setTimeout(() => { running = null }, 0) }
  })()
  return running
}
