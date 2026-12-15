// Te & Kaffi stimpilkort — SÝNIPRUFA fyrir fundinn 16.12.2026 (aðeins stjórnandi). Engin breyting á gagnagrunni:
// stimplar = Te & Kaffi-línur á eigin kvittunum frá „upphafi prufu“ (geymt í localStorage, má endurræsa).
// Þekking á strimlum: research_notes/Te og Kaffi/strimlar.md (Bónus „t.k …“, Nettó „T&K …“, Krónan „te&kaffi …“, Hagkaup „te & kaffi …“).
export const TK_GOAL = 6
const START_KEY = 'tossa.tkStart'
const REDEEM_KEY = 'tossa.tkRedeemed'

const RX_NAME = /^\s*(te ?(&|og) ?kaff|t ?[&.] ?k\b|tk\b)/i
const RX_LABEL = /(^|\s)(te ?(&|og) ?kaffi|t\.?k)\b/i

export function isTkItem(it) {
  if (!it) return false
  return RX_NAME.test(String(it.name || '')) || RX_LABEL.test(String(it.canon_label || ''))
}

export function tkStart() {
  try {
    let v = localStorage.getItem(START_KEY)
    if (!v) { v = new Date().toISOString(); localStorage.setItem(START_KEY, v) }
    return v
  } catch { return new Date(0).toISOString() }
}
export function tkReset() {
  try { localStorage.setItem(START_KEY, new Date().toISOString()); localStorage.removeItem(REDEEM_KEY) } catch {}
}
export function tkRedeemed() { try { return localStorage.getItem(REDEEM_KEY) } catch { return null } }
export function tkMarkRedeemed() { try { localStorage.setItem(REDEEM_KEY, new Date().toISOString()) } catch {} }

// { count, lastHadTk, lastTk } — count = fjöldi Te & Kaffi-vara (magn talið) á kvittunum notandans frá upphafi prufu
export function tkStamps(purchases, myId) {
  const since = tkStart()
  const mine = (purchases || []).filter(p => (!myId || p.user_id === myId) && String(p.created_at || '') >= since)
  let count = 0
  for (const p of mine) for (const it of (p.items || [])) if (isTkItem(it)) count += Math.max(1, Math.round(Number(it.qty) || 1))
  const newest = mine.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
  const tkLines = newest ? (newest.items || []).filter(isTkItem) : []
  return { count, lastHadTk: tkLines.length > 0, lastTk: tkLines.map(i => i.canon_label || i.name) }
}
