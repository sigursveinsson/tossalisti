import React, { useEffect, useState } from 'react'
import { landingEvent, startLandingTracking, isInAppBrowser } from '../lib/landing.js'
import GoogleButton from './GoogleButton.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { pendingInvite } from '../lib/invite.js'
import { prepareFromSavedGuest } from '../lib/guestMerge.js'
import { IconShoppingCart, IconReceipt, IconUsers, IconChefHat, IconChecklist } from '@tabler/icons-react'

const FEATURES = [
  { Icon: IconReceipt, title: 'Skannaðu kvittunina — bókhaldið gerir sig sjálft', text: 'Appið les hverja vöru, flokkar útgjöldin og sýnir hvert peningarnir fara — eftir flokki og verslun.' },
  { Icon: IconShoppingCart, title: 'Innkaupalisti fyrir alla fjölskylduna', text: 'Allir á heimilinu sjá sama listann og hakað er við í rauntíma í búðinni.' },
  { Icon: IconChecklist, title: 'Verkefnalistar og sniðmát', text: 'Heimilisverk, útilega, flutningar — tilbúin sniðmát með einum smelli.' },
  { Icon: IconChefHat, title: 'Uppskriftir beint á listann', text: 'Öll hráefnin á listann með einum smelli, með réttu magni.' },
  { Icon: IconUsers, title: 'Kvittanir og ábyrgðir á einum stað', text: 'Finndu kvittunina á sekúndum og fáðu áminningu áður en skilafrestur rennur út.' },
]

const ICELANDIC_ERROR = (msg) => {
  const m = (msg || '').toLowerCase()
  if (m.includes('invalid login')) return 'Rangt netfang eða lykilorð.'
  if (m.includes('already registered') || m.includes('already exists')) return 'Notandi er þegar til — skráðu þig inn.'
  if (m.includes('at least 6') || m.includes('password should')) return 'Lykilorð þarf að vera a.m.k. 6 stafir.'
  if (m.includes('email') && m.includes('confirm')) return 'Reikningur stofnaður — skráðu þig nú inn.'
  return msg || 'Eitthvað fór úrskeiðis.'
}

// Nýtt lykilorð eftir „Gleymt lykilorð?“-hlekk (App.jsx sýnir þennan skjá við PASSWORD_RECOVERY).
export function ResetPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setError('')
    if (pw.length < 6) { setError('Lykilorð þarf að vera a.m.k. 6 stafir.'); return }
    if (pw !== pw2) { setError('Lykilorðin eru ekki eins.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) { setError(ICELANDIC_ERROR(error.message)); return }
    onDone && onDone()
  }
  return (
    <div className="landing">
      <div className="hero">
        <img className="hero-logo" src="/logo.svg" alt="Tossalisti" width="76" height="76" />
        <h1>Tossa<span style={{ color: '#f5a623' }}>listi</span></h1>
      </div>
      <div className="signin-card">
        <p className="signin-title">Veldu nýtt lykilorð</p>
        <input value={pw} onChange={e => setPw(e.target.value)} placeholder="Nýtt lykilorð" type="password" autoComplete="new-password" autoFocus />
        <input value={pw2} onChange={e => setPw2(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder="Endurtaktu lykilorðið" type="password" autoComplete="new-password" />
        <button onClick={save} disabled={busy}>{busy ? '…' : 'Vista og halda áfram'}</button>
        {error && <p className="signin-error">{error}</p>}
      </div>
    </div>
  )
}

// Prufuaðgangur sem gestur yfirgaf með „Skrá inn“ (App.jsx geymir hann í tossa.guestSession)
function guestTokens() {
  try { const g = JSON.parse(localStorage.getItem('tossa.guestSession') || 'null'); return g && g.access_token && g.refresh_token ? g : null } catch { return null }
}
// Gerir prufuaðganginn að skráðum aðgangi: 'ok' | 'confirm' | 'fallback' (stofna nýjan) | villuskilaboð
async function convertGuest(email, password, offers) {
  const gt = guestTokens()
  if (!gt) return 'fallback'
  const { data: sd, error: se } = await supabase.auth.setSession(gt)
  if (se || !sd || !sd.user || !sd.user.is_anonymous) {
    try { localStorage.removeItem('tossa.guestSession') } catch {}
    if (sd && sd.session) await supabase.auth.signOut({ scope: 'local' })
    return 'fallback'
  }
  const { data, error } = await supabase.auth.updateUser({ email, data: { offers_opt_in: !!offers } }, { emailRedirectTo: window.location.origin + '/' })
  if (error) {
    await supabase.auth.signOut({ scope: 'local' }) // aftur á innskráningarsíðuna; prufuaðgangurinn geymist áfram
    const m = (error.message || '').toLowerCase()
    return m.includes('already') || m.includes('registered') || m.includes('exists')
      ? 'Þetta netfang er þegar skráð. Veldu „Skrá inn“ hér fyrir neðan.' : (error.message || 'Eitthvað fór úrskeiðis.')
  }
  try { localStorage.removeItem('tossa.guestSession'); localStorage.setItem('tossa.known', '1'); localStorage.removeItem('tossa.noAuto') } catch {}
  if (data && data.user && data.user.email === email) {
    const r = await supabase.auth.updateUser({ password })
    return r.error ? (r.error.message || 'Ekki tókst að vista lykilorð.') : 'ok'
  }
  // Staðfesting á netfangi er á: lykilorð valið eftir að hlekkurinn er opnaður (App.jsx les tossa.needPw)
  try { localStorage.setItem('tossa.needPw', '1') } catch {}
  return 'confirm'
}

// Myndrænt yfirlit á forsíðunni: hvað appið gerir. 28.12.2026: kvittunin fremst (aðalerindið og það sem fyrirsögnin lofar), listinn á eftir.
const SHOTS = [
  { src: '/postur/kvittun.png', title: 'Taktu mynd af kvittuninni', text: 'Appið les vörurnar og sýnir hvert peningarnir fara' },
  { src: '/postur/abyrgd.png', title: 'Kvittanir og ábyrgðir', text: 'Áminning áður en skilafrestur rennur út' },
  { src: '/postur/listi.png', title: 'Einn listi fyrir heimilið', text: 'Allir sjá hann og haka við í búðinni' },
  { src: '/postur/rodd.png', title: 'Segðu hvað vantar', text: 'Listinn verður til sjálfur' },
  { src: '/postur/uppskrift.png', title: 'Uppskrift beint á listann', text: 'Hráefnin með einum smelli' },
]

export default function Auth() {
  // Nýir gestir (t.d. úr auglýsingu) sjá nýskráningu fyrst; tæki sem hefur áður skráð sig inn sér innskráningu.
  const [mode, setMode] = useState(() => { try { return localStorage.getItem('tossa.known') ? 'signin' : 'signup' } catch { return 'signup' } }) // 'signin' | 'signup' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [offers, setOffers] = useState(false) // tilboðspóstur — aldrei sjálfgefið á

  useEffect(() => startLandingTracking(), [])
  // Boð sem bíður: sýna hver bauð og á hvaða lista, og bjóða að opna hann strax án skráningar
  const [invite, setInvite] = useState(null)
  useEffect(() => {
    const t = pendingInvite()
    if (!t || !supabase) return
    supabase.rpc('invite_preview', { p_token: t }).then(({ data }) => { if (data) setInvite(data) }, () => {})
  }, [])

  // Prófa án skráningar: nafnlaus Supabase-notandi. Getur vistað aðganginn síðar (SaveAccount) og heldur öllu.
  const tryGuest = async () => {
    setError(''); setInfo(''); setBusy(true)
    landingEvent('click_guest')
    // Sami prufuaðgangur og áður ef hann er til (listar og kvittanir gestsins haldast)
    const gt = guestTokens()
    if (gt) {
      const { error: e1 } = await supabase.auth.setSession(gt)
      try { localStorage.removeItem('tossa.guestSession'); localStorage.removeItem('tossa.noAuto') } catch {}
      if (!e1) { setBusy(false); landingEvent('guest_restored'); return }
    }
    const { error } = await supabase.auth.signInAnonymously({ options: { data: { guest: true } } })
    setBusy(false)
    landingEvent(error ? 'guest_err' : 'guest_ok')
    if (error) setError('Ekki tókst að opna án skráningar núna. Skráðu þig með netfangi hér fyrir ofan — það tekur hálfa mínútu.')
    // App.jsx tekur við um leið og session kemur (onAuthStateChange)
  }

  // Google: aðeins í venjulegum vafra (Google bannar innskráningu inni í Facebook/Instagram-vafranum).
  const showGoogle = !isInAppBrowser()
  const google = async () => {
    setError(''); setInfo(''); setBusy(true)
    landingEvent('click_google')
    try { localStorage.setItem('tossa.known', '1') } catch {}
    // Nýskráning gests með Google: Google tengt við prufuaðganginn svo allt fylgir (eins og „Vista með Google“)
    const gt = mode === 'signup' ? guestTokens() : null
    if (gt) {
      const { data: sd, error: se } = await supabase.auth.setSession(gt)
      if (!se && sd && sd.user && sd.user.is_anonymous) {
        try { localStorage.removeItem('tossa.guestSession'); localStorage.removeItem('tossa.noAuto') } catch {}
        const { error: le } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: window.location.origin + '/' } })
        if (!le) return
        // tenging ekki í boði: aftur á innskráningarsíðuna og venjuleg Google-innskráning
        try { localStorage.setItem('tossa.guestSession', JSON.stringify(gt)); localStorage.setItem('tossa.noAuto', '1') } catch {}
        await supabase.auth.signOut({ scope: 'local' })
      }
    }
    await prepareFromSavedGuest(guestTokens()) // gestagögn fylgja ef Google-aðgangurinn er þegar til
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + '/' } })
    if (error) {
      setBusy(false); landingEvent('google_err')
      setError(/not enabled|unsupported provider/i.test(error.message || '') ? 'Innskráning með Google er ekki komin í gagnið enn — notaðu netfang eða prófaðu án skráningar.' : (error.message || 'Ekki tókst að opna Google.'))
    }
    // annars fer vafrinn til Google og kemur til baka innskráður
  }

  const forgot = async () => {
    setError(''); setInfo('')
    if (!email.includes('@')) { setError('Sláðu inn netfangið þitt.'); return }
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/?reset' })
    setBusy(false)
    if (error) { setError(ICELANDIC_ERROR(error.message)); return }
    setInfo('Við sendum þér hlekk á ' + email.trim() + '. Opnaðu hann til að velja nýtt lykilorð — athugaðu ruslpóstinn ef hann skilar sér ekki.')
  }

  const submit = async () => {
    if (mode === 'forgot') return forgot()
    setError(''); setInfo('')
    if (mode === 'signup') landingEvent('click_signup')
    if (!email || !password) { setError('Sláðu inn netfang og lykilorð.'); return }
    setBusy(true)
    // Gestur sem fór hingað úr appinu: nýskráning gerir prufuaðganginn að skráðum aðgangi (kvittanir, listar og
    // bókhald fylgja). Tekst það ekki (t.d. prufuaðgangur útrunninn) er stofnaður nýr aðgangur eins og áður.
    if (mode === 'signup' && guestTokens()) {
      const r = await convertGuest(email.trim().toLowerCase(), password, offers)
      if (r === 'ok') { setBusy(false); landingEvent('signup_ok'); landingEvent('signup_from_guest'); return }
      if (r === 'confirm') { setBusy(false); landingEvent('signup_ok'); setInfo('Við sendum staðfestingarhlekk á ' + email.trim() + '. Opnaðu hann í þessum síma — allt sem þú gerðir sem gestur fylgir með.'); return }
      if (r && r !== 'fallback') { setBusy(false); setError(r); return }
    }
    if (mode === 'signin') await prepareFromSavedGuest(guestTokens()) // gestagögn fylgja inn á eldri aðganginn
    const { data, error } = mode === 'signup'
      ? await supabase.auth.signUp({ email, password, options: { data: { offers_opt_in: !!offers } } })
      : await supabase.auth.signInWithPassword({ email, password })
    if (!error && mode === 'signin') { try { localStorage.removeItem('tossa.guestSession') } catch {} }
    setBusy(false)
    if (error) { if (mode === 'signup') landingEvent('signup_err'); setError(ICELANDIC_ERROR(error.message)); return }
    if (mode === 'signup') landingEvent('signup_ok')
    try { localStorage.setItem('tossa.known', '1') } catch {}
    if (mode === 'signup' && !data.session) {
      // Tölvupóststaðfesting er enn á — láta notanda vita
      setInfo('Reikningur stofnaður. Opnaðu staðfestingarhlekkinn sem við sendum á ' + email + ' og skráðu þig svo inn.')
      setMode('signin')
    }
    // Ef session kemur, sér App.jsx um að hleypa þér inn (onAuthStateChange)
  }

  return (
    <div className="landing">
      <div className="hero">
        <img className="hero-logo" src="/logo.svg" alt="Tossalisti" width="76" height="76" />
        <h1>Tossa<span style={{ color: '#f5a623' }}>listi</span></h1>
        <p className="tagline">Heimilisbókhald sem sér um sig sjálft.</p>
        <p className="lead">Skannaðu kvittunina og sjáðu hvert peningarnir fara. Innkaupalisti sem öll fjölskyldan deilir. Íslenskt og alveg ókeypis.</p>
      </div>

      {invite && (
        <div className="invite-card">
          <b>{invite.by ? invite.by + ' bauð þér' : 'Þér var boðið'} á listann „{invite.list}“</b>
          <span>{invite.open_items > 0 ? invite.open_items + (invite.open_items === 1 ? ' vara bíður' : ' vörur bíða') + ' á listanum. ' : ''}Þú getur opnað hann strax, eða skráð þig inn hér fyrir neðan ef þú átt aðgang.</span>
          <button className="try-btn" onClick={tryGuest} disabled={busy}>{busy ? '…' : 'Opna listann — án skráningar'}</button>
          <p className="signin-help guest-help">Með því að halda áfram samþykkir þú <a href="/personuvernd.html" target="_blank" rel="noopener">persónuverndarstefnuna</a>.</p>
        </div>
      )}

      {mode === 'signup' && !invite && (
        <div className="try-now">
          <button className="try-btn" onClick={tryGuest} disabled={busy}>{busy ? '…' : (guestTokens() ? 'Halda áfram sem gestur' : 'Prófa strax — án skráningar')}</button>
          <p className="signin-help guest-help">Ókeypis. Þú getur vistað aðganginn hvenær sem er. Með því að halda áfram samþykkir þú <a href="/personuvernd.html" target="_blank" rel="noopener">persónuverndarstefnuna</a>.</p>
        </div>
      )}

      <p className="features-head shots-head">Svona virkar Tossalisti</p>
      <div className="shots" aria-label="Svona virkar Tossalisti">
        {SHOTS.map((sh, i) => (
          <figure className="shot" key={i}>
            <img src={sh.src} alt={sh.title} width="600" height="900" loading={i < 2 ? 'eager' : 'lazy'} />
            <figcaption><b>{sh.title}</b><span>{sh.text}</span></figcaption>
          </figure>
        ))}
      </div>
      <p className="shots-hint">Strjúktu til hliðar →</p>

      <div className="signin-card">
        <p className="signin-title">{mode === 'signup' ? 'Stofna aðgang' : mode === 'forgot' ? 'Gleymt lykilorð' : 'Skráðu þig inn'}</p>
        {mode === 'signup' && (
          <>
            {showGoogle && <GoogleButton onClick={google} disabled={busy} />}
            <div className="signin-or"><span>eða skráðu þig með netfangi</span></div>
          </>
        )}
        {mode === 'signin' && showGoogle && (
          <>
            <GoogleButton onClick={google} disabled={busy} />
            <div className="signin-or"><span>eða með netfangi</span></div>
          </>
        )}
        {mode === 'forgot' && <p className="signin-help">Sláðu inn netfangið þitt og við sendum þér hlekk til að velja nýtt lykilorð.</p>}
        <input
          value={email}
          onChange={e => setEmail(e.target.value)}
          onFocus={() => landingEvent('focus_email')}
          onKeyDown={e => mode === 'forgot' && e.key === 'Enter' && submit()}
          placeholder="netfang@daemi.is"
          type="email"
          autoComplete="email"
        />
        {mode !== 'forgot' && <input
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          placeholder={mode === 'signup' ? 'Veldu lykilorð (minnst 6 stafir)' : 'Lykilorð'}
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        />}
        {mode === 'signup' && (
          <label className="signin-optin">
            <input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} />
            <span>Já, sendið mér tölvupóst þegar nýjar herferðir og tilboð byrja (í mesta lagi einu sinni í viku)</span>
          </label>
        )}
        <button className={mode === 'signup' ? 'guest-btn' : undefined} onClick={submit} disabled={busy}>
          {busy ? '…' : (mode === 'signup' ? 'Stofna aðgang' : mode === 'forgot' ? 'Senda hlekk' : 'Skrá inn')}
        </button>
        {error && <p className="signin-error">{error}</p>}
        {info && <p className="signin-info">{info}</p>}
        {mode === 'signin' && (
          <p className="signin-note">
            <button className="link-btn" onClick={() => { setMode('forgot'); setError(''); setInfo('') }}>Gleymt lykilorð?</button>
          </p>
        )}
        <p className="signin-note">
          {mode === 'signin' ? 'Ekki með reikning? ' : 'Ertu með reikning? '}
          <button className="link-btn" onClick={() => { if (mode !== 'signin') landingEvent('click_signin'); setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setInfo('') }}>
            {mode === 'signin' ? 'Nýskráning' : 'Skrá inn'}
          </button>
        </p>
      </div>

      <p className="features-head">Það sem þú færð</p>
      <div className="features">
        {FEATURES.map((f, i) => (
          <div className="feature" key={i}>
            <div className="feature-ico"><f.Icon size={22} stroke={1.75} /></div>
            <div>
              <div className="feature-title">{f.title}</div>
              <div className="feature-text">{f.text}</div>
            </div>
          </div>
        ))}
      </div>

      <p className="landing-foot">Ókeypis · engar kortaupplýsingar · íslenskt · virkar í síma og vafra</p>
      <details className="why-free"><summary>Af hverju er þetta ókeypis?</summary><p>Tossalisti er og verður ókeypis fyrir notendur. Reksturinn er fjármagnaður með samstarfi við vörumerki, sem bjóða umbun og tilboð í gegnum Gríptu og geta birst sem merktar tillögur á innkaupalistanum. Við seljum ekki gögnin þín. Vörumerki fá aðeins samanteknar tölur, aldrei upplýsingar um einstaka notendur eða heimili.</p></details>
      <p className="landing-legal">Tossalisti er rekinn af Wonder ehf., kt. 471119-1560 · <a href="/personuvernd.html" target="_blank" rel="noopener">Persónuvernd</a></p>
    </div>
  )
}
