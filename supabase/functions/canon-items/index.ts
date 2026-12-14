// Samræmd vöruheiti á kvittanalínum („Líklega að klárast“) + útgjaldaflokkur (14.12.2026). Keyrt af pg_cron á 10 mín fresti.
// Flokkur: canon_save fyllir purchase_items.category aðeins ef hún er tóm eða 'annad' (cat_at merkir að reynt var).
// Les óunnar línur (canon_at null), sendir Gemini (texti eingöngu, engar myndir) og skrifar canon + canon_label.
// Engin leyndarmál í beiðni: fallið vinnur aðeins óunnar línur, hver lína einu sinni (canon_at), svo endurtekin köll
// kosta ekkert aukalega. Skilar aðeins fjölda — engin gögn notenda í svarinu.
// 14.12.2026: líka vörur á innkaupalistum sem lentu í deildinni „other“ (Annað) → Gemini velur deild (dept_todo/dept_save).
// ATH: deployað BEINT í Supabase (verify_jwt=false). Þessi skrá er heimildin.

const MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash']
const genConfig = (model: string) => ({
  responseMimeType: 'application/json', maxOutputTokens: 8192, temperature: 0,
  thinkingConfig: /^gemini-3/.test(model) ? { thinkingLevel: 'minimal' } : { thinkingBudget: 0 },
})
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })

function prompt(lines: { i: number, name: string, store: string | null }[], vocab: { canon: string, label: string }[]) {
  return [
    'Þú samræmir vöruheiti af íslenskum kassakvittunum svo að SAMA varan fái SAMA auðkenni óháð verslun.',
    'Kvittanir stytta heiti (oft í 20 stafi) og skrifa þau ólíkt: „Pepsi Max 4x2L“ (Prís) og „pepsi 4*2 lítrar max“ (Bónus) eru sama varan.',
    '',
    'Fyrir hverja línu skilaðu:',
    '- "canon": auðkenni vörunnar, lágstafir: vörumerki + vara + afbrigði + stærð. Stærð samræmd: „300 g“, „1 kg“, „2 l“, „4x2 l“, „12 stk“. Dæmi: „pepsi max 4x2 l“, „myllan ostaslaufur 4 stk“, „fk hundasnakk 300 g“, „bananar“.',
    '  Ef vörumerki er óþekkt eða varan ómerkt (ávextir, grænmeti, kjöt í borði), slepptu því: „bananar“, „agúrka“.',
    '  Leiðréttu augljósar villur („Banarar“ → „bananar“). Skammstafanir verslana má útskýra AÐEINS ef þú ert viss (my → myllan, ms → ms). Annars haltu þeim.',
    '- "label": stutt heiti eins og fólk skrifar á innkaupalista, 1–4 orð, íslenska, ENGIN stærð. Hástafur AÐEINS í fyrsta orði og í sérnöfnum/vörumerkjum („Ísey próteindrykkur“, ekki „Ísey Próteindrykkur“). Hafðu vörumerkið með þegar fólk biður almennt um það (gos, morgunkorn, snakk, sælgæti, tilbúnir réttir): „Pepsi Max“, „Myllu ostaslaufur“, „Hundasnakk“, „Bananar“.',
    '- Skilaðu "canon": null og "label": null fyrir línur sem eru EKKI vara sem er keypt aftur: burðarpokar, skilagjald/pant, afslættir, gjöld, gjafakort, þjónusta, óskiljanlegar línur.',
    '- "cat": útgjaldaflokkur línunnar, NÁKVÆMLEGA einn af þessum lyklum (líka fyrir línur með canon null):',
    '  matur (matvara: kjöt, fiskur og harðfiskur, mjólkurvörur, brauð, ávextir, grænmeti, krydd, olíur, sósur, tilbúnir réttir), drykkir (óáfengir: gos, safi, vatn, kaffi, te, orkudrykkir), afengi (bjór, vín, sterkt), snakk (snakk, sælgæti, súkkulaði, kex, ís, nammi),',
    '  hreinlaeti (þvottaefni, uppþvottur, hreinsiefni, ruslapokar), snyrti (sjampó, tannkrem, svitalyktareyðir, krem, rakvélar, bómull), heimili (klósettpappír, eldhúsrúllur, burðarpokar, perur, rafhlöður, búsáhöld, húsbúnaður),',
    '  born (bleyjur, barnamatur, leikföng), heilsa (lyf, vítamín, apótek), gaeludyr (dýrafóður, gæludýravörur), fot (föt, skór), gjafir, tomstundir (íþróttir, áhugamál), afthreying (bækur, leikir, bíó),',
    '  veitingar (máltíð/drykkur keyptur á veitingastað, kaffihúsi eða sjoppu til neyslu strax), skemmtun (barir), samgongur (eldsneyti, bílastæði, strætó, bílavörur), ferdalog, reikningar, askriftir.',
    '  Afslættir og skilagjald fá flokk vörunnar sem þeir tilheyra ef ljóst, annars "matur" í matvöruverslun. Notaðu verslunina sem vísbendingu (t.d. N1 → samgongur fyrir eldsneyti, veitingar fyrir pylsu).',
    '',
    vocab.length
      ? 'ÞEKKT AUÐKENNI ÞESSA NOTANDA. Ef lína er SAMA vara (sama vörumerki, vara og stærð) og eitthvað hér, notaðu NÁKVÆMLEGA sama canon og label:\n' +
        vocab.map((v) => '- ' + v.canon + ' | ' + (v.label || '')).join('\n')
      : 'Engin þekkt auðkenni enn.',
    '',
    'LÍNUR (i | verslun | texti af kvittun):',
    ...lines.map((l) => l.i + ' | ' + (l.store || '?') + ' | ' + l.name),
    '',
    'Skilaðu AÐEINS JSON: {"items":[{"i":0,"canon":"…","label":"…","cat":"matur"}]} með einni færslu fyrir hverja línu.',
  ].join('\n')
}

function deptPrompt(lines: { i: number, name: string }[]) {
  return [
    'Þú raðar vörum á íslenskum innkaupalista í deildir matvöruverslunar. Fyrir hverja línu skilaðu "dept", NÁKVÆMLEGA einn af:',
    'produce (ávextir, grænmeti, kryddjurtir), bakery (brauð, kökur, kleinur), meat (kjöt, fiskur, harðfiskur, álegg, pylsur), dairy (mjólk, ostar, jógúrt, skyr, smjör, egg, rjómi),',
    'frozen (frystivörur, ís í kassa), pantry (þurrvara: pasta, hrísgrjón, niðursuða, sósur, olíur, krydd, kraftur, morgunkorn, kaffi, te, sulta), baking (hveiti, sykur, lyftiduft, bökunarvörur),',
    'beverages (gos, safi, vatn), alcohol (bjór, vín), snacks (snakk, popp, hnetur, kex), candy (sælgæti, súkkulaði, lakkrís), cleaning (þvottaefni, uppþvottur, hreinsiefni),',
    'personalcare (sjampó, tannkrem, krem, bómull, dömubindi), household (klósettpappír, eldhúsrúllur, ruslapokar, perur, rafhlöður), other (ef ekkert passar).',
    'Vörumerki og ensk heiti koma fyrir (t.d. „lee kum kee sesamolía“ = pantry, „chopped tomatoes“ = pantry).',
    '',
    'LÍNUR (i | vara):',
    ...lines.map((l) => l.i + ' | ' + l.name),
    '',
    'Skilaðu AÐEINS JSON: {"items":[{"i":0,"dept":"pantry"}]} með einni færslu fyrir hverja línu.',
  ].join('\n')
}

// Aðeins pg_cron má ræsa fallið: x-cron-key borið saman við private.app_secrets (sama lykill og price-watch).
async function cronOk(req: Request): Promise<boolean> {
  const k = req.headers.get('x-cron-key') || ''
  const srk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!k || !srk) return false
  try {
    const r = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/cron_key_ok', {
      method: 'POST', headers: { apikey: srk, Authorization: 'Bearer ' + srk, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_name: 'price_watch_cron', p_key: k }),
    })
    return r.ok && (await r.json()) === true
  } catch { return false }
}

Deno.serve(async (req) => {
  if (!(await cronOk(req))) return new Response('unauthorized', { status: 401 })
  if (req.method !== 'POST') return json({ error: 'POST' }, 405)
  const SB = Deno.env.get('SUPABASE_URL'), SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), KEY = Deno.env.get('GEMINI_API_KEY')
  if (!SB || !SR || !KEY) return json({ error: 'config' }, 500)
  const rpc = (fn: string, body: unknown) => fetch(SB + '/rest/v1/rpc/' + fn, {
    method: 'POST', headers: { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const t0 = Date.now()
  const gemini = async (text: string): Promise<any[] | null> => {
    for (const model of MODELS) {
      try {
        const g = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + KEY, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: genConfig(model) }),
        })
        if (!g.ok) { console.log('canon-items model=' + model + ' status=' + g.status); continue }
        const gj = await g.json()
        const txt = gj?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || ''
        const parsed = JSON.parse(txt)
        if (parsed && Array.isArray(parsed.items)) return parsed.items
      } catch (e) { console.log('canon-items parse fail model=' + model + ' ' + String(e).slice(0, 120)) }
    }
    return null
  }

  // Áfangi A: vörur á innkaupalistum í „Annað“ → deild (birtist strax hjá notendum gegnum realtime).
  let deptSaved = 0
  try {
    const dr = await rpc('dept_todo', { p_limit: 120 })
    const dtodo = dr.ok ? (await dr.json()) as { id: string, name: string }[] : []
    for (let k = 0; k < dtodo.length; k += 60) {
      const chunk = dtodo.slice(k, k + 60)
      const out = await gemini(deptPrompt(chunk.map((it, i) => ({ i, name: String(it.name).slice(0, 80) }))))
      if (!out) continue
      const rows = chunk.map((it, i) => {
        const o = out.find((x: any) => Number(x.i) === i)
        return { id: it.id, dept: o && typeof o.dept === 'string' ? o.dept.trim().toLowerCase().slice(0, 20) : '' }
      })
      const s = await rpc('dept_save', { p: rows })
      if (s.ok) deptSaved += Number(await s.json()) || 0
    }
  } catch (e) { console.log('canon-items dept fail ' + String(e).slice(0, 120)) }

  const r = await rpc('canon_todo', { p_limit: 150 })
  if (!r.ok) return json({ error: 'todo ' + r.status }, 500)
  const todo = await r.json() as { items: { id: string, name: string, store: string | null, user_id: string, canon_done?: boolean }[], vocab: Record<string, { canon: string, label: string }[]> }
  if (!todo.items.length) return json({ ok: true, done: 0, dept: deptSaved })

  const byUser = new Map<string, typeof todo.items>()
  for (const it of todo.items) (byUser.get(it.user_id) || byUser.set(it.user_id, []).get(it.user_id)!).push(it)

  let saved = 0, failed = 0
  for (const [uid, items] of byUser) {
    // 60 línur í einu svo svarið rúmist og líkanið haldi athygli; orðasafn notandans fylgir hverjum skammti.
    for (let k = 0; k < items.length; k += 60) {
      const chunk = items.slice(k, k + 60)
      const lines = chunk.map((it, i) => ({ i, name: String(it.name).slice(0, 80), store: it.store }))
      const vocab = (todo.vocab[uid] || []).slice(0, 250)
      const out = await gemini(prompt(lines, vocab)) as { i: number, canon: string | null, label: string | null, cat?: string | null }[] | null
      if (!out) { failed += chunk.length; continue } // reynt aftur í næstu keyrslu (canon_at / cat_at enn null)
      const rows = chunk.map((it, i) => {
        const o = out!.find((x) => Number(x.i) === i)
        const canon = o && typeof o.canon === 'string' ? o.canon.trim().toLowerCase().slice(0, 80) : null
        const label = o && typeof o.label === 'string' ? o.label.trim().slice(0, 40) : null
        const cat = o && typeof o.cat === 'string' ? o.cat.trim().toLowerCase().slice(0, 20) : ''
        return { id: it.id, canon: canon || null, label: canon ? label : null, cat }
      })
      const s = await rpc('canon_save', { p: rows })
      if (s.ok) saved += Number(await s.json()) || 0
      else { failed += chunk.length; console.log('canon-items save fail ' + s.status) }
      // Nýju auðkennin bætast við orðasafn notandans fyrir næsta skammt (samræmi innan sömu keyrslu).
      const v = todo.vocab[uid] || (todo.vocab[uid] = [])
      for (const row of rows) if (row.canon && !v.some((x) => x.canon === row.canon)) v.push({ canon: row.canon, label: row.label || '' })
    }
  }
  console.log('canon-items saved=' + saved + ' failed=' + failed + ' dept=' + deptSaved + ' ms=' + (Date.now() - t0))
  return json({ ok: true, done: saved, failed, dept: deptSaved })
})
