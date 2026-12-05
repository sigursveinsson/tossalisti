import React, { useEffect, useRef, useState } from 'react'
import { IconScan, IconCheck, IconCamera, IconPhoto } from '@tabler/icons-react'
import { pageContext, visitorId, isBot } from '../lib/attribution.js'
import { supabase } from '../lib/supabaseClient.js'
import { landingEvent, startLandingTracking, isInAppBrowser, inAppPlatform } from '../lib/landing.js'
import CameraCapture from './CameraCapture.jsx'
import GoogleButton from './GoogleButton.jsx'
import { DEMO_IMG, DEMO_TOTAL } from '../data/demoReceipt.js'

// /kvittun — lendingarsíða fyrir auglýsingar. REGLA: aldrei krafist skráningar. Skjáir:
//  1) Mynd af kvittun: „Skanna mína kvittun“ (beint í skannann sem gestur) eða „Sjá dæmi fyrst“
//  2) Biðgluggi í 1 sek („Les kvittunina…“)
//  3) Dæmið: mánuður af kvittunum, svo „Skanna mína kvittun“, „Minntu mig á“ (bara netfang) og valfrjáls skráning
// Ekkert vistast og enginn gagnagrunnur fyrr en notandinn skráir sig. Tölurnar eru sýnidæmi.
const kr = (n) => Math.round(n).toLocaleString('is-IS').replace(/,/g, '.') + ' kr'
const ERR = (m) => {
  const s = String(m || '').toLowerCase()
  if (s.includes('already') || s.includes('registered') || s.includes('exists')) return 'already'
  if (s.includes('password')) return 'Lykilorð þarf að vera a.m.k. 6 stafir.'
  if (s.includes('email')) return 'Athugaðu netfangið.'
  return m || 'Eitthvað fór úrskeiðis. Reyndu aftur.'
}
// Appið opnar skannann strax eftir skráningu (App.jsx les merkið einu sinni)
const goApp = (scan) => {
  try { if (scan) localStorage.setItem('tossa.openScan', '1'); localStorage.setItem('tossa.welcomed', '1') } catch {}
  window.location.href = '/'
}

// Sýnimánuður: fjögurra manna heimili, nóvember. Hver kvittun: [verslun, [dagur, upphæð], …]
const VISITS = [
  ['Bónus', [[2, 6121], [5, 8450], [8, 11230], [11, 7980], [14, 9340], [17, 6890], [21, 10450], [24, 8120], [28, 9819]]],
  ['Krónan', [[3, 5420], [9, 8910], [13, 6230], [19, 9870], [23, 7340], [27, 8430]]],
  ['Costco', [[15, 31900]]],
  ['Orkan', [[6, 7400], [20, 7400]]],
  ['Hagkaup', [[12, 5900], [26, 6400]]],
  ['Lyfja', [[7, 3900], [22, 5900]]],
  ["Domino's", [[10, 4800], [25, 4800]]],
  ['Vínbúðin', [[27, 8400]]],
]
const DAYS = Array.from({ length: 30 }, () => 0)
for (const [, vs] of VISITS) for (const [d, a] of vs) DAYS[d - 1] += a
const DAY_MAX = Math.max(...DAYS)
const STORES = VISITS.map(([name, vs]) => ({ name, n: vs.length, total: vs.reduce((a, [, x]) => a + x, 0) })).sort((a, b) => b.total - a.total)
const MONTH_TOTAL = STORES.reduce((a, s) => a + s.total, 0)
const RECEIPTS = STORES.reduce((a, s) => a + s.n, 0)

// /jol — jólaútgáfa (desember–janúar): prufukvittun með jólagjöfum, niðurstaðan sýnir ábyrgð og skilafrest
// í stað mánaðarbókhalds. Verslunin er tilbúin („dæmi“), ekki raunveruleg keðja.
const JOL_STORE = 'Raftækja- og gjafabúðin'
const JOL_DATE = '18.12.2026'
const JOL_ITEMS = [
  // [heiti, verð, ábyrgð (ár) eða 0, skila fyrir]
  ['Þráðlaus heyrnartól', 34990, 2, '15.1.2027'],
  ['Kaffivél m. flóara', 59990, 2, '15.1.2027'],
  ['LEGO kubbasett', 12990, 0, '15.1.2027'],
  ['Ullarpeysa, M', 14990, 0, '15.1.2027'],
]
const JOL_TOTAL = JOL_ITEMS.reduce((a, [, p]) => a + p, 0)
function JolReceipt() {
  return (
    <div className="lp-jolrc" aria-label="Prufukvittun með jólagjöfum">
      <b className="lp-jolrc-store">{JOL_STORE}</b>
      <small>Smáralind · {JOL_DATE} · kl. 16:42</small>
      <div className="lp-jolrc-lines">
        {JOL_ITEMS.map(([n, p]) => <div key={n}><span>{n}</span><span>{kr(p)}</span></div>)}
      </div>
      <div className="lp-jolrc-tot"><span>Samtals</span><span>{kr(JOL_TOTAL)}</span></div>
      <small>Skilafrestur á jólagjöfum til 15. janúar. Geymið kvittunina.</small>
    </div>
  )
}

export default function ScanLanding({ onEnterApp, variant }) {
  const jol = variant === 'jol'
  const [phase, setPhase] = useState('start') // start | reading | result
  // „Skanna mína kvittun“ opnar myndavélina BEINT héðan (innan smellsins — símar opna ekki myndavél án smells).
  // Myndin fer með inn í appið án endurhleðslu og er lesin strax. Áður: síðuskipti → skanni → annar hnappur.
  const camRef = useRef(null)
  const gotFile = useRef(false)
  // Flæði eftir tæki: í Facebook-/Instagram-vafranum á iPhone drepur síminn stundum síðuna þegar myndavél símans
  // opnast (annað forrit) og myndin týnist. Þar notum við innbyggðu myndavélina, sem birtist inni á síðunni.
  // Aðrir (Android, Safari, Chrome) fá myndavél símans: betri myndgæði og engin leyfisbeiðni.
  // 2.12: SLÖKKT. Innbyggða myndavélin þarf myndavélarleyfi sem Facebook-vafrinn hafnar oft (lp_live_denied 2 af 3
  // 1.–2.12.). Nú fá allir myndavél símans („Taka mynd“) eða myndasafnið („Velja úr safni“): ekkert leyfi á síðunni.
  const liveFirst = false
  const [live, setLive] = useState(false)
  // Myndavélin brást í Facebook-/Instagram-vafranum (leyfi hafnað eða engin mynd skilaði sér): þá bjóðum við
  // leið út í Chrome/Safari á SÖMU síðu (/kvittun), þar sem myndavélin virkar. Aðeins eftir að gesturinn reyndi sjálfur.
  const iaPlat = inAppPlatform() // 'android' | 'ios' | null
  const [camFail, setCamFail] = useState(false)
  const [escCopied, setEscCopied] = useState(false)
  const escUrl = () => {
    const u = new URL(window.location.href)
    u.pathname = '/kvittun'; u.hash = ''
    u.searchParams.delete('fbclid'); u.searchParams.set('esc', '1')
    return u
  }
  const escChrome = () => {
    landingEvent('lp_esc_click', { once: false })
    const u = escUrl()
    window.location.href = 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u.toString().replace('esc=1', 'esc=fail')) + ';end'
  }
  const escCopy = async () => {
    landingEvent('lp_esc_copy', { once: false })
    const url = escUrl().toString()
    try { await navigator.clipboard.writeText(url); setEscCopied(true) } catch { window.prompt('Afritaðu hlekkinn og opnaðu hann í Safari:', url) }
  }
  // „Sendu mér hlekk“: tölvupóstur með hlekk sem opnar skannann (í venjulegum vafra, þar sem myndavélin virkar).
  // Notar sömu áminningatöflu (scan_reminders) með tímanum 'nu': netþjónninn sendir strax.
  const [lmEmail, setLmEmail] = useState('')
  const [lmState, setLmState] = useState('') // '' | busy | ok | err | bad
  const sendLink = async () => {
    const em = lmEmail.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) { setLmState('bad'); return }
    setLmState('busy'); landingEvent('lp_link_click', { once: false })
    let source = null
    try { source = pageContext().source || null } catch {}
    const { error } = await supabase.rpc('request_scan_reminder', { p_email: em, p_when: 'nu', p_visitor: visitorId(), p_source: source })
    if (error) { landingEvent('lp_link_err', { once: false }); setLmState('err'); return }
    landingEvent('lp_link_ok'); setLmState('ok')
  }
  const linkBox = (
    <div className="lp-linkmail">
      {lmState === 'ok' ? (
        <p className="lp-info">Hlekkurinn er á leiðinni á {lmEmail.trim()}. Opnaðu hann í símanum þegar kvittunin er við höndina.</p>
      ) : (<>
        <span>Viltu klára seinna? Við sendum þér hlekk í tölvupósti. Bara netfang, ekkert lykilorð.</span>
        <div className="lp-linkmail-row">
          <input value={lmEmail} onChange={e => { setLmEmail(e.target.value); if (lmState === 'bad' || lmState === 'err') setLmState('') }} onFocus={() => landingEvent('lp_link_focus')} onKeyDown={e => e.key === 'Enter' && sendLink()} placeholder="netfang@daemi.is" type="email" autoComplete="email" inputMode="email" />
          <button className="lp-btn lp-btn-2" onClick={sendLink} disabled={lmState === 'busy'}>{lmState === 'busy' ? '…' : 'Senda'}</button>
        </div>
        {lmState === 'bad' && <p className="lp-err">Athugaðu netfangið.</p>}
        {lmState === 'err' && <p className="lp-err">Tókst ekki. Reyndu aftur eftir smástund.</p>}
      </>)}
    </div>
  )
  const failBox = camFail && iaPlat ? (
    <div className="lp-camfail" role="status">
      <b>Myndavélin opnaðist ekki í Facebook-vafranum</b>
      <span>Áttu mynd af kvittun í símanum? Veldu hana úr myndasafninu.</span>
      <button className="lp-btn lp-btn-2" onClick={() => openGallery('lp_camfail_gal')}><IconPhoto size={20} stroke={2} /> Velja úr safni</button>
      {iaPlat === 'android' ? (<>
        <span>Eða opnaðu síðuna í Chrome. Þar virkar myndavélin.</span>
        <button className="lp-btn" onClick={escChrome}>Opna í Chrome</button>
      </>) : (<>
        <span>Eða ýttu á ••• efst í horninu og veldu „Opna í ytri vafra“. Líka hægt að afrita hlekkinn og líma hann í Safari.</span>
        <button className="lp-btn lp-btn-2" onClick={escCopy}>{escCopied ? 'Hlekkur afritaður' : 'Afrita hlekk'}</button>
      </>)}
      {phase !== 'result' && linkBox /* á niðurstöðusíðunni er sami valkostur („Núna“) í áminningarreitnum fyrir neðan */}
      <button className="lp-later" onClick={() => { landingEvent('lp_camfail_retry', { once: false }); openSystemCam() }}>Reyna aftur með myndavél símans</button>
    </div>
  ) : null
  const enterWithFile = (f, ev) => {
    gotFile.current = true
    landingEvent(ev)
    try { localStorage.removeItem('tossa.lpCam'); localStorage.setItem('tossa.welcomed', '1') } catch {}
    window.__tossaScanFile = f
    onEnterApp()
  }
  // 5.12.2026: „Prófa appið strax“ á báðum skjám lendingarsíðunnar (Sverrir: engin áberandi leið beint inn í appið,
  // þeir sem vildu prófa héldu að þeir þyrftu að skrá sig). Fer inn sem gestur (nafnlaus aðgangur, App.jsx →
  // shouldAutoGuest les window.__tossaGuest) og lendir á velkomuskjá gesta. Engin endurhleðsla: virkar líka í Facebook-vafranum.
  const enterGuest = () => {
    landingEvent('lp_go'); landingEvent('lp_go_' + phase)
    window.__tossaGuest = true
    if (onEnterApp) onEnterApp(); else goApp(false)
  }
  // 5.12 (Sverrir): flæðið óbreytt, aðeins gulur takki sem fer beint inn í appið (ekki föst stika sem hylur hnappana)
  const goBtn = (
    <div className="lp-go">
      <button className="lp-go-btn" onClick={enterGuest}>Prófa appið strax <small>án skráningar</small></button>
    </div>
  )
  const startCam = (ev) => {
    landingEvent(ev)
    if (liveFirst && onEnterApp) { landingEvent('lp_live_open', { once: false }); setLive(true); return }
    openSystemCam()
  }
  const openSystemCam = () => {
    const el = camRef.current
    if (!el || !onEnterApp) { goApp(true); return } // varaleið: gamla flæðið
    landingEvent('lp_cam_open', { once: false })
    gotFile.current = false
    try { localStorage.setItem('tossa.lpCam', String(Date.now())) } catch {}
    // Kom gesturinn til baka úr myndavélinni án myndar? (hætti við / leyfi hafnað)
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', onVis)
      setTimeout(() => { if (!gotFile.current) { landingEvent('lp_cam_nofile', { once: false }); setCamFail(true); try { localStorage.removeItem('tossa.lpCam') } catch {} } }, 2500)
    }
    document.addEventListener('visibilitychange', onVis)
    try { el.click() } catch { goApp(true) }
  }
  const onCamFile = (e) => {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    try { localStorage.removeItem('tossa.lpCam') } catch {}
    if (!f) { landingEvent('lp_cam_nofile', { once: false }); setCamFail(true); return }
    enterWithFile(f, 'lp_cam_photo')
  }
  // „Velja úr safni“: skráarval ÁN capture. Þarf ekkert myndavélarleyfi á síðunni. Í Facebook-vafranum á Android
  // brást „Taka mynd“ hjá 4 af 5 (1.–2.12., lp_cam_nofile); myndasafnið opnast þar án leyfis. Á iPhone býður
  // valglugginn líka upp á að taka mynd.
  const galRef = useRef(null)
  const openGallery = (ev) => {
    if (ev) landingEvent(ev, { once: false })
    const el = galRef.current
    if (!el || !onEnterApp) { goApp(true); return }
    landingEvent('lp_gal_open', { once: false })
    gotFile.current = false
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', onVis)
      setTimeout(() => { if (!gotFile.current) landingEvent('lp_gal_nofile', { once: false }) }, 2500)
    }
    document.addEventListener('visibilitychange', onVis)
    try { el.click() } catch { goApp(true) }
  }
  const onGalFile = (e) => {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!f) { landingEvent('lp_gal_nofile', { once: false }); return }
    enterWithFile(f, 'lp_gal_photo')
  }
  // Tveir hnappar fyrir eigin kvittun. Atburðaheitin á „Taka mynd“ eru óbreytt (lp_try_guest_start / lp_try_guest)
  // svo hægt sé að bera saman fyrir og eftir; „Velja úr safni“ = lp_pick_start / lp_pick.
  const ownBtns = (where) => (
    <div className={'lp-own' + (where === 'start' ? ' lp-own-sm' : '')}>
      <button className={where === 'start' ? 'lp-btn lp-btn-2' : 'lp-btn'} onClick={() => startCam(where === 'start' ? 'lp_try_guest_start' : 'lp_try_guest')} disabled={phase === 'reading'}><IconCamera size={20} stroke={2} /> Taka mynd</button>
      <button className="lp-btn lp-btn-2" onClick={() => openGallery(where === 'start' ? 'lp_pick_start' : 'lp_pick')} disabled={phase === 'reading'}><IconPhoto size={20} stroke={2} /> Velja úr safni</button>
    </div>
  )
  // Innbyggða myndavélin (iPhone í Facebook-/Instagram-vafranum). „Nota myndavélarforritið“ og höfnun leyfis
  // leiða í myndavél símans, svo enginn lendir í blindgötu.
  const liveCam = live ? (
    <CameraCapture
      onCapture={(f) => { setLive(false); enterWithFile(f, 'lp_live_photo') }}
      onPickFile={() => { setLive(false); landingEvent('lp_live_to_system', { once: false }); openSystemCam() }} // beint í smellinum: símar opna ekki myndavél án smells
      onClose={() => { setLive(false); landingEvent('lp_live_close', { once: false }) }}
      onState={(s) => { landingEvent('lp_live_' + s); if (s !== 'ready') { setLive(false); setCamFail(true) } }} // höfnun: ekki skilja gestinn eftir á villuskjá
    />
  ) : null
  // Síminn (eða Facebook-vafrinn) drap síðuna á meðan myndavélin var opin: merkið stendur eftir við endurhleðslu.
  // Þá förum við beint í skanna appsins með innbyggðu myndavélinni, sem lokar ekki síðunni.
  useEffect(() => {
    try {
      const t = Number(localStorage.getItem('tossa.lpCam') || 0)
      if (!t) return
      localStorage.removeItem('tossa.lpCam')
      if (Date.now() - t < 10 * 60 * 1000) { landingEvent('lp_cam_reload'); localStorage.setItem('korfan.camMode', 'live'); goApp(true) }
    } catch {}
  }, [])
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [offers, setOffers] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    landingEvent('lp_view')
    if (jol) landingEvent('lp_jol_view') // jólagestir aðgreindir í tölfræðinni (sami gestur → sömu lp_* atburðir)
    try {
      const ua = navigator.userAgent || '', ia = inAppPlatform()
      landingEvent('lp_plat_' + (ia ? ia + '_inapp' : /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : 'desktop'))
      // Kom úr Facebook-vafranum um „Opna í Chrome“ / afritaðan hlekk: skrá og hreinsa merkið úr slóðinni
      const p = new URLSearchParams(window.location.search), v = p.get('esc')
      if (v) {
        landingEvent(v === '1' && !ia ? 'lp_escaped' : 'lp_esc_fail')
        p.delete('esc'); const q = p.toString()
        window.history.replaceState(window.history.state, '', window.location.pathname + (q ? '?' + q : '') + window.location.hash)
      }
    } catch {}
    return startLandingTracking()
  }, [])
  // Síðuflettingar (gestir á dag í stjórnborðinu): áður taldist aðeins sá sem opnaði appið, svo gestir sem sáu
  // bara lendingarsíðuna vantaði í grafið frá 23.11.
  useEffect(() => {
    try {
      if (isBot() || localStorage.getItem('tossa.noTrack')) return
      const c = pageContext()
      supabase.from('pageviews').insert({ path: c.path || '/kvittun', source: c.source || null, utm_campaign: c.utm_campaign || null, utm_content: c.utm_content || null, referrer: c.referrer || null, visitor: c.visitor || null }).then(() => {}, () => {})
    } catch {}
  }, [])
  useEffect(() => {
    document.title = jol ? 'Jólakvittanirnar á einum stað | Tossalisti' : 'Skannaðu kvittun | Tossalisti'
    // Auglýsingasíða: ekki í leitarvélum (efnissíðurnar sjá um það)
    try { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m) } catch {}
  }, [])

  const scan = () => {
    landingEvent('lp_scan')
    setPhase('reading')
    setTimeout(() => { setPhase('result'); landingEvent('lp_result'); try { window.scrollTo(0, 0) } catch {} }, 1000)
  }

  const signup = async () => {
    setErr(''); setInfo('')
    const em = email.trim().toLowerCase()
    if (!em.includes('@')) { setErr('Sláðu inn netfang.'); return }
    if (pw.length < 6) { setErr('Lykilorð þarf að vera a.m.k. 6 stafir.'); return }
    setBusy(true); landingEvent('lp_signup_click')
    try { localStorage.setItem('tossa.known', '1') } catch {}
    const { data, error } = await supabase.auth.signUp({ email: em, password: pw, options: { data: { offers_opt_in: !!offers, via: 'lp_kvittun' } } })
    setBusy(false)
    if (error) { landingEvent('lp_signup_err'); setErr(ERR(error.message)); return }
    landingEvent('signup_ok'); landingEvent('lp_signup_ok')
    if (data && data.session) { goApp(true); return }
    setInfo('Aðgangurinn er stofnaður. Við sendum staðfestingarhlekk á ' + em + ' — opnaðu hann og þú ert komin(n) inn.')
  }

  // „Minntu mig á“: aðeins netfang og tími — ein áminning (netþjónninn reiknar tímann)
  const [remEmail, setRemEmail] = useState('')
  const [when, setWhen] = useState('kvold')
  const [remBusy, setRemBusy] = useState(false)
  const [remErr, setRemErr] = useState('')
  const [remindAt, setRemindAt] = useState('')
  const [showSignup, setShowSignup] = useState(false)
  const remind = async () => {
    setRemErr('')
    const em = remEmail.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) { setRemErr('Athugaðu netfangið.'); return }
    setRemBusy(true); landingEvent('lp_remind_click')
    let source = null
    try { source = pageContext().source || null } catch {}
    const { data, error } = await supabase.rpc('request_scan_reminder', { p_email: em, p_when: when, p_visitor: visitorId(), p_source: source })
    setRemBusy(false)
    if (error) { landingEvent('lp_remind_err'); setRemErr('Tókst ekki. Reyndu aftur.'); return }
    landingEvent('lp_remind_ok')
    if (when === 'nu') { landingEvent('lp_remind_nu'); setRemindAt('nu'); return }
    try {
      const d = new Date(data)
      const day = d.toDateString() === new Date().toDateString() ? 'í dag' : d.toLocaleDateString('is-IS', { weekday: 'long', day: 'numeric', month: 'long' })
      setRemindAt(day + ' kl. ' + d.toLocaleTimeString('is-IS', { hour: '2-digit', minute: '2-digit', timeZone: 'Atlantic/Reykjavik' }))
    } catch { setRemindAt('á tímanum sem þú valdir') }
  }

  const inApp = isInAppBrowser()
  const google = async () => {
    setErr(''); setBusy(true); landingEvent('lp_google')
    try { localStorage.setItem('tossa.known', '1'); localStorage.setItem('tossa.openScan', '1'); localStorage.setItem('tossa.welcomed', '1') } catch {}
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + '/' } })
    if (error) {
      setBusy(false); landingEvent('lp_google_err')
      try { localStorage.removeItem('tossa.openScan') } catch {}
      setErr('Ekki tókst að opna Google. Notaðu netfang hér fyrir neðan.')
    }
    // annars fer vafrinn til Google og kemur til baka innskráður → appið opnar skannann
  }

  // 1) Mynd af kvittun + hnappur  ·  2) biðgluggi
  if (phase !== 'result') return (
    <div className="lp lp-start">
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onCamFile} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={onGalFile} />
      {/* 3.12.2026: fyrirsögn („Hvert fóru peningarnir?“) + minni kvittunarmynd FJARLÆGÐ. Eftir að hún kom inn (2.12. kl. 9)
          helmingaðist þátttaka: prufukvittun 13% → 7%, eigin kvittun 7% → 2% gesta. Stór kvittun + einn hnappur virkar betur. */}
      {jol ? <JolReceipt /> : <div className="lp-receipt">
        <img src={DEMO_IMG} alt="Kvittun úr Bónus" />
      </div>}
      {/* 1.12: blái hnappurinn skannar PRUFUKVITTUNINA (virkar alltaf, líka í Facebook-vafranum). Eigin kvittun er
          aukaleið hér og aðalhnappur á niðurstöðusíðunni. Áður opnaði blái hnappurinn myndavélina og enginn komst í gegn. */}
      <button className="lp-btn" onClick={scan} disabled={phase === 'reading'}><IconScan size={22} stroke={2} /> Skanna kvittunina</button>
      <p className="lp-start-note">Prufukvittun · ókeypis · engin skráning</p>
      <p className="lp-own-h">Ertu með kvittun við höndina? Skannaðu þína:</p>
      {ownBtns('start')}
      {goBtn}
      {failBox}
      {liveCam}
      {phase === 'reading' && (
        <div className="lp-wait" role="status">
          <div className="lp-wait-box"><span className="lp-spin" /> Les kvittunina…</div>
        </div>
      )}
    </div>
  )

  // 3) Niðurstaðan: mánuðurinn í grafi + skráning
  return (
    <div className="lp lp-res">
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onCamFile} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={onGalFile} />
      {liveCam}
      {jol ? <>
        <div className="lp-done"><span className="lp-ok"><IconCheck size={18} stroke={2.6} /></span> Kvittun lesin: {JOL_ITEMS.length} gjafir · {kr(JOL_TOTAL)}</div>
        <h1 className="lp-h1">Kvittunin er geymd. Fresturinn líka.</h1>
        <p className="lp-sub">Þú þarft ekki að leita að kvittuninni í janúar. Appið man skilafrestinn og ábyrgðina og minnir þig á áður en fresturinn rennur út.</p>
        <div className="lp-chart-card lp-jolres">
          {JOL_ITEMS.map(([n, p, w, ret]) => (
            <div className="lp-jolres-row" key={n}>
              <span className="lp-store-n"><b>{n}</b><small>{kr(p)}</small></span>
              <span className="lp-jolres-tags">
                <em className="ret">Skila fyrir {ret}</em>
                {w > 0 && <em className="war">Ábyrgð til 18.12.{2026 + w}</em>}
              </span>
            </div>
          ))}
          <p className="lp-note">Sýnidæmi. Kvittanir úr netverslun geturðu líka áframsent á þitt eigið kvittananetfang.</p>
        </div>
      </> : <>
      <div className="lp-done"><span className="lp-ok"><IconCheck size={18} stroke={2.6} /></span> Kvittun lesin: Bónus · {kr(DEMO_TOTAL)} · 11 vörur flokkaðar</div>

      <h1 className="lp-h1">Svona lítur mánuðurinn út</h1>
      <p className="lp-sub">Eftir mánuð af kvittunum sérðu nákvæmlega hvert peningarnir fóru.</p>

      <div className="lp-chart-card">
        <div className="lp-chart-top">
          <div><small>Nóvember · {RECEIPTS} kvittanir</small><b>{kr(MONTH_TOTAL)}</b></div>
        </div>
        <div className="lp-days" aria-label="Útgjöld eftir dögum mánaðarins">
          {DAYS.map((v, i) => (
            <div className="lp-day" key={i} title={(i + 1) + '. nóv: ' + kr(v)}>
              {v === DAY_MAX && <span className="lp-day-top">{Math.round(v / 1000)} þ.</span>}
              <i style={{ height: v ? Math.max(3, Math.round(v / DAY_MAX * 100)) + '%' : '2px', animationDelay: (i * 0.015) + 's' }} className={v ? '' : 'zero'} />
            </div>
          ))}
        </div>
        <div className="lp-days-x"><span>1. nóv</span><span>15.</span><span>30.</span></div>
        <div className="lp-stores">
          {STORES.map(s => (
            <div className="lp-store" key={s.name}>
              <span className="lp-store-n"><b>{s.name}</b><small>{s.n} {s.n === 1 ? 'kvittun' : 'kvittanir'}</small></span>
              <span className="lp-store-bar"><em style={{ width: Math.max(4, Math.round(s.total / STORES[0].total * 100)) + '%' }} /></span>
              <b className="lp-store-v">{kr(s.total)}</b>
            </div>
          ))}
        </div>
        <p className="lp-note">Sýnidæmi: fjögurra manna heimili.</p>
      </div>
      </>}

      <div className="lp-signup">
        <h2>Prófaðu með þinni kvittun</h2>
        <p>{jol ? 'Engin skráning. Taktu mynd af kvittun fyrir gjöf, eða veldu mynd úr símanum, og settu inn skilafrest og ábyrgð.' : 'Engin skráning. Taktu mynd af kvittun, eða veldu mynd sem þú átt í símanum, og sjáðu hana flokkaða.'}</p>
        {ownBtns('res')}
        {goBtn}
        {failBox}

        <div className="lp-remind">
          {remindAt ? (
            <p className="lp-info">{remindAt === 'nu'
              ? 'Hlekkurinn er á leiðinni á ' + remEmail.trim() + '. Opnaðu hann í símanum þegar kvittunin er við höndina. Hnappurinn í póstinum opnar skannann beint.'
              : 'Klárt! Við sendum þér áminningu ' + remindAt + '. Hnappurinn í póstinum opnar skannann beint.'}</p>
          ) : (<>
            <b>Ekki með kvittun við höndina?</b>
            <span>Við sendum þér hlekk í tölvupósti, núna eða þegar þér hentar. Bara netfang, ekkert lykilorð.</span>
            <input value={remEmail} onChange={e => setRemEmail(e.target.value)} onFocus={() => landingEvent('lp_focus_remind')} placeholder="netfang@daemi.is" type="email" autoComplete="email" inputMode="email" />
            <div className="lp-when">
              {[['nu', 'Núna'], ['kvold', 'Í kvöld'], ['morgun', 'Á morgun'], ['helgi', 'Um helgina']].map(([k, l]) => (
                <button key={k} className={when === k ? 'on' : ''} onClick={() => setWhen(k)}>{l}</button>
              ))}
            </div>
            <button className="lp-btn lp-btn-2" onClick={remind} disabled={remBusy}>{remBusy ? 'Augnablik…' : when === 'nu' ? 'Senda mér hlekk' : 'Minntu mig á'}</button>
            {remErr && <p className="lp-err">{remErr}</p>}
          </>)}
        </div>

        {!showSignup && !info && <button className="lp-later" onClick={() => { setShowSignup(true); landingEvent('lp_open_signup') }}>Eða stofnaðu aðgang strax</button>}
        {(showSignup || info) && <div className="lp-signup-form">
        {info ? <p className="lp-info">{info}</p> : (<>
          {/* Google bannar innskráningu inni í Facebook/Instagram-vafranum — hnappurinn birtist aðeins í venjulegum vafra */}
          {!inApp && (<>
            <GoogleButton onClick={google} disabled={busy}>Halda áfram með Google</GoogleButton>
            <div className="signin-or"><span>eða með netfangi</span></div>
          </>)}
          <input value={email} onChange={e => setEmail(e.target.value)} onFocus={() => landingEvent('lp_focus_email')} placeholder="netfang@daemi.is" type="email" autoComplete="email" inputMode="email" />
          <input value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && signup()} placeholder="Veldu lykilorð (minnst 6 stafir)" type="password" autoComplete="new-password" />
          <label className="lp-optin"><input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} /> <span>Sendið mér fréttir af nýjungum (í mesta lagi einu sinni í viku)</span></label>
          <button className="lp-btn" onClick={signup} disabled={busy}>{busy ? 'Augnablik…' : 'Byrja — ókeypis'}</button>
          {err === 'already'
            ? <p className="lp-err">Þetta netfang er þegar skráð. <a href="/" onClick={() => { try { localStorage.setItem('tossa.noAuto', '1') } catch {} }}>Skráðu þig inn hér</a>.</p>
            : err && <p className="lp-err">{err}</p>}
        </>)}
        </div>}
        <p className="lp-legal">Með skráningu samþykkir þú <a href="/personuvernd.html" target="_blank" rel="noopener">persónuverndarstefnuna</a>.</p>
      </div>
    </div>
  )
}
