// „Senda mér uppskriftina í pósti“ (26.12.2026). Gestur gefur aðeins netfang; fær EINN póst með uppskriftinni sem hann bað um.
// Kallað af SQL-fallinu request_recipe_mail (x-cron-key) með {"id": <recipe_mails.id>}. Efnið kemur ALLT af netþjóninum
// (tossalisti.is/uppskriftir-gogn.json, birt með vefnum) — biðlarinn sendir aðeins auðkenni uppskriftar, svo ekki er hægt að nota þetta til að senda eigin texta.
// GET ?stop=<tóki> → afskrá af „ódýrar uppskriftir vikunnar“ (opt_in=false).
// ATH: deployað BEINT í Supabase (verify_jwt=false). Þessi skrá er heimildin. Gögn: node research_notes/gen_recipe_mail_data.mjs (svo deploy á vefnum).

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const APP = 'https://tossalisti.is'
const SB = Deno.env.get('SUPABASE_URL')!, SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const H = { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }
const rpc = async (fn: string, body: unknown) => { const r = await fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body) }); return r.ok ? r.json() : null }
type Rec = { n: string, t: string, s: number, p: string, img: number, a?: string, u?: string, i: string[][], st: string[] }
let CACHE: { at: number, data: Record<string, Rec> } | null = null
async function recipes(): Promise<Record<string, Rec>> {
  if (CACHE && Date.now() - CACHE.at < 10 * 60 * 1000) return CACHE.data
  const r = await fetch(APP + '/uppskriftir-gogn.json', { headers: { Accept: 'application/json' } })
  if (!r.ok) { if (CACHE) return CACHE.data; throw new Error('gogn ' + r.status) }
  CACHE = { at: Date.now(), data: await r.json() }
  return CACHE.data
}
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s

const page = (title: string, text: string) => new Response(`<!doctype html><html lang="is"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tossalisti</title></head>
<body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e"><div style="max-width:420px;margin:60px auto;background:#fff;border-radius:14px;padding:28px;text-align:center">
<div style="font-weight:800;letter-spacing:.08em;color:#6b7a93;font-size:13px">TOSSALISTI</div><h2>${title}</h2><p style="line-height:1.5">${text}</p><p><a href="${APP}" style="color:#15315e">tossalisti.is</a></p></div></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8' } })

function build(RECIPES: Record<string, Rec>, id: string, optIn: boolean, token: string) {
  const r = RECIPES[id]; if (!r) return null
  const add = `${APP}/?uppskrift=${id}&utm_source=email&utm_campaign=uppskrift-i-posti`
  const more = `${APP}/?uppskriftir=odyrt&utm_source=email&utm_campaign=uppskrift-i-posti`
  const img = r.img ? `<tr><td style="padding:0"><img src="https://images.pexels.com/photos/${r.img}/pexels-photo-${r.img}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1040&h=560" width="520" alt="${esc(r.n)}" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ''
  const meta = [r.t, 'fyrir ' + r.s, r.p ? 'ca. ' + r.p : ''].filter(Boolean).join(' · ')
  const ings = r.i.map(([n, q]) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1f6;font-size:15px">${esc(cap(n))}</td><td align="right" style="padding:7px 0;border-bottom:1px solid #eef1f6;font-size:15px;color:#6b7a93;white-space:nowrap">${esc(q)}</td></tr>`).join('')
  const steps = r.st.length ? `<div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#6b7a93;margin:20px 0 6px">AÐFERÐ</div><ol style="margin:0;padding-left:20px;font-size:15px;line-height:1.55">${r.st.map((s) => `<li style="margin:0 0 8px">${esc(s)}</li>`).join('')}</ol>` : ''
  const foot = optIn
    ? `Þú baðst um þessa uppskrift á tossalisti.is og um að fá ódýrar uppskriftir vikunnar. <a href="${SB}/functions/v1/send-recipe?stop=${token}" style="color:#6b7a93">Afskrá</a>`
    : 'Þú færð þennan póst af því að þú baðst um þessa uppskrift á tossalisti.is. Við sendum þér ekki fleiri pósta.'
  const html = `<!doctype html><html lang="is"><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:14px;overflow:hidden" cellspacing="0" cellpadding="0">
<tr><td style="background:#15315e;color:#fff;padding:16px 22px;font-size:18px;font-weight:700">Tossalisti</td></tr>
${img}
<tr><td style="padding:20px 22px 6px">
<div style="font-size:24px;font-weight:800;line-height:1.2">${esc(r.n)}</div>
<div style="font-size:14px;color:#6b7a93;margin:6px 0 0">${esc(meta)}</div>${r.a ? `<div style="font-size:13px;color:#6b7a93;margin:4px 0 0">Af vefnum: ${/^https:\/\//.test(r.u || '') ? `<a href="${esc(r.u)}" style="color:#6b7a93">${esc(r.a)}</a>` : esc(r.a)}</div>` : ''}
<div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#6b7a93;margin:20px 0 2px">HRÁEFNI</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${ings}</table>
</td></tr>
<tr><td align="center" style="padding:16px 22px 4px"><a href="${add}" style="display:inline-block;background:#f5a623;color:#3a2600;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:999px;font-size:16px">Setja hráefnin á innkaupalistann</a>
<div style="font-size:13px;color:#6b7a93;margin:8px 0 0">Opnar listann í Tossalista. Þú hakar af það sem þú átt heima.</div></td></tr>
<tr><td style="padding:0 22px 18px">${steps}
<p style="margin:20px 0 0;font-size:15px"><a href="${more}" style="color:#14794f;font-weight:700">Fleiri ódýrar uppskriftir</a></p>
<p style="margin:14px 0 0;font-size:15px">Verði þér að góðu,<br>Tossalisti</p></td></tr>
</table>
<p style="max-width:520px;font-size:12px;color:#6b7a93;line-height:1.5;margin:14px auto 0">${foot} · Tossalisti · Wonder ehf.${r.img ? ' · Mynd: Pexels' : ''}</p>
</td></tr></table></body></html>`
  return { subject: 'Uppskriftin þín: ' + r.n, html }
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  if (req.method === 'GET') {
    const t = url.searchParams.get('stop') || ''
    if (!/^[0-9a-f-]{36}$/i.test(t)) return page('Hlekkurinn virkaði ekki', 'Opnaðu hlekkinn aftur úr póstinum.')
    await fetch(SB + '/rest/v1/recipe_mails?token=eq.' + t, { method: 'PATCH', headers: H, body: JSON.stringify({ opt_in: false, stopped_at: new Date().toISOString() }) })
    return page('Þú ert afskráð(ur)', 'Við sendum þér ekki uppskriftir vikunnar.')
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const k = req.headers.get('x-cron-key') || ''
  const ok = k ? await rpc('cron_key_ok', { p_name: 'price_watch_cron', p_key: k }) : false
  if (!ok) return json({ error: 'unauthorized' }, 401)
  const KEY = Deno.env.get('RESEND_API_KEY'); if (!KEY) return json({ error: 'config' }, 500)
  const FROM = Deno.env.get('NOTIFY_FROM') || 'Tossalisti <noreply@tossalisti.is>'
  let body: any = {}; try { body = await req.json() } catch {}
  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'id' }, 400)
  const rr = await fetch(SB + '/rest/v1/recipe_mails?id=eq.' + id + '&sent_at=is.null&select=id,email,recipe_id,opt_in,token', { headers: H })
  const row = rr.ok ? (await rr.json())?.[0] : null
  if (!row) return json({ ok: true, skipped: 'no row' })
  let data: Record<string, Rec>
  try { data = await recipes() } catch (e) { return json({ error: String(e) }, 502) }
  const m = build(data, row.recipe_id, !!row.opt_in, row.token)
  if (!m) { await fetch(SB + '/rest/v1/recipe_mails?id=eq.' + id, { method: 'PATCH', headers: H, body: JSON.stringify({ error: 'unknown recipe' }) }); return json({ error: 'recipe' }, 404) }
  const hdr: Record<string, string> = row.opt_in ? { 'List-Unsubscribe': `<${SB}/functions/v1/send-recipe?stop=${row.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {}
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [row.email], subject: m.subject, html: m.html, headers: hdr }),
  })
  const rid = r.ok ? ((await r.json().catch(() => ({})))?.id || 'ok') : null
  await fetch(SB + '/rest/v1/recipe_mails?id=eq.' + id, { method: 'PATCH', headers: H, body: JSON.stringify(rid ? { sent_at: new Date().toISOString(), resend_id: rid } : { error: 'send ' + r.status }) })
  return json({ ok: !!rid })
})
