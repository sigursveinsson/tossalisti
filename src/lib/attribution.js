// Greinir hvaðan notandi kom (fyrsta heimsókn) og geymir í localStorage þar til
// hann skráir sig — þá er uppruninn skráður á notandann (sjá store.recordAttribution).
const KEY = 'korfan.attr'

const isFb = (s) => /facebook|fb\.com|fb\.me|fbclid/.test(s)
const isIg = (s) => /instagram|igshid|ig_/.test(s)
const isGg = (s) => /google/.test(s)

function detect() {
  const p = new URLSearchParams(window.location.search)
  const utm_source = (p.get('utm_source') || '').toLowerCase()
  const utm_medium = (p.get('utm_medium') || '').toLowerCase()
  const utm_campaign = p.get('utm_campaign') || ''
  const ref = p.get('ref') || ''
  const invite = p.get('invite') || ''
  const referrer = document.referrer || ''
  let host = ''
  try { host = referrer ? new URL(referrer).hostname.toLowerCase() : '' } catch {}

  let source = 'direct'
  if (invite || ref) source = 'tossalisti'           // boð/tilvísun frá öðrum notanda
  else if (utm_source) {
    // Meta {{site_source_name}}: fb, ig, an (Audience Network), msg (Messenger)
    if (utm_source === 'ig') source = 'instagram'
    else if (utm_source === 'fb' || utm_source === 'msg' || utm_source === 'an') source = 'facebook'
    else if (isFb(utm_source)) source = 'facebook'
    else if (isIg(utm_source)) source = 'instagram'
    else if (isGg(utm_source)) source = 'google'
    else if (utm_source === 'email') source = 'email'   // vikupóstur og uppskriftapóstur (27.12.2026: var 'other')
    else source = 'other'
  } else if (host) {
    if (isFb(host)) source = 'facebook'
    else if (isIg(host)) source = 'instagram'
    else if (isGg(host)) source = 'google'
    else if (host.includes('tossalisti')) source = 'direct' // eigin síða (endurhleðsla, innskráning, leiðbeiningasíður) — ekki boð
    else source = 'other'
  }
  if (source === 'direct' && p.get('fbclid')) source = 'facebook'

  return { source, utm_source, utm_medium, utm_campaign, referrer }
}

// Fyrsta-snerting: fyrsti markverði uppruninn vinnur; bein heimsókn geymd „mjúkt"
// svo seinni heimsókn (t.d. í gegnum Facebook) geti uppfært hann.
export function captureAttribution() {
  try {
    const existing = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (existing && !existing._soft) return
    const a = detect()
    if (a.source === 'direct') {
      if (!existing) localStorage.setItem(KEY, JSON.stringify({ ...a, _soft: true }))
    } else {
      localStorage.setItem(KEY, JSON.stringify(a))
    }
  } catch {}
}

export function getAttribution() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); if (a) delete a._soft; return a } catch { return null }
}

// Nafnlaust gesta-auðkenni (engin vafrakaka, bara slembi-id í localStorage) til að telja einstaka gesti.
export function visitorId() {
  try {
    let v = localStorage.getItem('korfan.vid')
    if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('korfan.vid', v) }
    return v
  } catch { return null }
}

// Samhengi þessarar heimsóknar (fyrir gesta-teljara) — uppruni þessarar hleðslu.
// Vélmenni og forskoðunar-skriðlar (Meta, Google o.fl.) teljast ekki sem gestir.
export function isBot() {
  try {
    const ua = navigator.userAgent || ''
    return !!navigator.webdriver || /HeadlessChrome|bot|crawler|spider|meta-externalads|facebookexternalhit|Lighthouse|PageSpeed/i.test(ua)
  } catch { return false }
}

// Uppruni heimsóknarinnar er lesinn einu sinni: appið hreinsar utm úr slóðinni og þá varð sami gestur „direct“ í mælingum.
let _visitSource = null
export function pageContext() {
  const a = detect()
  if (a.source !== 'direct' && !_visitSource) _visitSource = a.source
  if (a.source === 'direct' && _visitSource) a.source = _visitSource
  const placement = (() => { try { const p = new URLSearchParams(location.search); const s = p.get('utm_source'), m = p.get('utm_medium'); return s && m ? s + ' · ' + m : '' } catch { return '' } })()
  const utm_content = (() => { try { return (new URLSearchParams(location.search).get('utm_content') || '').slice(0, 60) } catch { return '' } })()
  return { source: a.source, utm_campaign: a.utm_campaign || placement, utm_content, referrer: a.referrer, path: (location.pathname + (/token|code=|error/i.test(location.hash) ? '#auth' : location.hash)).slice(0, 200), visitor: visitorId() }
}
