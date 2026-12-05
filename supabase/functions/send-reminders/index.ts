// send-reminders — keyrt af pg_cron á ~15 mín fresti.
// Sendir AÐEINS til notenda sem hafa kveikt á áminningum (notification_settings.push_enabled = true),
// eða — fyrir skilafrest, ábyrgð og gjafakort — valið áminningar í tölvupósti (reminder_email = true, 6.12.2026).
// Póstur fer aðeins ef ekki tókst að senda push (ekkert tæki skráð). Notandinn velur þetta sjálfur í appinu.
// Ísland er á UTC allt árið (engin sumartími) svo server-tími = íslenskur staðartími.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] // getDay(): 0=sun

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC') ?? ''
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE') ?? ''
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:sigursveinsson@gmail.com'

const VAPID_OK = !!(VAPID_PUBLIC && VAPID_PRIVATE)
if (VAPID_OK) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE)

const db = createClient(SUPABASE_URL, SERVICE_KEY)
const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const FROM = Deno.env.get('NOTIFY_FROM') || 'Tossalisti <noreply@tossalisti.is>'
const esc = (t: string) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
const emailCache: Record<string, string | null> = {}
async function userEmail(uid: string): Promise<string | null> {
  if (uid in emailCache) return emailCache[uid]
  try {
    const { data } = await db.auth.admin.getUserById(uid)
    const u = data?.user
    emailCache[uid] = u && !(u as any).is_anonymous && u.email ? u.email : null
  } catch { emailCache[uid] = null }
  return emailCache[uid]
}
async function sendMail(uid: string, subject: string, text: string): Promise<boolean> {
  if (!RESEND_KEY) return false
  const to = await userEmail(uid)
  if (!to) return false
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#14213d">
<h2 style="margin:0 0 12px;font-size:20px">${esc(subject)}</h2>
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${esc(text)}</p>
<a href="https://tossalisti.is/?utm_source=email&utm_campaign=aminning" style="display:inline-block;background:#f5a623;color:#14213d;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px">Opna kvittunina í Tossalista</a>
<p style="font-size:12px;color:#6b7a93;margin-top:28px">Þú færð þennan póst af því að þú baðst um áminningar í tölvupósti. Þú getur slökkt á þeim í Tossalista undir Stillingar → Áminningar.</p></div>`
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + RESEND_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: 'tossalisti@tossalisti.is', subject, html, text: text + '\n\nhttps://tossalisti.is' }),
    })
    if (!r.ok) { console.log('send-reminders mail ' + r.status + ' ' + (await r.text()).slice(0, 200)); return false }
    await new Promise((res) => setTimeout(res, 600))
    return true
  } catch { return false }
}

const minutes = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '')
  return m ? (+m[1]) * 60 + (+m[2]) : null
}
const inQuiet = (h: number, start: number, end: number) =>
  start === end ? false : start < end ? (h >= start && h < end) : (h >= start || h < end)

async function sendTo(subs: any[], payload: any) {
  const body = JSON.stringify(payload)
  await Promise.all(subs.map(async (s) => {
    if (!VAPID_OK) return
    // Tókar úr iOS/Android-appinu (endpoint „apns:…“/„fcm:…“) fara um APNs/FCM — sú sending er ekki komin enn; sleppt hér.
    if (s.subscription?.native || !/^https?:/.test(s.endpoint || '')) return
    try { await webpush.sendNotification(s.subscription, body) }
    catch (e: any) {
      // 404/410 = úrelt áskrift → hreinsa
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
    }
  }))
}

Deno.serve(async (req) => {
  // Einföld vörn: ef CRON_SECRET er sett, krefjast þess í haus (cron-starfið sendir það).
  const secret = Deno.env.get('CRON_SECRET')
  if (secret && req.headers.get('x-cron-secret') !== secret) {
    return new Response('unauthorized', { status: 401 })
  }
  const now = new Date()
  const hour = now.getUTCHours()
  const minute = now.getUTCMinutes()
  const nowMin = hour * 60 + minute
  const todayKey = DAY_KEYS[now.getUTCDay()]
  const todayISO = now.toISOString().slice(0, 10)
  const firstRunOfHour = minute < 15
  const sentLog: string[] = []

  // Notendur með push virkt + áskriftir + stillingar
  const { data: settings } = await db.from('notification_settings').select('*').or('push_enabled.eq.true,reminder_email.eq.true')
  if (!settings || !settings.length) return new Response(JSON.stringify({ ok: true, sent: 0 }), { headers: { 'Content-Type': 'application/json' } })

  const userIds = settings.map((s) => s.user_id)
  const { data: subsAll } = await db.from('push_subscriptions').select('user_id,endpoint,subscription').in('user_id', userIds)
  const subsByUser: Record<string, any[]> = {}
  for (const s of subsAll || []) (subsByUser[s.user_id] ||= []).push(s)
  const setByUser: Record<string, any> = {}
  for (const s of settings) setByUser[s.user_id] = s

  // ---- 1. Per-verk áminningar (verk með bjöllu, á tíma sínum í dag) ----
  const { data: items } = await db
    .from('list_items')
    .select('id,name,time,weekday,due_at,assignee,last_reminded_at,list_id,lists!inner(owner)')
    .eq('reminder_enabled', true)
  for (const it of items || []) {
    const due = (it.weekday === todayKey || it.weekday === 'daily' || it.due_at === todayISO)
    const tmin = minutes(it.time)
    if (!due || tmin == null) continue
    // Senda ef tími verksins er liðinn fyrir < 20 mín og ekki þegar minnt í dag
    if (tmin > nowMin || nowMin - tmin >= 20) continue
    if (it.last_reminded_at && String(it.last_reminded_at).slice(0, 10) === todayISO) continue
    const owner = (it as any).lists?.owner
    const recipients = new Set<string>()
    if (it.assignee && setByUser[it.assignee]?.push_enabled) recipients.add(it.assignee)
    if (owner && setByUser[owner]?.push_enabled) recipients.add(owner)
    let sent = false
    for (const uid of recipients) {
      const st = setByUser[uid]
      if (inQuiet(hour, st.quiet_start, st.quiet_end)) continue
      const subs = subsByUser[uid]
      if (!subs?.length) continue
      await sendTo(subs, { title: '⏰ Áminning', body: `${it.name}${it.time ? ' — kl. ' + it.time : ''}`, tag: 'task-' + it.id, url: '/' })
      sent = true
    }
    if (sent) { await db.from('list_items').update({ last_reminded_at: now.toISOString() }).eq('id', it.id); sentLog.push('task:' + it.id) }
  }

  // ---- 2. „Verk dagsins" (dagleg, valkvætt) ----
  for (const st of settings) {
    if (!st.push_enabled || !st.daily_tasks || st.daily_tasks_hour !== hour || !firstRunOfHour) continue
    if (inQuiet(hour, st.quiet_start, st.quiet_end)) continue
    const subs = subsByUser[st.user_id]
    if (!subs?.length) continue
    // Telja verk sem bíða í dag: eigin listar, schedule í dag eða task, ekki hakað
    const { data: mine } = await db
      .from('list_items')
      .select('id,checked,weekday,lists!inner(owner,type)')
      .eq('lists.owner', st.user_id)
      .eq('checked', false)
    const pending = (mine || []).filter((i: any) => {
      const t = i.lists?.type
      if (t === 'schedule') return i.weekday === todayKey || i.weekday === 'daily'
      return t === 'task'
    }).length
    if (pending > 0) {
      await sendTo(subs, { title: '📋 Verk dagsins', body: `Þú átt ${pending} ${pending === 1 ? 'verk' : 'verk'} sem bíða í dag.`, tag: 'daily', url: '/' })
      sentLog.push('daily:' + st.user_id)
    }
  }

  // ---- 3. Vikulegt uppgjör (sunnudag kl. 19, valkvætt) ----
  if (todayKey === 'sun' && hour === 19 && firstRunOfHour) {
    const weekStart = new Date(now); weekStart.setUTCDate(now.getUTCDate() - 6); weekStart.setUTCHours(0, 0, 0, 0)
    for (const st of settings) {
      if (!st.push_enabled || !st.weekly_summary) continue
      if (inQuiet(hour, st.quiet_start, st.quiet_end)) continue
      const subs = subsByUser[st.user_id]
      if (!subs?.length) continue
      const { data: comps } = await db
        .from('completions')
        .select('points,lists!inner(owner)')
        .eq('lists.owner', st.user_id)
        .gte('completed_at', weekStart.toISOString())
      const n = (comps || []).length
      const pts = (comps || []).reduce((a: number, c: any) => a + (c.points || 0), 0)
      if (n > 0) {
        await sendTo(subs, { title: '🏆 Vikan í tölum', body: `${n} verk kláruð og ${pts} stig í vikunni. Flott vika!`, tag: 'weekly', url: '/' })
        sentLog.push('weekly:' + st.user_id)
      }
    }
  }

  // ---- 4. Kvittanasafn: skilafrestur (3 dögum fyrr) og ábyrgð (30 dögum fyrr) — daglega kl. 10 ----
  if (hour === 10 && firstRunOfHour) {
    const plusDays = (n: number) => { const d = new Date(now); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
    const fmtD = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return `${dd}.${m}.${y}` }
    const canPush = (uid: string) => { const st = setByUser[uid]; return !!(VAPID_OK && st && st.push_enabled && !inQuiet(hour, st.quiet_start, st.quiet_end) && subsByUser[uid]?.length) }
    // Push ef tæki er skráð, annars tölvupóstur ef notandinn bað um það. Skilar true ef eitthvað fór.
    const deliver = async (uid: string, payload: any): Promise<boolean> => {
      if (canPush(uid)) { await sendTo(subsByUser[uid], payload); return true }
      if (setByUser[uid]?.reminder_email) return await sendMail(uid, payload.title, payload.body)
      return false
    }

    const { data: rets } = await db.from('purchases')
      .select('id,user_id,store,return_until')
      .in('user_id', userIds).is('return_reminded_at', null)
      .gte('return_until', todayISO).lte('return_until', plusDays(3))
    for (const p of rets || []) {
      if (!(await deliver(p.user_id, { title: 'Skilafrestur að renna út', body: `${p.store || 'Kvittun'} — síðasti dagur til að skila er ${fmtD(p.return_until)}.`, tag: 'return-' + p.id, url: '/' }))) continue
      await db.from('purchases').update({ return_reminded_at: now.toISOString() }).eq('id', p.id)
      sentLog.push('return:' + p.id)
    }

    const { data: wars } = await db.from('purchase_items')
      .select('id,name,warranty_until,purchases!inner(user_id,store)')
      .in('purchases.user_id', userIds).is('warranty_reminded_at', null)
      .gte('warranty_until', todayISO).lte('warranty_until', plusDays(30))
    for (const it of wars || []) {
      const uid = (it as any).purchases?.user_id
      if (!uid) continue
      if (!(await deliver(uid, { title: 'Ábyrgð að renna út', body: `${it.name} (${(it as any).purchases?.store || 'kvittun'}) — ábyrgðin rennur út ${fmtD(it.warranty_until)}. Er allt í lagi með hlutinn?`, tag: 'warranty-' + it.id, url: '/' }))) continue
      await db.from('purchase_items').update({ warranty_reminded_at: now.toISOString() }).eq('id', it.id)
      sentLog.push('warranty:' + it.id)
    }

    // Veskið: gjafakort/inneignarnótur sem renna út eftir 30 og 7 daga
    const { data: wal } = await db.from('wallet_items')
      .select('id,user_id,store,amount,balance,expires_on,reminded_30_at,reminded_7_at')
      .in('user_id', userIds).is('used_at', null)
      .gte('expires_on', todayISO).lte('expires_on', plusDays(30))
    for (const w of wal || []) {
      const left = Math.round((new Date(w.expires_on + 'T00:00:00Z').getTime() - new Date(todayISO + 'T00:00:00Z').getTime()) / 86400000)
      const which = left <= 7 ? (w.reminded_7_at ? null : 'reminded_7_at') : (w.reminded_30_at ? null : 'reminded_30_at')
      if (!which) continue
      const amt = w.balance ?? w.amount
      const amtTxt = amt ? ` (${Math.round(Number(amt)).toLocaleString('is-IS').replace(/,/g, '.')} kr)` : ''
      if (!(await deliver(w.user_id, { title: 'Gjafakort að renna út', body: `${w.store || 'Kort'}${amtTxt} rennur út ${fmtD(w.expires_on)}. Notaðu það áður!`, tag: 'wallet-' + w.id, url: '/' }))) continue
      await db.from('wallet_items').update({ [which]: now.toISOString() }).eq('id', w.id)
      sentLog.push('wallet:' + w.id)
    }
  }

  return new Response(JSON.stringify({ ok: true, sent: sentLog.length, items: sentLog }), { headers: { 'Content-Type': 'application/json' } })
})
