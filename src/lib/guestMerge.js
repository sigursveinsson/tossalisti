// Gestur → eldri aðgangur. Áður týndist allt sem gestur gerði (listar, aðild að deildum listum, kvittanir)
// þegar hann skráði sig inn á aðgang sem hann átti fyrir. Nú fær gestaaðgangurinn einnota tákn á meðan hann er
// enn innskráður (create_guest_merge_token), táknið geymist í vafranum og App.jsx kallar á claim_guest eftir
// innskráningu á eldri aðganginn: þá flyst allt yfir og gestaaðganginum er eytt.
import { supabase } from './supabaseClient.js'

const KEY = 'tossa.mergeGuest'
const MAX_AGE = 2 * 86400000

export function pendingMerge() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (s && s.t && Date.now() - (s.at || 0) < MAX_AGE) return s.t
  } catch {}
  return null
}
export function clearMerge() { try { localStorage.removeItem(KEY) } catch {} }

// Kallað á meðan gestur er innskráður (áður en hann skráir sig út eða inn á annan aðgang).
export async function prepareGuestMerge() {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session || !session.user || !session.user.is_anonymous) return false
    const { data, error } = await supabase.rpc('create_guest_merge_token')
    if (error || !data) return false
    localStorage.setItem(KEY, JSON.stringify({ t: data, at: Date.now() }))
    return true
  } catch { return false }
}

// Innskráningarsíðan: gesturinn er þegar útskráður en lotan hans geymd (tossa.guestSession).
// Skráum hana inn augnablik, sækjum táknið og skráum út aftur.
export async function prepareFromSavedGuest(gt) {
  if (pendingMerge() || !gt) return
  try {
    const { data: sd, error } = await supabase.auth.setSession(gt)
    if (!error && sd && sd.user && sd.user.is_anonymous) await prepareGuestMerge()
    await supabase.auth.signOut({ scope: 'local' })
  } catch {}
}
