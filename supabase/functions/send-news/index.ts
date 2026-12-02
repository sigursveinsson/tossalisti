// Fréttapóstur: einn póstur á notanda á póstlistanum (offers_email) fyrir hvern fréttalykil.
// Ræst handvirkt með einnota lykli (app_settings 'news_send_token', eytt eftir notkun). Sendir einn í einu
// (Resend: ~2 á sek), skráir í news_sends svo enginn fái sama póst tvisvar. Afskráning: /afskra?t=<unsub_token>.
// ATH: deployað BEINT í Supabase (verify_jwt=false). Þessi skrá er heimildin.
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const APP = 'https://tossalisti.is'
const NEWS: Record<string, { subject: string, html: (unsub: string) => string }> = {
  'kvittanir-postur-2026-12': {
    subject: 'Nú geturðu sent kvittanir í tölvupósti til Tossalista',
    html: (unsub) => `<!doctype html><html lang="is"><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:14px" cellspacing="0" cellpadding="0">
<tr><td style="background:#15315e;color:#fff;padding:18px 22px;border-radius:14px 14px 0 0;font-size:18px;font-weight:700">Tossalisti</td></tr>
<tr><td style="padding:22px 22px 4px;font-size:16px;line-height:1.55">
<p style="margin:0 0 12px">Hæ,</p>
<p style="margin:0 0 12px">Ekki allar kvittanir eru á pappír. Reikningurinn frá ELKO, pöntunin úr netversluninni og rafræna kvittunin úr búðinni koma í tölvupósti, og hingað til hafa þær ekki ratað í bókhaldið.</p>
<p style="margin:0 0 12px">Nú færðu þitt eigið kvittananetfang í Tossalista. Það sem þú sendir þangað fer beint í bókhaldið þitt.</p>
<ul style="margin:0 0 14px;padding-left:20px">
<li style="margin-bottom:6px"><b>Áframsendu</b> kvittanir sem þú hefur fengið í pósti. PDF, myndir eða kvittun í meginmáli virka allt.</li>
<li style="margin-bottom:6px"><b>Gefðu netfangið upp í búðinni</b> þegar þú ert spurð(ur) hvort þú viljir kvittunina í tölvupósti.</li>
<li><b>Margar í einu:</b> taktu myndir af allt að 10 pappírskvittunum og sendu þær í einum pósti.</li>
</ul>
<p style="margin:0 0 4px;font-weight:700">Tossalisti man skilafrestinn og ábyrgðina</p>
<p style="margin:0 0 12px">Flestar verslanir gefa skilafrest, t.d. 30 daga, ef þér snýst hugur. Ef varan bilar hefurðu samkvæmt lögum um neytendakaup almennt 2 ár til að gera kröfu, og 5 ár fyrir vörur sem eiga að endast lengur, eins og ísskáp eða sófa. Tossalisti skráir ábyrgðina við hverja vöru og minnir þig á áður en hún rennur út, og skilafrestinn líka ef þú velur hann.</p>
<p style="margin:0 0 16px">Netfangið þitt finnurðu undir <b>Kvittanir &amp; ábyrgðir</b>. Þar geturðu líka valið að kvittanirnar fari sjálfkrafa í bókhaldið.</p>
</td></tr>
<tr><td align="center" style="padding:4px 22px 20px"><a href="${APP}/?utm_source=email&utm_campaign=kvittanir-postur" style="display:inline-block;background:#15315e;color:#fff;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:12px;font-size:16px">Opna Tossalista</a></td></tr>
<tr><td style="padding:0 22px 22px;font-size:15px">Kveðja,<br>Tossalisti</td></tr>
</table>
<p style="max-width:520px;font-size:12px;color:#6b7a93;line-height:1.5;margin:14px auto 0">Þú færð þennan póst af því að þú skráðir þig fyrir fréttum frá Tossalista. <a href="${APP}/afskra?t=${unsub}" style="color:#6b7a93">Afskrá mig</a> · Tossalisti · Wonder ehf.</p>
</td></tr></table></body></html>`,
  },
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST' }, 405)
  const SB = Deno.env.get('SUPABASE_URL')!, SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, KEY = Deno.env.get('RESEND_API_KEY')
  const H = { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }
  const tok = req.headers.get('x-news-token') || ''
  const tr = await fetch(SB + '/rest/v1/app_settings?key=eq.news_send_token&select=value', { headers: H })
  const tv = tr.ok ? (await tr.json())?.[0]?.value : null
  if (!tok || typeof tv !== 'string' || tok !== tv) return json({ error: 'unauthorized' }, 401)
  let body: any = {}; try { body = await req.json() } catch {}
  const key = String(body.key || ''), dry = !!body.dry
  const news = NEWS[key]
  if (!news || !KEY) return json({ error: 'config' }, 400)
  const rr = await fetch(SB + '/rest/v1/rpc/news_recipients', { method: 'POST', headers: H, body: JSON.stringify({ p_key: key }) })
  const recips: any[] = rr.ok ? await rr.json() : []
  if (dry) return json({ ok: true, dry: true, recipients: recips.length })
  // Einnota: lyklinum eytt áður en sending hefst
  await fetch(SB + '/rest/v1/app_settings?key=eq.news_send_token', { method: 'DELETE', headers: H })
  const FROM = Deno.env.get('NOTIFY_FROM') || 'Tossalisti <noreply@tossalisti.is>'
  let sent = 0, failed = 0
  for (const r of recips) {
    const unsub = encodeURIComponent(String(r.unsub_token))
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM, to: [r.email], subject: news.subject, html: news.html(unsub),
        headers: { 'List-Unsubscribe': `<${APP}/afskra?t=${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    })
    if (res.ok) {
      const d = await res.json().catch(() => ({}))
      await fetch(SB + '/rest/v1/news_sends', { method: 'POST', headers: H, body: JSON.stringify({ user_id: r.user_id, news_key: key, resend_id: d?.id || null }) })
      sent++
    } else { failed++; console.log('send-news fail ' + res.status) }
    await new Promise((ok) => setTimeout(ok, 600))
  }
  console.log('send-news ' + key + ' sent=' + sent + ' failed=' + failed)
  return json({ ok: true, sent, failed })
})
