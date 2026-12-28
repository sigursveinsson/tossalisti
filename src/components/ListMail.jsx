import React, { useState, useEffect } from 'react'
import { supabase, isCloud } from '../lib/supabaseClient.js'
import { landingEvent } from '../lib/landing.js'
import { prepareGuestMerge } from '../lib/guestMerge.js'
import { IconCheck, IconX, IconMail } from '@tabler/icons-react'

// „Sendu mér listann“ (27.12.2026). Gestur (oftast í Facebook-/Instagram-glugga, þar sem allt hverfur þegar glugganum er lokað)
// á lista með vörum. Eitt netfang → aðgangur verður til (sami notandi, allt fylgir) og listinn fer í póst með innskráningarhlekk.
// Ekkert lykilorð, enginn sprettigluggi; nafn og litur eru ekki spurð fyrr en í næstu heimsókn (tossa.deferProfile).
// 28.12.2026: `shared` = listi sem gestinum var boðið á. Þar er listinn ekki „bara í þessum glugga“, það er aðgangur gestsins sem er það.
export default function ListMail({ isAnon, listId, count, onAccount, shared = false, sharedBy = '' }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState('')
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem('tossa.listMailHide') } catch { return false } })
  const show = isCloud && (count > 0 || shared) && (sent || (isAnon && !hidden))
  useEffect(() => { if (show && !sent) landingEvent(shared ? 'list_mail_shown_invite' : 'list_mail_shown') }, [show])
  if (!show) return null
  if (sent) return <div className="lmail lmail-ok"><IconCheck size={17} stroke={2.5} /><span>Listinn er á leiðinni á <b>{sent}</b>. Hann er líka vistaður hér: þú finnur hann aftur með hnappinum í póstinum.</span></div>

  const send = async () => {
    const em = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(em)) { setErr('Sláðu inn netfang.'); return }
    setErr(''); setBusy(true); landingEvent('list_mail_click')
    try { sessionStorage.setItem('tossa.deferProfile', '1') } catch {}
    onAccount && onAccount()
    const { data, error } = await supabase.auth.updateUser({ email: em, data: { via: 'list_mail' } }, { emailRedirectTo: window.location.origin + '/' })
    if (error) {
      setBusy(false)
      const m = (error.message || '').toLowerCase()
      const taken = m.includes('already') || m.includes('registered') || m.includes('exists')
      if (taken) { await prepareGuestMerge(); landingEvent('list_mail_taken') } else landingEvent('list_mail_err')
      setErr(taken ? 'Þetta netfang er þegar með aðgang. Ýttu á „Skrá inn“ efst: listinn sem þú gerðir hér fylgir með.' : 'Tókst ekki. Reyndu aftur.')
      return
    }
    try { localStorage.setItem('tossa.known', '1') } catch {}
    landingEvent('signup_ok'); landingEvent('save_ok'); landingEvent('list_mail_ok'); if (shared) landingEvent('list_mail_ok_invite')
    if (data?.user?.email === em) {
      const r = await supabase.rpc('request_list_mail', { p_list: listId })
      if (r.error) landingEvent('list_mail_send_err')
    }
    setBusy(false); setSent(em)
  }
  return (
    <div className="lmail">
      <button className="lmail-x" onClick={() => { try { localStorage.setItem('tossa.listMailHide', '1') } catch {} landingEvent('list_mail_hide'); setHidden(true) }} aria-label="Loka"><IconX size={16} stroke={2} /></button>
      <b><IconMail size={17} stroke={2} /> {shared ? 'Haltu listanum' : 'Taktu listann með í búðina'}</b>
      <span>{shared
        ? (sharedBy ? sharedBy + ' deildi listanum með þér, en þú' : 'Þú') + ' ert gestur í þessum glugga. Sláðu inn netfang og við sendum þér hlekk, þá finnurðu listann aftur' + (sharedBy ? ' og sérð þegar ' + sharedBy + ' bætir á hann.' : ' og sérð þegar aðrir bæta á hann.')
        : 'Listinn er bara til í þessum glugga. Sláðu inn netfang og við sendum þér hann, þá bíður hann þín í símanum.'}</span>
      <div className="rmail-row">
        <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="netfang@daemi.is" type="email" autoComplete="email" inputMode="email" />
        <button onClick={send} disabled={busy}>{busy ? '…' : 'Senda'}</button>
      </div>
      {err && <p className="signin-error">{err}</p>}
      <small>Við stofnum ókeypis aðgang með netfanginu svo listinn geymist. <a href="/personuvernd.html" target="_blank" rel="noreferrer">Persónuvernd</a></small>
    </div>
  )
}
