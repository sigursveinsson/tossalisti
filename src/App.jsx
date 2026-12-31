import React, { useEffect, useState, useRef } from 'react'
import { store, isCloud } from './lib/store.js'
import { supabase } from './lib/supabaseClient.js'
import { primeAudio, canRecord } from './lib/voice.js'
import { pendingInvite, clearInvite } from './lib/invite.js'
import { prepareGuestMerge, pendingMerge, clearMerge } from './lib/guestMerge.js'
import { IconList, IconChevronDown, IconHome, IconBell, IconChartBar, IconShare } from '@tabler/icons-react'
import ListView from './components/ListView.jsx'
import HomeView from './components/HomeView.jsx'
import BudgetView from './components/BudgetView.jsx'
import BudgetIntro from './components/BudgetIntro.jsx'
import RecipesView from './components/RecipesView.jsx'
import ReceiptScanner from './components/ReceiptScanner.jsx'
import AdminView from './components/AdminView.jsx'
import NotifSettings from './components/NotifSettings.jsx'
import RewardsView from './components/RewardsView.jsx'
import ReceiptsView from './components/ReceiptsView.jsx'
import BrandDashboard from './components/BrandDashboard.jsx'
import GriptuLanding from './components/GriptuLanding.jsx'
import CodeCheck from './components/CodeCheck.jsx'
import Unsubscribe from './components/Unsubscribe.jsx'
import JoinOffers from './components/JoinOffers.jsx'
import Onboarding from './components/Onboarding.jsx'
import ListsPanel from './components/ListsPanel.jsx'
import DeleteAccount from './components/DeleteAccount.jsx'
import AddToListModal from './components/AddToListModal.jsx'
import ShareModal from './components/ShareModal.jsx'
import ProductImageTool from './components/ProductImageTool.jsx'
import ProfileSetup from './components/ProfileSetup.jsx'
import ConsentNotice from './components/ConsentNotice.jsx'
import Dialog from './components/Dialog.jsx'
import Auth, { ResetPassword } from './components/Auth.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { useBackClose, whenHistoryIdle } from './lib/backstack.js'
import { captureAttribution, getAttribution, pageContext, isBot, visitorId } from './lib/attribution.js'

captureAttribution()
// Skráir atburð þegar spjald birtist (án þess að bæta krók í App, sem er með snemmbúin return)
function EventOnMount({ ev }) { useEffect(() => { landingEvent(ev) }, []); return null }
let inviteSettled = false // boð þegið eða hafnað — eftir það má búa til sjálfgefinn lista
const INVITE_TOKEN = pendingInvite() // úr slóð eða geymt (lifir af Google-innskráningu og staðfestingarpóst)
// ?uppskrift=<id> (af uppskriftasíðum tossalisti.is/uppskriftir/…): opnar „Setja á listann“ með hráefnunum
// ?uppskriftir=odyrt (auglýsing, 26.12.2026) → opnar uppskriftir í flokknum „Ódýrt“
const RECIPES_CAT_LINK = (() => { try { return new URLSearchParams(window.location.search).get('uppskriftir') === 'odyrt' ? 'Ódýrt' : null } catch { return null } })()
const RECIPE_LINK = (() => { try { const v = new URLSearchParams(window.location.search).get('uppskrift'); return v && /^[a-z0-9-]{2,40}$/.test(v) ? v : null } catch { return null } })()
const readHash = () => {
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const list = h.get('list') || null
  return { view: h.get('view') || (list ? 'list' : 'home'), list, tab: h.get('tab') || 'list' }
}
const HASH0 = readHash()
const startOfTodayISO = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString() }
const startOfWeekISO = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.toISOString() }
// Kemur í veg fyrir tvöfaldan sjálfgefinn lista ef reload() keyrir tvisvar samtímis við innskráningu.
let defaultListPromise = null
import { ingredientLine, RECIPES } from './data/recipes.js'
import ListMail from './components/ListMail.jsx'
import { TEMPLATES } from './data/templates.js'
import { suggestChorePoints, suggestChoreEmoji } from './data/chores.js'
import { makeEmojiImage } from './lib/img.js'
import { departmentFor } from './data/products.js'
import { setLearnedCategories } from './data/categories.js'
import { matchListItems } from './lib/receipt.js'
import GriptuTab from './components/GriptuTab.jsx'
import GriptuHome from './components/GriptuHome.jsx'
import SaveAccount from './components/SaveAccount.jsx'
import WelcomeGuest from './components/WelcomeGuest.jsx'
import WalletView from './components/WalletView.jsx'
import Inbox from './components/Inbox.jsx'
import InstallGuide, { isStandalone, installPlatform } from './components/InstallGuide.jsx'
import KronanConnect from './components/KronanConnect.jsx'
import { shouldAutoGuest, landingEvent, startAppTracking, shouldEscape, noteEscaped, escapeTarget, androidIntentUrl, inAppPlatform } from './lib/landing.js'
import { pushSupported, enablePush } from './lib/push.js'
import { receiptInsight } from './lib/receiptInsight.js'
import { tkStamps } from './lib/tkStamps.js'
import TkStampCard from './components/TkStampCard.jsx'
import { setOffersDemo } from './components/GriptuOffers.jsx'
const TK_DEMO = false
import { celebrate, celebrateLevelUp } from './lib/celebrate.js'
import { runMailAuto } from './lib/mailAuto.js'
import { totalPoints, levelFor } from './lib/gamify.js'

export default function App() {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!isCloud)
  const [lists, setLists] = useState([])
  const [currentId, setCurrentId] = useState(HASH0.list)
  const [tab, setTab] = useState(HASH0.tab)
  const [view, setView] = useState(HASH0.view) // 'home' | 'list'
  const [homeSum, setHomeSum] = useState(null)
  const [homeUnseen, setHomeUnseen] = useState(false)
  const [showLists, setShowLists] = useState(false)
  const [showDeleteAccount, setShowDeleteAccount] = useState(false)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingRecipe, setPendingRecipe] = useState(null)
  const [members, setMembers] = useState([])
  const [kids, setKids] = useState([])
  const [sharing, setSharing] = useState(null)
  const [inviteDone, setInviteDone] = useState(false)
  const [completions, setCompletions] = useState([])
  const [rewards, setRewards] = useState([])
  const [redemptions, setRedemptions] = useState([])
  const [dialog, setDialog] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileLoaded, setProfileLoaded] = useState(!isCloud)
  const [showAdmin, setShowAdmin] = useState(false)
  const [showNotif, setShowNotif] = useState(false)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [customProducts, setCustomProducts] = useState([])
  const [purchases, setPurchases] = useState([])
  const [showReceipt, setShowReceipt] = useState(false)
  const [mailRc, setMailRc] = useState(null) // { file, m }: kvittun sem barst í tölvupósti, lesin í skannanum
  const [demoReceipt, setDemoReceipt] = useState(false) // dæmakvittun fyrir nýja notendur
  const [receiptListId, setReceiptListId] = useState(null) // bókhald: tengja kvittun við hóp
  const [showBudgetIntro, setShowBudgetIntro] = useState(false)

  // Auðkenning (aðeins í ský-ham)
  const [pwReset, setPwReset] = useState(() => new URLSearchParams(window.location.search).has('reset'))
  // Eftir að reikningi var eytt: staðfesting á innskráningarskjá og slóðin hreinsuð
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('eytt')) return
    window.history.replaceState(null, '', '/')
    setTimeout(() => flash('Reikningnum þínum og öllum gögnum hefur verið eytt.', { ms: 8000 }), 300)
  }, [])
  useEffect(() => {
    if (!isCloud) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') setPwReset(true) })
    return () => sub.subscription.unsubscribe()
  }, [])
  const finishPwReset = () => { setPwReset(false); try { localStorage.removeItem('tossa.needPw'); window.history.replaceState({}, '', window.location.pathname) } catch {} }
  // Gestur (nafnlaus innskráning): getur notað allt appið strax og vistað aðganginn síðar með netfangi.
  const isAnon = isCloud && !!session?.user?.is_anonymous
  // Gestir úr Facebook/Instagram lenda beint í appinu (prufuaðgangur stofnaður sjálfkrafa).
  // Í Facebook/Instagram-vafra: gestur fer beint inn og fær lítinn gulan borða um að opna í Chrome/Safari.
  // (16.11: heilsíðuskjár missti alla á iPhone og sjálfvirkur Chrome-flutningur 3 af 5 á Android → mjúk leið.)
  const [escHint, setEscHint] = useState(() => { const e = shouldEscape(); noteEscaped(); return e }) // 'android' | 'ios' | null
  const [escCopied, setEscCopied] = useState(false)
  useEffect(() => { if (escHint) landingEvent('escape_shown_' + escHint) }, [])
  const escCopy = async () => {
    landingEvent('escape_copy')
    const url = escapeTarget('1').toString()
    try { await navigator.clipboard.writeText(url); setEscCopied(true) } catch { window.prompt('Afritaðu hlekkinn og opnaðu hann í vafranum:', url) }
  }
  const escOpenChrome = () => { landingEvent('escape_click'); window.location.href = androidIntentUrl() }
  // Skráði sig inni í Facebook/Instagram-vafranum (31.12.2026): 13 af 253 iPhone-gestum í desember skráðu sig þar og
  // sátu eftir með aðgang í glugga þar sem deiling, heimaskjár og tilkynningar virka ekki. Strax eftir skráningu
  // (þá tapast ekkert við að skipta) er bent á Safari/Chrome. Slóðin fær ?innskra=1 svo „Opna í ytri vafra“ lendi á innskráningu.
  const [fbMove, setFbMove] = useState(null) // 'ios' | 'android' | null
  const [fbMoveCopied, setFbMoveCopied] = useState(false)
  const wasAnonRef = useRef(false)
  const fbMoveUrl = () => { const u = new URL(window.location.origin + '/'); u.searchParams.set('innskra', '1'); u.searchParams.set('esc', '1'); return u }
  useEffect(() => {
    if (!session) return
    if (isAnon) { wasAnonRef.current = true; return }
    if (!wasAnonRef.current) return
    wasAnonRef.current = false
    const plat = inAppPlatform()
    if (!plat) return
    try { if (localStorage.getItem('tossa.fbMoveShown')) return; localStorage.setItem('tossa.fbMoveShown', '1') } catch {}
    const t = setTimeout(() => {
      try { window.history.replaceState(window.history.state, '', '/?innskra=1&esc=1' + window.location.hash) } catch {}
      setFbMove(plat); landingEvent('fb_move_shown_' + plat)
    }, 1500)
    return () => clearTimeout(t)
  }, [session?.user?.id, isAnon])
  const fbMoveCopy = async () => {
    landingEvent('fb_move_copy')
    const url = fbMoveUrl().toString()
    try { await navigator.clipboard.writeText(url); setFbMoveCopied(true) } catch { window.prompt('Afritaðu hlekkinn og opnaðu hann í vafranum:', url) }
  }
  const fbMoveChrome = () => {
    landingEvent('fb_move_chrome')
    const u = fbMoveUrl()
    window.location.href = 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u.toString()) + ';end'
  }
  const fbMoveClose = () => { landingEvent('fb_move_later'); setFbMove(null) }
  const [autoGuest, setAutoGuest] = useState(() => shouldAutoGuest() ? 'pending' : null) // 'pending' | 'done' | 'failed' | null
  useEffect(() => {
    if (autoGuest !== 'pending' || !authReady) return
    if (session) { setAutoGuest(null); return }
    landingEvent('auto_guest')
    supabase.auth.signInAnonymously({ options: { data: { guest: true, auto: true } } }).then(({ error }) => {
      landingEvent(error ? 'auto_guest_err' : 'auto_guest_ok')
      setAutoGuest(error ? 'failed' : 'done')
    }).catch(() => { landingEvent('auto_guest_err'); setAutoGuest('failed') })
  }, [autoGuest, authReady])
  // Lifandi yfirlit stjórnanda: tengja gesta-auðkenni tækisins við aðganginn (einu sinni á dag á hvern aðgang)
  useEffect(() => {
    const uid = session && session.user && session.user.id
    if (!uid || !supabase) return
    const k = 'tossa.nv.' + uid.slice(0, 8), today = new Date().toISOString().slice(0, 10)
    try { if (localStorage.getItem(k) === today) return } catch {}
    const v = visitorId()
    if (!v) return
    supabase.rpc('note_visitor', { p_visitor: v }).then(({ error }) => { if (!error) { try { localStorage.setItem(k, today) } catch {} } }, () => {})
  }, [session])
  // Af lendingarsíðunni /kvittun: skanninn opnast strax þegar notandinn er kominn inn (skráður eða gestur)
  useEffect(() => {
    if (!session) return
    // Mynd tekin á lendingarsíðunni: lesin strax í skannanum (engin myndavél, enginn aukasmellur)
    const lpFile = typeof window !== 'undefined' ? window.__tossaScanFile : null
    if (lpFile) {
      window.__tossaScanFile = null
      try { localStorage.removeItem('tossa.openScan') } catch {}
      landingEvent('lp_open_scan'); landingEvent('lp_scan_file')
      setReceiptListId(null); setDemoReceipt(false); setMailRc({ file: lpFile, m: null }); setShowReceipt(true)
      return
    }
    let go = false
    try { go = !!localStorage.getItem('tossa.openScan'); if (go) localStorage.removeItem('tossa.openScan') } catch {}
    if (go) { landingEvent('lp_open_scan'); setTimeout(() => { setReceiptListId(null); setShowReceipt(true) }, 300) }
  }, [session])
  // Mæla tíma inni í appinu hjá gestum
  useEffect(() => { if (isAnon) return startAppTracking() }, [isAnon])
  // Gestur vill skrá sig inn með eigin aðgangi: út úr prufu, upphafssíða í innskráningarham.
  // Prufuaðgangurinn er geymdur (tossa.guestSession) og skráður út aðeins í þessum vafra: ef gesturinn velur svo
  // „Nýskráning“ á innskráningarsíðunni verður prufuaðgangurinn að skráða aðganginum og allt fylgir (Auth.jsx).
  const guestSignIn = async () => {
    await prepareGuestMerge() // það sem gesturinn gerði fylgir ef hann skráir sig inn á eldri aðgang
    try {
      const { data: { session: s } } = await supabase.auth.getSession()
      if (s && s.user && s.user.is_anonymous) localStorage.setItem('tossa.guestSession', JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token }))
      localStorage.setItem('tossa.noAuto', '1'); localStorage.setItem('tossa.known', '1')
    } catch {}
    await supabase.auth.signOut({ scope: 'local' })
    setSession(null)
  }
  // Google-innskráning/tenging sem mistókst kemur til baka með villu í slóðinni → sýna á íslensku.
  useEffect(() => {
    const h = new URLSearchParams((window.location.hash || '').replace(/^#/, '') + '&' + window.location.search.replace(/^\?/, ''))
    const err = h.get('error_description') || h.get('error')
    if (!err) return
    const m = /already|exists|linked/i.test(err) ? 'Þessi Google-aðgangur er þegar skráður. Skráðu þig inn með honum — það sem þú gerðir sem gestur fylgir með.' : 'Innskráning með Google tókst ekki: ' + err
    setTimeout(() => flash(m, { warn: true }), 500)
    try { window.history.replaceState({}, '', window.location.pathname) } catch {}
  }, [])
  useEffect(() => { if (session && !session.user?.is_anonymous) { try { localStorage.setItem('tossa.known', '1') } catch {} } }, [session])
  const [welcomeDone, setWelcomeDone] = useState(() => { if (INVITE_TOKEN || RECIPE_LINK || RECIPES_CAT_LINK) return true; try { return !!localStorage.getItem('tossa.welcomed') } catch { return true } }) // boðsgestur fer beint á listann
  const [inviteJoined, setInviteJoined] = useState(null) // { list, by } — borði eftir að boð var þegið
  // Gestir úr auglýsingu (sjálfvirkur prufuaðgangur): enginn velkomuskjár — beint inn á innkaupalista með „Hvað vantar?“
  const [quickStart, setQuickStart] = useState(false)
  // „Sendu mér listann“: aðgangur varð til með netfangi einu; nafn og litur eru ekki spurð fyrr en í næstu heimsókn
  const [deferProfile, setDeferProfile] = useState(() => { try { return !!sessionStorage.getItem('tossa.deferProfile') } catch { return false } })
  const [showSaveAcct, setShowSaveAcct] = useState(false) // false | true | 'receipt' | 'items'
  // Biðja gest um að vista aðganginn rétt eftir að eitthvað gott gerist (einu sinni fyrir hvert tilefni).
  const nudgeSave = (reason) => {
    if (!isAnon) return
    const k = 'tossa.nudge.' + reason
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1') } catch {}
    setSaveHint(reason) // lína í gestastikunni
    // Fyrsta kvittun: gesturinn sér niðurstöðuna í ~2,5 sek og er svo boðið að stofna aðgang til að geyma hana.
    // Hann getur haldið áfram án aðgangs. (Áður aðeins lína í stikunni: enginn smellti á hana.)
    if (reason === 'receipt') setTimeout(() => { landingEvent('save_shown'); setShowSaveAcct('receipt') }, 2500)
  }
  const [saveHint, setSaveHint] = useState(null)
  // Gestur samþykkti persónuverndarstefnu með því að ýta á „Prófa án skráningar“ (texti á lendingu) → skrá það.
  useEffect(() => {
    if (!isAnon || !profileLoaded || (profile && profile.consent_at)) return
    store.recordConsent('v1-gestur').then(() => setProfile(p => ({ ...(p || {}), consent_at: new Date().toISOString(), consent_version: 'v1-gestur' }))).catch(() => {})
  }, [isAnon, profileLoaded, profile && profile.consent_at])
  // Gestur staðfesti netfang með hlekk → biðja um lykilorð einu sinni.
  useEffect(() => {
    if (!isCloud || !session || session.user?.is_anonymous) return
    try { if (localStorage.getItem('tossa.needPw')) setPwReset(true) } catch {}
  }, [session])

  const reload = async (keepId) => {
    try {
      let all = await store.getLists()
      // Nýr ský-notandi á engan lista — búum til þann fyrsta sjálfkrafa.
      // Deilum einni create-loforði svo samtímis-reload búi ekki til tvo lista.
      // Bíði boð á lista er enginn sjálfgefinn „Vikuinnkaup“ búinn til: boðsgesturinn fær listann sem honum var boðið á
      // (áður sá hann tvo lista með sama nafni og fór oft á rangan).
      if (isCloud && all.length === 0 && !(INVITE_TOKEN && !inviteSettled)) {
        if (!defaultListPromise) defaultListPromise = store.createList('Vikuinnkaup')
        await defaultListPromise
        all = await store.getLists()
      }
      setLists(all)
      setCurrentId(prev => {
        // Varðveita valinn lista við refresh: keepId → núverandi → listinn úr upphafsslóðinni.
        const want = keepId ?? prev ?? HASH0.list
        if (want && all.some(l => l.id === want)) return want
        return all[0]?.id ?? null
      })
      setError('')
    } catch (e) {
      console.error('Körfan villa:', e)
      setError(e?.message || String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isCloud && !session) return
    reload()
    if (isCloud) loadHome()
  }, [session])

  // Heimaskjár: uppfæra við opnun og merkja virkni sem séða (ping hverfur).
  useEffect(() => {
    if (view !== 'home') return
    setShowLists(false) // tryggja að listavalmyndin sé lokuð á heimaskjá (t.d. við innskráningu)
    if (isCloud) loadHome()
  }, [view])
  // Bókhald: sýna kynningu í fyrsta sinn.
  useEffect(() => {
    if (view !== 'budget') return
    try { if (!localStorage.getItem('korfan.budgetintro') && purchases.length === 0) setShowBudgetIntro(true) } catch (e) {}
  }, [view])
  useEffect(() => {
    if (view !== 'home' || !homeSum) return
    const latest = homeSum.feed && homeSum.feed[0] && homeSum.feed[0].at
    if (latest) { try { localStorage.setItem('korfan.home.seen', latest) } catch (e) {} }
    setHomeUnseen(false)
  }, [view, homeSum])

  // Rauntíma-samstilling (ský)
  useEffect(() => {
    if (!isCloud || !currentId) return
    return store.subscribe(currentId, () => reload(currentId))
  }, [currentId])

  // Sækja prófíl notanda (nafn + litur)
  useEffect(() => {
    if (!isCloud || !session) return
    store.getMyProfile().then(p => { setProfile(p); setProfileLoaded(true) }).catch(() => setProfileLoaded(true))
  }, [session])

  // Leiðsögn fyrir nýja notendur (fyrsta heimsókn)
  useEffect(() => {
    if (isCloud && (!session || !profile || !profile.name)) return
    try { if (!localStorage.getItem('korfan.onboarded')) setShowOnboarding(true) } catch (e) {}
  }, [session, profile])
  const finishOnboarding = () => {
    try { localStorage.setItem('korfan.onboarded', '1') } catch (e) {}
    setShowOnboarding(false)
  }

  const saveProfile = async (name, color) => {
    await store.updateProfile({ name, color })
    setProfile(p => ({ ...(p || {}), name, color }))
  }

  // Eigin vörur notanda (fyrir sjálfvirka flokkun)
  useEffect(() => {
    if (isCloud && !session) return
    store.getCustomProducts().then(setCustomProducts).catch(() => {})
  }, [session])

  // Kvittanir / eyðsla
  const loadPurchases = () => store.getPurchases().then(setPurchases).catch(() => setPurchases([]))
  // HEIMILI: heimilislistar sem ég er á og fólkið í þeim (nöfn fyrir „hver keypti“ í bókhaldinu)
  const [household, setHousehold] = useState([])
  const [houseLoaded, setHouseLoaded] = useState(false)
  const loadHousehold = () => store.myHousehold().then(h => { setHousehold(Array.isArray(h) ? h : []); setHouseLoaded(true) }).catch(() => setHousehold([]))
  // Boðshvatning (28.12.2026): spjald eftir aðra kvittun hjá þeim sem eru einir í heimili. × felur til frambúðar, smellur í 7 daga.
  const [houseNudgeOff, setHouseNudgeOff] = useState(() => { try { return Number(localStorage.getItem('tossa.houseNudgeOff') || 0) > Date.now() } catch { return false } })
  const hideHouseNudge = (days) => { try { localStorage.setItem('tossa.houseNudgeOff', String(Date.now() + days * 864e5)) } catch {} ; setHouseNudgeOff(true) }
  const [houseAsk, setHouseAsk] = useState(null) // { listId, list, by } — spurt eftir að gengið er í heimili: viltu deila kvittunum?
  useEffect(() => {
    if (isCloud && !session) return
    loadPurchases()
    loadHousehold()
  }, [session])
  // Kvittanir úr tölvupósti: ef notandinn hefur kveikt á sjálfvirkum innlestri eru þær lesnar við opnun og þegar
  // appið kemur aftur í forgrunn (mest á 2 mín. fresti). Þær sem lesast rétt fara beint í bókhaldið.
  useEffect(() => {
    if (!isCloud || !session || session.user?.is_anonymous) return
    let last = 0
    const go = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 120000) return
      last = Date.now()
      runMailAuto().then((r) => {
        if (!r || !(r.saved || r.duplicates)) return
        loadPurchases(); loadMyRewards()
        const parts = []
        if (r.saved) parts.push(r.saved === 1 ? '1 kvittun úr tölvupósti fór í bókhaldið' : r.saved + ' kvittanir úr tölvupósti fóru í bókhaldið')
        if (r.waiting) parts.push(r.waiting === 1 ? '1 bíður staðfestingar' : r.waiting + ' bíða staðfestingar')
        flash(parts.join(' · ') || 'Kvittanir úr tölvupósti yfirfarnar', { ms: 5000 })
        landingEvent('mail_auto_saved', { once: false })
      }).catch(() => {})
    }
    const t = setTimeout(go, 3000) // leyfa appinu að hlaðast fyrst
    document.addEventListener('visibilitychange', go)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', go) }
  }, [session])

  // Altækar app-stillingar (t.d. kostaðar auglýsingar — stýrt af admin, sjálfgefið slökkt)
  const [appSettings, setAppSettings] = useState({})
  useEffect(() => {
    if (isCloud && !session) return
    store.getAppSettings().then(setAppSettings).catch(() => {})
  }, [session])
  const adsEnabled = appSettings.ads_enabled === true
  const rewardsEnabled = appSettings.rewards_enabled === true
  // Tveir aðskildir rofar: kostaðar VÖRUR (tillögur, „Kostað“-merki, hilla) og auglýsingaBORÐI (sýnidæmi).
  const bannerEnabled = appSettings.banner_enabled === true
  const toggleAds = async () => {
    const next = !adsEnabled
    setAppSettings(s => ({ ...s, ads_enabled: next }))
    try { await store.setAppSetting('ads_enabled', next) } catch {}
  }
  const toggleBanner = async () => {
    const next = !bannerEnabled
    setAppSettings(s => ({ ...s, banner_enabled: next }))
    try { await store.setAppSetting('banner_enabled', next) } catch {}
  }

  // Eigin útgjaldaflokkar notanda
  const [customCats, setCustomCats] = useState([])
  const loadCustomCats = () => store.getCustomCategories().then(setCustomCats).catch(() => setCustomCats([]))
  useEffect(() => {
    if (isCloud && !session) return
    loadCustomCats()
  }, [session])
  const addCategory = async (data) => { const c = await store.addCustomCategory(data); await loadCustomCats(); return c }
  const deleteCategory = async (id) => { await store.deleteCustomCategory(id); await loadCustomCats() }

  // Lærðir flokkar (kerfið man flokkun sem notandi leiðréttir)
  useEffect(() => {
    if (isCloud && !session) return
    store.getLearnedCategories().then(setLearnedCategories).catch(() => {})
  }, [session])

  // Verðlaun (Gríptu stig)
  const [myRewards, setMyRewards] = useState(null)
  const [showRewards, setShowRewards] = useState(false)
  // Boðshópur: utan hóps lofar heimaskjárinn engum stigum, býður boðskóða. Endurlesið þegar skjánum er lokað (gæti hafa gengið í hóp).
  const [pilot, setPilot] = useState(null)
  useEffect(() => { if (isCloud && session && rewardsEnabled && !showRewards) store.myPilot().then(setPilot).catch(() => {}) }, [session, rewardsEnabled, showRewards])
  const inPilot = !pilot || pilot.member || !pilot.pilot_only
  const [showReceipts, setShowReceipts] = useState(false) // kvittana- og ábyrgðageymsla
  const [showWallet, setShowWallet] = useState(false) // Veskið: gjafakort, inneignarnótur, kóðar
  // Minn listi: vörur sem notandinn kaupir oft (úr kvittunum) — spjald á heimaskjá + sérskjár
  const [oftenSignal, setOftenSignal] = useState(0) // opnar „Oft keypt“-flipann á innkaupalistanum
  // Síðasti innkaupalisti sem var opinn (munað milli heimsókna) — „Tala inn á lista“ notar hann
  const [lastShopId, setLastShopId] = useState(() => { try { return localStorage.getItem('tossa.lastShop') || null } catch { return null } })
  useEffect(() => {
    const l = lists.find(x => x.id === currentId)
    if (view === 'list' && l && l.type === 'shopping' && l.id !== lastShopId) { setLastShopId(l.id); try { localStorage.setItem('tossa.lastShop', l.id) } catch {} }
  }, [currentId, view, lists.length])
  const voiceList = lists.find(l => l.id === lastShopId && l.type === 'shopping') || lists.find(l => l.type === 'shopping') || null
  const [listsNew, setListsNew] = useState(false) // Heim → „Nýr listi“: listavalmyndin opnast beint í stofnun
  useEffect(() => { if (!showLists) setListsNew(false) }, [showLists])
  const [voiceNow, setVoiceNow] = useState(0) // lendingarskjár → hefja upptöku strax
  const [voiceSignal, setVoiceSignal] = useState(0) // velkomuskjár → raddspjald á innkaupalista
  const [staples, setStaples] = useState(null)
  const loadStaples = () => { if (!isCloud) return; store.myStaples().then(setStaples).catch(() => {}) }
  const [wallet, setWallet] = useState([])
  const loadWallet = () => { if (isCloud && session) store.walletList().then(setWallet).catch(() => {}) }
  useEffect(() => { loadWallet() }, [session?.user?.id])
  // Innhólf: nýjungar (til allra) og Verðvakt (til notandans). Ólesið = nýrra en inbox_state.seen_at.
  const [inbox, setInbox] = useState({ msgs: [], seen: null })
  const [showInbox, setShowInbox] = useState(false)
  // Krónan (lokuð prófun): stjórnandi + notendur á aðgangslista, hver með sinn eigin Krónu-lykil (sjá edge-fallið kronan)
  const [kronanSt, setKronanSt] = useState(null) // { allowed, has_token, admin }
  const [showKronanConnect, setShowKronanConnect] = useState(false)
  const loadKronanSt = () => store.kronanStatus().then(setKronanSt).catch(() => setKronanSt(null))
  useEffect(() => { if (isCloud && session?.user?.email) loadKronanSt(); else setKronanSt(null) }, [session?.user?.id])
  const kronanOn = !!(isCloud && kronanSt && kronanSt.allowed && (kronanSt.has_token || kronanSt.admin))
  const loadInbox = async () => {
    if (!isCloud || !session) return
    try {
      const [m, st] = await Promise.all([
        supabase.from('inbox_messages').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('inbox_state').select('seen_at').eq('user_id', session.user.id).maybeSingle(),
      ])
      const born = new Date(session.user.created_at || 0).getTime()
      // Skilaboð til allra sem voru send áður en notandinn kom eru ekki sýnd
      setInbox({ msgs: (m.data || []).filter(x => x.user_id || new Date(x.created_at).getTime() >= born), seen: st.data ? st.data.seen_at : null })
    } catch (e) {}
  }
  useEffect(() => { loadInbox() }, [session?.user?.id])
  const inboxUnread = inbox.msgs.filter(x => !inbox.seen || new Date(x.created_at).getTime() > new Date(inbox.seen).getTime()).length
  const closeInbox = () => {
    setShowInbox(false)
    if (!inboxUnread || !session) return
    const now = new Date().toISOString()
    setInbox(v => ({ ...v, seen: now }))
    supabase.from('inbox_state').upsert({ user_id: session.user.id, seen_at: now }).then(() => {}, () => {})
  }
  // Vörumerkja-gátt: netfang skráð hjá vörumerki (brand_members) → sér aðeins sitt mælaborð í stað appsins.
  const [brandUser, setBrandUser] = useState(undefined) // undefined = ekki athugað, null = venjulegur notandi
  const [brandView, setBrandView] = useState(() => { try { return localStorage.getItem('korfan.brandview') || 'dash' } catch { return 'dash' } }) // 'dash' | 'app'
  const setBrandViewP = (v) => { setBrandView(v); try { localStorage.setItem('korfan.brandview', v) } catch {} }
  const isGriptu = typeof window !== 'undefined' && (/griptu\./i.test(window.location.hostname) || new URLSearchParams(window.location.search).has('griptu'))
  const [griptuDash, setGriptuDash] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('griptu') === 'dash')
  useEffect(() => { if (isGriptu && brandUser) setGriptuDash(true) }, [brandUser]) // vörumerkjanotandi: beint í mælaborð eftir innskráningu
  useEffect(() => {
    if (!isCloud || !session) { setBrandUser(null); return }
    store.myBrand().then(b => setBrandUser(b || null)).catch(() => setBrandUser(null))
  }, [session?.user?.email])
  const loadMyRewards = () => store.getMyRewards().then(setMyRewards).catch(() => {})
  useEffect(() => { if (isCloud && !session) return; loadMyRewards() }, [session])
  // Síminn slökkti á appinu á meðan myndavél símans var opin (lítið minni)? ReceiptScanner merkir „skönnun í gangi“
  // áður en myndavélin opnast; finnist merkið við ræsingu skiptir þessi sími varanlega í innbyggðu myndavélina.
  useEffect(() => {
    try {
      const t = Number(localStorage.getItem('korfan.scanPending') || 0)
      localStorage.removeItem('korfan.scanPending')
      if (t && Date.now() - t < 10 * 60 * 1000 && localStorage.getItem('korfan.camMode') !== 'live') {
        localStorage.setItem('korfan.camMode', 'live')
        landingEvent('scan_cam_reload', { once: false })
        setTimeout(() => flash('Síminn lokaði appinu á meðan myndavélin var opin (lítið minni). Héðan í frá notar appið sína eigin myndavél. Opnaðu „Skrá kvittun“ aftur.', { warn: true }), 600)
      }
    } catch {}
  }, [])
  // Stig sem náðust ekki í gegn við vistun (net datt út): reynt aftur við ræsingu og þegar appið kemur í forgrunn.
  useEffect(() => {
    if (!isCloud || !session) return
    const retry = () => store.retryPendingAwards().then(e => { if (e > 0) { flash(`+${Math.round(e)} Gríptu stig bættust við fyrir fyrri kvittun.`); loadMyRewards() } }).catch(() => {})
    retry()
    const onVis = () => { if (document.visibilityState === 'visible') retry() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [session])
  // Verðlaunavörulisti (til að sýna cashback-merki í vöruleit)
  const [rewardCatalog, setRewardCatalog] = useState([])
  useEffect(() => {
    if (isCloud && !session) return
    // „+stig“-merki og Gríptu-tillögur aðeins fyrir þá sem geta safnað stigum (prufuhópur) — annars væri lofað stigum sem koma ekki.
    const canEarn = !!(pilot && (pilot.member || !pilot.pilot_only))
    if (!rewardsEnabled || !canEarn) { setRewardCatalog([]); return }
    store.getRewardCatalog().then(setRewardCatalog).catch(() => setRewardCatalog([]))
  }, [session, rewardsEnabled, pilot && pilot.member, pilot && pilot.pilot_only])

  // Á notandinn deildan lista? (fyrir „bjóddu heimilisfólki"-hvata)
  const [hasShared, setHasShared] = useState(true)
  const loadShared = () => store.hasSharedList().then(setHasShared).catch(() => setHasShared(true))
  useEffect(() => { if (isCloud && !session) return; loadShared() }, [session])
  const inviteHousehold = async () => {
    const l = lists.find(x => x.id === currentId && x.owner === myId && x.type === 'shopping') || lists.find(x => x.owner === myId && x.type === 'shopping') || lists.find(x => x.owner === myId)
    if (!l) return
    // Deilingarglugginn sækir hlekkinn strax og býður upp á Senda/SMS/Messenger/Póst (beint navigator.share eftir netkall brást á iPhone)
    openShare(l)
  }

  // Sameiginlegur vörubanki (myndir úr skönnun)
  const [catalog, setCatalog] = useState({})
  useEffect(() => {
    if (isCloud && !session) return
    store.getCatalogImages().then(rows => {
      const m = {}
      for (const r of rows) if (r.image_url) m[r.name_norm] = r.image_url
      setCatalog(m)
    }).catch(() => {})
  }, [session])

  // Sjálfgefnar myndir almennra heita („mjólk“ o.fl.) — sjá lib/generic.js
  const [genericImgs, setGenericImgs] = useState({})
  const loadGeneric = () => store.getGenericImages().then(rows => {
    const m = {}
    for (const r of rows) if (r.image_url) m[r.name_norm] = r.image_url
    setGenericImgs(m)
  }).catch(() => {})
  useEffect(() => { if (isCloud && !session) return; loadGeneric() }, [session])

  // Minn listi uppfærist við innskráningu og þegar kvittunum fjölgar
  useEffect(() => { if (isCloud && session?.user?.id) loadStaples() }, [session?.user?.id, purchases.length])
  // Setja vöru á innkaupalista: núverandi innkaupalisti, annars sá fyrsti, annars nýr
  const addToShopping = async (name) => {
    let t = lists.find(l => l.id === currentId && l.type === 'shopping') || lists.find(l => l.type === 'shopping')
    if (!t) { t = await store.createList('Innkaupalisti', 'shopping') }
    await store.addItem(t.id, name)
    await reload(t.id)
    return t
  }
  const saveToCatalog = ({ barcode, name, image, dept }) => {
    if (!name) return
    store.upsertCatalog({ barcode, name, image: image || null, dept: dept || departmentFor(name) }).catch(() => {})
    if (image) setCatalog(prev => ({ ...prev, [name.toLowerCase().trim()]: image }))
  }
  const catalogLookup = (code) => store.lookupCatalogBarcode(code).catch(() => null)

  // Meðlimir, krakkar og afrek núverandi lista (ábyrgðarmenn + stigatafla)
  const loadHome = () => store.homeSummary().then(d => {
    const data = d || { week_points: 0, week_done: 0, feed: [] }
    setHomeSum(data)
    const latest = (data.feed && data.feed[0] && data.feed[0].at) || ''
    let seen = ''
    try { seen = localStorage.getItem('korfan.home.seen') || '' } catch (e) {}
    setHomeUnseen(!!latest && latest > seen)
  }).catch(() => setHomeSum({ week_points: 0, week_done: 0, feed: [] }))

  const loadKids = (id) => store.getKids(id).then(setKids).catch(() => setKids([]))
  const loadRewards = (id) => store.getRewards(id).then(setRewards).catch(() => setRewards([]))
  const loadRedemptions = (id) => store.getRedemptions(id).then(setRedemptions).catch(() => setRedemptions([]))
  useEffect(() => {
    if (!currentId) { setMembers([]); setKids([]); setCompletions([]); setRewards([]); setRedemptions([]); return }
    store.getListMembers(currentId).then(setMembers).catch(() => setMembers([]))
    loadKids(currentId)
    store.getCompletions(currentId).then(setCompletions).catch(() => setCompletions([]))
    loadRewards(currentId)
    loadRedemptions(currentId)
  }, [currentId])

  // Sameinaður listi af „fólki": innskráðir meðlimir + krakka-prófílar.
  const people = [
    ...members.map(m => ({ kind: 'user', id: m.user_id, name: m.name || null, email: m.email || null, color: m.color || null })),
    ...kids.map(k => ({ kind: 'kid', id: k.id, name: k.name, color: k.color || null, avatar_url: k.avatar_url || null })),
  ]
  // Bókhaldið nær yfir allt heimilið, óháð því hvaða listi er opinn: bæta heimilisfólki við nafnalistann
  const budgetPeople = [
    ...people,
    ...household.flatMap(h => h.members || []).filter(m => !m.me && !people.some(p => p.kind === 'user' && p.id === m.id)).map(m => ({ kind: 'user', id: m.id, name: m.name || null, email: null, color: null })),
  ]
  const myHouse = household.find(h => h.type === 'shopping') || household[0] || null
  // „Stofna heimili“ af heimaskjá: býr til heimilislista (eða opnar þann sem til er) og opnar boðsgluggann
  const startHousehold = async () => {
    if (!isCloud) { flash('Heimili krefst innskráningar'); return }
    if (session?.user?.is_anonymous) { setShowSaveAcct(true); flash('Stofnaðu aðgang til að stofna heimili'); return }
    try {
      landingEvent('house_create')
      const id = myHouse ? myHouse.list_id : await store.createHousehold()
      await reload(currentId || id)
      await loadHousehold()
      const known = lists.find(x => x.id === id)
      openShare(known ? { ...known, is_household: true } : { id, name: (myHouse && myHouse.name) || 'Heimilið', owner: (myHouse && myHouse.owner) || myId, is_household: true, type: 'shopping' })
    } catch (e) { flash(e?.message || 'Ekki tókst að stofna heimili', { warn: true }) }
  }
  // ?heimili=1 úr vikuyfirlitinu: opna boðsgluggann þegar listarnir eru komnir
  const openHouseDone = useRef(false)
  useEffect(() => {
    if (!isCloud || !session || session.user?.is_anonymous || !lists.length || openHouseDone.current) return
    let go = false
    try { go = !!localStorage.getItem('tossa.openHouse'); if (go) localStorage.removeItem('tossa.openHouse') } catch {}
    if (!go) return
    openHouseDone.current = true
    landingEvent('house_mail_open')
    startHousehold()
  }, [session, lists.length])
  const answerHouseAsk = async (yes) => {
    const a = houseAsk; setHouseAsk(null)
    if (!a) return
    landingEvent(yes ? 'house_share_yes' : 'house_share_no')
    if (!yes) return
    try { await store.setShareReceipts(a.listId, true); await loadHousehold(); await loadPurchases(); flash('Kvittanir heimilisins eru nú sameiginlegar') }
    catch (e) { flash(e?.message || 'Ekki tókst að vista', { warn: true }) }
  }

  const list = lists.find(l => l.id === currentId) || null
  const customDept = Object.fromEntries(customProducts.map(p => [p.name, p.dept]))
  // Stutt skilaboð hverfa á 2,4 s. Skýringar (af hverju engin stig) fá að standa í 8 s og má loka með því að smella.
  const toastTimer = React.useRef(null)
  const flash = (msg, opts = {}) => {
    clearTimeout(toastTimer.current)
    setToast(opts.warn ? { msg, warn: true } : msg)
    toastTimer.current = setTimeout(() => setToast(''), opts.ms || (opts.warn ? 8000 : 2400))
  }


  // Taka við boðshlekk (?invite=token) eftir innskráningu
  useEffect(() => {
    if (!isCloud || !session || !INVITE_TOKEN || inviteDone) return
    setInviteDone(true)
    landingEvent('invite_open')
    // Heiti lista og hver bauð (fyrir borðann) — sótt áður en boðið er þegið; má mistakast
    const preview = supabase.rpc('invite_preview', { p_token: INVITE_TOKEN }).then(r => r.data || null, () => null)
    store.acceptInvite(INVITE_TOKEN)
      .then(async (listId) => {
        inviteSettled = true
        clearInvite()
        window.history.replaceState({}, '', window.location.pathname)
        const pv = await preview
        // 28.12.2026: „örugg endurheimt“ (HASH0 → heim) keyrði stundum EFTIR setView('list') hér og boðsgesturinn lenti á heimaskjá.
        restoredRef.current = true
        await reload(listId)
        // Beint inn á listann sem boðið var á (áður: endaði á heimaskjá og þurfti að leita að listanum)
        setCurrentId(listId); setTab('list'); setView('list'); setShowLists(false)
        try { localStorage.setItem('tossa.welcomed', '1') } catch {}
        setWelcomeDone(true)
        setInviteJoined({ list: (pv && pv.list) || '', by: (pv && pv.by) || '', household: !!(pv && pv.household) })
        landingEvent('invite_joined')
        // Heimili: listinn deilist strax, en kvittanir AÐEINS ef viðkomandi segir já (spurt einu sinni, má breyta í Deila-glugganum)
        loadHousehold()
        // 28.12.2026: spurningin kom yfir allan skjáinn áður en gesturinn sá listann. Nú geymd og spurt þegar viðkomandi á kvittun (sjá houseAskPending).
        try {
          localStorage.setItem('tossa.invited', JSON.stringify({ listId, by: (pv && pv.by) || '' }))
          if (pv && pv.household) localStorage.setItem('tossa.houseAskPending', JSON.stringify({ listId, list: pv.list || '', by: pv.by || '' }))
        } catch {}
      })
      .catch((e) => { inviteSettled = true; clearInvite(); reload(); landingEvent('invite_fail'); flash('Boðið gildir ekki lengur: ' + (e.message || ''), { warn: true }) })
  }, [session])

  // Heimilisboð: „Deila kvittunum?“ er spurt þegar viðkomandi á sjálfur kvittun (nýr gestur: eftir fyrstu skönnun), ekki við inngöngu
  useEffect(() => {
    if (!isCloud || !session || houseAsk) return
    let p = null
    try { p = JSON.parse(localStorage.getItem('tossa.houseAskPending') || 'null') } catch {}
    if (!p || !p.listId) return
    if (!purchases.some(x => x.user_id === session.user.id)) return
    const t = setTimeout(() => { try { localStorage.removeItem('tossa.houseAskPending') } catch {} ; setHouseAsk(p); landingEvent('house_ask_shown') }, 12000)
    return () => clearTimeout(t)
  }, [session, purchases])

  // Boðsgestur segir til nafns í borðanum (valfrjálst): sá sem bauð sér þá hver gekk í listann
  const [inviteName, setInviteName] = useState('')
  const [inviteNamed, setInviteNamed] = useState('')
  const saveInviteName = async () => {
    const n = inviteName.trim()
    if (!n) return
    try {
      const { data, error } = await supabase.rpc('invite_set_name', { p_name: n })
      if (error) throw error
      try { localStorage.setItem('korfan.onboarded', '1') } catch {}
      setProfile(p => ({ ...(p || {}), name: data || n }))
      setInviteNamed(data || n); landingEvent('invite_named')
    } catch (e) { flash('Tókst ekki að vista nafnið. Reyndu aftur.') }
  }

  // Gestur skráði sig inn á eldri aðgang: flytja lista, aðild, kvittanir og stig gestsins yfir (claim_guest)
  useEffect(() => {
    if (!isCloud || !session || session.user?.is_anonymous) return
    const t = pendingMerge()
    if (!t) return
    clearMerge()
    store.claimGuest(t).then((r) => {
      if (r && r.moved) { reload(); loadPurchases(); flash('Það sem þú gerðir sem gestur fylgdi með yfir á aðganginn þinn.') }
    }).catch(() => {})
  }, [session])

  // Skrá hvaðan notandinn kom (fyrsta-snerting) — aðeins fyrsta skipti per notanda
  const attrDone = useRef(false)
  useEffect(() => {
    if (!isCloud || !session || attrDone.current) return
    attrDone.current = true
    store.recordAttribution(getAttribution()).catch(() => {})
  }, [session])

  // Skrá nafnlausa heimsókn (gesta-teljari) — einu sinni á hverja hleðslu
  // Tæki stjórnanda telst ekki með (merkt þegar stjórnandi skráir sig inn á tækinu).
  useEffect(() => { if (isBot()) return; try { if (localStorage.getItem('tossa.noTrack')) return } catch {} store.logPageview(pageContext()) }, [])
  useEffect(() => { if (session?.user?.email === 'sigursveinsson@gmail.com') { try { localStorage.setItem('tossa.noTrack', '1') } catch {} } }, [session])
  useEffect(() => { if (isCloud && session?.user?.id) store.noteSession() }, [session?.user?.id])
  // Appið opnað aftur úr bakgrunni (heimaskjár/PWA endurhleðst ekki) → skrá „opnaði í dag“, mest á 30 mín fresti
  useEffect(() => {
    if (!isCloud || !session?.user?.id) return
    let last = Date.now()
    const onVis = () => { if (document.visibilityState === 'visible' && Date.now() - last > 30 * 60 * 1000) { last = Date.now(); store.noteSession() } }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [session?.user?.id])

  // PWA install-ábending (eykur retention verulega — icon á heimaskjá)
  useEffect(() => {
    const onBip = (e) => { e.preventDefault(); setInstallPrompt(e) }
    window.addEventListener('beforeinstallprompt', onBip)
    return () => window.removeEventListener('beforeinstallprompt', onBip)
  }, [])
  const doInstall = async () => {
    if (!installPrompt) return
    landingEvent('install_prompt', { once: false })
    installPrompt.prompt()
    try { const c = await installPrompt.userChoice; landingEvent(c && c.outcome === 'accepted' ? 'install_accepted' : 'install_dismissed', { once: false }) } catch {}
    setInstallPrompt(null)
  }
  // Mæling (28.12.2026): er appið opnað af heimaskjá, og hvenær er það sett upp? Áður vissum við hvorugt.
  const [showInstallGuide, setShowInstallGuide] = useState(false)
  useEffect(() => {
    if (isStandalone()) landingEvent('pwa_open')
    const onInst = () => landingEvent('pwa_installed', { once: false })
    window.addEventListener('appinstalled', onInst)
    return () => window.removeEventListener('appinstalled', onInst)
  }, [])
  // iPhone býður enga uppsetningarkvaðningu: spjaldið á heimaskjánum opnar leiðbeiningarnar í staðinn
  const installPlat = installPlatform()
  const canInstallCard = !!installPrompt || installPlat === 'ios_safari' || installPlat === 'ios_other'
  const onInstallCard = () => { if (installPrompt) doInstall(); else { landingEvent('install_card_click', { once: false }); setShowInstallGuide(true) } }

  // ---- Vafrasaga fyrir lista/flipa: refresh heldur sér, back/forward virkar ----
  const navRef = useRef({ first: true, fromPop: false })
  const navSeq = useRef(0)
  const currentIdRef = useRef(currentId); currentIdRef.current = currentId
  const tabRef = useRef(tab); tabRef.current = tab
  const viewRef = useRef(view); viewRef.current = view
  const restoredRef = useRef(false)

  // Örugg endurheimt: þegar listar hafa hlaðist, gakktu úr skugga um að valinn listi
  // sé sá úr upphafsslóðinni (varnar race í reload sem gæti fallið á all[0]).
  useEffect(() => {
    if (restoredRef.current || !lists.length) return
    restoredRef.current = true
    navRef.current.fromPop = true // ekki búa til nýja sögufærslu við endurheimt
    setView(HASH0.view)
    if (HASH0.list && lists.some(l => l.id === HASH0.list)) {
      setCurrentId(HASH0.list)
      setTab(HASH0.tab)
    }
  }, [lists])

  // Skrifa lista/flipa í slóðina. pushState við notenda-skipti (svo back/forward virki),
  // en replaceState við fyrstu hleðslu og þegar breytingin kom frá back/forward sjálfu.
  useEffect(() => {
    let next
    if (view === 'home') next = '#view=home'
    else if (view === 'budget') next = '#view=budget'
    else if (currentId) {
      const p = new URLSearchParams()
      p.set('list', currentId)
      if (tab && tab !== 'list') p.set('tab', tab)
      next = '#' + p.toString()
    } else next = '#view=home'
    const replace = navRef.current.first || navRef.current.fromPop
    navRef.current.first = false
    navRef.current.fromPop = false
    // Sé glugga lokað í sama andartaki (t.d. kvittun vistuð → Bókhald, Tilkynningar → Opna listann) er
    // history.back() frá glugganum enn á leiðinni. Skrifum slóðina fyrst þegar hún er lent — annars
    // lendir bakkfærslan á nýju færslunni og sýnin hoppar til baka á gamla staðinn.
    const seq = ++navSeq.current
    whenHistoryIdle(() => {
      if (seq !== navSeq.current || window.location.hash === next) return
      if (replace) window.history.replaceState(window.history.state, '', next)
      else window.history.pushState(null, '', next)
    })
  }, [view, currentId, tab])

  // Back/forward: lesa lista/flipa úr slóðinni. Gluggar breyta ekki hash-inu, svo þetta
  // truflar ekki glugga-bakkstaflann (backstack.js) — hash breytist bara við listaskipti.
  useEffect(() => {
    const onPop = () => {
      const h = readHash()
      if (h.view !== viewRef.current || h.list !== currentIdRef.current || h.tab !== tabRef.current) {
        navRef.current.fromPop = true
        setView(h.view)
        if (h.list) setCurrentId(h.list)
        setTab(h.tab)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Vélræni „til baka"-hnappurinn lokar opnum glugga í stað þess að fara úr appinu.
  // Athugið: listavalmyndin er VILJANDI ekki í bakkstaflanum — listaskipti nota
  // vafrasöguna (pushState) og það myndi kapphlaupa við glugga-bakk. Hún lokast
  // samt með X eða með því að smella utan á hana.
  useBackClose(!!sharing, () => setSharing(null))
  useBackClose(!!pendingRecipe, () => setPendingRecipe(null))
  useBackClose(!!dialog, () => setDialog(null))
  // Listavalmyndin, „Stofna aðgang“ og „Eyða reikningi“: til baka lokar glugganum (áður fór notandinn úr appinu
  // eða síðan endurhlóðst og það sem búið var að slá inn glataðist). Öruggt eftir whenHistoryIdle í backstack.js.
  useBackClose(showLists, () => setShowLists(false))
  useBackClose(!!showSaveAcct, () => setShowSaveAcct(false))
  useBackClose(showDeleteAccount, () => setShowDeleteAccount(false))
  // ReceiptScanner skráir sig sjálfur í bakk-staflann (engin tvískráning hér).

  // ?add=Vöruheiti (frá griptu.is „Á listann"): bæta á fyrsta innkaupalistann þegar allt er hlaðið, einu sinni.
  const pendingAdd = useRef(typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('add') : null)
  useEffect(() => {
    const name = pendingAdd.current
    if (!name || loading || !lists.length) return
    pendingAdd.current = null
    const target = (list && list.type === 'shopping') ? list : lists.find(l => l.type === 'shopping')
    if (!target) return
    ;(async () => {
      if (target.id !== currentId) { setView('list'); setCurrentId(target.id); setTab('list') }
      if (target.items.some(i => i.name === name.toLowerCase().trim())) { flash(name + ' er nú þegar á listanum') }
      else { await store.addItem(target.id, name, { dept: departmentFor(name) }); await reload(target.id); flash(name + ' sett á listann') }
      try { window.history.replaceState({}, '', window.location.pathname) } catch (e) {}
    })()
  }, [loading, lists.length])

  // Uppskriftahlekkur: bíða eftir innskráningu/gestaaðgangi og listum, opna svo hráefnagluggann (val um lista og af-hökun)
  const recipeLinkDone = useRef(false)
  useEffect(() => {
    if (!RECIPE_LINK || recipeLinkDone.current || loading) return
    if (isCloud && !session) return
    recipeLinkDone.current = true
    const r = RECIPES.find(x => x.id === RECIPE_LINK)
    try { window.history.replaceState({}, '', window.location.pathname) } catch (e) {}
    if (!r) return
    ;(async () => {
      let t = (list && list.type === 'shopping') ? list : lists.find(l => l.type === 'shopping')
      if (!t) { try { t = await store.createList('Innkaupalisti', 'shopping'); await reload(t.id) } catch (e) { return } }
      setView('list'); setCurrentId(t.id); setTab('list')
      landingEvent('recipe_link')
      setPendingRecipe({ recipe: r, servings: r.serves })
    })()
  }, [loading, session?.user?.id, lists.length])

  // Flokkshlekkur (?uppskriftir=odyrt): beint í uppskriftir → Ódýrt þegar listar eru tilbúnir
  const recipesCatDone = useRef(false)
  useEffect(() => {
    if (!RECIPES_CAT_LINK || recipesCatDone.current || loading) return
    if (isCloud && !session) return
    recipesCatDone.current = true
    try { window.history.replaceState({}, '', window.location.pathname) } catch (e) {}
    ;(async () => {
      let t = lists.find(l => l.type === 'shopping')
      if (!t) { try { t = await store.createList('Innkaupalisti', 'shopping'); await reload(t.id) } catch (e) { return } }
      setRecipeCat(RECIPES_CAT_LINK); setView('list'); setCurrentId(t.id); setTab('recipes')
      landingEvent('recipes_cat_link')
    })()
  }, [loading, session?.user?.id, lists.length])

  const addItem = async (name, weekday, time, assignee, image, scannedDept, ext) => {
    const existing = list.items.find(i => i.name === name.toLowerCase().trim())
    if (existing && existing.checked && !(existing.recurrence && existing.recurrence !== 'none')) {
      // Keypt vara sett aftur á lista: taka hakið af í stað „er nú þegar á listanum“
      return toggleItem(existing, true)
    }
    if (existing) { flash(name + ' er nú þegar á listanum'); return }
    const isChore = list.type === 'task' || list.type === 'schedule'
    const pts = isChore ? suggestChorePoints(name) : undefined
    const dept = list.type === 'shopping' ? (customDept[name.toLowerCase().trim()] || scannedDept || departmentFor(name)) : undefined
    // Stinga upp á tákni fyrir verk (fyrir þá sem ekki lesa) ef ekkert var valið
    let img = image
    if (isChore && !img) { const e = suggestChoreEmoji(name); if (e) img = makeEmojiImage(e) }
    // Birtist strax (bráðabirgðalína), vistast í bakgrunni; mistakist það er línan tekin út og villa sýnd
    const tmpId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)
    const lid = list.id
    patchItems(lid, items => [...items, { id: tmpId, list_id: lid, name: name.toLowerCase().trim(), dept: dept || departmentFor(name), checked: false, image_url: img || null, created_at: new Date().toISOString(), pending: true }])
    writes.current++
    try {
      await store.addItem(lid, name, { points: pts, dept, weekday, time, assignee, image: img, ...(ext || {}) })
    } catch (e) {
      patchItems(lid, items => items.filter(i => i.id !== tmpId))
      flash('„' + name + '“ vistaðist ekki. Athugaðu netsambandið og reyndu aftur.', { warn: true })
    } finally { writes.current--; scheduleReload(lid) }
    if (isAnon && list.items.length + 1 >= 3) nudgeSave('items')
  }
  // Skema sem áþreifanleg vika: býr til sjálfstæð verk (daglega = 7 línur, eitt per dag).
  const addSchedule = async (name, days, time, person, image) => {
    if (!list) return
    const pts = suggestChorePoints(name)
    let img = image
    if (!img) { const e = suggestChoreEmoji(name); if (e) img = makeEmojiImage(e) }
    await store.addScheduleTasks(list.id, name, { days, time, assignee: person, points: pts, image: img })
    await reload(list.id)
  }
  // Byrja nýja viku: af-haka allt en halda stigasögu (afrekum).
  const newWeek = async () => {
    if (!list) return
    await store.resetWeek(list.id)
    await reload(list.id)
    store.getCompletions(list.id).then(setCompletions).catch(() => {})
    flash('Ný vika — allt af-hakað')
  }
  // Vinningar úr herferðum (skyndiherferð / stimpilkort) — sýnd sem sér toast, Gríptu-flipi endurhlaðinn
  const [griptuRefresh, setGriptuRefresh] = useState(0)
  const [recipeCat, setRecipeCat] = useState(null) // heimaskjár → Uppskriftir / Ódýrar uppskriftir
  const [showGriptuHome, setShowGriptuHome] = useState(false)
  const [griptuListId, setGriptuListId] = useState(null)
  // Úr tilboðspósti: /?opna=griptu opnar Gríptu af heimaskjá (aðeins ef notandinn er í tryggðarkerfinu)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('opna') !== 'griptu') return
    if (!pilot) return
    try { window.history.replaceState(null, '', '/') } catch {}
    if (rewardsEnabled && pilot.member) setShowGriptuHome(true)
  }, [pilot, rewardsEnabled])
  // Tilboðspóstur valinn við nýskráningu (user_metadata.offers_opt_in) → vistað í stillingum einu sinni
  useEffect(() => {
    if (!isCloud || !session) return
    const m = session.user && session.user.user_metadata
    if (!m || !m.offers_opt_in) return
    const k = 'tossa.offersApplied.' + session.user.id
    try { if (localStorage.getItem(k)) return } catch {}
    store.setNotifSettings({ offers_email: true }).then(() => { try { localStorage.setItem(k, '1') } catch {} }).catch(() => {})
  }, [session])
  const flashAwards = (r) => {
    const aw = (r && Array.isArray(r.awards)) ? r.awards : []
    if (!aw.length) return
    setGriptuRefresh(x => x + 1)
    for (const a of aw) {
      if (a.result === 'awarded') flash(`🎉 Þú vannst: ${a.prize || a.title}! Kóðinn er undir Gríptu → Vinningarnir þínir.`)
      else if (a.result === 'pending_review') flash(`Vinningur í „${a.title}“ er í yfirferð. Þú færð kóðann þegar kvittunin hefur verið staðfest.`, { warn: true })
      else if (a.result === 'sold_out') flash(`„${a.title}“: því miður eru allir vinningar búnir.`, { warn: true })
      else if (a.kind === 'stamps' && a.stamped) flash(`Stimpill! ${a.stamps} af ${a.required} í „${a.title}“.`)
    }
  }
  // 6.12.2026: Áminningar um skilafrest/ábyrgð fóru AÐEINS með push, og fáir höfðu kveikt á því. Eftir að kvittun er
  // vistuð er spurt einu sinni (á tæki): tilkynningar í símann eða tölvupóstur. Ekkert sjálfgefið — notandinn velur.
  const [remindAsk, setRemindAsk] = useState(false)
  const [remindMsg, setRemindMsg] = useState('')
  const [remindBusy, setRemindBusy] = useState(false)
  const maybeAskRemind = async () => {
    // Gestir fá fyrst boð um að vista aðganginn (nudgeSave) — ekki tvo glugga í einu. Þeir eru spurðir eftir vistun.
    if (!isCloud || !session || session.user?.is_anonymous) return
    try { if (localStorage.getItem('tossa.remindAsked')) return } catch { return }
    try {
      const s = await store.getNotifSettings()
      if (s && (s.push_enabled || s.reminder_email)) { localStorage.setItem('tossa.remindAsked', '1'); return }
    } catch { return }
    setTimeout(() => { setRemindMsg(''); setRemindAsk(true); landingEvent('remind_ask_shown') }, 9000) // eftir innsýnina (2,5 s + 8 s sýning)
  }
  const closeRemind = (ev) => { try { localStorage.setItem('tossa.remindAsked', '1') } catch {} ; setRemindAsk(false); if (ev) landingEvent(ev) }
  const remindPush = async () => {
    landingEvent('remind_push_click')
    if (!pushSupported()) {
      setRemindMsg(/iPhone|iPad/i.test(navigator.userAgent)
        ? 'Á iPhone virka tilkynningar aðeins ef Tossalisti er settur á heimaskjáinn (Deila → „Bæta á heimaskjá“). Veldu tölvupóst í staðinn, eða settu appið á heimaskjáinn og kveiktu á tilkynningum í Stillingum.'
        : 'Þessi vafri styður ekki tilkynningar. Veldu tölvupóst í staðinn.')
      landingEvent('remind_push_unsupported'); return
    }
    setRemindBusy(true)
    try {
      const sub = await enablePush()
      await store.savePushSubscription(sub)
      await store.setNotifSettings({ push_enabled: true })
      landingEvent('remind_push_ok'); closeRemind(); flash('Kveikt á áminningum í símanum')
    } catch (e) { landingEvent('remind_push_fail'); setRemindMsg((e && e.message) || 'Tókst ekki að kveikja á tilkynningum. Veldu tölvupóst í staðinn.') }
    finally { setRemindBusy(false) }
  }
  const remindEmail = async () => {
    landingEvent('remind_email_click')
    if (session?.user?.is_anonymous || !session?.user?.email) { closeRemind(); setShowSaveAcct(true); flash('Vistaðu aðganginn með netfangi til að fá áminningar í tölvupósti'); return }
    setRemindBusy(true)
    try { await store.setNotifSettings({ reminder_email: true, reminder_email_at: new Date().toISOString() }); landingEvent('remind_email_ok'); closeRemind(); flash('Áminningar fara á ' + session.user.email) }
    catch (e) { setRemindMsg('Tókst ekki að vista. Reyndu aftur.') }
    finally { setRemindBusy(false) }
  }
  // Tilkynningaspjald (28.12.2026): fyrsta opnun af heimaskjá. Á iPhone virka tilkynningar aðeins þar, svo þar er rétti staðurinn að spyrja.
  // Leyfisgluggi símans kemur ekki fyrr en ýtt er á „Já“ (síminn spyr aðeins einu sinni). „Ekki núna“ þaggar í 14 daga.
  const [pushCard, setPushCard] = useState(false)
  const [pushCardBusy, setPushCardBusy] = useState(false)
  useEffect(() => {
    if (!isCloud || !session || session.user?.is_anonymous) return
    if (!isStandalone() || !pushSupported()) return
    try { if (typeof Notification === 'undefined' || Notification.permission !== 'default') return } catch { return }
    try { if (Number(localStorage.getItem('tossa.pushCardOff') || 0) > Date.now()) return } catch { return }
    // 31.12.2026: mest 3 birtingar á tæki. Spjaldið birtist áður við hverja opnun þar til svarað var (dæmi: 5 sinnum hjá einum notanda).
    let shownN = 0
    try { shownN = Number(localStorage.getItem('tossa.pushCardShown') || 0) } catch {}
    if (shownN >= 3) return
    let off = false
    store.getNotifSettings().then(v => {
      if (off || (v && v.push_enabled)) return
      try { localStorage.setItem('tossa.pushCardShown', String(shownN + 1)) } catch {}
      setPushCard(true); landingEvent('push_card_shown')
    }).catch(() => {})
    return () => { off = true }
  }, [session?.user?.id])
  const pushCardLater = () => { try { localStorage.setItem('tossa.pushCardOff', String(Date.now() + 14 * 864e5)) } catch {} ; landingEvent('push_card_later'); setPushCard(false) }
  const pushCardYes = async () => {
    landingEvent('push_card_yes'); setPushCardBusy(true)
    try {
      const sub = await enablePush()
      await store.savePushSubscription(sub)
      await store.setNotifSettings({ push_enabled: true })
      try { localStorage.setItem('tossa.remindAsked', '1') } catch {} // ekki spyrja aftur eftir kvittun
      landingEvent('push_card_ok'); setPushCard(false); flash('Kveikt á tilkynningum')
    } catch (e) {
      landingEvent('push_card_fail')
      try { localStorage.setItem('tossa.pushCardOff', String(Date.now() + 14 * 864e5)) } catch {}
      setPushCard(false); flash((e && e.message) || 'Tókst ekki að kveikja á tilkynningum. Þú getur reynt aftur undir Áminningum.', { warn: true })
    } finally { setPushCardBusy(false) }
  }
  // Innsýn eftir hverja kvittun (lib/receiptInsight.js): birtist þegar „Kvittun skráð“/stigaskilaboðin eru farin
  const [tkCard, setTkCard] = useState(null) // Te & Kaffi sýniprufa
  const showInsight = () => {
    if (!isCloud || !session) return
    setTimeout(async () => {
      try {
        const all = await store.getPurchases()
        const mine = (all || []).filter(p => p.user_id === myId)
        const newest = mine.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
        // Te & Kaffi stimpilkort — sýniprufa fyrir stjórnanda (fundur 16.12.2026): Te & Kaffi-vara á kvittun → stimpilkortið opnast
        if (TK_DEMO && isAdmin) { // Te & Kaffi sýniprufa slökkt 21.12.2026 (ÓJ&K-fundur)
          const st = tkStamps(all || [], myId)
          if (st.lastHadTk) { setTkCard({ count: st.count, lastTk: st.lastTk }); landingEvent('tk_demo_stamp', { once: false }); return }
        }
        const ins = receiptInsight(newest, all || [])
        if (ins) { flash(ins.text, { ms: 8000 }); landingEvent('insight_' + ins.type, { once: false }) }
      } catch {}
    }, 2500)
  }
  const savePurchase = async (purchase) => {
    const r = await store.addPurchase({ ...purchase, list_id: list?.id || null })
    // Merkja vörur á listanum sem keyptar ef þær passa við kvittunina
    let checked = 0
    if (list && list.type === 'shopping') {
      const ids = matchListItems(list.items, purchase.items)
      const toCheck = list.items.filter(i => ids.includes(i.id) && !i.checked)
      for (const it of toCheck) { try { await store.toggleItem(list.id, it) } catch (e) {} }
      if (toCheck.length) { await reload(list.id); checked = toCheck.length }
    }
    await loadPurchases(); loadMyRewards(); flashAwards(r)
    if (r && r.earned > 0) flash(`+${Math.round(r.earned)} Gríptu stig!${checked ? ` · ${checked} vörur merktar keyptar` : ''}${r.rewardNote === 'unverified' ? ' Aðeins kvittanastig — línurnar stemmdu ekki við samtöluna. Skannaðu nær fyrir vörustig.' : ''}`, r.rewardNote === 'unverified' ? { warn: true } : {})
    else if (checked) flash(checked + ' vörur merktar keyptar')
    else if (r && REWARD_NOTE[r.rewardNote] && r.rewardNote !== 'already' && r.rewardNote !== 'disabled') flash(REWARD_NOTE[r.rewardNote], { warn: true })
    else flash('Kvittun skráð')
    showInsight()
    maybeAskRemind()
  }
  // Af hverju kvittun gaf engin stig — notandinn á að skilja það án þess að skrifa okkur.
  const REWARD_NOTE = {
    not_in_pilot: 'Kvittun skráð, en engin stig: Gríptu stig eru í lokaðri prufu. Hafðu samband ef þú vilt vera með.',
    too_old: 'Kvittun skráð, en engin stig: stig fást aðeins fyrir kvittanir yngri en 14 daga.',
    daily_limit: 'Kvittun skráð, en engin stig: hámark þrjár kvittanir á dag gefa stig. Kvittunin er geymd.',
    duplicate: 'Kvittun skráð, en engin stig: þessi kvittun hefur þegar verið skönnuð og gefið stig.',
    outside_campaign: 'Kvittun skráð, en engin vörustig: herferðin nær ekki yfir kaupdaginn á kvittuninni.',
    no_scan: 'Kvittun skráð, en engin stig: stig fást aðeins fyrir kvittanir sem eru skannaðar með myndavélinni.',
    unverified: 'Kvittun skráð, en aðeins kvittanastig: línurnar stemmdu ekki við samtöluna, svo vörustig voru ekki reiknuð. Skannaðu nær og í betri birtu til að fá vörustig.',
    award_failed: 'Kvittun skráð. Náðist ekki að reikna stigin núna — þau bætast við þegar appið nær sambandi næst.',
    already: 'Kvittun skráð.',
    disabled: 'Kvittun skráð.',
  }
  // Skrá kvittun beint úr listavalmynd (engin tenging við ákveðinn lista)
  const scanReceiptMenu = async (purchase, opts) => {
    const tripList = !demoReceipt && receiptListId ? lists.find(l => l.id === receiptListId) : null
    const r = await store.addPurchase({ ...purchase, list_id: receiptListId || null })
    // Kvittun skönnuð úr innkaupalista (lok búðarferðar): hakaðar vörur hreinsast af listanum — ferðin er búin.
    // Óhakaðar vörur standa eftir fyrir næstu ferð.
    if (tripList && tripList.type === 'shopping') {
      const done = (tripList.items || []).filter(i => i.checked)
      if (done.length) {
        try {
          for (let k = 0; k < done.length; k += 8) await Promise.all(done.slice(k, k + 8).map(i => store.removeItem(tripList.id, i.id)))
          await reload(currentId)
        } catch (e) { /* hreinsun má ekki stöðva vistun kvittunar */ }
      }
    }
    await loadPurchases(); loadMyRewards(); flashAwards(r)
    setShowReceipt(false); setReceiptListId(null)
    try { localStorage.setItem('korfan.budgetintro', '1') } catch (e) {} // kynningargluggi bókhalds óþarfur: niðurstaðan sést strax
    if (demoReceipt) { setDemoReceipt(false); goBudget(); flash('Svona lítur bókhaldið út — prófaðu næst með þinni eigin kvittun'); nudgeSave('receipt'); return }
    goBudget() // beint í niðurstöðuna: útgjöldin flokkuð
    nudgeSave('receipt')
    if (r && r.earned > 0) flash(`+${Math.round(r.earned)} Gríptu stig!${r.rewardNote === 'outside_campaign' ? ' Varan á kvittuninni er utan herferðartímabils, svo aðeins kvittanastig.' : r.rewardNote === 'unverified' ? ' Aðeins kvittanastig — línurnar stemmdu ekki við samtöluna. Skannaðu nær fyrir vörustig.' : ''}`, ['outside_campaign', 'unverified'].includes(r.rewardNote) ? { warn: true } : {})
    else if (r && REWARD_NOTE[r.rewardNote] && r.rewardNote !== 'already' && r.rewardNote !== 'disabled') flash(REWARD_NOTE[r.rewardNote], { warn: true })
    else flash(opts && opts.auto ? 'Kvittunin er vistuð. Þú getur breytt henni eða eytt hér í bókhaldinu.' : 'Kvittun skráð')
    showInsight()
    maybeAskRemind()
  }
  const deletePurchase = async (id) => { await store.deletePurchase(id); await loadPurchases() }
  const updatePurchase = async (id, patch) => { await store.updatePurchase(id, patch); await loadPurchases() }
  const setPurchaseCat = async (id, cat) => { await store.setPurchaseCategory(id, cat); await loadPurchases() }
  const setItemCat = async (id, cat, name) => {
    await store.setItemCategory(id, cat)
    if (name && cat) {
      await store.learnCategory(name, cat)
      const map = await store.getLearnedCategories().catch(() => null)
      if (map) setLearnedCategories(map)
    }
    await loadPurchases()
  }
  // Margar vörulínur í einu (bókhald → Vörur → haka við → breyta flokki): ein endurhleðsla í lokin
  const setItemsCat = async (items, cat) => {
    const ids = (items || []).filter(x => x && x.id != null)
    for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(x => store.setItemCategory(x.id, cat)))
    if (cat) {
      const names = [...new Set(ids.map(x => (x.name || '').trim()).filter(Boolean))]
      for (const n of names) await store.learnCategory(n, cat)
      const map = await store.getLearnedCategories().catch(() => null)
      if (map) setLearnedCategories(map)
    }
    await loadPurchases()
    flash(ids.length + (ids.length === 1 ? ' vara færð' : ' vörur færðar') + ' í nýjan flokk')
  }
  const setQty = async (it, qty) => { await store.setQty(list.id, it.id, qty); await reload(list.id) }
  const setDue = async (it, due) => { await store.setDue(list.id, it.id, due); await reload(list.id) }
  const setWeekday = async (it, wd) => { await store.setWeekday(list.id, it.id, wd); await reload(list.id) }
  const setTime = async (it, t) => { await store.setTime(list.id, it.id, t); await reload(list.id) }
  const recategorize = async (it, dept) => {
    await store.setItemDept(list.id, it.id, dept)
    try { await store.addCustomProduct(it.name, dept) } catch (e) { /* ekki bagalegt */ }
    await reload(list.id)
    store.getCustomProducts().then(setCustomProducts).catch(() => {})
  }
  const myId = isCloud ? session?.user?.id : 'me'
  const personOf = (it) => it.assignee_kid
    ? { kind: 'kid', id: it.assignee_kid }
    : { kind: 'user', id: it.assignee || myId }
  // Fögnuður þegar verk klárast: konfetti/hljóð + stig, og auka-fögnuður við level-up.
  const cheerCompletion = (it) => {
    const pts = it.points ?? 10
    const person = personOf(it)
    const before = totalPoints(completions, person)
    const crossed = levelFor(before).level !== levelFor(before + pts).level
    if (crossed) { celebrateLevelUp(); flash('Nýtt borð: ' + levelFor(before + pts).title + '!') }
    else { celebrate(pts); flash('+' + pts + ' stig') }
  }
  const togglingRef = useRef(new Set())
  // Bráðabirgðabreyting á vörum lista (birtist strax) + ein endurhleðsla þegar allar skrifanir eru búnar
  const writes = useRef(0)
  const reloadTimer = useRef(null)
  const patchItems = (listId, fn) => setLists(ls => ls.map(l => l.id === listId ? { ...l, items: fn(l.items || []) } : l))
  const scheduleReload = (listId) => {
    clearTimeout(reloadTimer.current)
    reloadTimer.current = setTimeout(() => { if (writes.current > 0) scheduleReload(listId); else reload(listId) }, 700)
  }
  const toggleItem = async (it, done) => {
    // Vörn gegn tvísmelli: hunsa endurtekinn smell á sama verk á meðan sá fyrri er í vinnslu.
    if (togglingRef.current.has(it.id)) return
    togglingRef.current.add(it.id)
    const isChore = list.type === 'task' || list.type === 'schedule'
    const recurring = it.recurrence && it.recurrence !== 'none'
    const lid = list.id
    if (String(it.id).startsWith('tmp-')) { togglingRef.current.delete(it.id); return } // ekki vistað enn
    if (!recurring) patchItems(lid, items => items.map(i => i.id === it.id ? { ...i, checked: !it.checked, completed_by: it.checked ? null : myId } : i))
    writes.current++
    try {
      if (recurring) {
        if (done) {
          await store.uncompleteItem(list.id, it, it.recurrence === 'daily' ? startOfTodayISO() : startOfWeekISO())
        } else {
          await store.completeItem(list.id, it)
          cheerCompletion(it)
        }
      } else {
        const wasDone = it.checked
        if (!wasDone && isChore) cheerCompletion(it)
        await store.toggleItem(lid, it, { chore: isChore })
      }
      if (isChore) store.getCompletions(lid).then(setCompletions).catch(() => {})
    } catch (e) {
      if (!recurring) patchItems(lid, items => items.map(i => i.id === it.id ? { ...i, checked: it.checked, completed_by: it.completed_by } : i))
      flash('Ekki tókst að vista hakið. Athugaðu netsambandið og reyndu aftur.', { warn: true })
    } finally {
      writes.current--
      togglingRef.current.delete(it.id)
      scheduleReload(lid)
    }
  }
  const removeItem = async (it) => {
    const lid = list.id
    if (String(it.id).startsWith('tmp-')) return
    patchItems(lid, items => items.filter(i => i.id !== it.id))
    writes.current++
    try { await store.removeItem(lid, it.id) }
    catch (e) { flash('Ekki tókst að eyða „' + it.name + '“. Reyndu aftur.', { warn: true }) }
    finally { writes.current--; scheduleReload(lid) }
  }
  // Lok innkaupaferðar: hreinsa allar hakaðar vörur af listanum í einu (ein endurhleðsla)
  const clearChecked = async () => {
    const done = (list.items || []).filter(i => i.checked)
    if (!done.length) return
    for (let k = 0; k < done.length; k += 8) await Promise.all(done.slice(k, k + 8).map(i => store.removeItem(list.id, i.id)))
    await reload(list.id)
    flash(done.length + (done.length === 1 ? ' keypt vara hreinsuð' : ' keyptar vörur hreinsaðar') + ' af listanum')
  }
  const assignItem = async (it, person) => { await store.assignItem(list.id, it.id, person); await reload(list.id) }
  const setPoints = async (it, pts) => { await store.setPoints(list.id, it.id, pts); await reload(list.id) }
  const setRecurrence = async (it, rec) => { await store.setRecurrence(list.id, it.id, rec); await reload(list.id) }
  const setReminder = async (it, enabled) => { await store.setItemReminder(it.id, { enabled, at: it.reminder_at || null }); await reload(list.id) }
  const setReminderFull = async (it, data) => { await store.setItemReminderFull(it.id, data); await reload(list.id) }
  const setItemImage = async (it, image) => { await store.setItemImage(list.id, it.id, image); await reload(list.id) }
  const createKid = async (data) => { await store.createKid(list.id, data); await loadKids(list.id) }
  const updateKid = async (id, patch) => { await store.updateKid(id, patch); await loadKids(list.id) }
  const deleteKid = async (id) => { await store.deleteKid(id); await loadKids(list.id); await reload(list.id) }
  const createReward = async (data) => { await store.createReward(list.id, data); await loadRewards(list.id) }
  const updateReward = async (id, patch) => { await store.updateReward(id, patch); await loadRewards(list.id) }
  const deleteReward = async (id) => { await store.deleteReward(id); await loadRewards(list.id) }
  const redeemReward = async (reward, person) => {
    await store.redeemReward(list.id, reward, person)
    await loadRedemptions(list.id)
    celebrate(20); flash(reward.title + ' leyst út!')
  }
  const deleteRedemption = async (id) => { await store.deleteRedemption(id); await loadRedemptions(list.id) }

  const confirmAddRecipe = async (recipe, pick, lines) => {
    // pick = id á lista, eða { newName, reuseId } þegar notandinn stofnar nýjan lista
    let listId = pick, target, created = false
    if (pick && typeof pick === 'object') {
      if (pick.reuseId) { await store.renameList(pick.reuseId, pick.newName); listId = pick.reuseId }
      else { const l = await store.createList(pick.newName, 'shopping'); listId = l.id }
      target = { name: pick.newName, items: [] }; created = true
      landingEvent('recipe_new_list')
    } else target = lists.find(l => l.id === listId)
    const existing = new Set((target ? target.items : []).map(i => i.name))
    const toAdd = lines.filter(n => !existing.has(n.toLowerCase()))
    if (toAdd.length) await store.addManyItems(listId, toAdd)
    try { await store.recordRecipeUse(recipe.id) } catch (e) { /* ekki bagalegt */ }
    setPendingRecipe(null)
    setView('list')
    setCurrentId(listId)
    await reload(listId)
    setTab('list')
    flash(created
      ? `Listinn „${target.name}“ er kominn með ${toAdd.length} hráefni`
      : toAdd.length
        ? `${toAdd.length} hráefni bætt á „${target ? target.name : ''}“`
        : 'Öll hráefni voru þegar á listanum')
    landingEvent('recipe_added')
    // Gestur: engin sprettigluggi (26.12.2026, ósk Sverris) — aðeins hógvær lína í gestastikunni
    if (isAnon) setSaveHint('items')
  }
  // Opnar alltaf glugga þar sem hægt er að af-haka hráefni og velja lista.
  useEffect(() => {
    return // óvirkt: lendingarskjárinn (WelcomeGuest) býður nú þrjá valkosti
    if (!isAnon || welcomeDone || loading || quickStart) return
    if (!session?.user?.user_metadata?.auto) return
    if (purchases.length || lists.some(l => (l.items || []).length > 0)) return
    (async () => {
      let l = lists.find(x => x.type === 'shopping')
      if (!l) { l = await store.createList('Innkaupalisti', 'shopping'); await reload(l.id) }
      switchList(l.id)
      try { localStorage.setItem('tossa.welcomed', '1') } catch {}
      setWelcomeDone(true); setQuickStart(true)
    })().catch(() => {})
  }, [isAnon, welcomeDone, loading, lists.length])
  // 27.12.2026: einn smellur. Með listavali kláruðu 3 af 15 sem smelltu; án þess 3 af 5. Glugginn (velja lista, af-haka hráefni)
  // birtist nú aðeins þeim sem eiga tvo eða fleiri raunverulega innkaupalista. Tómir sjálfgefnir listar teljast ekki með.
  const addingRecipe = useRef(false)
  const addRecipe = async (recipe, servings) => {
    landingEvent('recipe_add_click')
    const shop = lists.filter(l => !l.type || l.type === 'shopping')
    const real = shop.filter(l => !(['Innkaupalisti', 'Vikuinnkaup', 'Nýr listi'].includes(l.name) && !(l.items || []).length))
    if (real.length >= 2) { setPendingRecipe({ recipe, servings }); return }
    if (addingRecipe.current) return
    addingRecipe.current = true
    try {
      const t = real[0] || shop[0]
      const lines = recipe.ingredients.map(ing => ingredientLine(ing, (servings || recipe.serves) / recipe.serves))
      landingEvent('recipe_add_direct')
      await confirmAddRecipe(recipe, t ? t.id : { newName: 'Innkaupalisti', reuseId: null }, lines)
    } catch (e) { flash('Tókst ekki að setja á listann. Reyndu aftur.') }
    finally { addingRecipe.current = false }
  }
  // Krónuuppskrift → innkaupalisti: hver vara með mynd, vörunúmeri, verði og magni (sleppir því sem er þegar á listanum)
  const addKronanToList = async (listId, products) => {
    const l = lists.find(x => x.id === listId)
    const have = new Set(((l && l.items) || []).filter(i => !i.checked).map(i => i.name))
    let n = 0
    for (const p of products) {
      if (have.has(p.name.toLowerCase().trim())) continue
      await store.addItem(listId, p.name, { image: p.image, sku: p.sku, price: p.price, source: 'kronan', qty: p.qty })
      n++
    }
    await reload(currentId)
    flash(n + (n === 1 ? ' vara sett' : ' vörur settar') + ' á „' + ((l && l.name) || 'listann') + '“')
    return n
  }

  const createList = async (name, type = 'shopping') => {
    const l = await store.createList(name, type)
    await reload(l.id); setShowLists(false); setView('list'); setCurrentId(l.id); setTab('list'); flash('Listinn „' + name + '“ búinn til')
  }
  const createFromTemplate = async (tpl) => {
    const l = await store.createList(tpl.name, tpl.type)
    if (tpl.items && tpl.items.length) await store.addManyItems(l.id, tpl.items)
    await reload(l.id); setShowLists(false); setView('list'); setCurrentId(l.id); setTab('list'); flash('Listinn „' + tpl.name + '“ búinn til')
  }
  const switchList = async (id) => { setView('list'); setCurrentId(id); setShowLists(false); setTab('list') }
  const goHome = () => { setView('home') }
  const goBudget = () => { setView('budget') }
  // Bókhaldssýn: ný útgjaldafærsla er persónuleg (engum lista tengd).
  const addExpense = async (data) => { const r = await store.addPurchase({ ...data, list_id: null }); await loadPurchases(); loadMyRewards(); if (r && r.earned > 0) flash(`+${Math.round(r.earned)} Gríptu stig!`) }
  const duplicateList = (l) => {
    const proposed = l.name + ' (afrit)'
    setDialog({
      title: 'Afrita lista', input: true, defaultValue: proposed, confirmLabel: 'Afrita',
      onConfirm: async (name) => {
        const nl = await store.duplicateList(l.id, (name || '').trim() || proposed)
        await reload(nl.id); setShowLists(false); flash('Listi afritaður')
      },
    })
  }
  const renameList = (l) => {
    setDialog({
      title: 'Endurnefna lista', input: true, defaultValue: l.name, confirmLabel: 'Vista',
      onConfirm: async (name) => {
        const trimmed = (name || '').trim()
        if (!trimmed || trimmed === l.name) return
        await store.renameList(l.id, trimmed); await reload(l.id); flash('Nafni breytt')
      },
    })
  }
  const signOut = async () => {
    if (isAnon && !window.confirm('Þú ert ekki með vistaðan aðgang. Ef þú skráir þig út glatast listarnir þínir. Halda áfram?')) return
    // 14.12.2026: notandi (f. 1948) skráði sig út í hvert sinn og þurfti svo netfang + lykilorð aftur. Appið man innskráninguna,
    // svo við minnum á það áður en skráð er út.
    if (!isAnon && !window.confirm('Þú þarft ekki að skrá þig út. Appið man þig, og næst þegar þú opnar Tossalista ertu enn innskráð(ur).\n\nViltu samt skrá þig út?')) { landingEvent('signout_cancel', { once: false }); return }
    landingEvent('signout', { once: false })
    if (isCloud) await supabase.auth.signOut()
    setSession(null); setLists([]); setCurrentId(null); setError(''); setLoading(false)
  }
  const deleteList = (l) => {
    const mine = !l.owner || l.owner === myId
    if (!mine) {
      // Listi sem einhver annar á: maður fer af honum (eyðir honum ekki fyrir hinum)
      setDialog({
        title: 'Fara af lista?', message: 'Þú hættir að sjá „' + l.name + '“. Listinn helst óbreyttur hjá hinum. Til að komast aftur þarftu nýtt boð.', danger: true, confirmLabel: 'Fara af lista',
        onConfirm: async () => {
          try { await store.leaveList(l.id); if (currentId === l.id) setCurrentId(null); await reload(); flash('Þú ert farin(n) af „' + l.name + '“') }
          catch (e) { flash(e?.message || 'Ekki tókst að fara af listanum', { warn: true }) }
        },
      })
      return
    }
    if (lists.filter(x => !x.owner || x.owner === myId).length <= 1) { flash('Þú þarft að eiga a.m.k. einn lista'); return }
    setDialog({
      title: 'Eyða lista?', message: 'Eyða „' + l.name + '“?' + (l.shared ? ' Hann hverfur líka hjá öllum sem þú deildir honum með.' : '') + ' Þetta er ekki hægt að afturkalla.', danger: true, confirmLabel: 'Eyða',
      onConfirm: async () => {
        try { await store.deleteList(l.id); if (currentId === l.id) setCurrentId(null); await reload() }
        catch (e) { flash(e?.message || 'Ekki tókst að eyða listanum', { warn: true }) }
      },
    })
  }
  const openShare = (l) => {
    if (!isCloud) { flash('Deiling krefst innskráningar'); return }
    setSharing(l)
  }
  const inviteLink = async (l) => {
    try {
      const token = await store.createInvite(l.id)
      return window.location.origin + '/?invite=' + token
    } catch (e) { flash('Tókst ekki að búa til hlekk'); return '' }
  }
  const emailInvite = async (l, email) => {
    if (!email) return 'error'
    // Skilar stöðu svo deilingarglugginn geti sýnt hvað gerðist: 'shared' | 'guest' | 'rate' | 'self' | 'error'.
    // Viðtakandinn er ALDREI settur beint á listann; hann velur sjálfur að ganga í hann með hlekknum (einnota).
    const r = await store.sendInviteEmail(l.id, email)
    if (r === 'ok') { setSharing(null); flash('Boð sent á ' + email + '. Listinn birtist hjá viðkomandi þegar boðið er opnað.'); landingEvent('invite_email', { once: false }); return 'shared' }
    return r
  }

  if (!authReady) return null
  // griptu.is — framdyr vörumerkja. Sama kóði, annað lén (eða ?griptu til að keyra local).
  // Staðfesting verðlaunakóða: /k/<kóði> — opin öllum, án innskráningar (starfsmaður skannar QR úr síma notanda)
  const codeMatch = typeof window !== 'undefined' && /^\/k\/([A-Za-z0-9-]{4,40})\/?$/.exec(window.location.pathname)
  if (codeMatch) return <CodeCheck code={decodeURIComponent(codeMatch[1]).toUpperCase()} />
  // Afskráning af tilboðspósti: /afskra?t=<tóki> — engin innskráning
  if (typeof window !== 'undefined' && /^\/afskra\/?$/.test(window.location.pathname)) return <Unsubscribe token={new URLSearchParams(window.location.search).get('t')} />
  // Tól stjórnanda: /vorumyndir — skanna vöru, velja mynd (Open Food Facts eða eigin), vista í vörubanka
  if (typeof window !== 'undefined' && /^\/vorumyndir\/?$/.test(window.location.pathname) && isCloud && session?.user?.email === 'sigursveinsson@gmail.com') {
    return <ProductImageTool onClose={() => { loadGeneric(); window.location.assign('/') }} />
  }
  // Skráning á póstlista úr velkomupósti: /postlisti?t=<tóki>
  if (typeof window !== 'undefined' && /^\/postlisti\/?$/.test(window.location.pathname)) return <JoinOffers token={new URLSearchParams(window.location.search).get('t')} />
  if (isGriptu) {
    const adminHere = isCloud && session?.user?.email === 'sigursveinsson@gmail.com'
    if (isCloud && session && brandUser === undefined) return null
    if (isCloud && session && (brandUser || adminHere) && griptuDash) {
      return <BrandDashboard brandUser={brandUser || null} onClose={() => setGriptuDash(false)} onSignOut={signOut} />
    }
    return <GriptuLanding session={isCloud ? session : null} onSignOut={signOut}
      onOpenDashboard={(brandUser || adminHere) ? () => setGriptuDash(true) : null} />
  }
  if (isCloud && !session && autoGuest === 'pending') return <div className="empty">Opna Tossalista…</div>
  if (isCloud && !session) return <>{toast && <div className="toast" onClick={() => setToast('')}>{toast.warn ? toast.msg : toast}</div>}<Auth /></>
  // „Gleymt lykilorð?“-hlekkur opnaður: velja nýtt lykilorð áður en lengra er haldið.
  if (isCloud && session && pwReset) return <ResetPassword onDone={finishPwReset} />
  // Vörumerkjanotandi (t.d. Nathan): beint í mælaborðið — hvorki prófíl, samþykki né listar.
  if (isCloud && session && brandUser === undefined) return null
  // Vörumerkjanotandi lendir í mælaborðinu en getur opnað appið sjálft (hann er líka neytandi og þarf að
  // sjá hvernig stigin birtast). Gögn annarra eru varin af RLS, ekki með því að fela appið.
  if (isCloud && session && brandUser && brandView === 'dash') {
    return <BrandDashboard brandUser={brandUser} onClose={() => {}} onSignOut={signOut} onOpenApp={() => setBrandViewP('app')} />
  }
  // Heildsalanotandi í appinu: skjáir án hauss (prófíll, samþykki, tómur listi, villa) fá fastan borða til baka í mælaborðið.
  const brandBar = (isCloud && session && brandUser && brandView === 'app')
    ? <button className="brand-bar" onClick={() => setBrandViewP('dash')}><IconChartBar size={16} stroke={2} /> Mælaborð {brandUser.name}</button>
    : null
  const withBar = (el) => brandBar ? <>{brandBar}{el}</> : el
  // Gestir (prufa án skráningar) sleppa nafni/lit — sá skjár kemur þegar aðgangur er vistaður.
  if (isCloud && session && !isAnon && profileLoaded && (!profile || !profile.name) && !deferProfile) {
    return withBar(<ProfileSetup initial={profile?.name ? profile : { ...(profile || {}), name: ((session?.user?.user_metadata?.full_name || session?.user?.user_metadata?.name || '').split(' ')[0]) }} onSave={saveProfile} />)
  }
  if (isCloud && session && !isAnon && profileLoaded && profile && profile.name && !profile.consent_at) {
    return withBar(<ConsentNotice onAccept={async () => { await store.recordConsent('v1'); setProfile(p => ({ ...(p || {}), consent_at: new Date().toISOString(), consent_version: 'v1' })) }} />)
  }
  if (loading) return withBar(<div className="empty">Hleð…</div>)
  if (error && !list) return withBar(
    <div className="empty" style={{ padding: '0 24px' }}>
      <p>Eitthvað fór úrskeiðis við að sækja gögnin:</p>
      <p style={{ color: 'var(--accent)', wordBreak: 'break-word' }}>{error}</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          onClick={() => { setLoading(true); reload() }}
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)', border: 'none', borderRadius: 12, padding: '12px 18px', fontSize: 15, fontWeight: 600 }}
        >Reyna aftur</button>
        {isCloud && (
          <button
            onClick={signOut}
            style={{ background: 'transparent', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: 12, padding: '12px 18px', fontSize: 15 }}
          >Skrá út og inn aftur</button>
        )}
      </div>
    </div>
  )
  if (!list && view !== 'home' && view !== 'budget') return withBar(
    <div className="empty">
      <p>Enginn listi enn.</p>
      <button
        onClick={() => createList('Vikuinnkaup')}
        style={{ background: 'var(--accent)', color: 'var(--accent-ink)', border: 'none', borderRadius: 12, padding: '12px 18px', fontSize: 15, fontWeight: 600 }}
      >Búa til lista</button>
    </div>
  )

  const showHome = view === 'home'
  const showBudget = view === 'budget'
  const isBudget = list?.type === 'budget'
  const open = list ? list.items.filter(i => !i.checked).length : 0
  const isAdmin = isCloud && session?.user?.email === 'sigursveinsson@gmail.com'
  // Sýnidæmi fyrir kynningar (21.12.2026): stjórnandi sér tilboð ÓJ&K í Gríptu. Slökkva: localStorage tossa.griptuDemo = 'off'
  setOffersDemo(isAdmin ? 'ojk' : null)
  const isShopping = list?.type === 'shopping'
  const showHouseNudge = !!(isCloud && session && !isAnon && houseLoaded && !houseNudgeOff && !houseAsk && (showHome || showBudget)
    && purchases.filter(p => p.user_id === myId).length >= 2
    && !household.some(h => (h.members || []).some(m => !m.me)))
  // Listi sem annar á og mér var boðið á: vörurnar sjást efst og „vistaðu aðganginn“ kemur neðan við þær
  const sharedToMe = !!(isCloud && list && list.owner && myId && list.owner !== myId)
  let invitedBy = ''
  try { const iv = JSON.parse(localStorage.getItem('tossa.invited') || 'null'); if (iv && list && iv.listId === list.id) invitedBy = iv.by || '' } catch {}
  // Gríptu-flipi: aðeins fyrir notendur í tryggðarkerfinu (boðshópur, t.d. Nathan-herferð). Útgjöld/bókhald
  // eru áfram aðgengileg af heimasíðu og úr fellivalmynd (Listarnir mínir → Bókhald).
  const showGriptuTab = isShopping && rewardsEnabled && !!(pilot && pilot.member)
  const griptuInList = (name) => {
    const n = String(name || '').toLowerCase().trim()
    return !!(list && list.items.some(i => !i.checked && String(i.name || '').toLowerCase().trim() === n))
  }
  const griptuAdd = async (name, image) => {
    const exists = list.items.some(i => i.name === String(name).toLowerCase().trim())
    await addItem(name, undefined, undefined, undefined, image) // sýnir sjálft „er nú þegar á listanum“ ef svo er
    if (!exists) flash('„' + name + '“ sett á listann')
  }
  // Gríptu af heimaskjá: enginn listi er opinn, svo notandinn velur innkaupalista (sjálfgefið sá síðast opni / fyrsti).
  const inGriptu = rewardsEnabled && !!(pilot && pilot.member)
  const shoppingLists = lists.filter(l => l.type === 'shopping')
  const griptuTarget = shoppingLists.find(l => l.id === griptuListId) || shoppingLists.find(l => l.id === currentId) || shoppingLists[0] || null
  const griptuHomeInList = (name) => {
    const n = String(name || '').toLowerCase().trim()
    return !!(griptuTarget && griptuTarget.items.some(i => !i.checked && String(i.name || '').toLowerCase().trim() === n))
  }
  const griptuHomeAdd = async (name, image, listId) => {
    const t = (listId && shoppingLists.find(l => l.id === listId)) || griptuTarget
    if (!t) { flash('Búðu fyrst til innkaupalista'); return }
    const n = String(name).toLowerCase().trim()
    if (t.items.some(i => String(i.name || '').toLowerCase().trim() === n)) { flash(name + ' er nú þegar á „' + t.name + '“'); return }
    try {
      await store.addItem(t.id, name, { dept: customDept[n] || departmentFor(name), image })
      await reload()
      flash('„' + name + '“ sett á „' + t.name + '“')
    } catch (e) { flash('Tókst ekki að setja á listann. Reyndu aftur.', { warn: true }) }
  }
  const firstTabLabel = list?.type === 'schedule' ? 'Skema' : list?.type === 'task' ? 'Verkefni' : list?.type === 'budget' ? 'Bókhald' : list?.type === 'wish' ? 'Óskalisti' : list?.type === 'watch' ? 'Kaupa seinna' : 'Innkaupalisti'

  // „Opna í Chrome“ / „Opna í ytri vafra“ birtist fyrst þegar gestur hefur gert eitthvað sem er þess virði að geyma
  const guestActed = purchases.length > 0 || lists.some(l => (l.items || []).length > 0)
  return (
    <div className="app">
      {showOnboarding && brandBar}
      {isAnon && !welcomeDone && !loading && purchases.length === 0 && !lists.some(l => (l.items || []).length > 0) && (
        <WelcomeGuest
          onScan={() => { setWelcomeDone(true); setReceiptListId(null); setShowReceipt(true) }}
          onDemo={() => { setWelcomeDone(true); setReceiptListId(null); setDemoReceipt(true); setShowReceipt(true) }}
          onVoice={async () => {
            primeAudio() // iPhone: ræsa hljóðvinnslu innan smellsins, áður en beðið er eftir nokkru
            setWelcomeDone(true)
            let l = lists.find(x => x.type === 'shopping')
            if (!l) { l = await store.createList('Innkaupalisti', 'shopping'); await reload(l.id) }
            switchList(l.id)
            setQuickStart(true) // ef hljóðnemi er ekki í boði: skrifa í staðinn
            setVoiceNow(Date.now()) // upptaka hefst strax á listanum
          }}
          onList={async () => {
            // Sameiginlegur listi: búa til (eða nota fyrirliggjandi) og opna deilingargluggann strax
            setWelcomeDone(true)
            let l = lists.find(x => x.type === 'shopping')
            if (!l) { l = await store.createList('Innkaupalisti', 'shopping'); await reload(l.id) }
            switchList(l.id)
            setQuickStart(true) // „Hvað vantar?“: skrifa vörurnar beint
          }}
          onSkip={() => setWelcomeDone(true)}
        />
      )}
      {isAnon && (
        <div className="guest-bar">
          <span>{saveHint === 'receipt' ? 'Kvittunin er bara geymd í þessum vafra' : saveHint === 'items' ? 'Listinn er bara geymdur í þessum vafra' : 'Þú ert að prófa Tossalista'}</span>
          <button className={saveHint ? 'hl' : ''} onClick={() => setShowSaveAcct(saveHint || true)}><b>Stofna aðgang</b></button>
          <button onClick={guestSignIn}>Skrá inn</button>
          {guestActed && escHint === 'ios' && (
            <div className="ios-hint">
              <span>Svo listarnir geymist: ýttu á <b>•••</b> → <b>Opna í ytri vafra</b></span>
              <button onClick={escCopy}>{escCopied ? 'Afritað ✓' : 'Afrita hlekk'}</button>
              <button aria-label="Loka" onClick={() => { landingEvent('escape_stay'); setEscHint(null) }}>×</button>
            </div>
          )}
          {guestActed && escHint === 'android' && (
            <div className="ios-hint">
              <span>Svo listarnir geymist og þú getur sett appið á heimaskjá</span>
              <button onClick={escOpenChrome}>Opna í Chrome</button>
              <button aria-label="Loka" onClick={() => { landingEvent('escape_stay'); setEscHint(null) }}>×</button>
            </div>
          )}
        </div>
      )}
      {inviteJoined && (
        <div className="invite-joined">
          <span><b>{inviteJoined.household ? 'Þú ert komin(n) í heimilið' : 'Þú ert á listanum'}{inviteJoined.list ? ' „' + inviteJoined.list + '“' : ''}</b>{inviteJoined.by ? ' sem ' + inviteJoined.by + ' deildi með þér' : ''}. Allt sem þið bætið við eða hakið við sést hjá ykkur báðum.{isAnon ? <> Með því að nota appið samþykkir þú <a href="/personuvernd.html" target="_blank" rel="noopener">persónuverndarstefnuna</a>.</> : null}
            {inviteNamed ? <div className="ij-ok">Takk, {inviteNamed.split(' ')[0]}.</div>
              : (isAnon && !(profile && profile.name)) ? (
                <div className="ij-name">
                  <input value={inviteName} onChange={e => setInviteName(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveInviteName()} placeholder={inviteJoined.by ? 'Hvað heitirðu? Þá sér ' + inviteJoined.by + ' það' : 'Hvað heitirðu?'} maxLength={40} autoComplete="given-name" aria-label="Nafnið þitt" />
                  <button onClick={saveInviteName} disabled={!inviteName.trim()}>Vista</button>
                </div>
              ) : null}</span>
          <button aria-label="Loka" onClick={() => setInviteJoined(null)}>×</button>
        </div>
      )}
      {showSaveAcct && <SaveAccount reason={showSaveAcct} onClose={() => setShowSaveAcct(false)} onSaved={() => { setShowSaveAcct(false); flash('Aðgangurinn er vistaður') }} />}
      <div className="header">
        <div className="header-top">
          <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true" style={{ flex: 'none' }}>
            <rect x="6" y="6" width="52" height="52" rx="14" fill="#ffffff" />
            <polyline points="20,33 29,42 45,24" fill="none" stroke="#f5a623" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {showHome
            ? <button className="listbtn" onClick={() => setShowLists(true)} title="Listarnir mínir"><IconList size={18} stroke={1.9} /> Heim <IconChevronDown size={15} stroke={2} /></button>
            : <button className="home-btn" onClick={goHome} title="Heim" aria-label="Heim"><IconHome size={20} stroke={1.75} />{homeUnseen && <span className="home-ping" />}</button>}
          <span className="header-spacer" />
          <button className="admin-btn head-bell" onClick={() => { if (isCloud && session) { landingEvent('inbox_open', { once: false }); setShowInbox(true) } else setShowNotif(true) }} title="Tilkynningar" aria-label={inboxUnread ? 'Tilkynningar, ' + inboxUnread + ' nýjar' : 'Tilkynningar'}><IconBell size={20} stroke={1.75} />{inboxUnread > 0 && <i>{inboxUnread > 9 ? '9+' : inboxUnread}</i>}</button>
          {isAdmin && <button className="admin-btn" onClick={() => setShowAdmin(true)} title="Stjórnborð" aria-label="Stjórnborð"><IconChartBar size={20} stroke={1.75} /></button>}
          {!isAdmin && brandUser && <button className="brand-dash-btn" onClick={() => setBrandViewP('dash')} title={`Mælaborð ${brandUser.name}`}><IconChartBar size={17} stroke={2} /> Mælaborð</button>}
        </div>
        {showBudget && (
          <div className="header-title">
            <button className="curtitle" onClick={() => setShowLists(true)} title="Listarnir mínir">Bókhald</button>
            <button className="switch-btn" onClick={() => setShowLists(true)} title="Skipta um lista eða búa til nýjan" aria-label="Skipta um lista"><IconList size={18} stroke={1.9} /><IconChevronDown size={14} stroke={2} /></button>
          </div>
        )}
        {!showHome && !showBudget && (
          <div className="header-title">
            <button className="curtitle" onClick={() => /^Nýr listi/.test(list.name) ? renameList(list) : setShowLists(true)} title={/^Nýr listi/.test(list.name) ? 'Gefa listanum nafn' : 'Skipta um lista'}>{list.name}{/^Nýr listi/.test(list.name) ? ' ✎' : ''}</button>
            {!isBudget && <span className="count">{open} eftir</span>}
            <button className="switch-btn" onClick={() => setShowLists(true)} title="Skipta um lista eða búa til nýjan" aria-label="Skipta um lista"><IconList size={18} stroke={1.9} /><IconChevronDown size={14} stroke={2} /></button>
            {!isBudget && <button className="share-btn" onClick={() => openShare(list)} title="Deila lista" aria-label="Deila lista"><IconShare size={19} stroke={1.75} /></button>}
          </div>
        )}
        {!showHome && !showBudget && !isBudget && (
          <div className="tabs">
            <button className={'tab' + (tab === 'list' ? ' active' : '')} onClick={() => setTab('list')}>{firstTabLabel}</button>
            {isShopping && <button className={'tab' + (tab === 'recipes' ? ' active' : '')} onClick={() => setTab('recipes')}>Uppskriftir</button>}
            {showGriptuTab && <button className={'tab tab-griptu' + (tab === 'griptu' ? ' active' : '')} onClick={() => setTab('griptu')}>Gríptu</button>}
          </div>
        )}
      </div>
      <div className="body">
        {pushCard && showHome && (
          <div className="lmail hnudge">
            <b>Viltu vita þegar eitthvað gerist?</b>
            <span>Við látum þig vita þegar einhver bætir á listann og áður en skilafrestur eða ábyrgð rennur út. Ekkert á nóttunni.</span>
            <div className="pcard-row">
              <button className="hnudge-go" onClick={pushCardYes} disabled={pushCardBusy}>{pushCardBusy ? 'Augnablik…' : 'Já, láta mig vita'}</button>
              <button className="pcard-later" onClick={pushCardLater} disabled={pushCardBusy}>Ekki núna</button>
            </div>
            <small>Þú ræður hvað þú færð undir <button className="linklike" onClick={() => setShowNotif(true)}>Áminningum</button>.</small>
          </div>
        )}
        {showHouseNudge && !(pushCard && showHome) && (
          <div className="lmail hnudge">
            <EventOnMount ev="house_nudge_shown" />
            <button className="lmail-x" style={{ fontSize: 20, lineHeight: 1 }} onClick={() => { landingEvent('house_nudge_hide'); hideHouseNudge(3650) }} aria-label="Loka">×</button>
            <b>Kaupir einhver annar líka inn fyrir heimilið?</b>
            <span>Þá vantar þær kvittanir í bókhaldið. Bjóddu í heimilið og þið sjáið útgjöldin saman.</span>
            <button className="hnudge-go" onClick={() => { landingEvent('house_nudge_click'); hideHouseNudge(7); startHousehold() }}>Bjóða í heimilið</button>
          </div>
        )}
        {showHome
          ? <HomeView name={profile?.name || (session?.user?.email || '').split('@')[0]} summary={homeSum} lists={lists} purchases={purchases} onOpenList={switchList} onOpenSpending={goBudget} canInstall={canInstallCard} onInstall={onInstallCard} onOpenReminders={() => setShowNotif(true)} adsEnabled={adsEnabled} bannerEnabled={bannerEnabled} hasSharedList={hasShared} onInvite={inviteHousehold} onHousehold={startHousehold} household={myHouse} tkDemo={null} onOpenTk={null} mailCard={isCloud && !!session && !isAnon} cashback={myRewards?.balance || 0} onOpenRewards={isAnon ? null : () => setShowRewards(true)} onOpenGriptu={inGriptu ? () => setShowGriptuHome(true) : null} onGriptuQuick={isAdmin ? () => setShowGriptuHome(true) : null} onOpenRecipes={async (cat) => { let t = lists.find(l => l.id === currentId && l.type === 'shopping') || lists.find(l => l.type === 'shopping'); if (!t) { t = await store.createList('Innkaupalisti', 'shopping'); await reload(t.id) } setRecipeCat(cat || null); switchList(t.id); setTab('recipes'); landingEvent(cat ? 'home_recipes_cheap' : 'home_recipes', { once: false }) }} onOpenRestock={() => { const t = lists.find(l => l.id === currentId && l.type === 'shopping') || lists.find(l => l.type === 'shopping'); if (t) switchList(t.id) }} rewardsEnabled={rewardsEnabled} inPilot={inPilot} onScanReceipt={() => { setReceiptListId(null); setShowReceipt(true) }} onOpenReceipts={() => setShowReceipts(true)} wallet={wallet} onOpenWallet={isCloud ? () => setShowWallet(true) : null} staples={staples} onOpenMyList={isCloud ? async () => { let t = lists.find(l => l.id === currentId && l.type === 'shopping') || lists.find(l => l.type === 'shopping'); if (!t) { t = await store.createList('Innkaupalisti', 'shopping'); await reload(t.id) } switchList(t.id); setOftenSignal(Date.now()) } : null} onAddStaples={async (names) => { let t = null; for (const n of names) t = await addToShopping(n); flash(names.length + (names.length === 1 ? ' vara sett' : ' vörur settar') + ' á „' + ((t && t.name) || 'innkaupalistann') + '“') }} onDemoReceipt={() => { setReceiptListId(null); setDemoReceipt(true); setShowReceipt(true) }} onNewList={async () => { const names = new Set(lists.map(l => l.name)); let nm = 'Nýr listi', k = 2; while (names.has(nm)) nm = 'Nýr listi ' + (k++); const l = await store.createList(nm, 'shopping'); await reload(l.id); setQuickStart(true); switchList(l.id) }} voiceListName={voiceList ? voiceList.name : ''} watchCount={lists.reduce((n, l) => n + (l.items || []).filter(i => i.watch_id && !i.checked).length, 0)} onWatch={isCloud && session ? async () => { landingEvent('watch_open', { once: false }); let l = lists.find(x => x.type === 'watch'); if (!l) { l = await store.createList('Kaupa seinna', 'watch'); await reload(l.id) } switchList(l.id) } : null} hasWish={lists.some(l => l.type === 'wish')} onWish={isCloud && session ? async () => { landingEvent('wish_open', { once: false }); let l = lists.find(x => x.type === 'wish'); if (!l) { l = await store.createList('Óskalistinn minn', 'wish'); await reload(l.id) } switchList(l.id) } : null} inboxUnread={inboxUnread} inboxLatest={inboxUnread ? (inbox.msgs[0] || {}).title : ''} onOpenInbox={isCloud && session ? () => { landingEvent('inbox_open', { once: false }); setShowInbox(true) } : null} onVoice={canRecord() ? async () => { primeAudio(); try { localStorage.setItem('tossa.voiceUsed', '1') } catch {} let t = voiceList; if (!t) { t = await store.createList('Innkaupalisti', 'shopping'); await reload(t.id) } switchList(t.id); setVoiceNow(Date.now()) } : null} onCreateList={async () => { setQuickStart(true); const ex = lists.find(l => l.type === 'shopping'); if (ex) { switchList(ex.id); return } const l = await store.createList('Innkaupalisti', 'shopping'); await reload(l.id); switchList(l.id) }} />
          : showBudget
          ? <BudgetView purchases={purchases} members={budgetPeople} currentUserId={myId} customCats={customCats} onAddCategory={addCategory} onDeleteCategory={deleteCategory} onSave={addExpense} onUpdate={updatePurchase} onDelete={deletePurchase} onSetCategory={setPurchaseCat} onSetItemCategory={setItemCat} onSetItemsCategory={setItemsCat} onOpenReceipts={() => setShowReceipts(true)} onScanReceipt={() => { setReceiptListId(null); setShowReceipt(true) }} />
          : tab === 'recipes' && isShopping
            ? <RecipesView key={'rv-' + (recipeCat || 'all')} initialCat={recipeCat} onAddRecipe={addRecipe} authorName={session?.user?.email || ''}
                kronan={kronanOn}
                shoppingLists={lists.filter(l => l.type === 'shopping')}
                defaultListId={(lists.find(l => l.id === currentId && l.type === 'shopping') || lists.find(l => l.type === 'shopping') || {}).id}
                onAddKronan={addKronanToList} />
            : tab === 'griptu' && showGriptuTab
            ? <GriptuTab refreshKey={griptuRefresh} points={myRewards?.balance || 0} onScan={() => { setReceiptListId(list.id); setShowReceipt(true) }} onOpenRewards={() => setShowRewards(true)} onAdd={griptuAdd} onList={griptuInList} />
            : tab === 'spending' && isShopping
              ? <BudgetView purchases={purchases} members={budgetPeople} currentUserId={myId} customCats={customCats} onAddCategory={addCategory} onDeleteCategory={deleteCategory} onSave={addExpense} onUpdate={updatePurchase} onDelete={deletePurchase} onSetCategory={setPurchaseCat} onSetItemCategory={setItemCat} onSetItemsCategory={setItemsCat} onOpenReceipts={() => setShowReceipts(true)} onScanReceipt={() => { setReceiptListId(null); setShowReceipt(true) }} />
              : <>{isShopping && !sharedToMe && <ListMail isAnon={!!isAnon} listId={list.id} count={(list.items || []).length} onAccount={() => setDeferProfile(true)} />}<ListView isGuest={!!isAnon} itemsFirst={sharedToMe} footer={isShopping && sharedToMe ? <ListMail shared sharedBy={invitedBy} isAnon={!!isAnon} listId={list.id} count={(list.items || []).length} onAccount={() => setDeferProfile(true)} /> : null} items={list.items} listId={list.id} listType={list.type} members={people} kids={kids} completions={completions} rewards={rewards} redemptions={redemptions} currentUserId={myId} catalog={catalog} genericImgs={genericImgs} oftenSignal={oftenSignal} voiceSignal={voiceSignal} voiceNow={voiceNow} quickStart={quickStart} onClearChecked={clearChecked} onScanReceipt={() => { setReceiptListId(list.id); setShowReceipt(true) }} kronanEnabled={kronanOn} onCatalog={saveToCatalog} onCatalogLookup={catalogLookup} onSetQty={setQty} onAdd={addItem} onToggle={toggleItem} onRemove={removeItem} onAssign={assignItem} onSetPoints={setPoints} onSetRecurrence={setRecurrence} onSetReminder={setReminder} onSetReminderFull={setReminderFull} adsEnabled={adsEnabled} bannerEnabled={bannerEnabled} onSetItemImage={setItemImage} onAddSchedule={addSchedule} onNewWeek={newWeek} onCreateKid={createKid} onUpdateKid={updateKid} onDeleteKid={deleteKid} onCreateReward={createReward} onUpdateReward={updateReward} onDeleteReward={deleteReward} onRedeemReward={redeemReward} onDeleteRedemption={deleteRedemption} onRecategorize={recategorize} onSetDue={setDue} onSetWeekday={setWeekday} onSetTime={setTime} rewardProducts={rewardCatalog} isAdmin={isAdmin} /></>}
      </div>

      {showLists && (
        <ListsPanel
          startCreating={listsNew}
          lists={lists}
          currentId={currentId}
          onSwitch={switchList}
          onCreate={createList}
          onDelete={deleteList}
          myId={myId}
          onShare={openShare}
          onDuplicate={duplicateList}
          onRename={renameList}
          templates={TEMPLATES}
          onCreateFromTemplate={createFromTemplate}
          onScanReceipt={() => { setShowLists(false); setReceiptListId(null); setShowReceipt(true) }}
          onOpenBudget={() => { setShowLists(false); goBudget() }}
          onOpenReceipts={() => { setShowLists(false); loadPurchases(); setShowReceipts(true) }}
          onOpenWallet={isCloud ? () => { setShowLists(false); setShowWallet(true) } : null}
          onOpenKronan={kronanSt && kronanSt.allowed ? () => { setShowLists(false); setShowKronanConnect(true) } : null}
          kronanConnected={!!(kronanSt && kronanSt.has_token)}
          userEmail={isAnon ? 'Gestur – aðgangur ekki vistaður' : session?.user?.email}
          onSignOut={isCloud ? signOut : null}
          onDeleteAccount={isCloud ? () => { setShowLists(false); setShowDeleteAccount(true) } : null}
          onClose={() => setShowLists(false)}
        />
      )}
      {showDeleteAccount && (
        <DeleteAccount onClose={() => setShowDeleteAccount(false)} onDone={() => { setShowDeleteAccount(false); window.location.replace('/?eytt=1') }} />
      )}

      {sharing && (
        <ShareModal
          list={sharing}
          inviterName={profile?.name || session?.user?.email || ''}
          myId={myId}
          onInviteLink={inviteLink}
          onEmail={emailInvite}
          onLeave={(l) => { setSharing(null); deleteList(l) }}
          onChanged={() => { reload(currentId); loadPurchases(); loadHousehold() }}
          onClose={() => setSharing(null)}
        />
      )}

      {fbMove && !showSaveAcct && (
        <div className="sheet-bg center" onClick={fbMoveClose}>
          <div className="modal" role="dialog" aria-label="Opnaðu Tossalista í vafranum" onClick={e => e.stopPropagation()}>
            <h2>Opnaðu Tossalista í {fbMove === 'ios' ? 'Safari' : 'Chrome'}</h2>
            <p style={{ margin: '4px 0 12px', lineHeight: 1.45 }}>
              Aðgangurinn þinn er klár, en þú ert enn inni í Facebook-glugganum. Þar virkar ekki allt, til dæmis <b>deiling</b>, <b>heimaskjár</b> og <b>tilkynningar</b>. Skráðu þig inn þar með sama netfangi. Allt sem þú hefur gert fylgir aðganginum.
            </p>
            {fbMove === 'ios' ? (
              <ol className="esc-steps" style={{ background: 'rgba(0,0,0,.04)' }}>
                <li>Ýttu á <b>•••</b> efst í horninu</li>
                <li>Veldu <b>„Opna í ytri vafra“</b></li>
                <li>Skráðu þig inn með netfanginu þínu</li>
              </ol>
            ) : (
              <button className="add-recipe-btn" onClick={fbMoveChrome}>Opna í Chrome</button>
            )}
            <button className="ghost-btn" onClick={fbMoveCopy}>{fbMoveCopied ? 'Hlekkur afritaður ✓ Límdu hann í ' + (fbMove === 'ios' ? 'Safari' : 'vafrann') : 'Afrita hlekk í staðinn'}</button>
            <button className="lp-later" style={{ marginTop: 6 }} onClick={fbMoveClose}>Seinna</button>
          </div>
        </div>
      )}
      {remindAsk && !houseAsk && (
        <div className="sheet-bg center" onClick={() => closeRemind('remind_later')}>
          <div className="modal" role="dialog" aria-label="Áminningar um skilafrest og ábyrgð" onClick={e => e.stopPropagation()}>
            <h2>Viltu að við minnum þig á?</h2>
            <p style={{ margin: '4px 0 14px', lineHeight: 1.45 }}>
              Tossalisti getur látið þig vita áður en <b>skilafrestur</b> rennur út, <b>ábyrgð</b> á vöru er að klárast eða <b>gjafakort</b> fellur úr gildi. {pushSupported() ? 'Hvernig viltu fá áminningar?' : 'Viltu fá áminningar í tölvupósti?'}
            </p>
            {pushSupported()
              ? <button className="add-recipe-btn" onClick={remindPush} disabled={remindBusy}>Tilkynningar í símann</button>
              : null}
            <button className={pushSupported() ? 'ghost-btn' : 'add-recipe-btn'} onClick={remindEmail} disabled={remindBusy}>Í tölvupósti{session?.user?.email ? ' (' + session.user.email + ')' : ''}</button>
            {!pushSupported() && (installPlat === 'ios_safari' || installPlat === 'ios_other') && (
              <p className="signin-note" style={{ marginTop: 8 }}>Tilkynningar í símann virka þegar Tossalisti er á heimaskjánum. <button className="linklike" onClick={() => { closeRemind('remind_to_install'); setShowInstallGuide(true) }}>Sýna mér hvernig</button></p>
            )}
            {remindMsg && <p className="signin-note" style={{ marginTop: 8 }}>{remindMsg}</p>}
            <button className="lp-later" style={{ marginTop: 6 }} onClick={() => closeRemind('remind_later')}>Ekki núna</button>
          </div>
        </div>
      )}
      {houseAsk && (
        <div className="sheet-bg center">
          <div className="modal" role="dialog" aria-label="Deila kvittunum með heimilinu">
            <h2>Deila kvittunum með heimilinu?</h2>
            <p style={{ margin: '4px 0 10px', lineHeight: 1.45 }}>
              {houseAsk.by ? houseAsk.by + ' bauð þér í heimilið' : 'Þér var boðið í heimilið'}{houseAsk.list ? ' „' + houseAsk.list + '“' : ''}. Innkaupalistinn er þegar sameiginlegur.
            </p>
            <p style={{ margin: '0 0 14px', lineHeight: 1.45 }}>
              Ef þú deilir kvittunum sjá allir í heimilinu <b>allar kvittanirnar þínar</b>, líka eldri, og bókhaldið sýnir útgjöld heimilisins í heild. Þú getur hætt að deila hvenær sem er undir „Deila“ á listanum.
            </p>
            <button className="add-recipe-btn" onClick={() => answerHouseAsk(true)}>Já, deila kvittunum mínum</button>
            <button className="ghost-btn" onClick={() => answerHouseAsk(false)}>Ekki núna, bara listinn</button>
          </div>
        </div>
      )}

      {pendingRecipe && (
        <AddToListModal
          recipe={pendingRecipe.recipe}
          servings={pendingRecipe.servings}
          lists={lists}
          defaultListId={currentId}
          onConfirm={(listId, lines) => confirmAddRecipe(pendingRecipe.recipe, listId, lines)}
          onClose={() => setPendingRecipe(null)}
        />
      )}

      {dialog && (
        <Dialog
          {...dialog}
          onConfirm={(v) => { setDialog(null); dialog.onConfirm(v) }}
          onClose={() => setDialog(null)}
        />
      )}

      {showReceipt && <ErrorBoundary name="Kvittanaskanninn" onClose={() => { setShowReceipt(false); setReceiptListId(null) }}><ReceiptScanner demo={demoReceipt} initialFile={mailRc ? mailRc.file : null} onRealScan={() => setDemoReceipt(false)} requireImage={!demoReceipt && !!(pilot && pilot.member && rewardsEnabled)} autoSave={purchases.length === 0} onSave={async (p, o) => { const m = mailRc && mailRc.m; await scanReceiptMenu(p, o); if (m) store.finishMailReceipt(m, 'done').catch(() => {}); setMailRc(null) }} onCheckDuplicate={demoReceipt ? null : (p) => store.checkDuplicatePurchase(p)} onClose={() => { setShowReceipt(false); setReceiptListId(null); setDemoReceipt(false); setMailRc(null) }} /></ErrorBoundary>}

      {showBudgetIntro && (
        <BudgetIntro
          onScan={() => { try { localStorage.setItem('korfan.budgetintro', '1') } catch (e) {}; setShowBudgetIntro(false); setReceiptListId(null); setShowReceipt(true) }}
          onClose={() => { try { localStorage.setItem('korfan.budgetintro', '1') } catch (e) {}; setShowBudgetIntro(false) }}
        />
      )}

      {showAdmin && <ErrorBoundary name="Stjórnborðið" onClose={() => setShowAdmin(false)}><AdminView onClose={() => setShowAdmin(false)} adsEnabled={adsEnabled} onToggleAds={toggleAds} bannerEnabled={bannerEnabled} onToggleBanner={toggleBanner} onGenericChanged={loadGeneric} /></ErrorBoundary>}
      {showNotif && <NotifSettings onClose={() => setShowNotif(false)} />}
      {showGriptuHome && (inGriptu || isAdmin) && (
        <ErrorBoundary name="Gríptu" onClose={() => setShowGriptuHome(false)}>
          <GriptuHome lists={shoppingLists} listId={griptuTarget ? griptuTarget.id : null} onPickList={setGriptuListId}
            refreshKey={griptuRefresh} points={myRewards?.balance || 0}
            onScan={() => { setReceiptListId(griptuTarget ? griptuTarget.id : null); setShowReceipt(true) }}
            onOpenRewards={() => setShowRewards(true)} onAdd={griptuHomeAdd} onList={griptuHomeInList}
            onClose={() => setShowGriptuHome(false)} />
        </ErrorBoundary>
      )}
      {showRewards && <ErrorBoundary name="Gríptu stig" onClose={() => setShowRewards(false)}><RewardsView onClose={() => setShowRewards(false)} /></ErrorBoundary>}
      {showWallet && <WalletView onClose={() => setShowWallet(false)} onChanged={loadWallet} />}
      {showKronanConnect && kronanSt && kronanSt.allowed && <KronanConnect status={kronanSt} onChanged={loadKronanSt} onClose={() => setShowKronanConnect(false)} />}
      {tkCard && <TkStampCard count={tkCard.count} lastTk={tkCard.lastTk} onClose={() => setTkCard(null)} onReset={() => setTkCard({ count: 0, lastTk: [] })} />}
      {showInbox && <Inbox msgs={inbox.msgs} seen={inbox.seen} isAdmin={isAdmin} hasEmail={!!session?.user?.email} onSettings={() => { closeInbox(); setShowNotif(true) }} onClose={closeInbox} onOpenList={(id) => { if (lists.some(l => l.id === id)) switchList(id) }} onOpenReceipts={() => setShowReceipts(true)} onInstallGuide={() => setShowInstallGuide(true)} onChanged={loadInbox} />}
      {showInstallGuide && <InstallGuide isAnon={!!isAnon} onSaveAccount={() => setShowSaveAcct(true)} canPrompt={!!installPrompt} onPrompt={() => { setShowInstallGuide(false); doInstall() }} onClose={() => setShowInstallGuide(false)} />}
      {showReceipts && <ReceiptsView purchases={purchases} currentUserId={myId} onClose={() => setShowReceipts(false)} onChanged={loadPurchases} onScanReceipt={() => { setShowReceipts(false); setReceiptListId(null); setShowReceipt(true) }} isGuest={!!isAnon} onReadMail={(file, m) => { setShowReceipts(false); setReceiptListId(null); setDemoReceipt(false); setMailRc({ file, m }); setShowReceipt(true) }} />}

      {showOnboarding && <Onboarding onClose={finishOnboarding} onInvite={() => list && openShare(list)} />}

      {toast && <div className={'toast' + (toast.warn ? ' toast-warn' : '')} onClick={() => setToast('')}>{toast.warn ? toast.msg : toast}</div>}
    </div>
  )
}
