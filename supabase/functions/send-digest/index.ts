// Vikulegt yfirlit í tölvupósti — sunnudaga kl. 11 (cron). Þjónustupóstur um eigin tölur notanda, ENGIN tilboð.
// Útgáfur: D (aðeins ein kvittun frá upphafi — hvatning í næstu) · A (kvittanir í mánuðinum) · B (hefur skannað áður, ekkert í mánuðinum) · C (aldrei skannað).
// POST + x-cron-key: {} → senda viku (aðeins ef app_settings.digest_enabled = true)
//                    {"test_email":"x@y"} → prufusending á eitt netfang (óháð digest_enabled, ekki skráð)
//                    {"dry":true} → telja viðtakendur og útgáfur, senda ekkert
// GET ?go=<undirritaður tóki>&to=h|u|s → skráir viðtakanda inn og vísar í appið (hnappar í póstinum)
// GET ?unsub=<unsub_token> → slökkva á yfirlitinu (weekly_summary=false), einföld staðfestingarsíða.
// ATH: deployað BEINT í Supabase (verify_jwt=false). Þessi skrá er heimildin.
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const APP = 'https://tossalisti.is'
const SB = Deno.env.get('SUPABASE_URL')!, SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const H = { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }
const rpc = async (fn: string, body: unknown) => { const r = await fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body) }); return r.ok ? r.json() : null }

const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember']
const CAT: Record<string, [string, string]> = {
  matur: ['Matur', '#e8954a'], snakk: ['Snakk og sælgæti', '#d9a400'], drykkir: ['Drykkir', '#1f8ac0'], heimili: ['Heimili', '#a83b66'],
  heilsa: ['Heilsa', '#14a37a'], snyrti: ['Snyrtivörur', '#c06ad0'], veitingar: ['Veitingar', '#e07b39'], afengi: ['Áfengi', '#7a4b2a'],
  fot: ['Föt', '#5b6cd6'], hreinlaeti: ['Hreinlæti', '#14a37a'], tomstundir: ['Tómstundir', '#3a9d5a'], born: ['Börn', '#ef7aa8'],
  gaeludyr: ['Gæludýr', '#8d6e4f'], afthreying: ['Afþreying', '#6a5acd'], samgongur: ['Samgöngur', '#5a9e5a'], gjafir: ['Gjafir', '#b22830'],
  reikningar: ['Reikningar', '#6b7a93'], askriftir: ['Áskriftir', '#6b7a93'], annad: ['Annað', '#9aa6ba'],
}
// „Mæla með“: opnar póstforrit með tilbúnum texta (virkar í öllum póstforritum, engin innskráning)
const REC = 'mailto:?subject=' + encodeURIComponent('Prófaðu Tossalista') + '&body=' + encodeURIComponent(
  'Hæ,\n\nég nota Tossalista fyrir innkaupalistann og heimilisbókhaldið. Þú tekur mynd af kvittuninni og appið flokkar útgjöldin sjálft. Ókeypis:\n\n' +
  APP + '/?utm_source=email&utm_campaign=maela-med\n')
const kr = (n: number) => Math.round(n).toLocaleString('de-DE') + ' kr'
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

function shell(inner: string, unsub: string, href: string, btn: string) {
  return `<!doctype html><html lang="is"><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:14px" cellspacing="0" cellpadding="0">
<tr><td style="background:#15315e;color:#fff;padding:18px 22px;border-radius:14px 14px 0 0;font-size:18px;font-weight:700">Tossalisti</td></tr>
<tr><td style="padding:22px 22px 4px;font-size:16px;line-height:1.55">${inner}</td></tr>
<tr><td align="center" style="padding:8px 22px 18px"><a href="${href}" style="display:inline-block;background:#f5a623;color:#3a2600;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:999px;font-size:16px">${btn}</a></td></tr>
<tr><td style="padding:0 22px 18px;font-size:15px">Kveðja,<br>Tossalisti</td></tr>
<tr><td style="padding:16px 22px 20px;border-top:1px solid #eef1f6;font-size:15px;line-height:1.5">
<b>Líkar þér Tossalisti?</b> Mæltu með honum við vin eða fjölskyldu, það hjálpar okkur mikið.<br>
<a href="${REC}" style="display:inline-block;margin:10px 0 12px;background:#15315e;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:999px;font-size:14px">Mæla með Tossalista</a><br>
<span style="color:#6b7a93;font-size:14px">Fylgstu með okkur: <a href="https://www.facebook.com/tossalisti" style="color:#15315e;font-weight:600">Facebook</a> · <a href="https://www.instagram.com/tossalisti.is/" style="color:#15315e;font-weight:600">Instagram</a> · <a href="https://www.youtube.com/@tossalisti" style="color:#15315e;font-weight:600">YouTube</a></span>
</td></tr>
</table>
<p style="max-width:520px;font-size:12px;color:#6b7a93;line-height:1.5;margin:14px auto 0">Þú færð þetta vikulega yfirlit af því að þú ert með aðgang að Tossalista. Það sýnir aðeins þínar eigin tölur og inniheldur engin tilboð. <a href="${SB}/functions/v1/send-digest?unsub=${unsub}" style="color:#6b7a93">Hætta að fá yfirlitið</a> · Tossalisti · Wonder ehf.</p>
</td></tr></table></body></html>`
}

// Hlekkir í póstinum (27.12.2026): viðtakandinn er sjaldnast innskráður í vafra póstforritsins og varð „nýr gestur“ við smell.
// Nú fer smellurinn í gegnum þetta fall (?go=), sem býr til innskráningarhlekk Á ÞEIRRI STUNDU og vísar áfram → lendir á eigin aðgangi.
// Tókinn er undirritaður (HMAC) og gildir í 10 daga. to: h = heim/bókhald · u = ódýrar uppskriftir · s = skanninn · b = bjóða í heimilið.
type Mk = (to: 'h' | 'u' | 's' | 'b', campaign: string) => string
const DEST: Record<string, string> = { h: '', u: 'uppskriftir=odyrt&', s: 'skanna=1&', b: 'heimili=1&' }
const plain: Mk = (to, c) => `${APP}/?${DEST[to]}utm_source=email&utm_campaign=${c}`
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function sign(msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('digest-go:' + SR), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg))).slice(0, 32)
}
async function linker(userId: string): Promise<Mk> {
  const exp = Math.floor(Date.now() / 1000) + 10 * 24 * 3600
  const tok = `${userId}.${exp}.${await sign(userId + '.' + exp)}`
  return (to, c) => `${SB}/functions/v1/send-digest?go=${tok}&to=${to}&c=${c}`
}

function build(st: any, unsub: string, mk: Mk = plain) {
  const now = new Date(), mon = MONTHS[now.getUTCMonth()], Mon = mon[0].toUpperCase() + mon.slice(1), dec = now.getUTCMonth() === 11
  // Áramót og janúar (27.12.2026–31.1.): „skannaðu allt í janúar“ + ódýrar uppskriftir. Ekkert „hvað kostuðu jólin“ (ákvörðun 24.12.).
  const ny = (dec && now.getUTCDate() >= 26) || now.getUTCMonth() === 0
  const UPP = `<p style="margin:14px 0 4px;padding:12px 14px;background:#e9f7f0;border-radius:10px"><b>Nýtt í appinu:</b> yfir 50 ódýrar uppskriftir fyrir fjóra, flestar undir 2.500 kr. Þú velur rétt og hráefnin fara beint á innkaupalistann. <a href="${mk('u', 'vikuyfirlit-uppskriftir')}" style="color:#14794f;font-weight:700">Skoða ódýrar uppskriftir</a></p>`
  // Heimilisboð (28.12.2026): þeir sem hafa skannað 2+ kvittanir en eru einir í heimili fá boðshvatningu í stað uppskriftakassans.
  const HEIM = `<p style="margin:14px 0 4px;padding:12px 14px;background:#fff8e6;border-radius:10px"><b>Kaupir einhver annar líka inn fyrir heimilið?</b> Þá vantar þær kvittanir í bókhaldið. Bjóddu í heimilið og þið sjáið útgjöldin saman. <a href="${mk('b', 'vikuyfirlit-heimili')}" style="color:#8a5a00;font-weight:700">Bjóða í heimilið</a></p>`
  const inviteBox = st.alone === true && Number(st.ever) >= 2
  const EXTRA = inviteBox ? HEIM : (ny ? UPP : '')
  const ASK = 'Áskorun fyrir janúar: taktu mynd af hverri kvittun í einn mánuð.'
  // D (24.12.2026): aðeins EIN kvittun frá upphafi. Gögnin: 47 af 68 sem skönnuðu einu sinni eru öll óvirk, en 2/3 þeirra
  // sem skanna á 5+ dögum halda áfram. Markmið: fá aðra og þriðju kvittunina.
  if (Number(st.ever) === 1) {
    const amt = st.month_count > 0 && st.month_total > 0 ? ` (${kr(st.month_total)})` : ''
    const inner = `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 12px">Heimilisbókhaldið þitt er byrjað: fyrsta kvittunin${amt} er komin inn og flokkuð.</p>
<p style="margin:0 0 12px">Ein kvittun segir þó lítið. Eftir 3–4 kvittanir sérðu hvert peningarnir fara: hvað fer í mat, hvað í heimilið og í hvaða búð þú verslar mest.</p>
${ny ? `<p style="margin:0 0 12px"><b>${ASK}</b> Þá sérðu svart á hvítu hvað heimilið kostar og getur sett þér raunhæf markmið fyrir árið.</p>` : ''}
<p style="margin:0 0 4px"><b>Ábending:</b> kvittanir sem koma í tölvupósti geturðu áframsent á kvittananetfangið þitt í appinu.</p>${ny ? UPP : ''}`
    return { variant: 'D', subject: ny ? 'Nýtt ár: sjáðu hvert peningarnir fara í janúar' : 'Bókhaldið þitt er byrjað – skannaðu næstu kvittun', html: shell(inner, unsub, mk('s', 'vikuyfirlit-d'), 'Skanna næstu kvittun') }
  }
  if (st.month_count > 0) {
    const cats = (st.cats || []) as { c: string, kr: number }[]
    const max = Math.max(1, ...cats.map((c) => c.kr))
    const rows = cats.map((c) => {
      const [label, col] = CAT[c.c] || CAT.annad
      return `<tr><td style="padding:8px 0 2px;font-size:15px">${label}</td><td align="right" style="padding:8px 0 2px;font-size:15px;font-weight:700">${kr(c.kr)}</td></tr>
<tr><td colspan="2" style="padding:0 0 6px"><div style="height:8px;border-radius:4px;background:${col};width:${Math.max(4, Math.round(100 * c.kr / max))}%"></div></td></tr>`
    }).join('')
    const week = st.week_count > 0 ? `<p style="margin:0 0 12px;color:#6b7a93;font-size:14px">Síðustu 7 daga: ${kr(st.week_total)} úr ${st.week_count} ${st.week_count === 1 ? 'kvittun' : 'kvittunum'}.</p>` : ''
    const store = st.top_store ? `<p style="margin:10px 0 0">Mest verslað í <b>${esc(st.top_store)}</b> (${st.top_store_n} ${st.top_store_n === 1 ? 'ferð' : 'ferðir'}).</p>` : ''
    const tip = ny
      ? `<b>${ASK}</b> Þá sérðu svart á hvítu hvað heimilið kostar og getur sett þér raunhæf markmið fyrir árið.`
      : 'Ertu með kvittanir sem þú átt eftir að skanna? Því fleiri kvittanir, því réttari mynd af heimilisbókhaldinu.'
    const inner = `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 14px">Svona lítur ${mon} út hjá þér, úr ${st.month_count} ${st.month_count === 1 ? 'kvittun' : 'kvittunum'} sem þú hefur skannað:</p>
<div style="color:#6b7a93;font-size:14px">Samtals í ${mon}</div>
<div style="font-size:34px;font-weight:800;margin:2px 0 8px">${kr(st.month_total)}</div>
${week}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows}</table>
${store}
<p style="margin:14px 0 0">${tip}</p>${EXTRA}`
    return { variant: 'A', subject: `${Mon} hingað til: ${kr(st.month_total)}`, html: shell(inner, unsub, mk('h', 'vikuyfirlit-a'), 'Opna heimilisbókhaldið') }
  }
  if (st.ever > 0) {
    const inner = ny
      ? `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 12px">Margir setja sér fjárhagsleg markmið um áramót. Fyrsta skrefið er að vita hvert peningarnir fara núna.</p>
<p style="margin:0 0 12px"><b>${ASK}</b> Tossalisti les vörurnar, flokkar þær og leggur saman. Engar tölur slegnar inn.</p>
<p style="margin:0 0 4px"><b>Ábending:</b> kvittanir sem koma í tölvupósti geturðu áframsent á kvittananetfangið þitt í appinu.</p>${EXTRA}`
      : `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 12px">Þú hefur ekki skannað kvittun í ${mon}. Taktu mynd af næstu kvittun og sjáðu strax hvert peningarnir fara í mánuðinum. Engar tölur slegnar inn.</p>
<p style="margin:0 0 4px"><b>Ábending:</b> kvittanir sem koma í tölvupósti geturðu áframsent á kvittananetfangið þitt í appinu.</p>${inviteBox ? HEIM : ''}`
    return { variant: 'B', subject: ny ? 'Nýtt ár: hvert fara peningarnir í janúar?' : `Hvert fara peningarnir í ${mon}?`, html: shell(inner, unsub, mk('s', 'vikuyfirlit-b'), 'Skanna kvittun') }
  }
  if (ny) {
    const innerNy = `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 12px">Janúar er mánuðurinn þegar flestir vilja spara. Við bættum því yfir 50 ódýrum uppskriftum í Tossalista, flestar undir 2.500 kr. fyrir fjóra.</p>
<p style="margin:0 0 12px">Þú velur rétt og hráefnin fara beint á innkaupalistann þinn.</p>
<p style="margin:0 0 4px"><b>Vissirðu líka</b> að Tossalisti getur haldið heimilisbókhaldið fyrir þig? Þú tekur mynd af kvittuninni og appið les vörurnar, flokkar þær og leggur saman. Prófaðu með næstu kvittun úr búðinni.</p>`
    return { variant: 'C', subject: 'Á að spara í janúar? Yfir 50 ódýrar máltíðir í Tossalista', html: shell(innerNy, unsub, mk('u', 'vikuyfirlit-c'), 'Skoða ódýrar uppskriftir') }
  }
  const inner = `<p style="margin:0 0 10px">Hæ,</p>
<p style="margin:0 0 12px">Vissirðu að Tossalisti getur haldið heimilisbókhaldið fyrir þig? Þú tekur mynd af kvittuninni og appið les vörurnar, flokkar þær og leggur saman. Engar tölur slegnar inn.</p>
<p style="margin:0 0 4px">Prófaðu með næstu kvittun úr búðinni. Það tekur innan við mínútu.</p>`
  return { variant: 'C', subject: 'Hvert fara peningarnir? Prófaðu að skanna eina kvittun', html: shell(inner, unsub, mk('s', 'vikuyfirlit-c'), 'Skanna fyrstu kvittunina') }
}

const page = (title: string, text: string) => new Response(`<!doctype html><html lang="is"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tossalisti</title></head>
<body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15315e"><div style="max-width:420px;margin:60px auto;background:#fff;border-radius:14px;padding:28px;text-align:center">
<div style="font-weight:800;letter-spacing:.08em;color:#6b7a93;font-size:13px">TOSSALISTI</div><h2>${title}</h2><p style="line-height:1.5">${text}</p><p><a href="${APP}" style="color:#15315e">tossalisti.is</a></p></div></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8' } })

Deno.serve(async (req) => {
  const url = new URL(req.url)
  if (req.method === 'GET' && url.searchParams.has('go')) {
    const to = url.searchParams.get('to') || 'h', c = url.searchParams.get('c') || 'vikuyfirlit'
    const dest = `${APP}/?${DEST[to] ?? ''}utm_source=email&utm_campaign=${/^[a-z0-9-]{1,40}$/.test(c) ? c : 'vikuyfirlit'}`
    try {
      const [uid, exp, sig] = (url.searchParams.get('go') || '').split('.')
      if (!/^[0-9a-f-]{36}$/i.test(uid || '') || !(Number(exp) > Date.now() / 1000) || sig !== await sign(uid + '.' + exp)) return Response.redirect(dest, 302)
      const ur = await fetch(SB + '/auth/v1/admin/users/' + uid, { headers: H })
      const email = ur.ok ? (await ur.json())?.email : null
      if (!email) return Response.redirect(dest, 302)
      const gr = await fetch(SB + '/auth/v1/admin/generate_link', { method: 'POST', headers: H, body: JSON.stringify({ type: 'magiclink', email, redirect_to: dest }) })
      const link = gr.ok ? (await gr.json())?.action_link : null
      return Response.redirect(link || dest, 302)
    } catch { return Response.redirect(dest, 302) }
  }
  if (req.method === 'GET') {
    const t = url.searchParams.get('unsub') || ''
    if (!/^[0-9a-f-]{36}$/i.test(t)) return page('Hlekkurinn virkaði ekki', 'Þú getur slökkt á vikulega yfirlitinu undir Áminningum í appinu.')
    const ok = await rpc('unsubscribe_digest', { p_token: t })
    return ok ? page('Þú færð ekki fleiri yfirlit', 'Við sendum þér ekki lengur vikulegt yfirlit. Þú getur kveikt á því aftur undir Áminningum í appinu.')
      : page('Hlekkurinn virkaði ekki', 'Þú getur slökkt á vikulega yfirlitinu undir Áminningum í appinu.')
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const k = req.headers.get('x-cron-key') || ''
  const ok = k ? await rpc('cron_key_ok', { p_name: 'price_watch_cron', p_key: k }) : false
  if (!ok) return json({ error: 'unauthorized' }, 401)
  const KEY = Deno.env.get('RESEND_API_KEY'); if (!KEY) return json({ error: 'config' }, 500)
  const FROM = Deno.env.get('NOTIFY_FROM') || 'Tossalisti <noreply@tossalisti.is>'
  let body: any = {}; try { body = await req.json() } catch {}
  const weekKey = new Date().toISOString().slice(0, 10)

  const send = async (to: string, m: { subject: string, html: string }, unsub: string) => {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], subject: m.subject, html: m.html,
        headers: { 'List-Unsubscribe': `<${SB}/functions/v1/send-digest?unsub=${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
    })
    return r.ok ? ((await r.json().catch(() => ({})))?.id || 'ok') : null
  }

  // Athugun á innskráningarhlekk án þess að skila tókum: sýnir aðeins hvert Supabase myndi vísa (redirect_to) → staðfestir leyfða slóð.
  if (body.check_redirect) {
    const dest = `${APP}/?${DEST[String(body.to || 'u')] ?? ''}utm_source=email&utm_campaign=vikuyfirlit-c`
    const gr = await fetch(SB + '/auth/v1/admin/generate_link', { method: 'POST', headers: H, body: JSON.stringify({ type: 'magiclink', email: String(body.check_redirect), redirect_to: dest }) })
    const j = gr.ok ? await gr.json() : null
    let got = null; try { got = new URL(j.action_link).searchParams.get('redirect_to') } catch {}
    return json({ ok: gr.ok, status: gr.status, wanted: dest, redirect_to: got, same: got === dest })
  }
  // Prufusending á eitt netfang (t.d. Sverrir) — notar tölur þess notanda
  if (body.test_email) {
    const ur = await fetch(SB + '/auth/v1/admin/users?per_page=1000', { headers: H })
    const users = ur.ok ? ((await ur.json())?.users || []) : []
    const u = users.find((x: any) => (x.email || '').toLowerCase() === String(body.test_email).toLowerCase())
    if (!u) return json({ error: 'no user' }, 404)
    const sr = await fetch(SB + '/rest/v1/notification_settings?user_id=eq.' + u.id + '&select=unsub_token', { headers: H })
    const unsub = (sr.ok ? (await sr.json())?.[0]?.unsub_token : null) || '00000000-0000-0000-0000-000000000000'
    const out: any[] = []
    const variants = body.all_variants ? [{ month_count: 0, ever: 2, alone: !!body.alone }, { month_count: 0, ever: 0 }, { month_count: 1, month_total: 8450, ever: 1 }] : []
    const st = await rpc('digest_stats', { p_user: u.id })
    if (st) st.alone = body.alone !== undefined ? !!body.alone : (await rpc('digest_alone', { p_user: u.id })) === true
    const mk = await linker(u.id)
    for (const s of [st, ...variants]) { const m = build(s, unsub, mk); out.push({ v: m.variant, id: await send(u.email, { subject: '[PRUFA] ' + m.subject, html: m.html }, unsub) }) }
    return json({ ok: true, test: out })
  }

  const recips: any[] = (await rpc('digest_recipients', { p_week_key: weekKey, p_limit: 500 })) || []
  if (body.dry) {
    const tally: Record<string, number> = {}
    let inv = 0
    for (const r of recips) { const st = await rpc('digest_stats', { p_user: r.user_id }); if (st && Number(st.ever) >= 2 && (await rpc('digest_alone', { p_user: r.user_id })) === true) inv++; const v = build(st, '').variant; tally[v] = (tally[v] || 0) + 1 }
    return json({ ok: true, dry: true, recipients: recips.length, tally, invite_box: inv })
  }
  const er = await fetch(SB + '/rest/v1/app_settings?key=eq.digest_enabled&select=value', { headers: H })
  const en = er.ok ? (await er.json())?.[0]?.value : null
  if (en !== true && en !== 'true') return json({ ok: true, skipped: 'digest_enabled=false' })

  let sent = 0, failed = 0; const tally: Record<string, number> = {}
  for (const r of recips) {
    const st = await rpc('digest_stats', { p_user: r.user_id })
    if (!st) { failed++; continue }
    st.alone = (await rpc('digest_alone', { p_user: r.user_id })) === true
    const unsub = String(r.unsub_token)
    const m = build(st, unsub, await linker(r.user_id))
    const id = await send(r.email, m, unsub)
    if (id) {
      await fetch(SB + '/rest/v1/digest_sends', { method: 'POST', headers: H, body: JSON.stringify({ user_id: r.user_id, week_key: weekKey, variant: m.variant, resend_id: id }) })
      sent++; tally[m.variant] = (tally[m.variant] || 0) + 1
    } else failed++
    await new Promise((ok) => setTimeout(ok, 600))
  }
  console.log('send-digest ' + weekKey + ' sent=' + sent + ' failed=' + failed + ' ' + JSON.stringify(tally))
  return json({ ok: true, sent, failed, tally })
})
