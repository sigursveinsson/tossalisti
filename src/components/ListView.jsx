import React, { useState, useRef, useEffect } from 'react'
import { DEPARTMENTS, DEPT_ORDER } from '../data/departments.js'
import { suggest, departmentFor } from '../data/products.js'
import { sponsoredSuggest, sponsoredForAI, sponsorFor } from '../data/sponsors.js'
import { IconSend, IconBarcode, IconBell, IconBellOff, IconBuildingStore, IconCalendar, IconCalendarWeek, IconCamera, IconCheck, IconGift, IconListDetails, IconMicrophone, IconMicrophoneOff, IconMinus, IconMoodKid, IconPhoto, IconPhotoOff, IconPlus, IconRefresh, IconRepeat, IconSearch, IconShoppingCart, IconTag, IconUserPlus, IconX } from '@tabler/icons-react'
import { RECURRENCE_LABELS, TIME_OPTIONS, EMOJI_CHOICES } from '../data/chores.js'
import { CatIcon, DeptIcon } from '../data/icons.jsx'
import { resizeImageFile, isEmojiImage, emojiOf, makeEmojiImage } from '../lib/img.js'
import ScheduleForm from './ScheduleForm.jsx'
import KidsManager from './KidsManager.jsx'
import GamePanel from './GamePanel.jsx'
import KidProfile from './KidProfile.jsx'
import RewardsManager from './RewardsManager.jsx'
import GameGuide from './GameGuide.jsx'
import BarcodeScanner from './BarcodeScanner.jsx'
import AdBanner from './AdBanner.jsx'
import RestockCard from './RestockCard.jsx'
import ShelfView from './ShelfView.jsx'
import PhotoScan from './PhotoScan.jsx'
import ShoppingMode from './ShoppingMode.jsx'
import { imageFor } from '../lib/generic.js'
import { landingEvent } from '../lib/landing.js'
import ZoomImg from './ZoomImg.jsx'
import MyListView from './MyListView.jsx'
import KronanCart from './KronanCart.jsx'
import { supabase, isCloud } from '../lib/supabaseClient.js'
import { lookupBarcode } from '../lib/barcode.js'
import { rewardForName, normMatch } from '../lib/store.js'
import { useBackClose } from '../lib/backstack.js'
import { canRecord, micBlockedHere, startRecording, parseVoice } from '../lib/voice.js'

const displayName = (m) => (m && (m.name || (m.email || '').split('@')[0])) || '?'
const initialsOf = (m) => displayName(m).slice(0, 2).toUpperCase()
const POINTS_OPTIONS = [5, 10, 20, 30, 50]
const WEEKDAYS = [
  ['daily', 'Daglega'], ['mon', 'Mánudagur'], ['tue', 'Þriðjudagur'], ['wed', 'Miðvikudagur'],
  ['thu', 'Fimmtudagur'], ['fri', 'Föstudagur'], ['sat', 'Laugardagur'], ['sun', 'Sunnudagur'],
]
const WEEKDAY_LABEL = Object.fromEntries(WEEKDAYS)
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const todayKey = () => DAY_KEYS[(new Date().getDay() + 6) % 7]

function weekStartMs() {
  const now = new Date()
  const day = (now.getDay() + 6) % 7
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(now.getDate() - day)
  return d.getTime()
}

function dueTag(it) {
  if (!it.due_at) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const due = new Date(it.due_at + 'T00:00:00')
  const diff = Math.round((due - today) / 86400000)
  let label, overdue = false
  if (diff < 0) { label = 'Yfir tími'; overdue = true }
  else if (diff === 0) label = 'Í dag'
  else if (diff === 1) label = 'Á morgun'
  else label = due.toLocaleDateString('is-IS', { day: 'numeric', month: 'short' })
  return <span className={'due-tag' + (overdue ? ' overdue' : '')}><IconCalendar size={12} stroke={2} />{label}</span>
}

// Flýtihnappar á nýjum/stuttum innkaupalista: smella frekar en skrifa fyrstu vörurnar.
const STARTER = ['mjólk', 'brauð', 'egg', 'bananar', 'kaffi', 'smjör', 'ostur', 'epli', 'kjúklingur', 'pasta', 'tómatar', 'klósettpappír']

// Er innslátturinn setning frekar en vöruheiti? (þá er hann sendur í sömu greiningu og röddin)
export function looksLikePhrase(v) {
  const t = String(v || '').trim().toLowerCase()
  if (!t) return false
  const words = t.split(/\s+/)
  if (t.includes(',') && words.length >= 2) return true
  if (/\s(og|eða)\s/.test(t) && words.length >= 3) return true
  if (/^(allt|það|þetta|mig|okkur|ég|við)\s/.test(t) && words.length >= 3) return true
  if (/\bfyrir\s+(\d+|einn|eina|tvo|tvær|tvö|þrjá|þrjár|þrjú|fjóra|fjórar|fjögur|fimm|sex|sjö|átta|níu|tíu|tólf|okkur|alla|fjölskylduna)\b/.test(t)) return true
  if (/\b(hráefni|uppskrift|vantar|þarf|kvöldmat|kvöldmatinn|matinn)\b/.test(t) && words.length >= 2) return true
  return words.length >= 6
}

export default function ListView({ isGuest = false, itemsFirst = false, footer = null, items, listType = 'shopping', members = [], kids = [], completions = [], rewards = [], redemptions = [], currentUserId, catalog = {}, genericImgs = {}, oftenSignal = 0, voiceSignal = 0, voiceNow = 0, onClearChecked, onScanReceipt, kronanEnabled = false, quickStart = false, onCatalog, onCatalogLookup, onSetQty, onAdd, onToggle, onRemove, onAssign, onSetPoints, onSetRecurrence, onSetReminder, onSetReminderFull, adsEnabled, bannerEnabled, onSetItemImage, onCreateKid, onUpdateKid, onDeleteKid, onCreateReward, onUpdateReward, onDeleteReward, onRedeemReward, onDeleteRedemption, onAddSchedule, onNewWeek, onRecategorize, onSetDue, onSetWeekday, onSetTime, listId, rewardProducts = [], isAdmin = false }) {
  const isTask = listType === 'task'
  const isSchedule = listType === 'schedule'
  const [text, setText] = useState('')
  const [starterBusy, setStarterBusy] = useState(null) // flýtihnappur sem er að bætast við
  const [qty, setQty] = useState('')
  const [unit, setUnit] = useState('')
  const [showSchedForm, setShowSchedForm] = useState(false)
  const [viewDay, setViewDay] = useState(todayKey())
  const [assigning, setAssigning] = useState(null)
  const [editItem, setEditItem] = useState(null)
  const [remItem, setRemItem] = useState(null)
  const [remErr, setRemErr] = useState('')
  const [deptItem, setDeptItem] = useState(null)
  const [kidsOpen, setKidsOpen] = useState(false)
  const [profilePerson, setProfilePerson] = useState(null)
  const [rewardsOpen, setRewardsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [schedView, setSchedView] = useState(() => { try { return localStorage.getItem('korfan.schedview') || 'week' } catch { return 'week' } })
  const setSchedViewP = (v) => { setSchedView(v); try { localStorage.setItem('korfan.schedview', v) } catch (e) {} }
  const [showImages, setShowImages] = useState(() => { try { return localStorage.getItem('korfan.hideImages') !== '1' } catch { return true } })
  const toggleImages = () => setShowImages(v => { const nv = !v; try { localStorage.setItem('korfan.hideImages', nv ? '0' : '1') } catch (e) {} return nv })
  const [lbWindow, setLbWindow] = useState('week')
  const [scanning, setScanning] = useState(false)
  const [scanFeed, setScanFeed] = useState([])
  const scanLock = useRef({})
  const [linkScan, setLinkScan] = useState(null)
  const isWatch = listType === 'watch' // Verðvakt: vörur af vefslóðum, látið vita þegar verð lækkar
  const isWish = listType === 'wish' || isWatch // óskalisti (deilt með hlekk, gestir taka frá) og Verðvakt nota sama einfalda útlitið
  const sugg = (isTask || isSchedule || isWish) ? [] : suggest(text)
  const isShopping = !isTask && !isSchedule && !isWish
  const sponOpts = { ads: !!adsEnabled, admin: !!isAdmin }
  const sponSugg = (isTask || isSchedule || isWish || (!adsEnabled && !isAdmin)) ? [] : sponsoredSuggest(text, 4, sponOpts)
  const sponTop = sponSugg.filter(o => o.featured), sponRest = sponSugg.filter(o => !o.featured)
  const rewardFor = (name) => (rewardProducts && rewardProducts.length) ? rewardForName(name, rewardProducts) : null
  // Cashback-merki: gjafatákn + upphæð (hönnunarkerfi: grænt útlínumerki, engin emoji).
  const rewardLabel = (p) => <><IconGift size={12} stroke={2} />{p.reward_type === 'percent' ? `${p.reward_value}%` : `+${p.reward_value} stig`}</>
  // Skráðar verðlaunavörur birtast sem fyrsta flokks tillögur (heiti + mynd + cashback).
  const rq = normMatch(text)
  const rewardSuggAll = (isShopping && rq.length >= 2 && rewardProducts && rewardProducts.length)
    ? rewardProducts.filter(p => p.active !== false && (normMatch(p.name).includes(rq) || (p.match_keywords || []).some(k => normMatch(k).includes(rq))))
    : []
  // Ef varan er líka kostuð birtist hún einu sinni — sem kostuð lína MEÐ cashback-merki.
  const sponNames = new Set(sponSugg.map(o => normMatch(o.name)))
  const rewardSugg = rewardSuggAll.filter(p => !sponNames.has(normMatch(p.name)))
  const rewardNames = new Set([...rewardSuggAll.map(p => normMatch(p.name)), ...sponNames])
  const catSugg = (isShopping && text.trim().length >= 2)
    ? Object.keys(catalog).filter(n => n.includes(text.toLowerCase().trim()) && !sugg.includes(n) && !rewardNames.has(normMatch(n))).slice(0, 5)
    : []
  const suggFiltered = sugg.filter(s => !rewardNames.has(normMatch(s)))
  // Almenna varan sem notandinn sló inn er ALLTAF í boði, efst — kostaðar tillögur eru viðbót, aldrei eini kosturinn.
  const typed = text.toLowerCase().trim()
  const showTyped = isShopping && typed.length >= 2 && (sponSugg.length > 0 || rewardSugg.length > 0)
    && !sponSugg.some(o => o.name.toLowerCase() === typed) && !rewardSugg.some(p => p.name.toLowerCase() === typed)
  const suggPlain = showTyped ? suggFiltered.filter(s => s !== typed) : suggFiltered
  const closeScan = () => { setScanning(false); setScanFeed([]); scanLock.current = {} }
  useBackClose(scanning, closeScan)
  // Smágluggar listans: til baka lokar þeim í stað þess að skipta um lista / fara úr appinu
  useBackClose(!!assigning, () => setAssigning(null))
  useBackClose(!!editItem, () => setEditItem(null))
  useBackClose(!!remItem, () => setRemItem(null))
  useBackClose(!!deptItem, () => setDeptItem(null))
  useBackClose(kidsOpen, () => setKidsOpen(false))
  useBackClose(!!profilePerson, () => setProfilePerson(null))
  useBackClose(rewardsOpen, () => setRewardsOpen(false))
  useBackClose(showSchedForm, () => setShowSchedForm(false))

  // ── Raddstýring (🎤): tala → gervigreind skilar vörulista → staðfesta → bætt á lista ──
  const [voiceState, setVoiceState] = useState(null) // null | 'rec' | 'think' | 'review' | 'error'
  const [voiceSecs, setVoiceSecs] = useState(0)
  const [voiceLevel, setVoiceLevel] = useState(0)
  const [voiceRes, setVoiceRes] = useState(null)
  const [voiceErr, setVoiceErr] = useState('')
  const recRef = useRef(null)
  const voiceTimer = useRef(null)
  const voiceT0 = useRef(0)
  const VOICE_MAX = 30
  const micAvailable = isShopping && canRecord()
  const stopVoiceTimer = () => { if (voiceTimer.current) { clearInterval(voiceTimer.current); voiceTimer.current = null } }
  const cancelVoice = () => {
    if (voiceState === 'rec') landingEvent('voice_cancel')
    stopVoiceTimer()
    if (recRef.current) { recRef.current.cancel(); recRef.current = null }
    setVoiceState(null); setVoiceRes(null); setVoiceLevel(0)
  }
  useBackClose(!!voiceState, cancelVoice)
  useEffect(() => () => { stopVoiceTimer(); if (recRef.current) recRef.current.cancel() }, [])
  const finishVoice = async () => {
    stopVoiceTimer()
    const rec = recRef.current
    recRef.current = null
    if (!rec) return
    const elapsed = (Date.now() - (voiceT0.current || Date.now())) / 1000
    const wasSuspended = rec.suspended
    setVoiceState('think'); setVoiceLevel(0)
    try {
      const { base64, seconds, mime } = await rec.stop()
      if (seconds < 0.6) {
        if (elapsed > 1.5) {
          // Upptakan var í gangi en ekkert hljóð barst (oftast iPhone: hljóðvinnsla ekki ræst) — segja frá í stað þess að loka þegjandi
          landingEvent(wasSuspended ? 'voice_silent_suspended' : 'voice_silent')
          setVoiceErr('Hljóðneminn náði engu. Ýttu á „Reyna aftur“ og talaðu svo.')
          setVoiceState('error')
        } else { landingEvent('voice_short'); setVoiceState(null) }
        return
      }
      await parseAndReview({ audio: base64, mime })
    } catch (e) {
      landingEvent(e && e.message === 'login' ? 'voice_err_login' : 'voice_err_parse')
      setVoiceErr(e && e.message === 'login' ? 'Skráðu þig inn til að nota raddstýringu.' : 'Náði ekki að hlusta núna — reyndu aftur.')
      setVoiceState('error')
    }
  }
  // Sama vinnsla fyrir tal og texta: parse-voice skilur bæði („mjólk, tvö kíló af kartöflum og brauð“)
  const parseText = async (txt) => {
    const t = String(txt || '').trim()
    if (!t) return
    setVoiceErr(''); setVoiceRes(null); setVoiceState('think')
    try { await parseAndReview({ text: t }) }
    catch (e) {
      setVoiceErr(e && e.message === 'login' ? 'Skráðu þig inn til að nota þetta.' : 'Náði ekki að lesa þetta núna — reyndu aftur.')
      setVoiceState('error')
    }
  }
  const parseAndReview = async (input) => {
    {
      const openItems = items.filter(i => !i.checked)
      const spons = (adsEnabled || isAdmin) ? sponsoredForAI({ ads: !!adsEnabled, admin: !!isAdmin }) : []
      const res = await parseVoice({ ...input, products: rewardProducts, existing: openItems.map(i => i.name), sponsored: spons })
      const have = new Set(openItems.map(i => normMatch(i.name)))
      const parsed = {
        transcript: res.transcript,
        items: res.items.map((it, k) => {
          const dup = have.has(normMatch(it.name))
          // Kostuð staðgengilsvara: bæta við mynd úr sponsors.js; sjálfgefið notuð (useSpon), má skipta í almennt.
          const sp = it.sponsored ? spons.find(s => s.name === it.sponsored.name) : null
          return { ...it, key: k, dup, sel: !dup, sponsored: sp || null, useSpon: !!sp }
        }),
      }
      // Beint á listann (engin yfirferð — enginn aukasmellur). „Afturkalla“ birtist ef appið heyrði vitlaust.
      // Stjórnandi (Krónuprufa) fær áfram yfirferðina til að velja Krónuvörur.
      if (!kronanEnabled) {
        if (!parsed.items.some(i => i.sel)) {
          landingEvent(parsed.items.length ? 'voice_dup' : 'voice_empty')
          setVoiceErr(parsed.items.length ? 'Allt sem þú nefndir er þegar á listanum.' : 'Ég heyrði engar vörur — reyndu aftur.')
          setVoiceState('error'); return
        }
        landingEvent('voice_auto')
        // Engin yfirferð → engin sjálfvirk skipti í kostaða vöru (notandinn sæi þau ekki fyrr en á listanum)
        await commitVoice({ ...parsed, items: parsed.items.map(i => ({ ...i, useSpon: false })) })
        return
      }
      setVoiceRes(parsed)
      setVoiceState('review')
      // Prufa (stjórnandi): finna Krónuvöru fyrir hverja raddvöru — sjálfgefið efsta niðurstaða, má fletta eða velja „almennt“
      if (kronanEnabled && isShopping) {
        const list = res.items.slice(0, 15)
        const found = await Promise.all(list.map(async (it) => {
          try {
            const { data } = await supabase.functions.invoke('kronan', { body: { action: 'search', q: it.name, pageSize: 4 } })
            return (data && data.hits) || []
          } catch { return [] }
        }))
        setVoiceRes(r => r && ({ ...r, items: r.items.map((it, k) => found[k] && found[k].length ? { ...it, kr: found[k], krIdx: 0 } : it) }))
      }
    }
  }
  const startVoice = async () => {
    try { localStorage.setItem('tossa.voiceUsed', '1') } catch {} // ábendingaspjaldið „Prófaðu að tala inn“ hverfur
    setVoiceErr(''); setVoiceRes(null); setVoiceSecs(0)
    try {
      recRef.current = await startRecording({ onLevel: setVoiceLevel })
      setVoiceState('rec')
      const t0 = Date.now()
      voiceT0.current = t0
      voiceTimer.current = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000)
        setVoiceSecs(s)
        if (s >= VOICE_MAX) finishVoice()
      }, 250)
    } catch (e) {
      landingEvent(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'voice_err_denied' : 'voice_err_mic_' + String((e && e.name) || 'x').slice(0, 24))
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) { setVoiceState(null); setQsHidden(false); setMicDenied(true); return }
      setVoiceErr(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
        ? 'Leyfðu aðgang að hljóðnemanum í vafranum til að tala inn á listann.'
        : 'Gat ekki opnað hljóðnemann.')
      setVoiceState('error')
    }
  }
  // Beint í verkið (gestir úr auglýsingu): stórt spjald efst á tómum lista — skrifa eða tala náttúrulega
  const [qsText, setQsText] = useState('')
  const [qsHidden, setQsHidden] = useState(false)
  // micDenied: vafrinn (oft Facebook/Instagram) lokaði á hljóðnemann → bjóða strax að skrifa í staðinn
  const [micDenied, setMicDenied] = useState(false)
  const [clearing, setClearing] = useState(false)
  const showQuick = isShopping && !qsHidden && ((quickStart && items.length === 0) || micDenied)
  useEffect(() => { if (showQuick) landingEvent('qs_shown') }, [showQuick])
  // Úr velkomuskjá („Segðu hvað vantar“): sýna stórt raddspjald. Upptakan hefst þegar ýtt er á það
  // (vafrar, sérstaklega á iPhone, leyfa hljóðnema/hljóð aðeins eftir snertingu notanda).
  const [voicePrompt, setVoicePrompt] = useState(false)
  const [micHint, setMicHint] = useState(false)
  useEffect(() => { if (voiceSignal && Date.now() - voiceSignal < 8000 && canRecord()) { setLvTab('list'); setVoicePrompt(true) } }, [voiceSignal])
  // Lendingarskjár → „Segðu hvað vantar“: upptaka hefst strax (vafri spyr um leyfi fyrir hljóðnema)
  useEffect(() => { if (voiceNow && Date.now() - voiceNow < 8000 && micAvailable) { setLvTab('list'); landingEvent('voice_start'); startVoice() } }, [voiceNow])
  // Prufa (aðeins stjórnandi): senda óhakaðar vörur á innkaupamiða Krónunnar (Krónan Public API, edge-fallið kronan)
  const [kronanBusy, setKronanBusy] = useState(false)
  const [showKronan, setShowKronan] = useState(false)
  const [kronanMsg, setKronanMsg] = useState('')
  const sendToKronan = async () => {
    const lines = items.filter(i => !i.checked).map(i => i.ext_sku ? { sku: i.ext_sku, quantity: Math.max(1, i.qty || 1) } : { text: i.name, quantity: Math.max(1, i.qty || 1) })
    if (!lines.length) { setKronanMsg('Ekkert óhakað á listanum'); return }
    setKronanBusy(true); setKronanMsg('')
    try {
      const { data, error } = await supabase.functions.invoke('kronan', { body: { action: 'note_add', lines } })
      if (error || !data || data.status >= 300) throw new Error((data && JSON.stringify(data.data || data.error)) || (error && error.message) || 'villa')
      const n = data.added ?? lines.length
      setKronanMsg(n ? n + (n === 1 ? ' vara send' : ' vörur sendar') + ' á innkaupamiðann í Krónuappinu ✓' + (data.skipped ? ` (${data.skipped} voru þegar þar)` : '') : 'Allt er þegar á innkaupamiðanum í Krónuappinu ✓')
    } catch (e) { setKronanMsg('Tókst ekki: ' + String(e.message || e).slice(0, 160)) }
    setKronanBusy(false)
  }
  const toggleVoiceItem = (key) => setVoiceRes(r => r && ({ ...r, items: r.items.map(i => i.key === key ? { ...i, sel: !i.sel } : i) }))
  const voiceReward = (it) => (it.reward_product_id && (rewardProducts || []).find(p => p.id === it.reward_product_id)) || rewardFor(it.name)
  const toggleVoiceSpon = (key) => setVoiceRes(r => r && ({ ...r, items: r.items.map(i => i.key === key ? { ...i, useSpon: !i.useSpon } : i) }))
  const commitVoice = async (src) => {
    const from = src && src.items ? src : voiceRes
    const picks = (from ? from.items : []).filter(i => i.sel)
    const added = []
    setVoiceState(null)
    for (const p of picks) {
      // Valin Krónuvara: heiti, mynd, SKU og verð Krónunnar; magn úr röddinni ef það er heil tala án einingar (eða stk)
      if (p.kr && p.krIdx >= 0 && p.kr[p.krIdx]) {
        const h = p.kr[p.krIdx]
        const n = Number(String(p.qty || '').replace(',', '.'))
        const q = (!p.unit || /^stk/i.test(p.unit)) && Number.isInteger(n) && n > 1 ? n : 1
        await onAdd(h.name, undefined, undefined, undefined, h.image, undefined, { sku: h.sku, price: h.price, source: 'kronan', qty: q })
        added.push(h.name)
        continue
      }
      const useSp = p.sponsored && p.useSpon
      const base = useSp ? p.sponsored.name : p.name
      const full = p.qty ? `${base} ${p.qty}${p.unit ? ' ' + p.unit : ''}` : base
      const rp = voiceReward(useSp ? { name: base } : p)
      const img = (useSp && p.sponsored.image) || (rp && rp.image_url) || undefined
      await onAdd(full, undefined, undefined, undefined, img)
      added.push(full)
    }
    setVoiceRes(null)
    if (added.length) setVoiceUndo({ names: added.map(n => String(n).toLowerCase().trim()), t: Date.now() })
  }
  // „Afturkalla“ eftir að tal/texti fór beint á listann (hverfur eftir 10 sek.)
  const [voiceUndo, setVoiceUndo] = useState(null)
  useEffect(() => { if (!voiceUndo) return; const t = setTimeout(() => setVoiceUndo(null), 10000); return () => clearTimeout(t) }, [voiceUndo])
  const undoVoice = async () => {
    const u = voiceUndo; setVoiceUndo(null)
    if (!u) return
    landingEvent('voice_undo')
    const set = new Set(u.names)
    for (const it of items.filter(i => set.has(String(i.name).toLowerCase().trim()))) await onRemove(it)
  }
  const fmtSecs = (s) => `0:${String(Math.min(s, VOICE_MAX)).padStart(2, '0')}`
  const voiceModal = voiceState && (
    <div className="sheet-bg center" onClick={voiceState === 'rec' || voiceState === 'think' ? undefined : cancelVoice}>
      <div className="modal voice-modal" onClick={e => e.stopPropagation()}>
        {voiceState === 'rec' && (
          <>
            <div className="voice-orb rec" style={{ transform: `scale(${1 + voiceLevel * 0.5})` }}><IconMicrophone size={40} stroke={1.75} /></div>
            <div className="voice-hint">Segðu hvað á að fara á listann…</div>
            <div className="voice-eg">t.d. „mjólk, tvö kíló af kartöflum og taco fyrir sex"</div>
            <div className="voice-secs">{fmtSecs(voiceSecs)} / {fmtSecs(VOICE_MAX)}</div>
            <div className="voice-actions">
              <button className="voice-cancel" onClick={cancelVoice}>Hætta við</button>
              <button className="voice-done" onClick={finishVoice}><IconCheck size={18} stroke={2.5} /> Klára</button>
            </div>
          </>
        )}
        {voiceState === 'think' && (
          <>
            <div className="voice-orb think"><IconMicrophone size={40} stroke={1.75} /></div>
            <div className="voice-hint">Les það sem þú sagðir…</div>
          </>
        )}
        {voiceState === 'error' && (
          <>
            <div className="voice-orb"><IconMicrophone size={40} stroke={1.75} /></div>
            <div className="voice-hint">{voiceErr}</div>
            <div className="voice-actions">
              <button className="voice-cancel" onClick={cancelVoice}>Loka</button>
              <button className="voice-done" onClick={startVoice}>Reyna aftur</button>
            </div>
          </>
        )}
        {voiceState === 'review' && voiceRes && (
          <>
            <h2>Bæta á listann <button className="x" onClick={cancelVoice} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
            {voiceRes.transcript && <div className="voice-transcript">„{voiceRes.transcript}"</div>}
            {voiceRes.items.length === 0 && <p className="muted-p">Ég heyrði engar vörur — reyndu aftur.</p>}
            <div className="voice-items">
              {voiceRes.items.map(it => {
                const useSp = it.sponsored && it.useSpon
                const rp = voiceReward(useSp ? { name: it.sponsored.name } : it)
                return (
                  <label key={it.key} className={'voice-item' + (it.sel ? ' on' : '') + (useSp ? ' spon' : '')}>
                    <input type="checkbox" checked={it.sel} onChange={() => toggleVoiceItem(it.key)} />
                    {useSp && it.sponsored.image && <img className="vi-img" src={it.sponsored.image} alt="" />}
                    <span className="vi-name">
                      {useSp ? it.sponsored.name : it.name}
                      {useSp && <span className="vi-spon">Kostað · {it.sponsored.brand}</span>}
                    </span>
                    {it.sponsored && (
                      <button type="button" className="vi-swap" onClick={e => { e.preventDefault(); toggleVoiceSpon(it.key) }}
                        title={useSp ? 'Nota almenna vöru' : 'Nota ' + it.sponsored.name}>
                        {useSp ? '↺ almennt' : '↺ ' + it.sponsored.brand}
                      </button>
                    )}
                    {it.qty && <span className="vi-qty">{it.qty}{it.unit ? ' ' + it.unit : ''}</span>}
                    {it.kr && (() => {
                      const h = it.krIdx >= 0 ? it.kr[it.krIdx] : null
                      const next = (e) => { e.preventDefault(); setVoiceRes(r => r && ({ ...r, items: r.items.map(x => x.key === it.key ? { ...x, krIdx: x.krIdx + 1 >= x.kr.length ? -1 : x.krIdx + 1 } : x) })) }
                      return (
                        <span className="vi-kr" onClick={next} title="Ýttu til að velja aðra vöru">
                          {h ? <><img src={h.image} alt="" /><span className="vi-kr-name">{h.name}<small>{(h.price || 0).toLocaleString('is-IS')} kr.</small></span></> : <span className="vi-kr-name">Almenn vara<small>ekki tengd Krónunni</small></span>}
                          <span className="vi-kr-swap">↺</span>
                        </span>
                      )
                    })()}
                    {rp && <span className="sugg-cashback">{rewardLabel(rp)}</span>}
                    {it.dup && <span className="vi-dup">á lista</span>}
                  </label>
                )
              })}
            </div>
            <div className="voice-actions">
              <button className="voice-cancel" onClick={startVoice}><IconMicrophone size={17} stroke={2} /> Aftur</button>
              <button className="voice-done" onClick={commitVoice} disabled={!voiceRes.items.some(i => i.sel)}>
                Bæta {voiceRes.items.filter(i => i.sel).length} við
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )

  const [shelf, setShelf] = useState(false)
  // Vörumynd (14.12): ein mynd af mörgum vörum → yfirferð → bætt á listann (PhotoScan.jsx)
  const [photoOpen, setPhotoOpen] = useState(false)
  const commitPhoto = async (names) => {
    setPhotoOpen(false)
    for (const n of names) await onAdd(n)
    if (names.length) setVoiceUndo({ names: names.map(n => String(n).toLowerCase().trim()), t: Date.now() })
  }
  const [shopMode, setShopMode] = useState(false)
  // Flipar á innkaupalista: „Listinn“ | „Oft keypt“ (vörur sem notandinn kaupir oft, lært af kvittunum)
  const [lvTab, setLvTab] = useState('list')
  useEffect(() => { if (oftenSignal) setLvTab('often') }, [oftenSignal])
  useEffect(() => { setLvTab(Date.now() - oftenSignal < 3000 ? 'often' : 'list') }, [listId])
  const commitShelf = async (picks) => {
    for (const p of picks) { await onAdd(p.name, undefined, undefined, undefined, p.image, undefined, p.sku ? { sku: p.sku, price: p.price, source: 'kronan' } : undefined) }
  }

  const canManageKids = typeof onCreateKid === 'function'
  // Sýna foreldra-leiðbeiningar sjálfkrafa í fyrsta sinn á verk-/skemalista.
  useEffect(() => {
    if (!canManageKids || !(isTask || isSchedule)) return
    try { if (localStorage.getItem('korfan.gameguide.seen') === '1') return } catch (e) { return }
    setGuideOpen(true)
    try { localStorage.setItem('korfan.gameguide.seen', '1') } catch (e) {}
  }, [])
  const canAssign = members.length > 1 && typeof onAssign === 'function'
  const personById = (id) => members.find(p => p.id === id) || null
  const assignedPerson = (it) => it.assignee_kid ? personById(it.assignee_kid) : (it.assignee ? personById(it.assignee) : null)
  // Hringlaga mynd/upphafsstafir fyrir einstakling (krakka eða notanda)
  const personChip = (p, opts = {}) => {
    const cls = 'assign-chip' + (p && p.avatar_url ? ' has-avatar' : '')
    const style = { ...(opts.static ? { pointerEvents: 'none' } : {}), background: (p && p.color) || undefined }
    if (p && p.avatar_url) return <span className={cls} style={style}><img src={p.avatar_url} alt="" /></span>
    return <span className={cls} style={style}>{initialsOf(p)}</span>
  }

  // Verðvakt
  const [urlBusy, setUrlBusy] = useState(false)
  const [urlMsg, setUrlMsg] = useState('')
  useEffect(() => { if (!urlMsg) return; const t = setTimeout(() => setUrlMsg(''), 9000); return () => clearTimeout(t) }, [urlMsg])
  const addFromUrl = async (url) => {
    if (urlBusy) return
    if (!isCloud) { setUrlMsg('Skráðu þig inn til að vista vörur af vefnum.'); return }
    setText(''); setKronanHits([]); setUrlMsg(''); setUrlBusy(true)
    landingEvent('watch_add', { once: false })
    const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'vefnum' } }
    try {
      const { data, error } = await supabase.functions.invoke('price-watch', { body: { action: 'add', url } })
      if (error || !data) throw new Error('price-watch')
      if (data.ok) {
        await onAdd(data.title || ('Vara af ' + (data.host || hostOf(url))), undefined, undefined, undefined, data.image || undefined, undefined, { url: data.url, price: data.price, watchId: data.watch_id, cur: data.currency })
        setUrlMsg(data.watching ? 'Verðvakt virk. Við látum þig vita ef verðið lækkar.'
          : data.limit ? 'Varan er vistuð. Þú ert með 30 vörur á Verðvakt; taktu einhverja af listanum til að vakta fleiri.'
          : 'Varan er vistuð með hlekk. Verðvakt er ekki í boði fyrir þessa verslun.')
        landingEvent(data.watching ? 'watch_ok' : 'watch_noprice', { once: false })
      } else if (data.reason === 'badurl') {
        setUrlMsg('Þetta lítur ekki út eins og slóð á vöru.')
      } else {
        await onAdd('Vara af ' + (data.host || hostOf(url)), undefined, undefined, undefined, undefined, undefined, { url: data.url || url })
        setUrlMsg('Náði ekki að lesa síðuna, en hlekkurinn er vistaður.')
        landingEvent('watch_fail', { once: false })
      }
    } catch { setUrlMsg('Tókst ekki að sækja vöruna. Reyndu aftur.') }
    setUrlBusy(false)
  }
  // Óskalisti: hlekkur sem gestir opna án skráningar (tossalisti.is/osk/<tákn>)
  const [wishMsg, setWishMsg] = useState('')
  const shareWish = async () => {
    const say = (m) => { setWishMsg(m); setTimeout(() => setWishMsg(''), 4000) }
    if (!isCloud) { say('Skráðu þig inn fyrst'); return }
    const { data: tok } = await supabase.rpc('wish_share', { p_list: listId })
    if (!tok) { say('Tókst ekki, reyndu aftur'); return }
    const link = 'https://tossalisti.is/osk/' + tok
    landingEvent('wish_share', { once: false })
    try {
      if (navigator.share) { await navigator.share({ title: 'Óskalistinn minn', text: 'Hér er óskalistinn minn á Tossalista', url: link }); return }
    } catch (e) { if (e && e.name === 'AbortError') return }
    try { await navigator.clipboard.writeText(link); say('Hlekkur afritaður') } catch { window.prompt('Afritaðu hlekkinn:', link) }
  }
  const webPrice = (n, cur) => Math.round(n).toLocaleString('is-IS') + (!cur || cur === 'ISK' ? ' kr.' : ' ' + cur)
  const webHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'vefur' } }
  const add = (name, image, ext) => {
    const v = (name ?? text).trim()
    if (!v) return
    // Verðvakt: límd slóð á vöru í vefverslun → heiti, mynd og verð sótt af síðunni
    const um = name == null && !isTask && !isSchedule ? v.match(/https?:\/\/[^\s]+/i) : null
    if (um) { addFromUrl(um[0]); return }
    // Skrifað eins og talað („allt sem þarf í rjómasveppasósu“, „mjólk, brauð og egg“, „taco fyrir fjóra“):
    // sama vinnsla og röddin — verður að mörgum vörum í stað einnar línu. Stök vöruheiti fara beint á listann.
    if (name == null && isShopping && !qty.trim() && looksLikePhrase(v)) {
      landingEvent('add_phrase', { once: false })
      setText(''); setKronanHits([])
      parseText(v)
      return
    }
    if (!isTask && qty.trim()) onAdd(`${v} ${qty.trim()}${unit.trim() ? ' ' + unit.trim() : ''}`, undefined, undefined, undefined, image, undefined, ext)
    else onAdd(v, undefined, undefined, undefined, image, undefined, ext)
    setText(''); setQty(''); setKronanHits([])
  }
  // Krónuvörur í tillögum (prufa, aðeins stjórnandi): leit eftir 350 ms hlé á innslætti
  const [kronanHits, setKronanHits] = useState([])
  const [kronanCount, setKronanCount] = useState(0)
  const [shelfQuery, setShelfQuery] = useState('')
  useEffect(() => {
    if (!kronanEnabled || !isShopping) return
    const q = text.trim()
    if (q.length < 2) { setKronanHits([]); return }
    let alive = true
    const t = setTimeout(async () => {
      try {
        // Te & Kaffi-prufa (aðeins stjórnandi): ef leitin passar við kostaða blokk eru vörur merkisins sóttar líka
        // og raðaðar EFST í Krónu-niðurstöðum (með alvöru mynd og verði), merktar „Kostað".
        const top = isAdmin ? sponsoredSuggest(q, 4, { admin: true, ads: false }).filter(o => o.featured) : []
        const brand = top.length ? top[0].brand : null
        const [main, extra] = await Promise.all([
          supabase.functions.invoke('kronan', { body: { action: 'search', q, pageSize: 8 } }),
          brand ? supabase.functions.invoke('kronan', { body: { action: 'search', q: brand, pageSize: 12 } }) : Promise.resolve({ data: null }),
        ])
        const data = main.data
        let hits = (data && data.hits) || []
        if (brand) {
          const isBrand = (h) => /te ?(&|og) ?kaffi|\bt ?& ?k\b/i.test(h.name || '')
          const ql = q.toLowerCase()
          const bh = [...hits.filter(isBrand), ...(((extra.data && extra.data.hits) || []).filter(isBrand))]
            .map(h => ({ ...h, spon: brand }))
            .sort((a, b) => (b.name.toLowerCase().includes(ql) ? 1 : 0) - (a.name.toLowerCase().includes(ql) ? 1 : 0))
          const seen = new Set(); const merged = []
          for (const h of [...bh.slice(0, 4), ...hits.filter(h => !isBrand(h))]) { if (!seen.has(h.sku)) { seen.add(h.sku); merged.push(h) } }
          hits = merged.slice(0, 10)
        }
        if (alive) { setKronanHits(hits); setKronanCount((data && data.count) || 0) }
      } catch { if (alive) setKronanHits([]) }
    }, 350)
    return () => { alive = false; clearTimeout(t) }
  }, [text, kronanEnabled, isShopping, isAdmin])
  const krr = (n) => Math.round(n).toLocaleString('is-IS') + ' kr.'
  // Tilboð Krónunnar (prufa): merkja vörur á listanum sem eru á tilboði núna
  const [krSale, setKrSale] = useState({})
  useEffect(() => {
    if (!kronanEnabled || !isShopping) return
    let alive = true
    supabase.functions.invoke('kronan', { body: { action: 'on_sale', limit: 100 } }).then(({ data }) => {
      const m = {}
      for (const h of (((data && data.data) || {}).results || [])) m[h.sku] = { pct: h.discountPercent, price: h.discountedPrice, was: h.price }
      if (alive) setKrSale(m)
    }).catch(() => {})
    return () => { alive = false }
  }, [kronanEnabled, isShopping])

  const onScan = async (code) => {
    const now = Date.now()
    if (scanLock.current[code] && now - scanLock.current[code] < 4000) return
    scanLock.current[code] = now
    setScanFeed(f => [{ id: now, txt: 'Leita…', kind: 'wait' }, ...f].slice(0, 6))
    const res = (onCatalogLookup && await onCatalogLookup(code)) || await lookupBarcode(code)
    setScanFeed(f => f.filter(x => x.id !== now))
    if (!res || !res.name) {
      setScanFeed(f => [{ id: now, txt: `Óþekkt vara (${code})`, kind: 'miss' }, ...f].slice(0, 6))
      setLinkScan(code)
      return
    }
    const { name, image, dept } = res
    if (onCatalog) onCatalog({ barcode: code, name, image, dept })
    if (items.some(i => i.name === name.toLowerCase().trim())) {
      setScanFeed(f => [{ id: now, txt: `${name} — þegar á lista`, kind: 'dup', img: image }, ...f].slice(0, 6))
      return
    }
    onAdd(name, undefined, undefined, undefined, image, dept)
    setScanFeed(f => [{ id: now, txt: name, kind: 'ok', img: image }, ...f].slice(0, 6))
  }

  const doLink = (it) => {
    if (onCatalog && linkScan) onCatalog({ barcode: linkScan, name: it.name })
    setScanFeed(f => [{ id: Date.now(), txt: `Tengt við ${it.name}`, kind: 'ok' }, ...f].slice(0, 6))
    setLinkScan(null)
  }

  // #50: skanna meðan þú verslar — gefur skilaboð sem ShoppingMode birtir
  const scanInStore = async (code) => {
    const res = (onCatalogLookup && await onCatalogLookup(code)) || await lookupBarcode(code)
    if (!res || !res.name) return { kind: 'miss', txt: 'Óþekkt vara' }
    const { name, image, dept } = res
    if (onCatalog) onCatalog({ barcode: code, name, image, dept })
    const nn = name.toLowerCase().trim()
    const existing = items.find(i => i.name === nn)
    if (existing) {
      if (!existing.checked) await onToggle(existing, false)
      return { kind: 'ok', txt: name + ' ✓ í körfu', img: image }
    }
    await onAdd(name, undefined, undefined, undefined, image, dept)
    return { kind: 'add', txt: name + ' — bætt á lista', img: image }
  }

  const scanner = scanning && (
    <BarcodeScanner onDetect={onScan} onClose={closeScan}>
      {linkScan && (
        <div className="scan-link">
          <div className="scan-link-head">Óþekkt vara — tengdu hana við vöru á listanum:</div>
          <div className="scan-link-items">
            {items.filter(i => !i.checked).length === 0 && <div className="scan-link-empty">Engin vara á listanum til að tengja við.</div>}
            {items.filter(i => !i.checked).map(it => (
              <button key={it.id} onClick={() => doLink(it)}>{it.name}</button>
            ))}
          </div>
          <button className="scan-link-skip" onClick={() => setLinkScan(null)}>Sleppa</button>
        </div>
      )}
      {scanFeed.length > 0 && (
        <div className="scan-feed">
          {scanFeed.map(f => (
            <div key={f.id} className={'scan-feed-row ' + f.kind}>
              <span>{f.kind === 'ok' ? '✓' : f.kind === 'wait' ? '…' : f.kind === 'dup' ? '•' : '✕'}</span>
              {f.img && <img className="scan-feed-img" src={f.img} alt="" />}
              {f.txt}
            </div>
          ))}
        </div>
      )}
      <button className="scan-done" onClick={closeScan}>Búinn</button>
    </BarcodeScanner>
  )

  const inPeriod = (iso, rec) => {
    const d = new Date(iso)
    if (rec === 'daily') { const t = new Date(); return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate() }
    return d.getTime() >= weekStartMs()
  }
  // Í vikuskema er hvert verk sjálfstæð lína → haka er bundin línunni (it.checked).
  // Annars (verkalisti með endurtekningu) telst verk búið ef afrek er á tímabilinu.
  const isDone = (it) => (!isSchedule && it.recurrence && it.recurrence !== 'none')
    ? completions.some(c => c.item_id === it.id && inPeriod(c.completed_at, it.recurrence))
    : it.checked

  const open = items.filter(i => !isDone(i)).length

  const assignBtn = (it) => {
    if (!canAssign) return null
    const p = assignedPerson(it)
    return p
      ? <button className="assign-chip-btn" onClick={() => setAssigning(it)} title={displayName(p)}>{personChip(p, { static: true })}</button>
      : <button className="assign-add" onClick={() => setAssigning(it)} aria-label="Úthluta"><IconUserPlus size={17} stroke={1.75} /></button>
  }

  const itemRow = (it, color, chore) => {
    const done = isDone(it)
    return (
      <div className={'item' + (done ? ' done' : '')} key={it.id}>
        <div className="check" style={{ background: done ? 'var(--done)' : 'transparent', borderColor: done ? 'var(--done)' : undefined }} onClick={() => onToggle(it, done)}>{done ? <IconCheck size={15} stroke={3} /> : ''}</div>
        {(() => {
          if (!chore && !showImages) return null
          // Engin mynd á línunni → mynd Gríptu-vörunnar ef heitið passar við hana (t.d. „Cocoa Puffs“ slegið inn handvirkt)
          const rpImg = !chore && !it.image_url ? (rewardFor(it.name) || {}).image_url : null
          const img = it.image_url || (!chore ? imageFor(it.name, catalog, genericImgs) : null) || rpImg
          if (img) {
            if (isEmojiImage(img)) return <span className={'item-emoji' + (chore ? ' chore' : '')} onClick={() => onToggle(it, done)}>{emojiOf(img)}</span>
            // Vörumynd: smellt → stækkar (hakað er með hringnum eða heitinu)
            if (!chore) return <ZoomImg className="item-img" src={img} alt={it.name} caption={it.name} />
            return <img className="item-img chore" src={img} alt="" loading="lazy" onClick={() => onToggle(it, done)} />
          }
          // Engin alvöru mynd → samræmt flokkaíkon (aðeins innkaup)
          if (!chore) return <CatIcon name={it.name} dept={it.dept} size={44} className="item-cat" onClick={() => onToggle(it, done)} />
          return null
        })()}
        <span className="label" onClick={() => onToggle(it, done)}>
          {chore && it.time && <span className="time-tag">{it.time}</span>}
          {it.name}
          {!chore && it.url && it.ext_price != null && <span className="item-price">{webPrice(it.ext_price * Math.max(1, it.qty || 1), it.ext_cur)}</span>}
          {!chore && it.url && it.ext_price != null && it.price_first > it.ext_price && <span className="item-sale">Lækkaði um {webPrice(it.price_first - it.ext_price, it.ext_cur)}</span>}
          {!chore && it.url && <a className="item-link" href={it.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>{webHost(it.url)} ↗</a>}
          {!chore && it.watch_id && <span className="item-watch" title="Við látum þig vita ef verðið lækkar">Verðvakt</span>}
          {!chore && kronanEnabled && !it.url && it.ext_price != null && <span className="item-price">{krr((krSale[it.ext_sku] ? krSale[it.ext_sku].price : it.ext_price) * Math.max(1, it.qty || 1))}</span>}
          {!chore && kronanEnabled && it.ext_sku && krSale[it.ext_sku] && <span className="item-sale">Tilboð −{krSale[it.ext_sku].pct}%</span>}
          {!chore && (() => {
            const rp = rewardFor(it.name)
            const sp = (adsEnabled || isAdmin) ? sponsorFor(it.name, { ads: !!adsEnabled, admin: !!isAdmin }) : null
            if (!rp && !sp) return null
            return (
              <span className="item-tags">
                {rp && <span className="item-reward" title={`Gríptu stig frá ${rp.name} — skannaðu kvittunina`}>{rewardLabel(rp)}</span>}
                {sp && <span className="item-spon">Kostað · {sp.brand}</span>}
              </span>
            )
          })()}
          {chore && !isSchedule && it.recurrence && it.recurrence !== 'none' && <span className="rec-tag"><IconRepeat size={12} stroke={2} />{RECURRENCE_LABELS[it.recurrence]}</span>}
          {isSchedule && it.weekday === 'daily' && <span className="rec-tag"><IconRepeat size={12} stroke={2} />daglega</span>}
          {dueTag(it)}
        </span>
        {!chore && !isWish && onSetQty && (
          <span className="qty-step" onClick={e => e.stopPropagation()}>
            <button onClick={() => onSetQty(it, (it.qty ?? 1) - 1)} disabled={(it.qty ?? 1) <= 1} aria-label="Fækka"><IconMinus size={14} stroke={2} /></button>
            <span className="qty-n">{it.qty ?? 1}</span>
            <button onClick={() => onSetQty(it, (it.qty ?? 1) + 1)} aria-label="Fjölga"><IconPlus size={14} stroke={2} /></button>
          </span>
        )}
        {chore && <button className="points-badge" onClick={() => setEditItem(it)}>{it.points ?? 10} stig</button>}
        {chore && onSetReminder && (
          <button className={'rem-bell' + (it.reminder_enabled ? ' on' : '')} onClick={() => { if (it.reminder_enabled) onSetReminder(it, false); else { setRemErr(''); setRemItem(it) } }} title={it.reminder_enabled ? 'Slökkva á áminningu' : 'Stilla áminningu'} aria-label="Áminning">
            {it.reminder_enabled ? <><IconBell size={17} stroke={1.75} />{it.time ? <span className="rem-time">{it.time}</span> : null}</> : <IconBellOff size={17} stroke={1.75} />}
          </button>
        )}
        {!chore && !isWish && it.dept === 'other' && onRecategorize && <button className="recat-btn" onClick={() => setDeptItem(it)} title="Flokka vöru"><IconTag size={17} stroke={1.75} /></button>}
        {assignBtn(it)}
        <button className="del" onClick={() => onRemove(it)} aria-label="Eyða"><IconX size={17} stroke={1.75} /></button>
      </div>
    )
  }

  const addBar = (
    <div className="addbar">
      <div className={'add-input' + (isShopping ? ' with-icon' : '')}>
        {isShopping && <IconSearch className="add-input-ico" size={18} stroke={1.75} />}
        <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder={(isTask || isSchedule) ? 'Bættu við verki…' : urlBusy ? 'Sæki vöruna…' : isWatch ? 'Límdu slóð á vöru úr vefverslun…' : isWish ? 'Skrifaðu ósk eða límdu slóð á vöru…' : 'Bættu við vöru eða límdu slóð…'} disabled={urlBusy}
          /* 8.12: Chrome bauð kreditkort í þessum reit (nafnlaus reitur án tegundar → giskað á greiðslureit). Leitarreitur með
             skýru nafni + autocomplete slökkt; data-lpignore/1p-ignore halda líka lykilorðaforritum frá. */
          type="search" name="tossa-list-item" id="tossa-list-item" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" data-lpignore="true" data-1p-ignore="true" data-form-type="other" />
      </div>
      {/* Magn/eining aðeins utan innkaupalista — á innkaupalista er magn stillt með +/− á línunni. */}
      {!isTask && !isShopping && !isWish && <input className="qty-in" value={qty} onChange={e => setQty(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="magn" inputMode="decimal" />}
      {!isTask && !isShopping && !isWish && <input className="unit-in" value={unit} onChange={e => setUnit(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="g/stk" />}
      {isShopping && isCloud && isAdmin && !text.trim() && <button className="scan-btn" onClick={() => { landingEvent('photo_btn', { once: false }); setPhotoOpen(true) }} aria-label="Mynd af vörum" title="Taktu mynd af vörum"><IconCamera size={21} stroke={1.75} /></button>}
      {isShopping && <button className="scan-btn" onClick={() => setScanning(true)} aria-label="Skanna strikamerki" title="Skanna strikamerki"><IconBarcode size={21} stroke={1.75} /></button>}
      {micAvailable && !text.trim()
        ? <button className="add mic" onClick={startVoice} aria-label="Tala inn á listann" title="Tala inn á listann"><IconMicrophone size={21} stroke={2} /></button>
        : (isShopping && micBlockedHere() && !text.trim())
        ? <button className="add mic mic-off" onClick={() => { landingEvent('voice_inapp_hint', { once: false }); setMicHint(true); setTimeout(() => setMicHint(false), 6000) }} aria-label="Raddskipun ekki í boði í þessum vafra"><IconMicrophoneOff size={21} stroke={2} /></button>
        : <button className="add" onClick={() => add()} aria-label="Bæta við"><IconPlus size={22} stroke={2.25} /></button>}
      {micHint && <div className="mic-hint" role="status">Raddskipun virkar ekki inni í Facebook eða Instagram. Opnaðu tossalisti.is í Chrome eða Safari til að tala inn á listann.</div>}
      {(showTyped || rewardSugg.length > 0 || suggFiltered.length > 0 || sponSugg.length > 0 || catSugg.length > 0 || kronanHits.length > 0) && (
        <div className="suggest">
          {/* Efstu kostuðu tillögur (Te & Kaffi-prufa, aðeins stjórnandi) — ofan við Krónu-niðurstöður og innsláttinn */}
          {(kronanHits.some(h => h.spon) ? [] : sponTop).map(o => (
            <div key={'spt_' + o.name} className="suggest-spon" onClick={() => { landingEvent('spon_top_click', { once: false }); add(o.name, o.image) }}>
              <span className="spon-mark" style={{ background: o.color }}>
                {o.image ? <img src={o.image} alt="" /> : o.name.replace(/^Te & Kaffi /, '').charAt(0)}
              </span>
              <span className="spon-name">{o.name}</span>
              <span className="spon-tag">Kostað · {o.brand}</span>
            </div>
          ))}
          {kronanHits.length > 0 && <div className="sugg-kr-head">Í Krónunni</div>}
          {kronanHits.map(h => (
            <div key={'kr_' + h.sku} className={'suggest-off suggest-kr' + (h.spon ? ' suggest-kr-spon' : '')} onClick={() => { if (h.spon) landingEvent('spon_top_click', { once: false }); add(h.name, h.image, { sku: h.sku, price: h.price, source: 'kronan' }) }}>
              {h.image ? <img src={h.image} alt="" /> : <CatIcon name={h.name} dept={departmentFor(h.name)} size={34} />}
              <span className="kr-name">{h.name}<small>{h.spon ? <span className="spon-tag">Kostað · {h.spon}</span> : null}{h.priceInfo || ''}{h.shortage ? ' · tímabundinn skortur' : ''}</small></span>
              <span className="kr-price">{krr(h.price)}</span>
            </div>
          ))}
          {kronanHits.length > 0 && kronanCount > kronanHits.length && (
            <div className="suggest-kr-more" onClick={() => { setShelfQuery(text.trim()); setShelf(true); setText(''); setKronanHits([]) }}>
              Sjá allar {kronanCount} vörur í Krónunni →
            </div>
          )}
          {showTyped && (
            <div key="typed" className="suggest-off suggest-typed" onClick={() => add(typed, imageFor(typed, catalog, genericImgs) || undefined)}>
              {imageFor(typed, catalog, genericImgs) ? <img src={imageFor(typed, catalog, genericImgs)} alt="" /> : <CatIcon name={typed} dept={departmentFor(typed)} size={34} />}
              <span>{typed}</span>
              <span className="sugg-generic">almenn vara</span>
            </div>
          )}
          {rewardSugg.map(p => (
            <div key={'rw_' + p.id} className="suggest-off suggest-reward" onClick={() => add(p.name, p.image_url)}>
              {p.image_url ? <img src={p.image_url} alt="" /> : <CatIcon name={p.name} dept={departmentFor(p.name)} size={34} />}
              <span>{p.name}{p.size ? ` · ${p.size}` : ''}</span>
              <span className="sugg-cashback">{rewardLabel(p)}</span>
            </div>
          ))}
          {sponRest.map(o => {
            const rp = rewardFor(o.name)
            return (
              <div key={'sp_' + o.name} className="suggest-spon" onClick={() => add(o.name, o.image)}>
                <span className="spon-mark" style={{ background: o.color }}>
                  {o.image ? <img src={o.image} alt="" /> : o.name.charAt(0)}
                </span>
                <span className="spon-name">{o.name}</span>
                {rp && <span className="sugg-cashback spon-cashback">{rewardLabel(rp)}</span>}
                <span className="spon-tag">Kostað · {o.brand}</span>
              </div>
            )
          })}
          {catSugg.map(n => {
            const rp = rewardFor(n)
            return (
              <div key={'cat_' + n} className="suggest-off" onClick={() => add(n, catalog[n])}>
                {catalog[n] ? <img src={catalog[n]} alt="" /> : <CatIcon name={n} dept={departmentFor(n)} size={34} />}
                <span>{n}</span>
                {rp && <span className="sugg-cashback">{rewardLabel(rp)}</span>}
              </div>
            )
          })}
          {suggPlain.map(s => {
            const rp = rewardFor(s)
            return (
              <div key={s} className="suggest-plain" onClick={() => add(s)}>
                <span>{s}</span>
                {rp && <span className="sugg-cashback">{rewardLabel(rp)}</span>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  const assignModal = assigning && (
    <div className="sheet-bg center" onClick={() => setAssigning(null)}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Hver ber ábyrgð? <button className="x" onClick={() => setAssigning(null)} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        <div style={{ fontSize: 14, color: 'var(--muted)', textTransform: 'capitalize', marginBottom: 10 }}>{assigning.name}</div>
        {members.map(p => (
          <button className="pick-row" key={p.kind + p.id} onClick={() => { onAssign(assigning, { kind: p.kind, id: p.id }); setAssigning(null) }}>
            <span>{displayName(p)}{p.kind === 'user' && p.id === currentUserId ? ' (þú)' : ''}</span>
            {personChip(p, { static: true })}
          </button>
        ))}
        <button className="pick-row" onClick={() => { onAssign(assigning, null); setAssigning(null) }}><span>Enginn</span></button>
        {canManageKids && <button className="pick-row add-kid-row" onClick={() => { setAssigning(null); setKidsOpen(true) }}><span>＋ Stofna krakka</span></button>}
      </div>
    </div>
  )

  const settingsModal = editItem && (
    <div className="sheet-bg center" onClick={() => setEditItem(null)}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Verk-stillingar <button className="x" onClick={() => setEditItem(null)} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        <div style={{ fontSize: 14, color: 'var(--muted)', textTransform: 'capitalize', marginBottom: 12 }}>{editItem.name}</div>

        <div className="modal-label">Stig</div>
        <div className="points-options">
          {POINTS_OPTIONS.map(p => (
            <button key={p} className={'points-opt' + ((editItem.points ?? 10) === p ? ' on' : '')} onClick={() => { onSetPoints(editItem, p); setEditItem({ ...editItem, points: p }) }}>{p}</button>
          ))}
        </div>

        {onSetItemImage && (
          <>
            <div className="modal-label">Mynd eða tákn <span style={{ fontWeight: 400, color: 'var(--muted)' }}>(fyrir þá sem ekki lesa)</span></div>
            <div className="emoji-grid">
              {EMOJI_CHOICES.map(e => (
                <button key={e} className={'emoji-opt' + (emojiOf(editItem.image_url) === e ? ' on' : '')} onClick={() => { const v = makeEmojiImage(e); onSetItemImage(editItem, v); setEditItem({ ...editItem, image_url: v }) }}>{e}</button>
              ))}
            </div>
            <div className="emoji-actions">
              <label className="emoji-photo-btn"><IconCamera size={16} stroke={1.75} /> Taka mynd
                <input type="file" accept="image/*" hidden onChange={async ev => {
                  const f = ev.target.files && ev.target.files[0]; if (!f) return
                  try { const url = await resizeImageFile(f, 256); onSetItemImage(editItem, url); setEditItem({ ...editItem, image_url: url }) } catch (err) {}
                }} />
              </label>
              {editItem.image_url && <button className="emoji-clear" onClick={() => { onSetItemImage(editItem, null); setEditItem({ ...editItem, image_url: null }) }}>Fjarlægja</button>}
            </div>
          </>
        )}

        {isSchedule ? (
          <>
            <div className="modal-label">Dagur</div>
            <select className="list-select" value={editItem.weekday || 'daily'} onChange={e => { onSetWeekday(editItem, e.target.value); setEditItem({ ...editItem, weekday: e.target.value }) }}>
              {WEEKDAYS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <div className="modal-label">Tími</div>
            <select className="list-select" value={editItem.time || ''} onChange={e => { onSetTime(editItem, e.target.value); setEditItem({ ...editItem, time: e.target.value }) }}>
              <option value="">— enginn tími —</option>
              {TIME_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </>
        ) : (
          <>
            <div className="modal-label">Endurtekning</div>
            <div className="rec-options">
              {Object.keys(RECURRENCE_LABELS).map(k => (
                <button key={k} className={'rec-opt' + ((editItem.recurrence || 'none') === k ? ' on' : '')} onClick={() => { onSetRecurrence(editItem, k); setEditItem({ ...editItem, recurrence: k }) }}>{RECURRENCE_LABELS[k]}</button>
              ))}
            </div>
            <div className="modal-label">Lokadagur</div>
            <input className="dialog-input" type="date" value={editItem.due_at || ''} onChange={e => { onSetDue(editItem, e.target.value); setEditItem({ ...editItem, due_at: e.target.value }) }} />
          </>
        )}

        <button className="add-recipe-btn" style={{ marginTop: 4 }} onClick={() => setEditItem(null)}>Loka</button>
      </div>
    </div>
  )

  // Samhengisháð áminning: vikuskema → tími; verklisti → dagur + tími.
  const reminderSheet = remItem && (() => {
    const r = remItem
    const todayISO = new Date().toISOString().slice(0, 10)
    const setR = (patch) => setRemItem(v => ({ ...v, ...patch }))
    const wdLabel = (WEEKDAYS.find(([k]) => k === (r.weekday || 'daily')) || [, 'daglega'])[1]
    const dueVal = r.due_at || todayISO
    const canSave = !!r.time  // dagsetning er sjálfgefið í dag fyrir verklista
    const save = async () => {
      setRemErr('')
      try {
        const data = isSchedule
          ? { enabled: true, time: r.time }
          : { enabled: true, time: r.time, due: dueVal }
        await onSetReminderFull(r, data)
        setRemItem(null)
      } catch (e) { setRemErr('Tókst ekki að vista: ' + (e.message || e)) }
    }
    return (
      <div className="sheet-bg center" onClick={() => setRemItem(null)}>
        <div className="modal" onClick={e => e.stopPropagation()}>
          <h2><span className="h2-ico"><IconBell size={20} stroke={1.75} /></span>Áminning <button className="x" onClick={() => setRemItem(null)} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
          <div style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 12 }}>{r.name}</div>
          {isSchedule ? (
            <>
              <div className="modal-label">Tími áminningar</div>
              <select className="list-select" value={r.time || ''} onChange={e => setR({ time: e.target.value })}>
                <option value="">— veldu tíma —</option>
                {TIME_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <p className="ns-hint" style={{ marginTop: 10 }}>Áminning berst {wdLabel === 'daglega' ? 'daglega' : 'á ' + wdLabel.toLowerCase()} kl. {r.time || '…'}.</p>
            </>
          ) : (
            <>
              <div className="modal-label">Dagsetning</div>
              <input className="dialog-input" type="date" value={dueVal} onChange={e => setR({ due_at: e.target.value })} />
              <div className="modal-label">Tími</div>
              <select className="list-select" value={r.time || ''} onChange={e => setR({ time: e.target.value })}>
                <option value="">— veldu tíma —</option>
                {TIME_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <p className="ns-hint" style={{ marginTop: 10 }}>Áminning berst {dueVal} kl. {r.time || '…'}.</p>
            </>
          )}
          {remErr && <p className="ns-err" style={{ marginTop: 8 }}>{remErr}</p>}
          <button className="add-recipe-btn" style={{ marginTop: 12 }} disabled={!canSave} onClick={save}>Kveikja á áminningu</button>
        </div>
      </div>
    )
  })()

  const deptModal = deptItem && (
    <div className="sheet-bg center" onClick={() => setDeptItem(null)}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Flokka vöru <button className="x" onClick={() => setDeptItem(null)} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        <div style={{ fontSize: 14, color: 'var(--muted)', textTransform: 'capitalize', marginBottom: 10 }}>{deptItem.name}</div>
        {DEPARTMENTS.filter(d => d.key !== 'other').map(d => (
          <button className="pick-row" key={d.key} onClick={() => { onRecategorize(deptItem, d.key); setDeptItem(null) }}>
            <span className="pick-dept"><DeptIcon dept={d.key} size={17} /> {d.name}</span>
          </button>
        ))}
      </div>
    </div>
  )

  const kidsBtn = canManageKids ? (
    <span className="top-btns">
      <button className="kids-btn" onClick={() => setKidsOpen(true)}><IconMoodKid size={18} stroke={1.75} /> Krakkar</button>
      <button className="help-btn" onClick={() => setGuideOpen(true)} aria-label="Leiðbeiningar" title="Leiðbeiningar">?</button>
    </span>
  ) : null

  const gamePanel = members.length > 0 && (
    <GamePanel
      listId={listId}
      people={members}
      completions={completions}
      rewards={rewards}
      redemptions={redemptions}
      currentUserId={currentUserId}
      onOpenProfile={setProfilePerson}
      onManageRewards={canManageKids ? () => setRewardsOpen(true) : null}
    />
  )

  const kidsModal = kidsOpen && (
    <KidsManager
      kids={kids}
      onCreate={onCreateKid}
      onUpdate={onUpdateKid}
      onDelete={onDeleteKid}
      onClose={() => setKidsOpen(false)}
    />
  )

  const profileModal = profilePerson && (
    <KidProfile
      person={profilePerson}
      completions={completions}
      rewards={rewards}
      redemptions={redemptions}
      canRedeem={true}
      onRedeem={(r, p) => { if (onRedeemReward) onRedeemReward(r, p) }}
      onDeleteRedemption={canManageKids ? onDeleteRedemption : null}
      onClose={() => setProfilePerson(null)}
    />
  )

  const rewardsModal = rewardsOpen && (
    <RewardsManager
      rewards={rewards}
      onCreate={onCreateReward}
      onUpdate={onUpdateReward}
      onDelete={onDeleteReward}
      onClose={() => setRewardsOpen(false)}
    />
  )

  const guideModal = guideOpen && <GameGuide onClose={() => setGuideOpen(false)} />

  if (isSchedule) {
    const idx = DAY_KEYS.indexOf(viewDay)
    const go = (delta) => setViewDay(DAY_KEYS[(idx + delta + 7) % 7])
    const dayBucket = (wd) => items.filter(i => i.weekday === wd || (i.weekday || 'daily') === 'daily')
    const sortDay = (arr) => [...arr].sort((a, b) => {
      if (!a.time && !b.time) return a.name.localeCompare(b.name)
      if (!a.time) return 1
      if (!b.time) return -1
      return a.time.localeCompare(b.time)
    })

    const header = (
      <>
        <div className="sched-top">
          <button className="primary-btn" style={{ marginTop: 4 }} onClick={() => setShowSchedForm(true)}>+ Nýtt verk</button>
          {kidsBtn}
        </div>
        <div className="sched-viewtoggle">
          <button className={schedView === 'week' ? 'on' : ''} onClick={() => setSchedViewP('week')}><IconCalendarWeek size={16} stroke={1.75} /> Vika</button>
          <button className={schedView === 'day' ? 'on' : ''} onClick={() => setSchedViewP('day')}><IconListDetails size={16} stroke={1.75} /> Dagur</button>
        </div>
        {gamePanel}
        {onNewWeek && items.length > 0 && (
          <button className="newweek-btn" onClick={() => { if (window.confirm('Byrja nýja viku? Öll verk verða af-hökuð — stigin og afrekin haldast.')) onNewWeek() }}><IconRefresh size={17} stroke={1.75} /> Byrja nýja viku</button>
        )}
      </>
    )

    const schedModals = (
      <>
        {assignModal}
        {settingsModal}
        {reminderSheet}
        {kidsModal}
        {profileModal}
        {rewardsModal}
        {guideModal}
        {showSchedForm && (
          <ScheduleForm
            members={members}
            currentUserId={currentUserId}
            defaultDay={viewDay}
            onManageKids={canManageKids ? () => { setShowSchedForm(false); setKidsOpen(true) } : null}
            onCreate={(name, days, time, assignee, image) => { onAddSchedule(name, days, time, assignee, image); setShowSchedForm(false) }}
            onClose={() => setShowSchedForm(false)}
          />
        )}
      </>
    )

    // ----- Vikuyfirlit (öll vikan í einu; lóðrétt í síma, 7 dálka grid á breiðum) -----
    if (schedView === 'week') {
      const weekTask = (it) => {
        const done = isDone(it)
        const p = assignedPerson(it)
        const img = it.image_url
        return (
          <div className={'wk-task' + (done ? ' done' : '')} key={it.id} onClick={() => onToggle(it, done)}>
            <span className="wk-check" style={{ background: done ? 'var(--done)' : 'transparent', borderColor: done ? 'var(--done)' : undefined }}>{done ? <IconCheck size={13} stroke={3} /> : ''}</span>
            {it.time && <span className="wk-time">{it.time}</span>}
            {img && (isEmojiImage(img) ? <span className="wk-emoji">{emojiOf(img)}</span> : <img className="wk-img" src={img} alt="" loading="lazy" />)}
            <span className="wk-name">{it.name}</span>
            {p && <span className="wk-chip">{personChip(p, { static: true })}</span>}
          </div>
        )
      }
      return (
        <div>
          {header}
          {items.length === 0 && <p className="empty">Engin verk enn — bættu við með „+ Nýtt verk".</p>}
          <div className="wk-week">
            {DAY_KEYS.map(wd => {
              const di = sortDay(dayBucket(wd))
              const total = di.length
              const done = di.filter(isDone).length
              const isToday = wd === todayKey()
              return (
                <div className={'wk-day' + (isToday ? ' today' : '')} key={wd}>
                  <button className="wk-day-head" onClick={() => { setViewDay(wd); setSchedViewP('day') }}>
                    <span className="wk-day-name">{WEEKDAY_LABEL[wd]}{isToday ? ' · í dag' : ''}</span>
                    {total > 0 && <span className={'wk-day-count' + (done === total ? ' all' : '')}>{done}/{total}</span>}
                    <span className="wk-day-go">›</span>
                  </button>
                  <div className="wk-day-tasks">
                    {total === 0 ? <div className="wk-empty">—</div> : di.map(weekTask)}
                  </div>
                </div>
              )
            })}
          </div>
          {schedModals}
        </div>
      )
    }

    // ----- Dagssýn (einn dagur í fókus, tímalína) -----
    const dayItems = dayBucket(viewDay)
    const timeless = dayItems.filter(i => !i.time).sort((a, b) => a.name.localeCompare(b.name))
    const timed = dayItems.filter(i => i.time)
    const hourOf = (t) => parseInt(t.slice(0, 2), 10)
    let startH = 7, endH = 21
    if (timed.length) {
      const hs = timed.map(i => hourOf(i.time))
      startH = Math.min(startH, ...hs); endH = Math.max(endH, ...hs)
    }
    const hours = []
    for (let h = startH; h <= endH; h++) hours.push(h)
    const atHour = (h) => timed.filter(i => hourOf(i.time) === h).sort((a, b) => a.time.localeCompare(b.time))
    return (
      <div>
        {header}
        <div className="day-nav">
          <button onClick={() => go(-1)} aria-label="Fyrri dagur">‹</button>
          <span className="day-nav-label">{WEEKDAY_LABEL[viewDay]}{viewDay === todayKey() ? ' · í dag' : ''}</span>
          <button onClick={() => go(1)} aria-label="Næsti dagur">›</button>
        </div>
        {dayItems.length === 0 && <p className="empty">Engin verk á þessum degi — bættu við með „+ Nýtt verk".</p>}
        {timeless.length > 0 && (
          <div className="group">
            <div className="group-head"><span className="name" style={{ color: 'var(--muted)' }}>Hvenær sem er</span></div>
            {timeless.map(it => itemRow(it, 'var(--accent)', true))}
          </div>
        )}
        {timed.length > 0 && (
          <div className="timetable">
            {hours.map(h => (
              <div className="tt-hour" key={h}>
                <div className="tt-time">{String(h).padStart(2, '0')}:00</div>
                <div className="tt-tasks">{atHour(h).map(it => itemRow(it, 'var(--accent)', true))}</div>
              </div>
            ))}
          </div>
        )}
        {schedModals}
      </div>
    )
  }

  if (isWish) {
    const wishes = items.filter(i => !i.checked), got = items.filter(i => i.checked)
    return (
      <div>
        {isWatch
          ? <div className="wish-share"><div><b>Kaupa seinna</b><span>Safnaðu hér því sem þú ert að skoða í vefverslunum: afritaðu slóðina á vöruna og límdu hana hér. Við sækjum mynd og verð, og Verðvaktin lætur þig vita ef verðið lækkar.</span></div></div>
          : <div className="wish-share">
              <div><b>Deildu óskalistanum</b><span>Fjölskylda og vinir opna hlekkinn og taka frá gjafir. Þú sérð aldrei hvað hefur verið tekið frá.</span></div>
              <button onClick={shareWish}>{wishMsg || 'Deila hlekk'}</button>
            </div>}
        {addBar}
        {(urlBusy || urlMsg) && <div className="url-msg" role="status">{urlBusy ? 'Sæki heiti, mynd og verð af síðunni…' : urlMsg}</div>}
        {items.length === 0 && <p className="empty">{isWatch ? 'Ekkert vistað enn. Virkar hjá flestum íslenskum vefverslunum, t.d. ELKO, IKEA, JYSK og Hagkaup.' : 'Skrifaðu ósk eða límdu slóð á vöru í vefverslun. Þá fylgja mynd, verð og hlekkur með.'}</p>}
        {wishes.length > 0 && <div className="group">{wishes.map(it => itemRow(it, 'var(--accent)', false))}</div>}
        {got.length > 0 && <div className="group"><div className="group-head"><span className="name">{isWatch ? 'Keypt' : 'Komið'}</span></div>{got.map(it => itemRow(it, 'var(--accent)', false))}</div>}
        {assignModal}
      </div>
    )
  }

  if (isTask) {
    const ordered = [...items].sort((a, b) => { const da = isDone(a), db = isDone(b); return da === db ? 0 : da ? 1 : -1 })
    return (
      <div>
        {addBar}
        {(urlBusy || urlMsg) && <div className="url-msg" role="status">{urlBusy ? 'Sæki heiti, mynd og verð af síðunni…' : urlMsg}</div>}
        <div className="sched-top"><span className="badge">{open} eftir</span>{kidsBtn}</div>
        {gamePanel}
        {items.length === 0 && <p className="empty">Listinn er tómur — bættu við verki að ofan.</p>}
        <div className="group">{ordered.map(it => itemRow(it, 'var(--accent)', true))}</div>
        {assignModal}
        {settingsModal}
        {reminderSheet}
        {kidsModal}
        {profileModal}
        {rewardsModal}
        {guideModal}
      </div>
    )
  }

  const groups = DEPARTMENTS
    .map(d => ({ ...d, items: items.filter(i => i.dept === d.key) }))
    .filter(g => g.items.length)
    .sort((a, b) => DEPT_ORDER[a.key] - DEPT_ORDER[b.key])

  const tabs = isShopping && isCloud ? (
    <div className="lv-tabs">
      <button className={lvTab === 'list' ? 'on' : ''} onClick={() => setLvTab('list')}>Listinn{items.filter(i => !i.checked).length ? ` (${items.filter(i => !i.checked).length})` : ''}</button>
      <button className={lvTab === 'often' ? 'on' : ''} onClick={() => setLvTab('often')}>Oft keypt</button>
    </div>
  ) : null
  if (tabs && lvTab === 'often') {
    return (
      <div>
        {tabs}
        <MyListView embedded onAdd={(name) => onAdd(name)} catalog={catalog} genericImgs={genericImgs}
          onListItems={items.filter(i => !i.checked).map(i => i.name)} />
      </div>
    )
  }
  // „Fleiri algengar vörur“: ofan við listann, nema á lista sem mér var boðið á (itemsFirst), þar koma vörurnar fyrst
  const starterBlock = () => {
    if (!isShopping || showQuick || items.length >= 6) return null
    const have = new Set(items.map(i => (i.name || '').toLowerCase().trim()))
    const left = STARTER.filter(s => !have.has(s))
    if (!left.length) return null
    return (
      <div className="starter">
        <div className="starter-h">{items.length === 0 ? 'Byrjaðu hér — smelltu á það sem vantar' : 'Fleiri algengar vörur'}</div>
        <div className="starter-chips">
          {left.map(s => (
            <button key={s} className="starter-chip" disabled={starterBusy === s} onClick={async () => { setStarterBusy(s); try { await onAdd(s) } finally { setStarterBusy(null) } }}>+ {s}</button>
          ))}
        </div>
        {items.length === 0 && <div className="starter-sub">Eða skrifaðu vöru í reitinn efst — vörurnar raðast sjálfkrafa eftir búðardeildum.</div>}
      </div>
    )
  }
  return (
    <div>
      {showQuick && (
        <div className="qs">
          <div className="qs-h">Hvað vantar?</div>
          <div className="qs-sub">{micDenied ? 'Þessi vafri hleypir appinu ekki að hljóðnemanum. Skrifaðu það í staðinn, eins og þú myndir segja það — appið býr til listann.' : 'Skrifaðu það eins og þú myndir segja það — appið býr til listann, raðar eftir búðinni og setur magnið.'}</div>
          <textarea className="qs-in" rows={2} value={qsText} onChange={e => setQsText(e.target.value)}
            placeholder="Prófaðu að skrifa eða segja „Taco fyrir fjóra“"
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (qsText.trim()) { landingEvent('qs_text'); parseText(qsText); setQsText(''); setMicDenied(false) } } }} />
          <div className="qs-actions">
            <button className="qs-go" disabled={!qsText.trim()} onClick={() => { landingEvent('qs_text'); parseText(qsText); setQsText(''); setMicDenied(false) }}>Búa til listann</button>
            {micAvailable && !micDenied && <button className="qs-mic" onClick={() => { landingEvent('qs_voice'); startVoice() }} aria-label="Tala"><IconMicrophone size={22} stroke={2} /> Tala</button>}
          </div>
          <button className="qs-skip" onClick={() => { landingEvent('qs_skip'); setQsHidden(true); setMicDenied(false) }}>{micDenied || items.length > 0 || !isGuest ? 'Loka' : 'Skoða appið fyrst'}</button>
        </div>
      )}
      {!showQuick && addBar}
      {voiceUndo && (
        <div className="vundo">
          <span><IconCheck size={16} stroke={2.6} /> {voiceUndo.names.length} {voiceUndo.names.length === 1 ? 'vara sett' : 'vörur settar'} á listann</span>
          <button onClick={undoVoice}>Afturkalla</button>
        </div>
      )}
      {voicePrompt && isShopping && (
        <button className="voice-cta" onClick={() => { setVoicePrompt(false); landingEvent('voice_start'); startVoice() }}>
          <span className="voice-cta-ic"><IconMicrophone size={30} stroke={1.8} /></span>
          <span className="voice-cta-txt"><b>Ýttu og segðu hvað vantar</b><small>t.d. „mjólk, tvö kíló af kartöflum og brauð“</small></span>
        </button>
      )}
      {!showQuick && tabs}
      {!showQuick && <div className="list-actions">
        <button className="shop-go" onClick={() => { setShopMode(true); if (isCloud && listId && members.length > 1) supabase.rpc('notify_shopping', { p_list: listId }).then(() => {}, () => {}) }}><IconShoppingCart size={18} stroke={1.9} />Versla</button>
        <button className="shelf-open" onClick={() => setShelf(true)}><IconBuildingStore size={18} stroke={1.75} />Vöruhilla</button>
        {kronanEnabled && isShopping && (
          <button className="shelf-open kronan-btn" onClick={() => setShowKronan(true)} title="Setja listann í körfu hjá Krónunni">
            <IconSend size={18} stroke={1.75} />Krónan
          </button>
        )}
        <button className="shelf-open" onClick={toggleImages} title={showImages ? 'Fela myndir' : 'Sýna myndir'}>{showImages ? <IconPhotoOff size={18} stroke={1.75} /> : <IconPhoto size={18} stroke={1.75} />}Myndir</button>
      </div>}
      {kronanMsg && <div className="kronan-msg" onClick={() => setKronanMsg('')}>{kronanMsg}</div>}
      {isShopping && !showQuick && <RestockCard refreshKey={listId + ':' + items.length} rewardFor={rewardFor} onAdd={(name) => onAdd(name)} />}
      {bannerEnabled && !showQuick && <AdBanner />}
      {!(itemsFirst && items.length > 0) && starterBlock()}
      {groups.length === 0 && !isShopping && <p className="empty">Listinn er tómur — bættu við vöru að ofan.</p>}
      {groups.map(g => {
        return (
          <div className="group" key={g.key}>
            <div className="group-head">
              <span className="dept-ico"><DeptIcon dept={g.key} /></span>
              <span className="name">{g.name}</span>
              <span className="group-count">{g.items.filter(i => !i.done).length || ''}</span>
            </div>
            {g.items.map(it => itemRow(it, g.color, false))}
          </div>
        )
      })}
      {itemsFirst && items.length > 0 && <div style={{ marginTop: 14 }}>{starterBlock()}</div>}
      {footer && <div style={{ marginTop: 14 }}>{footer}</div>}
      {isShopping && (() => {
        // Lok innkaupaferðar: þegar vörur eru hakaðar býðst að skanna kvittunina og hreinsa keypt af listanum
        const done = items.filter(i => i.checked).length
        const left = items.length - done
        if (!done) return null
        const clear = async () => { if (clearing) return; setClearing(true); landingEvent('list_clear_checked', { once: false }); try { await onClearChecked() } finally { setClearing(false) } }
        if (left === 0) return (
          <div className="trip-done">
            <b>Allt komið í körfuna!</b>
            <span>Taktu mynd af kvittuninni þegar þú ert búin(n) að borga, þá fer búðarferðin beint í bókhaldið.</span>
            {onScanReceipt && <button className="trip-scan" onClick={() => { landingEvent('list_done_scan', { once: false }); onScanReceipt() }}><IconCamera size={19} stroke={1.9} /> Skanna kvittun</button>}
            {onClearChecked && <button className="trip-clear" onClick={clear} disabled={clearing}>{clearing ? 'Hreinsa…' : `Hreinsa ${done} ${done === 1 ? 'keypta vöru' : 'keyptar vörur'} af listanum`}</button>}
            {isCloud && <small className="trip-note">Annars hverfa keyptar vörur sjálfkrafa af listanum í nótt.</small>}
          </div>
        )
        return onClearChecked ? <button className="trip-clear small" onClick={clear} disabled={clearing}>{clearing ? 'Hreinsa…' : `Hreinsa ${done} ${done === 1 ? 'keypta vöru' : 'keyptar vörur'} af listanum`}</button> : null
      })()}
      {kronanEnabled && isShopping && (() => {
        const open = items.filter(i => !i.checked)
        const priced = open.filter(i => i.ext_price != null)
        if (!priced.length) return null
        const sum = priced.reduce((a, i) => a + (krSale[i.ext_sku] ? krSale[i.ext_sku].price : i.ext_price) * Math.max(1, i.qty || 1), 0)
        return (
          <div className="kr-total">
            <span>Áætlað í Krónunni</span><b>{krr(sum)}</b>
            {open.length > priced.length && <small>{open.length - priced.length} {open.length - priced.length === 1 ? 'vara' : 'vörur'} án verðs</small>}
          </div>
        )
      })()}
      {assignModal}
      {deptModal}
      {scanner}
      {voiceModal}
      {showKronan && <KronanCart items={items} onClose={() => setShowKronan(false)} />}
      {shelf && <ShelfView catalog={catalog} adsEnabled={adsEnabled} kronan={kronanEnabled} initialQuery={shelfQuery} onCommit={commitShelf} existing={items.map(i => i.name)} onClose={() => { setShelf(false); setShelfQuery('') }} />}
      {photoOpen && <PhotoScan existing={items.filter(i => !i.checked).map(i => i.name)} onCommit={commitPhoto} onClose={() => setPhotoOpen(false)} />}
      {shopMode && <ShoppingMode items={items} catalog={catalog} onToggle={onToggle} onScanCode={scanInStore} onClose={() => setShopMode(false)} onScanReceipt={onScanReceipt ? () => { setShopMode(false); landingEvent('list_done_scan', { once: false }); onScanReceipt() } : null} />}
    </div>
  )
}
