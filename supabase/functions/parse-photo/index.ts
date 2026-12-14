// Vörumynd: notandi tekur EINA mynd af mörgum vörum (t.d. á eldhúsborði) og fær vörulista
// sem hann yfirfer áður en vörurnar fara á innkaupalistann. Kallað úr src/lib/photoScan.js.
// ATH: deployað BEINT í Supabase. Þessi skrá er heimildin.
//
// - Krefst innskráðs notanda (gestir eru líka innskráðir nafnlaust).
// - Mánaðarkvóti: public.take_photo_scan() (sjálfgefið 30 myndir á mánuði, app_settings
//   'photo_scan_monthly_limit'; stjórnandi án þaks). Kvóta er skilað ef greiningin mistekst.
// - Líkan: Claude Opus 5.5 ef leyndarmálið ANTHROPIC_API_KEY er til í Supabase, annars Gemini
//   (GEMINI_API_KEY, eins og kvittanaskönnunin). Ef Claude bregst er Gemini reynt.
// - Myndin er ALDREI vistuð; hún fer aðeins til líkansins.

import Anthropic from 'npm:@anthropic-ai/sdk'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const CLAUDE_MODEL = 'claude-opus-5-5'
const GEMINI_MODELS = ['gemini-3.5-flash', 'gemini-2.5-flash']

function genConfig(model: string, base: Record<string, unknown>) {
  const g3 = /^gemini-3/.test(model)
  return { ...base, temperature: 0, thinkingConfig: g3 ? { thinkingLevel: 'low' } : { thinkingBudget: 0 } }
}

function jwtPayload(req: Request): any {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const part = tok.split('.')[1]
  if (!part) return null
  try {
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((part.length + 3) % 4)))
  } catch { return null }
}

function buildPrompt(have: string[]) {
  return [
    'Þú sérð mynd sem notandi tók af vörum (t.d. matvörum á borði, í ísskáp eða í skáp).',
    'Finndu HVERJA sérstaka vöru sem sést á myndinni og skilaðu lista sem hægt er að setja á íslenskan innkaupalista.',
    '',
    'Skilaðu AÐEINS gildu JSON: {"items":[{"name":"","qty":"","unit":"","sure":true}]}',
    '',
    'REGLUR:',
    '- "name": stutt, venjulegt íslenskt vöruheiti í nefnifalli með stórum fyrsta staf (t.d. "Mjólk", "Bananar", "Rifinn ostur").',
    '- Ef vörumerki eða vöruheiti er LÆSILEGT á umbúðunum, notaðu það (t.d. "Egils Appelsín", "Cheerios", "Ísey skyr jarðarberja"). Giskaðu ALDREI á vörumerki sem sést ekki.',
    '- Eins vörur (t.d. 3 eins dósir) = ein lína með "qty" = fjöldinn og "unit" = "stk". Ein eining: qty tómt.',
    '- Stærð/rúmmál ("1 l", "500 g") aðeins ef hún er læsileg; þá má hún fylgja heitinu (t.d. "Nýmjólk 1 l").',
    '- "sure": false ef þú ert ekki viss hvaða vara þetta er (óskýrt, hulið, sést illa). Annars true.',
    '- Slepptu hlutum sem eru ekki vörur til að kaupa (borð, diskar, hendur, áhöld, fólk, gæludýr).',
    '- Hámark 40 línur. Ef engar vörur sjást: {"items":[]}.',
    ...(have.length ? ['- Til upplýsingar, þetta er þegar á listanum: ' + have.join(', ') + '. Skilaðu SAMT öllu sem sést; appið merkir tvítekningar.'] : []),
    '',
    'Ekkert nema JSON.',
  ].join('\n')
}

function parseJson(out: string): any {
  try { return JSON.parse(out) } catch {
    const m = String(out || '').match(/\{[\s\S]*\}/)
    if (m) { try { return JSON.parse(m[0]) } catch { /* */ } }
  }
  return null
}

async function viaClaude(apiKey: string, image: string, mime: string, prompt: string) {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 60_000 })
  const params: any = {
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data: image } },
        { type: 'text', text: prompt },
      ],
    }],
  }
  const res: any = await client.beta.messages.create(params)
  if (res.stop_reason === 'refusal') throw new Error('refusal ' + JSON.stringify(res.stop_details || {}).slice(0, 120))
  const text = (res.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
  const parsed = parseJson(text)
  if (!parsed) throw new Error('claude: no json (stop=' + res.stop_reason + ')')
  return { parsed, model: CLAUDE_MODEL, usage: res.usage }
}

async function viaGemini(key: string, image: string, mime: string, prompt: string) {
  let lastErr = ''
  for (const model of GEMINI_MODELS) {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + key
    const body = {
      contents: [{ parts: [{ inlineData: { mimeType: mime, data: image } }, { text: prompt }] }],
      generationConfig: genConfig(model, { responseMimeType: 'application/json', maxOutputTokens: 4096 }),
    }
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const d = await r.json().catch(() => ({}))
    const out = d?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('')
    const parsed = r.status === 200 && out ? parseJson(out) : null
    if (parsed) return { parsed, model }
    lastErr = 'model=' + model + ' status=' + r.status + ' ' + JSON.stringify(d?.error?.message || '').slice(0, 160)
    console.log('parse-photo gemini fail ' + lastErr)
  }
  throw new Error(lastErr || 'gemini failed')
}

Deno.serve(async (req) => {
  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const SB = Deno.env.get('SUPABASE_URL')!, AN = Deno.env.get('SUPABASE_ANON_KEY')!, SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const jwt = jwtPayload(req)
  if (!jwt || jwt.role !== 'authenticated' || !jwt.sub) return json({ error: 'login required' }, 401)
  const uid = String(jwt.sub)
  let charged = false
  const refund = async () => {
    if (!charged) return
    charged = false
    try {
      await fetch(SB + '/rest/v1/rpc/refund_photo_scan', {
        method: 'POST',
        headers: { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_user: uid }),
      })
    } catch (e) { console.log('refund fail ' + String(e).slice(0, 100)) }
  }

  try {
    const t0 = Date.now()
    const { image, mime, existing } = await req.json()
    if (typeof image !== 'string' || image.length < 1000) return json({ error: 'no image' }, 400)
    if (image.length > 7_000_000) return json({ error: 'image too large' }, 413) // ~5 MB
    const m = /^image\/(jpeg|png|webp)$/.test(String(mime || '')) ? String(mime) : 'image/jpeg'

    // Kvóti — kallað sem notandinn sjálfur (auth.uid() í SQL)
    const q = await fetch(SB + '/rest/v1/rpc/take_photo_scan', {
      method: 'POST',
      headers: { apikey: AN, Authorization: req.headers.get('authorization') || '', 'Content-Type': 'application/json' },
      body: '{}',
    })
    const quota = await q.json().catch(() => null)
    if (!q.ok || !quota) return json({ error: 'quota check failed' }, 500)
    if (!quota.ok) return json({ error: quota.reason === 'limit' ? 'limit' : 'login required', limit: quota.limit, left: 0 }, quota.reason === 'limit' ? 429 : 401)
    charged = true

    const have = (Array.isArray(existing) ? existing : []).slice(0, 150).map((s: any) => String(s).slice(0, 60))
    const prompt = buildPrompt(have)

    let result: { parsed: any; model: string } | null = null
    const ak = Deno.env.get('ANTHROPIC_API_KEY')
    if (ak) {
      try { result = await viaClaude(ak, image, m, prompt) }
      catch (e) { console.log('parse-photo claude fail ' + String(e).slice(0, 200)) }
    }
    if (!result) {
      const gk = Deno.env.get('GEMINI_API_KEY')
      if (!gk) { await refund(); return json({ error: 'no AI key configured' }, 500) }
      result = await viaGemini(gk, image, m, prompt)
    }

    const items = (Array.isArray(result.parsed?.items) ? result.parsed.items : [])
      .map((it: any) => {
        const name = String(it?.name || '').trim().slice(0, 60)
        if (!name) return null
        return {
          name,
          qty: String(it?.qty ?? '').trim().slice(0, 10),
          unit: String(it?.unit ?? '').trim().slice(0, 10),
          sure: it?.sure !== false,
        }
      })
      .filter(Boolean)
      .slice(0, 40)

    // Engar vörur fundust → ekki rukka af kvótanum
    if (!items.length) await refund()
    const left = items.length ? quota.left : quota.left + 1
    console.log('parse-photo ok model=' + result.model + ' ms=' + (Date.now() - t0) + ' items=' + items.length +
      ' unsure=' + items.filter((i: any) => !i.sure).length + ' kb=' + Math.round(image.length * 0.75 / 1024) + ' left=' + left)
    return json({ items, left, limit: quota.limit })
  } catch (e) {
    await refund()
    console.log('parse-photo error ' + String(e).slice(0, 200))
    return json({ error: 'server' }, 500)
  }
})
