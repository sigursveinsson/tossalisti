import { supabase } from './supabaseClient.js'

// Vörumynd: ein mynd af mörgum vörum → edge-fallið `parse-photo` greinir vörurnar.
// Myndin er minnkuð í vafranum (lengsta hlið 1600 px, JPEG) áður en hún er send og er aldrei vistuð.

export function fileToScanImage(file, max = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error('nofile')); return }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = w; canvas.height = h
        canvas.getContext('2d').drawImage(img, 0, 0, w, h)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        URL.revokeObjectURL(url)
        resolve({ base64: dataUrl.split(',')[1], preview: dataUrl })
      } catch (e) { URL.revokeObjectURL(url); reject(e) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('badimage')) }
    img.src = url
  })
}

// Skilar { items:[{name,qty,unit,sure}], left, limit }. Villur: 'login', 'limit' (e.limit), 'server', 'offline'.
export async function parsePhoto({ image, existing }) {
  if (!supabase || !supabase.functions) throw new Error('offline')
  const { data, error } = await supabase.functions.invoke('parse-photo', {
    body: { image, mime: 'image/jpeg', ...(existing && existing.length ? { existing: existing.slice(0, 150) } : {}) },
  })
  if (error) {
    const status = error.context && error.context.status
    let body = null
    try { body = error.context && typeof error.context.json === 'function' ? await error.context.json() : null } catch (e) {}
    const e = new Error(status === 401 ? 'login' : status === 429 ? 'limit' : 'server')
    e.status = status
    e.limit = body && body.limit
    throw e
  }
  if (!data || data.error) throw new Error('server')
  return { items: Array.isArray(data.items) ? data.items : [], left: data.left, limit: data.limit }
}

// Hversu margar myndir eru eftir í mánuðinum (null ef ekki tókst að sækja).
export async function photoScanStatus() {
  try {
    const { data, error } = await supabase.rpc('photo_scan_status')
    if (error || !data) return null
    return { used: data.used || 0, limit: data.limit || 0, left: Math.max(0, (data.limit || 0) - (data.used || 0)) }
  } catch (e) { return null }
}
