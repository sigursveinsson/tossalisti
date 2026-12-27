// „Sendu mér listann“ (27.12.2026). Gestur í Facebook-/Instagram-glugga gaf netfang (→ aðgangur) til að fá innkaupalistann sinn
// í pósti. Pósturinn sýnir listann og hnapp sem skráir viðkomandi inn á SINN aðgang (sami undirritaði ?go= hlekkur og í vikupósti,
// gildir 10 daga). Kallað af SQL-fallinu request_list_mail (x-cron-key) með {"id": <list_mails.id>}.
// ATH: deployað BEINT í Supabase (verify_jwt=false). Þessi skrá er heimildin.
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const APP = 'https://tossalisti.is'
const SB = Deno.env.get('SUPABASE_URL')!, SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const H = { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }
const rpc = async (fn: string, body: unknown) => { const r = await fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body) }); return r.ok ? r.json() : null }
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s

// Sami tóki og send-digest les í ?go= (HMAC með sama lykli)
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function goLink(userId: string, campaign: string) {
  const exp = Math.floor(Date.now() / 1000) + 10 * 24 * 3600
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('digest-go:' + SR), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(userId + '.' + exp))).slice(0, 32)
  return `${SB}/functions/v1/send-digest?go=${userId}.${exp}.${sig}&to=h&c=${campaign}`
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const k = req.headers.get('x-cron-key') || ''
  const ok = k ? await rpc('cron_key_ok', { p_name: 'price_watch_cron', p_key: k }) : false
  if (!ok) return json({ error: 'unauthorized' }, 401)
  const KEY = Deno.env.get('RESEND_API_KEY'); if (!KEY) return json({ error: 'config' }, 500)
  const FROM = Deno.env.get('NOTIFY_FROM') || 'Tossalisti <noreply@tossalisti.is>'
  let body: any = {}; try { body = await req.json() } catch {}
  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'id' }, 400)
  const rr = await fetch(SB + '/rest/v1/list_mails?id=eq.' + id + '&sent_at=is.null&select=id,user_id,list_id,email', { headers: H })
  const row = rr.ok ? (await rr.json())?.[0] : null
  if (!row) return json({ ok: true, skipped: 'no row' })
  const lr = await fetch(SB + '/rest/v1/lists?id=eq.' + row.list_id + '&select=name', { headers: H })
  const name = (lr.ok ? (await lr.json())?.[0]?.name : null) || 'Innkaupalisti'
  const ir = await fetch(SB + '/rest/v1/list_items?list_id=eq.' + row.list_id + '&checked=eq.false&archived_at=is.null&select=name,qty&order=dept.asc,created_at.asc&limit=120', { headers: H })
  const items: { name: string, qty: number | null }[] = ir.ok ? await ir.json() : []
  const link = await goLink(row.user_id, 'listi-i-posti')
  const rows = items.map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eef1f6;font-size:16px"><span style="display:inline-block;width:14px;height:14px;border:2px solid #9aa6ba;border-radius:50%;margin-right:10px;vertical-align:-2px"></span>${esc(cap(i.name))}${i.qty && i.qty > 1 ? ` <span style="color:#6b7a93">× ${i.qty}</span>` : ''}</td></tr>`).join('')
  const html = `<!doctype html><html lang="is"><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:14px;overflow:hidden" cellspacing="0" cellpadding="0">
<tr><td style="background:#15315e;color:#fff;padding:16px 22px;font-size:18px;font-weight:700">Tossalisti</td></tr>
<tr><td style="padding:20px 22px 4px">
<div style="font-size:24px;font-weight:800;line-height:1.2">${esc(name)}</div>
<div style="font-size:14px;color:#6b7a93;margin:6px 0 10px">${items.length} ${items.length === 1 ? 'vara' : 'vörur'} á listanum</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows || '<tr><td style="font-size:15px;color:#6b7a93">Listinn er tómur.</td></tr>'}</table>
</td></tr>
<tr><td align="center" style="padding:18px 22px 6px"><a href="${link}" style="display:inline-block;background:#f5a623;color:#3a2600;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:999px;font-size:16px">Opna listann í Tossalista</a>
<div style="font-size:13px;color:#6b7a93;margin:8px 0 0;line-height:1.45">Hnappurinn skráir þig beint inn. Þar hakarðu af í búðinni og bætir við vörum.</div></td></tr>
<tr><td style="padding:8px 22px 18px;font-size:15px;line-height:1.5">
<p style="margin:10px 0 0"><b>Ábending:</b> opnaðu Tossalista í Safari eða Chrome og settu hann á heimaskjáinn. Þá er listinn alltaf við höndina.</p>
<p style="margin:14px 0 0">Kveðja,<br>Tossalisti</p></td></tr>
</table>
<p style="max-width:520px;font-size:12px;color:#6b7a93;line-height:1.5;margin:14px auto 0">Þú færð þennan póst af því að þú baðst um að fá listann sendan á tossalisti.is. Ekki áframsenda hann: hnappurinn opnar aðganginn þinn. · Tossalisti · Wonder ehf.</p>
</td></tr></table></body></html>`
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [row.email], subject: 'Innkaupalistinn þinn: ' + name, html }),
  })
  const rid = r.ok ? ((await r.json().catch(() => ({})))?.id || 'ok') : null
  await fetch(SB + '/rest/v1/list_mails?id=eq.' + id, { method: 'PATCH', headers: H, body: JSON.stringify(rid ? { sent_at: new Date().toISOString(), resend_id: rid } : { error: 'send ' + r.status }) })
  return json({ ok: !!rid })
})
