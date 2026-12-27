import React, { useState, useEffect, useMemo } from 'react'
import { RECIPES, fmtQty, RECIPE_CATEGORIES } from '../data/recipes.js'
import { priceBand } from '../data/cheapRecipes.js'
import { recipeImage } from '../data/recipeImages.js'
import { store } from '../lib/store.js'
import RecipeForm from './RecipeForm.jsx'
import KronanRecipes from './KronanRecipes.jsx'
import Dialog from './Dialog.jsx'
import { IconArrowLeft, IconCheck, IconLock } from '@tabler/icons-react'
import { useBackClose } from '../lib/backstack.js'
import { landingEvent } from '../lib/landing.js'
import { supabase, isCloud } from '../lib/supabaseClient.js'
import { visitorId, pageContext } from '../lib/attribution.js'
import { IconMail } from '@tabler/icons-react'

// „Senda mér uppskriftina í pósti“ (26.12.2026): aðeins netfang, enginn aðgangur. Pósturinn kemur strax með uppskriftinni
// og hnappi sem setur hráefnin á innkaupalistann. Sérstakt (óhakað) samþykki fyrir uppskriftum vikunnar.
function RecipeMail({ recipe, defaultEmail }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('tossa.mailTo') || defaultEmail || '' } catch { return defaultEmail || '' } })
  const [optin, setOptin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState('')
  if (!isCloud || recipe.custom || recipe.mine) return null   // aðeins uppskriftir Tossalista (efnið kemur af netþjóni)
  const send = async () => {
    const em = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(em)) { setErr('Sláðu inn netfang.'); return }
    setErr(''); setBusy(true); landingEvent('recipe_mail_click')
    let source = null; try { source = pageContext().source || null } catch {}
    const { error } = await supabase.rpc('request_recipe_mail', { p_email: em, p_recipe: recipe.id, p_optin: optin, p_visitor: visitorId(), p_source: source })
    setBusy(false)
    if (error) { landingEvent('recipe_mail_err'); setErr(/of margar/.test(error.message || '') ? 'Of margar beiðnir í bili. Reyndu aftur eftir smástund.' : 'Tókst ekki að senda. Reyndu aftur.'); return }
    try { localStorage.setItem('tossa.mailTo', em) } catch {}
    landingEvent('recipe_mail_ok'); if (optin) landingEvent('recipe_mail_optin')
    setSent(em)
  }
  if (sent) return <div className="rmail rmail-ok"><IconCheck size={16} stroke={2.5} /> Uppskriftin er á leiðinni á {sent}. Athugaðu ruslpóstinn ef hún skilar sér ekki.</div>
  if (!open) return <button className="rmail-btn" onClick={() => { setOpen(true); landingEvent('recipe_mail_open') }}><IconMail size={17} stroke={1.9} /> Senda mér uppskriftina í pósti</button>
  return (
    <div className="rmail">
      <b>Fáðu uppskriftina í pósti</b>
      <span>Hráefni og aðferð, tilbúið þegar þú ferð að elda. Enginn aðgangur nauðsynlegur.</span>
      <div className="rmail-row">
        <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="netfang@daemi.is" type="email" autoComplete="email" inputMode="email" />
        <button onClick={send} disabled={busy}>{busy ? '…' : 'Senda'}</button>
      </div>
      <label className="rmail-opt"><input type="checkbox" checked={optin} onChange={e => setOptin(e.target.checked)} /><span>Senda mér líka ódýrar uppskriftir vikunnar (í mesta lagi einu sinni í viku)</span></label>
      {err && <p className="signin-error">{err}</p>}
    </div>
  )
}

function StarRow({ value, count }) {
  if (!value) return <span className="stars muted">Engin einkunn enn</span>
  const full = Math.round(value)
  return (
    <span className="stars">
      {'★'.repeat(full)}{'☆'.repeat(5 - full)}
      <span className="stars-num">{value.toFixed(1)}{count ? ` (${count})` : ''}</span>
    </span>
  )
}

export default function RecipesView({ initialCat = null, onAddRecipe, authorName, kronan = false, shoppingLists = [], defaultListId, onAddKronan }) {
  const [src, setSrc] = useState(kronan && !initialCat ? 'kronan' : 'tossa') // Krónuuppskriftir (prufa, stjórnandi) | eigin uppskriftir
  const [open, setOpen] = useState(null)
  const [creating, setCreating] = useState(false)
  const [servings, setServings] = useState(4)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(initialCat)
  const [custom, setCustom] = useState([])
  const [confirmDel, setConfirmDel] = useState(null)
  const [stats, setStats] = useState({ uses: {}, popular: {}, avg: {}, mine: {} })
  // Til baka: úr uppskrift aftur í yfirlitið / lokar „Ný uppskrift“
  useBackClose(!!open, () => setOpen(null))
  useBackClose(creating, () => setCreating(false))

  const loadRecipes = async () => { try { setCustom(await store.getRecipes()) } catch (e) {} }
  const loadStats = async () => {
    try {
      const [uses, popular, ratingStats, myRatings] = await Promise.all([
        store.getMyRecipeUses(), store.getPopular(), store.getRatingStats(), store.getMyRatings(),
      ])
      setStats({
        uses: Object.fromEntries(uses.map(x => [x.recipe_id, Number(x.uses)])),
        popular: Object.fromEntries(popular.map(x => [x.recipe_id, Number(x.total)])),
        avg: Object.fromEntries(ratingStats.map(x => [x.recipe_id, { avg: Number(x.avg_stars), num: Number(x.num) }])),
        mine: Object.fromEntries(myRatings.map(x => [x.recipe_id, x.stars])),
      })
    } catch (e) {}
  }
  useEffect(() => { loadStats(); loadRecipes() }, [])

  const all = useMemo(() => [...custom, ...RECIPES], [custom])

  const rate = async (recipeId, stars) => { await store.rateRecipe(recipeId, stars); loadStats() }
  const openRecipe = (r) => { setOpen(r); setServings(r.serves); landingEvent('recipe_open') }
  const saveRecipe = async (data) => {
    await store.createRecipe(data)
    setCreating(false)
    await loadRecipes()
  }
  const removeRecipe = (r) => setConfirmDel(r)

  // Ódýrt: dýrasta verðbil fyrst; innan verðbils koma réttir með mynd á undan (fyrsta sýn gesta úr auglýsingu)
  const cheapSort = (a, b) => {
    const ba = Math.floor((a.price || 0) / 500), bb = Math.floor((b.price || 0) / 500)
    if (ba !== bb) return bb - ba
    const ia = recipeImage(a.id) ? 1 : 0, ib = recipeImage(b.id) ? 1 : 0
    return ib - ia || (b.price || 0) - (a.price || 0)
  }
  const terms = q.toLowerCase().split(/[\s,]+/).map(t => t.trim()).filter(Boolean)
  const results = useMemo(() => {
    const base = cat ? all.filter(r => (r.tags || []).includes(cat)) : all
    if (!terms.length) return (cat === 'Ódýrt' ? base.slice().sort(cheapSort) : base).map(r => ({ r, matches: 0 }))
    return base
      .map(r => {
        const nameMatch = terms.some(t => r.name.toLowerCase().includes(t))
        const matches = r.ingredients.filter(ing => terms.some(t => ing.name.includes(t))).length
        return { r, matches, nameMatch }
      })
      .filter(x => x.nameMatch || x.matches > 0)
      .sort((a, b) => b.matches - a.matches)
  }, [q, all, cat])

  const mine = all.filter(r => stats.uses[r.id]).sort((a, b) => stats.uses[b.id] - stats.uses[a.id]).slice(0, 8)
  const popular = all.filter(r => stats.popular[r.id]).sort((a, b) => stats.popular[b.id] - stats.popular[a.id]).slice(0, 8)

  if (creating) {
    return <RecipeForm defaultAuthor={authorName} onSubmit={saveRecipe} onClose={() => setCreating(false)} />
  }
  const srcTabs = kronan ? (
    <div className="lv-tabs">
      <button className={src === 'kronan' ? 'on' : ''} onClick={() => { setSrc('kronan'); setOpen(null) }}>Frá Krónunni</button>
      <button className={src === 'tossa' ? 'on' : ''} onClick={() => setSrc('tossa')}>Tossalisti</button>
    </div>
  ) : null
  if (kronan && src === 'kronan') {
    return <div>{srcTabs}<KronanRecipes shoppingLists={shoppingLists} defaultListId={defaultListId} onAddToList={onAddKronan} /></div>
  }

  if (open) {
    const r = open
    const factor = servings / r.serves
    const a = stats.avg[r.id]
    return (
      <div>
        <button className="back" onClick={() => setOpen(null)}><IconArrowLeft size={18} stroke={1.9} /> Til baka</button>
        {recipeImage(r.id, 'hero')
          ? <div className="recipe-hero has-img"><img src={recipeImage(r.id, 'hero')} alt={r.name} /><span className="img-credit">Mynd: Pexels</span></div>
          : <div className="recipe-hero">{r.emoji}</div>}
        <h2 className="recipe-h">{r.name}</h2>
        <div className="recipe-sub2">{r.time}</div>
        {r.price ? <div className="recipe-price recipe-price-lg">ca. {priceBand(r.price)} fyrir {r.serves} <small>· áætlað verð, getur verið breytilegt eftir verslun og tilboðum</small></div> : null}
        {r.authorType && (
          <div className="recipe-author">
            {r.authorType === 'web'
              ? <>Af vefnum: <a href={r.sourceUrl} target="_blank" rel="noreferrer">{r.authorName || r.sourceUrl}</a></>
              : <>Höfundur: {r.authorName || 'Notandi'}</>}
            {r.isPublic === false ? <> · <IconLock size={12} stroke={2} /> einka</> : ''}
          </div>
        )}
        <div style={{ margin: '6px 0 2px' }}><StarRow value={a?.avg} count={a?.num} /></div>
        <RecipeMail key={r.id} recipe={r} defaultEmail={authorName} />

        <div className="serv">
          <span className="serv-label">Skammtar</span>
          <div className="stepper">
            <button onClick={() => setServings(s => Math.max(1, s - 1))} aria-label="Færri">−</button>
            <span className="serv-num">{servings}</span>
            <button onClick={() => setServings(s => s + 1)} aria-label="Fleiri">+</button>
          </div>
        </div>

        <div className="recipe-section">Hráefni</div>
        <ul className="ing-list">
          {r.ingredients.map(ing => (
            <li key={ing.name}>
              <span className="ing-name">{ing.name}</span>
              <span className="ing-qty">{fmtQty(ing.qty, ing.unit, factor)}</span>
            </li>
          ))}
        </ul>

        {r.steps.length > 0 && <>
          <div className="recipe-section">Aðferð</div>
          <ol className="steps">
            {r.steps.map((s, idx) => <li key={idx}>{s}</li>)}
          </ol>
        </>}

        <div className="recipe-section">Þín einkunn</div>
        <div className="rate">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} className={'star-btn' + (n <= (stats.mine[r.id] || 0) ? ' on' : '')} onClick={() => rate(r.id, n)} aria-label={n + ' stjörnur'}>★</button>
          ))}
        </div>

        {/* Límist neðst á skjánum: áður þurfti að skruna framhjá allri aðferðinni til að finna hnappinn */}
        {r.mine && <button className="ghost-btn danger" onClick={() => removeRecipe(r)}>Eyða uppskrift</button>}
        <div className="recipe-sticky-pad" />
        <div className="recipe-sticky"><button className="add-recipe-btn" onClick={() => onAddRecipe(r, servings)}>+ Setja hráefni á innkaupalista</button></div>
        {confirmDel && (
          <Dialog
            title="Eyða uppskrift?"
            message={'Eyða „' + confirmDel.name + '"?'}
            danger
            confirmLabel="Eyða"
            onConfirm={async () => { await store.deleteRecipe(confirmDel.id); setConfirmDel(null); setOpen(null); await loadRecipes() }}
            onClose={() => setConfirmDel(null)}
          />
        )}
      </div>
    )
  }

  const card = (r, extra) => (
    <div className="recipe" key={r.id} onClick={() => openRecipe(r)} style={{ cursor: 'pointer', marginTop: 10 }}>
      {recipeImage(r.id)
        ? <div className="icon has-img"><img src={recipeImage(r.id)} alt="" loading="lazy" /></div>
        : <div className="icon">{r.emoji}</div>}
      <div className="meta">
        <div className="title">{r.name}{r.isPublic === false ? <IconLock size={13} stroke={2} className="inline-ico" /> : ''}</div>
        <div className="sub">{r.time ? r.time + ' · ' : ''}fyrir {r.serves} · {r.ingredients.length} hráefni</div>
        {r.price ? <div className="recipe-price">ca. {priceBand(r.price)}</div> : null}
        {stats.avg[r.id]?.avg ? <StarRow value={stats.avg[r.id].avg} count={stats.avg[r.id].num} /> : null}
        {extra}
      </div>
      <button className="btn" onClick={(e) => { e.stopPropagation(); onAddRecipe(r, r.serves) }}>+ Á lista</button>
    </div>
  )

  const reel = (items) => (
    <div className="reel">
      {items.map(r => (
        <button className="reel-card" key={r.id} onClick={() => openRecipe(r)}>
          <span className="reel-emoji">{r.emoji}</span>
          <span className="reel-name">{r.name}</span>
        </button>
      ))}
    </div>
  )

  return (
    <div>
      {!open && srcTabs}
      {initialCat === 'Ódýrt'
        ? <div className="recipe-cta"><b>Ódýr matur fyrir fjóra, flestir réttir undir 2.500 kr.</b><span>Ýttu á <b>+ Á lista</b> og hráefnin fara beint á innkaupalistann þinn.</span></div>
        : <button className="add-recipe-btn" style={{ marginTop: 4 }} onClick={() => setCreating(true)}>+ Ný uppskrift</button>}

      <div className="addbar" style={{ marginTop: 12 }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Leita eftir nafni eða hráefni…" autoComplete="off" />
      </div>

      <div className="cat-row">
        <button className={'cat-chip' + (!cat ? ' on' : '')} onClick={() => setCat(null)}>Allar</button>
        {RECIPE_CATEGORIES.map(c => (
          <button key={c} className={'cat-chip' + (cat === c ? ' on' : '')} onClick={() => setCat(cat === c ? null : c)}>{c}</button>
        ))}
      </div>

      {!cat && terms.length === 0 && (
        <>
          {mine.length > 0 && <><div className="recipe-section">Mínar uppskriftir</div>{reel(mine)}</>}
          {popular.length > 0 && <><div className="recipe-section">Vinsælar</div>{reel(popular)}</>}
          <div className="recipe-section">Allar uppskriftir</div>
        </>
      )}
      {(cat || terms.length > 0) && <span className="badge">{results.length} uppskriftir</span>}

      {results.length === 0 && <p className="empty">Engin uppskrift fannst</p>}
      {results.map(({ r, matches }) => card(
        r,
        matches > 0 && terms.length > 0
          ? <div className="match-tag"><IconCheck size={13} stroke={2.5} /> {matches} {matches === 1 ? 'hráefni passar' : 'hráefni passa'}</div>
          : null,
      ))}
    </div>
  )
}
