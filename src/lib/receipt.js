import { supabase } from './supabaseClient.js'

// Ókeypis kvittanalestur sem keyrir í vafranum (Tesseract.js, íslenska).
// Engin bakendaþjónusta og enginn API-lykill. Lakari en vision-líkan, en
// staðfestingarskjárinn leyfir notanda að lagfæra. Hægt að skipta út síðar.

const STORES = [
  'bónus', 'bonus', 'krónan', 'kronan', 'nettó', 'netto', 'hagkaup', 'iceland',
  'prís', 'pris', 'kostur', 'fjarðarkaup', 'fjardarkaup', 'krambúð', 'kjörbúð',
  'samkaup', 'heimkaup', 'costco', 'extra', '10-11', 'kvosin',
]

function parsePrice(s) {
  if (!s) return null
  const n = parseFloat(String(s).replace(/[.\s]/g, '').replace(',', '.'))
  return isNaN(n) ? null : n
}

const PRICE_RE = /(\d{1,3}(?:[.\s]\d{3})*(?:[.,]\d{2})?)\s*(?:kr\.?)?$/i
const SKIP = /(samtals|total|afsláttur|afslattur|vsk|virðisauk|greitt|greidsla|debet|kredit|kort|reikning|kvittun|afgreidsl|posi|sími|kennitala|heimilisfang)/i

export function parseReceiptText(raw) {
  const text = raw || ''
  const low = text.toLowerCase()
  let store = ''
  for (const s of STORES) {
    if (low.includes(s)) { store = s.charAt(0).toUpperCase() + s.slice(1); break }
  }

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  let total = null
  const items = []
  for (const line of lines) {
    const m = line.match(PRICE_RE)
    if (!m) continue
    if (/(samtals|total|greitt|kort|debet|kredit)/i.test(line)) {
      const t = parsePrice(m[1]); if (t != null) total = t
      continue
    }
    const name = line.slice(0, line.length - m[0].length).trim().replace(/\s{2,}/g, ' ')
    if (name.length < 2) continue
    if (SKIP.test(name) && !/[a-záéíóúýþæðö]{3}/i.test(name)) continue
    if (!/[a-záéíóúýþæðö]/i.test(name)) continue
    const price = parsePrice(m[1])
    if (price == null) continue
    items.push({ name, price })
  }
  return { store, items, total }
}

// Myndvinnsla fyrir lestur: rétt stærð + grátóna + auka birtuskil.
// Bætir Tesseract verulega á varmaprentuðum kvittunum.
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

// Afkóðar mynd EINU SINNI í minnkaðri útgáfu með sem minnstu minnisálagi.
// iOS Safari drepur ferlið ef heil 12–48MP myndavélarmynd er afkóðuð í striga;
// createImageBitmap með resizeWidth afkóðar beint í minni stærð þar sem það er stutt,
// með mun lægra minnistoppi en new Image() + canvas.
// Varaleið þegar createImageBitmap ræður ekki við skrána (t.d. HEIC á sumum iPhone): <img> + canvas.
// Dýrara í minni en hráa skráin er mun verri kostur (6–9 MB strengur í JSON).
function loadViaImageElement(file, maxW) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1
        const c = document.createElement('canvas')
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        resolve(c)
      } catch (e) { reject(e) } finally { URL.revokeObjectURL(url) }
    }
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

export async function loadDownscaledCanvas(file, maxW) {
  // AÐEINS niðurkvörðuð afkóðun (createImageBitmap með resizeWidth) — JPEG afkóðast
  // beint í minni stærð svo minnistoppurinn er lágur. ENGIN full-afkóðunar-varaleið:
  // hún gæti sprengt minnið og Android/iOS drepur þá síðuna (ógrípanlegt). Ef þetta
  // bregst kastar fallið villu og kallandinn sendir hráu skrána á netþjóninn í staðinn.
  if (typeof createImageBitmap !== 'function') throw new Error('no createImageBitmap')
  const bmp = await createImageBitmap(file, { resizeWidth: maxW, resizeQuality: 'medium' })
  const scale = bmp.width > maxW ? maxW / bmp.width : 1
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  c.getContext('2d').drawImage(bmp, 0, 0, w, h)
  if (bmp.close) bmp.close()
  return c
}

// Grátóna + birtuskil á ÞEGAR-minnkuðum striga (fyrir Tesseract). Breytir striganum á staðnum.
function enhanceForOcr(canvas) {
  const ctx = canvas.getContext('2d')
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const a = imgData.data
  const contrast = 1.6
  for (let i = 0; i < a.length; i += 4) {
    let g = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]
    g = (g - 128) * contrast + 128
    g = g < 0 ? 0 : g > 255 ? 255 : g
    a[i] = a[i + 1] = a[i + 2] = g
  }
  ctx.putImageData(imgData, 0, 0)
  return canvas
}

// Sjónlíkan (Supabase Edge Function -> Gemini). Skilar skipulögðum gögnum.
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

// Striga → base64 JPEG fyrir sjónlíkanið (striginn er þegar minnkaður).
function canvasToVisionBase64(canvas, quality = 0.7) {
  return (canvas.toDataURL('image/jpeg', quality).split(',')[1]) || ''
}

// Kallar edge-fallið og vinnur úr svarinu.
// products (valkvætt): tilboðsvörur [{id,name,brand}] sem gervigreindin parar kvittanalínur við.
// images: [{ image, mime }] — ein mynd, eða 2–4 samliggjandi hlutar langrar kvittunar (ofan frá og niður).
async function visionInvoke(images, products) {
  const prods = (products || []).filter(p => p && p.id && p.name).map(p => ({ id: p.id, name: p.name, brand: p.brand || '' }))
  const body = images.length === 1 ? { image: images[0].image, mime: images[0].mime } : { images }
  if (prods.length) body.products = prods
  // Ein endurtekning ef netið hikstar — algengasta ástæðan fyrir „ekkert gerðist“ í síma.
  let data = null, error = null
  for (let attempt = 0; attempt < 2; attempt++) {
    try { ({ data, error } = await supabase.functions.invoke('parse-receipt', { body })) } catch (e) { error = e; data = null }
    if (!error && data && (!data.error || data.ai_down)) break
    if (attempt === 0) await new Promise(r => setTimeout(r, 800))
  }
  // Gemini liggur niðri (greiðsla/kvóti/bilun hjá Google): EKKI falla á lélegan varalestur — segja satt.
  if (data && data.ai_down) { visionInvoke.lastError = data.error || 'ai_down'; return { ai_down: true } }
  if (error || !data || data.error) { visionInvoke.lastError = (error && error.message) || (data && data.error) || 'unknown'; return null }
  visionInvoke.lastError = null
  // Erlend kvittun heldur aurum (5,50 EUR); krónur eru heiltölur.
  const rnd = data.foreign ? (n) => Math.round(n * 100) / 100 : Math.round
  const items = Array.isArray(data.items)
    ? data.items.map(i => ({
        name: String(i.name || '').trim(),
        qty: Number(i.qty) > 0 ? Number(i.qty) : 1,
        price: i.price == null ? null : Number(i.price),
        reward_product_id: i.reward_product_id || null,
        warranty_years: [2, 5].includes(Number(i.warranty_years)) ? Number(i.warranty_years) : 0,
        _d: Number(i.discount) > 0 ? rnd(Number(i.discount)) : 0,
      })).filter(i => i.name)
    : []
  // Afsláttur/tilboð (t.d. „Eldgrill+Coke -449“): gervigreindin sleppir afsláttarlínum og skilar summu þeirra í
  // discount_total. Bætt við sem ein neikvæð lína svo línurnar stemmi við samtölu kvittunarinnar — en aðeins ef
  // það færir summuna NÆR samtölunni (ef afslátturinn var þegar dreginn frá vöruverði er engu bætt við).
  const disc = Number(data.discount_total) > 0 ? rnd(Number(data.discount_total)) : 0
  const tot = data.total == null ? null : Number(data.total)
  // Afslætti sem gervigreindin tengdi við ákveðna vöru („d“) er dregið beint frá verði þeirrar vöru; afgangurinn
  // (t.d. afsláttur af allri körfunni) verður áfram ein lína „Afsláttur“.
  if (disc && items.length && tot != null) {
    const sum = items.reduce((a, i) => a + (Number(i.price) || 0), 0)
    if (Math.abs(sum - disc - tot) < Math.abs(sum - tot)) {
      const perItem = items.reduce((a, i) => a + (i._d && i.price != null && i._d <= i.price ? i._d : 0), 0)
      let rest = disc
      if (perItem > 0 && perItem <= disc) {
        for (const i of items) if (i._d && i.price != null && i._d <= i.price) i.price = rnd(i.price - i._d)
        rest = rnd(disc - perItem)
      }
      if (rest > 0) items.push({ name: 'Afsláttur', qty: 1, price: -rest, reward_product_id: null, warranty_years: 0 })
    }
  }
  for (const i of items) delete i._d
  return {
    store: data.store || '', items, total: data.total == null ? null : Number(data.total), date: data.date || null,
    // Auðkenni kvittunar (svikavörn): vistast með kaupunum og flaggað á netþjóni.
    receipt_no: data.receipt_no || null, register: data.register || null, time: data.time || null,
    vat_total: data.vat_total == null ? null : Number(data.vat_total),
    // Netþjónninn geymir það sem gervigreindin las; stig reiknast eingöngu af því.
    scan_id: data.scan_id || null,
    // Sannprófun netþjóns: línur ≈ samtala og VSK trúverðugur. unreadable = myndin of óskýr (engar línur skilaðar).
    check: data.check || null, verified: !!data.verified, unreadable: !!data.unreadable,
    // Erlend kvittun: upphæðirnar eru í `currency` (null = óþekktur). Skanninn spyr notandann og umreiknar í krónur.
    foreign: !!data.foreign, currency: data.currency || null, fx: data.fx || null,
  }
}

export async function parseReceiptVision(file, products) {
  if (!supabase || !supabase.functions) return null
  let image, mime = 'image/jpeg'
  try {
    const c = await loadDownscaledCanvas(file, 1100)
    image = canvasToVisionBase64(c, 0.7)
  } catch (e) {
    // Afkóðun klikkaði (t.d. minnislaust) — sendu hráu skrána, netþjónninn afkóðar.
    image = await fileToBase64(file); mime = file.type || 'image/jpeg'
  }
  return visionInvoke([{ image, mime }], products)
}

// Þrálátur Tesseract-worker — búinn til EINU sinni og endurnýttur.
// Þannig er íslenski málgangurinn sóttur/hlaðinn aðeins einu sinni (ekki í hvert skipti).
let _ocrWorker = null
let _ocrProgress = null
let _ocrReady = false
function getOcrWorker() {
  if (!_ocrWorker) {
    _ocrWorker = (async () => {
      const { createWorker } = await import('tesseract.js')
      const w = await createWorker('isl', 1, {
        logger: (m) => { if (m.status === 'recognizing text' && _ocrProgress) _ocrProgress(m.progress) },
      })
      _ocrReady = true
      return w
    })()
  }
  return _ocrWorker
}
// Satt þegar OCR-worker er tilbúinn (málgangur hlaðinn) — notað til að fela „fyrsta skipti“ skilaboð.
export function ocrIsReady() { return _ocrReady }

// Mynd til geymslu (kvittanasafn): minnkaður JPEG úr striganum, eða hráa skráin ef hún er hófleg.
function canvasToBlob(canvas, quality = 0.72) {
  return new Promise((resolve) => { try { canvas.toBlob(b => resolve(b), 'image/jpeg', quality) } catch (e) { resolve(null) } })
}
const ARCHIVE_RAW_MAX = 9 * 1024 * 1024

// Netþjónninn las samtölu (myndin er læsileg) en fann engar vörulínur: t.d. posakvittun sem sýnir bara upphæð.
// Það er ekki „óskýr mynd“ — verslun, dagsetning og upphæð eru skráð og notandinn getur vistað.
function noLines(ai) {
  return !!(ai && Number(ai.total) > 0 && (!ai.check || ai.check.legible !== false))
}

// Mæling: hver skönnunartilraun skráð (líka þær sem deyja í símanum) — Stjórnborð → Skönnun.
async function logScan(ev) {
  try {
    if (!supabase) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('scan_events').insert({
      user_id: user.id, outcome: ev.outcome, stage: ev.stage || null, ms: ev.ms ?? null,
      file_bytes: ev.file_bytes ?? null, file_type: ev.file_type || null, decoded: ev.decoded ?? null, items: ev.items ?? null,
      device_mem: (typeof navigator !== 'undefined' && navigator.deviceMemory) || null,
      capture: ev.capture || null,
      ua: (typeof navigator !== 'undefined' && navigator.userAgent || '').slice(0, 200), error: ev.error ? String(ev.error).slice(0, 200) : null,
    })
  } catch (e) { /* mæling má aldrei stöðva skönnun */ }
}

// Yfirferð: afrit af kvittunum sem lesast illa.
//  - Stjórnandinn: vistað sjálfkrafa þegar hann skannar sjálfur (am_admin).
//  - Aðrir notendur: AÐEINS ef þeir smella sjálfir á „Senda okkur kvittunina“ (shareScanForReview, consent=true).
// Má aldrei stöðva skönnun.
let _amAdmin = null
export async function amAdminCached() {
  if (_amAdmin == null && supabase) { try { const { data } = await supabase.rpc('am_admin'); _amAdmin = data === true } catch { _amAdmin = false } }
  return !!_amAdmin
}
// Af hverju lesturinn telst gallaður (eða null ef allt stemmir)
export function reviewReason(res) {
  if (!res) return null
  const items = res.items || []
  const sum = items.reduce((a, i) => a + (Number(i.price) || 0), 0)
  const tot = res.total == null ? null : Number(res.total)
  const mismatch = items.length > 0 && tot > 0 && Math.abs(sum - tot) > (res.foreign ? Math.max(0.05, tot * 0.005) : Math.max(5, tot * 0.002))
  return res.failed || (res.check && res.check.ok === false ? 'unverified' : mismatch ? 'mismatch' : null)
}
async function storeReview(res, files, reason, consent) {
    const items = res.items || []
    const tot = res.total == null ? null : Number(res.total)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false
    const blob = res.archive || files[0]
    let path = null
    if (blob && blob.size && blob.size <= 8 * 1024 * 1024) {
      path = user.id + '/' + Date.now() + '.jpg'
      const { error } = await supabase.storage.from('scan-review').upload(path, blob, { contentType: blob.type || 'image/jpeg' })
      if (error) path = null
    }
    const { error } = await supabase.from('scan_reviews').insert({
      user_id: user.id, consent, path, reason, store: res.store || null, purchased_at: res.date || null, total: tot,
      items: items.map(i => ({ name: i.name, qty: i.qty, price: i.price })), check: res.check || null,
    })
    return !error
}
async function saveScanReview(res, files) {
  try {
    if (!supabase || !res) return
    const reason = reviewReason(res)
    if (!reason) return
    if (!(await amAdminCached())) return
    await storeReview(res, files, reason, false)
  } catch (e) { /* yfirferð má aldrei stöðva skönnun */ }
}
// Notandinn velur sjálfur að senda kvittunina (samþykki). Skilar true ef tókst.
export async function shareScanForReview(res, files) {
  try {
    if (!supabase || !res) return false
    const reason = reviewReason(res) || 'user'
    return await storeReview(res, (Array.isArray(files) ? files : [files]).filter(Boolean), reason, true)
  } catch (e) { return false }
}

// Les kvittun: reynir sjónlíkan fyrst (nákvæmt), fellur á Tesseract annars.
// Skilar líka `archive` (Blob) — mynd af kvittuninni til að geyma í kvittanasafni.
// input: ein skrá, eða listi af skrám (löng kvittun tekin í hlutum, ofan frá og niður).
export async function parseReceipt(input, onProgress, products) {
  const t0 = Date.now()
  const files = (Array.isArray(input) ? input : [input]).filter(Boolean).slice(0, 4)
  const file = files[0]
  const camM = /^kvittun-cam-(photo|frame)-(\d+x\d+)/.exec(file.name || '')
  const one = camM ? camM[1] + '-' + camM[2] : 'file'
  const base = {
    file_bytes: files.reduce((a, f) => a + (f.size || 0), 0) || null, file_type: file.type || null,
    capture: files.length > 1 ? 'multi' + files.length + '-' + one : one,
  }
  try {
    const res = files.length > 1 ? await parseReceiptMulti(files, onProgress, products) : await parseReceiptInner(file, onProgress, products)
    const outcome = res.failed ? res.failed : res.stage === 'ocr' ? 'ocr_fallback' : (res.items && res.items.length ? 'ok' : 'empty')
    logScan({ ...base, outcome, stage: res.stage || (outcome === 'ok' ? 'done' : null), ms: Date.now() - t0, decoded: !!res.decoded, items: (res.items || []).length, error: visionInvoke.lastError })
    saveScanReview(res, files)
    return res
  } catch (e) {
    logScan({ ...base, outcome: 'crash', ms: Date.now() - t0, error: e && (e.message || e) })
    throw e
  }
}

// Breidd fyrir afkóðun stakrar myndar: 2400 px nema síminn gefi til kynna lítið minni.
function singleWidth() {
  const dm = typeof navigator !== 'undefined' && navigator.deviceMemory
  return dm && dm < 4 ? 1600 : 2400
}

// Ein mynd → { image (base64), mime, canvas? } fyrir sjónlíkanið. Hlutar langrar kvittunar eru teknir nær,
// svo 1600 px breidd dugar og heildarstærð sendingar helst hófleg (allt að 4 myndir).
async function prepPart(file, maxW) {
  const fromCam = /^kvittun-cam-/.test(file.name || '') && file.size && file.size <= 4 * 1024 * 1024
  if (fromCam) return { image: await fileToBase64(file), mime: 'image/jpeg', file }
  let canvas = null
  try { canvas = await loadDownscaledCanvas(file, maxW) } catch (e) {
    try { canvas = await loadViaImageElement(file, maxW) } catch (e2) { canvas = null }
  }
  if (canvas) {
    // Stóri striginn losaður strax; aðeins 900 px afrit geymt fyrir geymslumyndina (heldur minni niðri með 4 hlutum).
    const image = canvasToVisionBase64(canvas, 0.85)
    const tw = 900, th = Math.round(canvas.height * (tw / canvas.width))
    const thumb = document.createElement('canvas'); thumb.width = tw; thumb.height = th
    thumb.getContext('2d').drawImage(canvas, 0, 0, tw, th)
    canvas.width = canvas.height = 0
    return { image, mime: 'image/jpeg', canvas: thumb }
  }
  if (file.size && file.size <= 4 * 1024 * 1024) return { image: await fileToBase64(file), mime: file.type || 'image/jpeg', file }
  return null
}

// Geymslumynd fyrir langa kvittun: hlutarnir staflaðir hver undir annan í eina mynd (900 px breið).
async function stitchArchive(parts) {
  const ARCH_W = 900
  const bmps = []
  try {
    for (const p of parts) {
      if (p.canvas) bmps.push(p.canvas)
      else if (p.file) bmps.push(await createImageBitmap(p.file, { resizeWidth: ARCH_W, resizeQuality: 'medium' }))
    }
    if (!bmps.length) return null
    const hs = bmps.map(b => Math.round(b.height * (ARCH_W / b.width)))
    const H = Math.min(hs.reduce((a, b) => a + b, 0), 12000)
    const c = document.createElement('canvas'); c.width = ARCH_W; c.height = H
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ARCH_W, H)
    let y = 0
    bmps.forEach((b, i) => { ctx.drawImage(b, 0, y, ARCH_W, hs[i]); y += hs[i] })
    const blob = await canvasToBlob(c, 0.72)
    c.width = c.height = 0
    return blob
  } catch (e) { return null } finally { bmps.forEach(b => b.close && b.close()) }
}

// Löng kvittun í 2–4 hlutum: allir hlutar fara saman í EITT kall og gervigreindin sameinar þá.
async function parseReceiptMulti(files, onProgress, products) {
  const parts = []
  for (let i = 0; i < files.length; i++) {
    const p = await prepPart(files[i], 1600)
    if (p) parts.push(p)
    if (onProgress) onProgress((i + 1) / (files.length + 2))
  }
  const archive = await stitchArchive(parts)
  if (!parts.length) return { store: '', items: [], total: null, date: null, archive, decoded: false, stage: 'decode', failed: 'decode' }
  const images = parts.map(p => ({ image: p.image, mime: p.mime }))
  parts.forEach(p => { if (p.canvas) { p.canvas.width = p.canvas.height = 0 } })
  try {
    const ai = await visionInvoke(images, products)
    if (ai) {
      if (ai.ai_down) return { store: '', items: [], total: null, date: null, archive, decoded: true, stage: 'ai', failed: 'ai_down' }
      if (ai.unreadable) return { ...ai, items: [], archive, decoded: true, stage: 'ai', failed: noLines(ai) ? 'nolines' : 'blurry' }
      if (ai.items && ai.items.length) return { ...ai, archive, decoded: true, stage: 'ai' }
      return { store: '', items: [], total: null, date: null, archive, decoded: true, stage: 'ai', failed: 'empty' }
    }
  } catch (e) { /* netvilla */ }
  return { store: '', items: [], total: null, date: null, archive, decoded: true, stage: 'upload', failed: 'network' }
}

async function parseReceiptInner(file, onProgress, products) {
  // PDF-reikningur eða texti úr tölvupósti (áframsendar kvittanir): sent beint, sjónlíkanið les PDF og texta.
  // PDF-ið sjálft er geymt í kvittanasafninu; textinn ekki (engin mynd til að sýna).
  const ft = (file.type || '').toLowerCase()
  if (ft === 'application/pdf' || ft === 'text/plain') {
    if (onProgress) onProgress(0.3)
    const archive = ft === 'application/pdf' && file.size <= ARCHIVE_RAW_MAX ? file : null
    try {
      const ai = await visionInvoke([{ image: await fileToBase64(file), mime: ft }], products)
      if (onProgress) onProgress(1)
      if (ai) {
        if (ai.ai_down) return { store: '', items: [], total: null, date: null, archive, decoded: true, stage: 'ai', failed: 'ai_down' }
        if (ai.unreadable) return { ...ai, items: [], archive, decoded: true, stage: 'ai', failed: noLines(ai) ? 'nolines' : 'empty' }
        if (ai.items && ai.items.length) return { ...ai, archive, decoded: true, stage: 'ai' }
        return { ...ai, items: [], archive, decoded: true, stage: 'ai', failed: noLines(ai) ? 'nolines' : 'empty' }
      }
    } catch (e) { /* netvilla */ }
    return { store: '', items: [], total: null, date: null, archive, decoded: true, stage: 'upload', failed: 'network' }
  }
  // Afkóða EINU SINNI í minnkaðri stærð — endurnýtt fyrir bæði sjónlíkan og OCR-vara.
  // Heldur minnistoppi niðri svo síminn endurhleðist ekki (Android/iOS OOM).
  let canvas = null, image = null, mime = 'image/jpeg'
  // Mynd úr lifandi myndatöku (CameraCapture) er ÞEGAR í réttri stærð (≤2400 px) og gæðum —
  // send beint, ekki afkóðuð og minnkuð aftur (það henti áður burt upplausn sem smátt letur þarf).
  const fromCam = /^kvittun-cam-/.test(file.name || '') && file.size && file.size <= 4 * 1024 * 1024
  if (fromCam) {
    try { image = await fileToBase64(file); mime = 'image/jpeg' } catch (e) { image = null }
  }
  // Mynd úr myndasafni/myndavélarforriti: afkóðuð EINU SINNI í minnkaðri stærð.
  // Kvittun er mjó ræma í miðri myndinni, svo hver pixill skiptir máli: 2400 px breidd á símum
  // með nóg minni (áður 1100), 1600 px á símum með lítið minni.
  // Mjög stór mynd → EKKI afkóða í síma, senda hráu skrána beint; netþjónninn afkóðar. Varnar OOM-endurhleðslu.
  const W = singleWidth()
  const BIG = 12 * 1024 * 1024
  if (!image && file.size && file.size <= BIG) {
    try {
      canvas = await loadDownscaledCanvas(file, W)
    } catch (e) {
      try { canvas = await loadViaImageElement(file, W) } catch (e2) { canvas = null }
    }
    if (canvas) { try { image = canvasToVisionBase64(canvas, 0.85) } catch (e) { image = null } }
  }
  // Síðasta úrræði: hrá skrá, en aðeins ef hún er hófleg — stærri strengur sprengir minnið í síma.
  if (!image && file.size && file.size <= 4 * 1024 * 1024) {
    try { image = await fileToBase64(file); mime = file.type || 'image/jpeg' } catch (e2) { image = null }
  }
  // Geymslumynd búin til ÁÐUR en OCR-varaleiðin breytir striganum (grátóna).
  let archive = null
  if (fromCam) archive = file
  else if (canvas) archive = await canvasToBlob(canvas)
  else if (file.size && file.size <= ARCHIVE_RAW_MAX) archive = file

  // 1) Sjónlíkan (nákvæmt). Virkar líka þegar afkóðun klikkaði — hráa skráin fer á netþjóninn.
  let aiReached = false
  if (image && supabase && supabase.functions) {
    try {
      const ai = await visionInvoke([{ image, mime }], products)
      if (ai) {
        aiReached = true
        if (ai.ai_down) return { store: '', items: [], total: null, date: null, archive, decoded: !!canvas || fromCam, stage: 'ai', failed: 'ai_down' }
        if (ai.unreadable) return { ...ai, items: [], archive, decoded: !!canvas || fromCam, stage: 'ai', failed: noLines(ai) ? 'nolines' : 'blurry' }
        if (ai.items && ai.items.length) return { ...ai, archive, decoded: !!canvas || fromCam, stage: 'ai' }
      }
    } catch (e) { /* fall back */ }
  }

  // 2) Tesseract-vara — AÐEINS ef gervigreindin náðist ekki (ekki ef hún svaraði tómu), afkóðun tókst,
  //    og tækið hefur minni í það (málgangur + pixlavinnsla hefur fellt síma með litlu minni).
  const lowMem = typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory < 4
  if (canvas && !aiReached && !lowMem) {
    _ocrProgress = onProgress
    try {
      const worker = await getOcrWorker()
      const { data } = await worker.recognize(enhanceForOcr(canvas))
      return { ...parseReceiptText(data.text || ''), archive, decoded: true, stage: 'ocr' }
    } catch (e) { /* skila tómu */ } finally { _ocrProgress = null }
  }

  // Ekkert tókst — notandi skráir handvirkt í yfirferðar-skrefinu. `failed` segir skjánum að útskýra.
  return { store: '', items: [], total: null, date: null, archive, decoded: !!canvas || fromCam, stage: image ? (aiReached ? 'ai' : 'upload') : 'decode', failed: image ? (aiReached ? 'empty' : 'network') : 'decode' }
}

// --- Pörun kvittunarlína við vörur á lista ---
export function normalize(s) {
  return (s || '')
    .toLowerCase()
    .replace(/\b\d+([.,]\d+)?\s*(g|kg|ml|l|stk|cl|x|pk)\b/g, ' ')
    .replace(/[^a-záéíóúýþæðö ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Skilar fylki af item.id sem passa við einhverja kvittunarlínu.
export function matchListItems(listItems, receiptItems) {
  const rNames = (receiptItems || []).map(r => normalize(r.name)).filter(Boolean)
  const ids = []
  for (const it of listItems || []) {
    if (it.checked) continue
    const n = normalize(it.name)
    if (!n) continue
    const first = n.split(' ')[0]
    const hit = rNames.some(rn => rn.includes(n) || n.includes(rn) || (first.length >= 4 && rn.includes(first)))
    if (hit) ids.push(it.id)
  }
  return ids
}

// Mynd af kvittun → Blob til geymslu (notað þegar mynd er bætt við eldri færslu).
export async function makeArchiveImage(file) {
  if (!file) return null
  if (file.size && file.size <= 6 * 1024 * 1024) {
    try { const c = await loadDownscaledCanvas(file, 1200); const b = await canvasToBlob(c); if (b) return b } catch (e) { /* hrátt */ }
  }
  return file.size && file.size <= ARCHIVE_RAW_MAX ? file : null
}
