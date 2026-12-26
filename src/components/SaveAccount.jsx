import React, { useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { IconX } from '@tabler/icons-react'
import GoogleButton from './GoogleButton.jsx'
import { isInAppBrowser, landingEvent } from '../lib/landing.js'
import { prepareGuestMerge } from '../lib/guestMerge.js'

// Gestur (nafnlaus innskráning) bætir við netfangi og lykilorði. Sami notandi, sama auðkenni — allir
// listar, kvittanir og stig fylgja. Ef Supabase krefst staðfestingar á netfangi sendum við hlekk og
// biðjum um lykilorð þegar notandinn kemur til baka (App.jsx les 'tossa.needPw').
export default function SaveAccount({ onClose, onSaved, reason }) {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [offers, setOffers] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const nudge = typeof reason === 'string' // birt sjálfkrafa eftir fyrstu kvittun / vörur

  // Tengja Google-aðgang við prufuaðganginn: sami notandi, allt fylgir. Krefst „manual linking“ í Supabase.
  const saveGoogle = async () => {
    landingEvent('save_google')
    setError(''); setBusy(true)
    try { localStorage.setItem('tossa.known', '1') } catch {}
    const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: window.location.origin + '/' } })
    if (error) {
      setBusy(false)
      setError(/not enabled|unsupported provider|manual linking/i.test(error.message || '') ? 'Vistun með Google er ekki komin í gagnið enn — notaðu netfang og lykilorð hér fyrir neðan.' : (error.message || 'Ekki tókst að opna Google.'))
    }
  }

  const save = async () => {
    landingEvent('save_email_click')
    setError(''); setInfo('')
    const em = email.trim().toLowerCase()
    if (!em.includes('@')) { setError('Sláðu inn netfang.'); return }
    if (pw.length < 6) { setError('Lykilorð þarf að vera a.m.k. 6 stafir.'); return }
    setBusy(true)
    const { data, error } = await supabase.auth.updateUser(
      { email: em, data: { offers_opt_in: !!offers } },
      { emailRedirectTo: window.location.origin + '/' },
    )
    if (error) {
      setBusy(false)
      const m = (error.message || '').toLowerCase()
      const taken = m.includes('already') || m.includes('registered') || m.includes('exists')
      if (taken) await prepareGuestMerge()
      setError(taken
        ? 'Þetta netfang er þegar skráð. Skráðu þig inn með því — listarnir og kvittanirnar sem þú gerðir sem gestur fylgja með.'
        : (error.message || 'Eitthvað fór úrskeiðis.'))
      return
    }
    if (data?.user?.email === em) {
      const r = await supabase.auth.updateUser({ password: pw })
      setBusy(false)
      if (r.error) { setError(r.error.message || 'Ekki tókst að vista lykilorð.'); return }
      try { localStorage.setItem('tossa.known', '1') } catch {}
      landingEvent('signup_ok'); landingEvent('save_ok')
      onSaved && onSaved()
      return
    }
    // Staðfesting á netfangi er á: lykilorð valið eftir að hlekkurinn er opnaður.
    setBusy(false)
    try { localStorage.setItem('tossa.needPw', '1'); localStorage.setItem('tossa.known', '1') } catch {}
    landingEvent('signup_ok'); landingEvent('save_confirm_sent')
    setInfo('Við sendum staðfestingarhlekk á ' + em + '. Opnaðu hann í þessum síma og veldu svo lykilorð. Athugaðu ruslpóstinn ef hann skilar sér ekki.')
  }

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal saveacct" onClick={e => e.stopPropagation()}>
        <h2>{reason === 'receipt' ? 'Kvittunin er lesin. Stofnaðu aðgang til að geyma hana' : reason === 'recipe' ? 'Hráefnin eru komin á innkaupalistann!' : reason === 'items' ? 'Listinn er kominn af stað!' : 'Vista aðganginn'} <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        <p className="saveacct-lead">{reason === 'recipe' ? 'Listinn er núna bara geymdur í þessum vafra. Stofnaðu aðgang til að hafa hann í símanum í búðinni, safna uppskriftum vikunnar og deila listanum með heimilinu. Ókeypis og tekur hálfa mínútu.' : reason === 'receipt' ?'Núna er hún bara geymd í þessum vafra og getur glatast þegar þú lokar honum. Með aðgangi safnast kvittanirnar þínar saman og þú sérð hvert peningarnir fara. Ókeypis og tekur hálfa mínútu.' : nudge ? 'Bættu við netfangi og lykilorði svo þetta glatist ekki og þú getir deilt listanum með heimilinu. Tekur hálfa mínútu og er alveg ókeypis.' : 'Bættu við netfangi og lykilorði svo listarnir þínir og kvittanir glatist ekki og þú getir opnað þá í öðrum tækjum. Alveg ókeypis.'}</p>
        {!isInAppBrowser() && (
          <>
            <GoogleButton onClick={saveGoogle} disabled={busy}>Vista með Google</GoogleButton>
            <div className="signin-or"><span>eða með netfangi</span></div>
          </>
        )}
        <input value={email} onChange={e => setEmail(e.target.value)} placeholder="netfang@daemi.is" type="email" autoComplete="email" />
        <input value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder="Veldu lykilorð (minnst 6 stafir)" type="password" autoComplete="new-password" />
        <label className="signin-optin">
          <input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} />
          <span>Já, sendið mér tölvupóst þegar nýjar herferðir og tilboð byrja (í mesta lagi einu sinni í viku)</span>
        </label>
        <button className="primary-btn" onClick={save} disabled={busy}>{busy ? '…' : reason === 'receipt' ? 'Stofna aðgang og geyma kvittunina' : reason === 'recipe' ? 'Vista listann – ókeypis' : 'Vista'}</button>
        {error && <p className="signin-error">{error}</p>}
        {info && <p className="signin-info">{info}</p>}
        {nudge && !info && <button className="linklike saveacct-later" onClick={() => { landingEvent('save_skip'); onClose() }}>{reason === 'receipt' ? 'Halda áfram án aðgangs' : 'Seinna'}</button>}
      </div>
    </div>
  )
}
