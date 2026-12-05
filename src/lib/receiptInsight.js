// Innsýn eftir hverja kvittun (6.12.2026): ein lína sem segir notandanum eitthvað nýtt um leið og kvittun er vistuð,
// svo hver skönnun gefi eitthvað til baka strax — ekki fyrst eftir mánuð af kvittunum.
// Allt reiknað í tækinu úr kvittunum notandans sjálfs (ekkert sent annað). Skilar { type, text } eða null.
import { storeChain, effectiveItemCat, withStoreCategory, CAT_BY_KEY } from '../data/categories.js'

const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember']
const kr = (n) => Math.round(Number(n) || 0).toLocaleString('is-IS').replace(/,/g, '.') + ' kr'
const day = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return d + '.' + m + '.' }
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
const unit = (it) => { const p = Number(it.price), q = Number(it.qty) > 0 ? Number(it.qty) : 1; return p > 0 ? p / q : null }
const ym = (iso) => String(iso || '').slice(0, 7)

// 1) Verðbreyting á vöru sem notandinn hefur keypt áður
function priceChange(p, prev) {
  let best = null
  for (const it of p.items || []) {
    const u = unit(it); if (!u) continue
    const n = norm(it.name); if (n.length < 4) continue
    for (const q of prev) { // prev er raðað nýjast fyrst
      const hit = (q.items || []).find(x => norm(x.name) === n && unit(x))
      if (!hit) continue
      const pu = unit(hit), pct = (u - pu) / pu * 100
      if (Math.abs(pct) >= 5 && Math.abs(u - pu) >= 30 && Math.abs(pct) <= 50 && (!best || Math.abs(pct) > Math.abs(best.pct))) best = { name: it.name, u, pct, when: q.purchased_at }
      break
    }
  }
  if (!best) return null
  const pct = Math.round(Math.abs(best.pct))
  return best.pct > 0
    ? `${best.name} kostaði ${kr(best.u)}, ${pct}% meira en þegar þú keyptir það ${day(best.when)}`
    : `${best.name} kostaði ${kr(best.u)}, ${pct}% minna en ${day(best.when)} Góð kaup!`
}

// 2) Mánuðurinn hingað til borinn saman við sama tíma í síðasta mánuði
function monthCompare(p, mine) {
  const d = new Date(String(p.purchased_at).slice(0, 10) + 'T00:00:00Z')
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), dom = d.getUTCDate()
  const lm = m === 0 ? 11 : m - 1, ly = m === 0 ? y - 1 : y
  const key = (yy, mm) => yy + '-' + String(mm + 1).padStart(2, '0')
  const thisM = mine.filter(q => ym(q.purchased_at) === key(y, m) && Number(String(q.purchased_at).slice(8, 10)) <= dom)
  const lastM = mine.filter(q => ym(q.purchased_at) === key(ly, lm) && Number(String(q.purchased_at).slice(8, 10)) <= dom)
  const lastAll = mine.filter(q => ym(q.purchased_at) === key(ly, lm))
  if (thisM.length < 3 || lastAll.length < 5 || !lastM.length) return null
  const a = thisM.reduce((s, q) => s + (Number(q.total) || 0), 0), b = lastM.reduce((s, q) => s + (Number(q.total) || 0), 0)
  if (!b || a / b > 3 || a / b < 0.33) return null // síðasti mánuður lítið skráður → samanburður marklaus
  const diff = a - b
  if (Math.abs(diff) < 1000) return `Í ${MONTHS[m]} hefur þú eytt ${kr(a)}, svipað og á sama tíma í ${MONTHS[lm]}.`
  return `Í ${MONTHS[m]} hefur þú eytt ${kr(a)}, ${kr(Math.abs(diff))} ${diff < 0 ? 'minna' : 'meira'} en á sama tíma í ${MONTHS[lm]}.`
}

// 3) Ferðir í sömu keðju í mánuðinum
function chainMonth(p, mine) {
  const c = storeChain(p.store); if (!c || c === 'Annað') return null
  const same = mine.filter(q => ym(q.purchased_at) === ym(p.purchased_at) && storeChain(q.store) === c)
  if (same.length < 2) return null
  const tot = same.reduce((s, q) => s + (Number(q.total) || 0), 0)
  const m = Number(String(p.purchased_at).slice(5, 7)) - 1
  return `${c}: ${same.length}. ferðin í ${MONTHS[m]}, samtals ${kr(tot)}.`
}

// 4) Áberandi flokkur í körfunni (annað en matur)
function categoryShare(p) {
  const items = (withStoreCategory(p).items || [])
  const total = items.reduce((s, it) => s + Math.max(0, Number(it.price) || 0), 0)
  if (total < 1000 || items.length < 3) return null
  const by = {}
  for (const it of items) { const c = effectiveItemCat(it); by[c] = (by[c] || 0) + (Number(it.price) || 0) }
  const top = Object.entries(by).filter(([c, v]) => c !== 'matur' && c !== 'annad' && v >= 500).sort((a, b) => b[1] - a[1])[0]
  if (!top || top[1] / total < 0.15 || top[1] / total > 0.85) return null // allt í einum flokki (apótek, vínbúð) segir ekkert nýtt
  const name = (CAT_BY_KEY[top[0]] || {}).name || top[0]
  return `${name}: ${Math.round(top[1] / total * 100)}% af körfunni (${kr(top[1])}).`
}

function topItem(p) {
  const it = (p.items || []).filter(x => Number(x.price) > 0).sort((a, b) => b.price - a.price)[0]
  if (!it || (p.items || []).length < 3) return null
  return `Dýrasta varan á kvittuninni: ${it.name}, ${kr(it.price)}.`
}

export function receiptInsight(p, all = []) {
  if (!p) return null
  const mine = all.filter(q => q.user_id === p.user_id)
  const prev = mine.filter(q => q.id !== p.id && String(q.purchased_at) <= String(p.purchased_at))
    .sort((a, b) => String(b.purchased_at).localeCompare(String(a.purchased_at)))
  if (mine.length <= 1) return { type: 'first', text: 'Fyrsta kvittunin er komin! Eftir 4–5 kvittanir fer mánuðurinn að teikna sig upp í bókhaldinu.' }
  const cands = [
    ['price', () => priceChange(p, prev)],
    ['month', () => monthCompare(p, mine)],
    ['chain', () => chainMonth(p, mine)],
    ['cat', () => categoryShare(p)],
    ['top', () => topItem(p)],
  ]
  let last = null
  try { last = localStorage.getItem('tossa.insightLast') } catch {}
  const found = []
  for (const [type, fn] of cands) { let t = null; try { t = fn() } catch {} if (t) found.push({ type, text: t }) }
  if (!found.length) return null
  // Fjölbreytni: ekki sama tegund tvisvar í röð ef önnur er til
  const pick = found.find(f => f.type !== last) || found[0]
  try { localStorage.setItem('tossa.insightLast', pick.type) } catch {}
  return pick
}
