import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { effectiveItemCat } from '../data/categories.js'
import { useBackClose } from '../lib/backstack.js'
import { IconTarget, IconPlus, IconX, IconTrash } from '@tabler/icons-react'

// „Markmið 2027“ í heimilisbókhaldinu (24.12.2026): mánaðarlegt hámark á heildarútgjöld eða einn flokk.
// Framvinda reiknuð úr kvittunum sem notandinn sér (líka heimilisins). Tillaga = meðaltal síðustu 3 heilu mánaða − 10%.
// Geymt í töflunni budget_goals (RLS: eigin raðir). Án skýs (staðbundin útgáfa) í localStorage.
const YEAR = 2027
const kr = (n) => Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr'
const thous = (n) => Math.round((Number(n) || 0) / 1000).toLocaleString('is-IS') + ' þ.'
const LS = 'tossa.goals.' + YEAR
const ym = (d) => String(d || '').slice(0, 7)

async function loadGoals() {
  if (!supabase) { try { return JSON.parse(localStorage.getItem(LS) || '[]') } catch { return [] } }
  const { data } = await supabase.from('budget_goals').select('id,cat,monthly_limit').eq('year', YEAR)
  return data || []
}
async function saveGoal(cat, limit) {
  if (!supabase) {
    const all = (await loadGoals()).filter(g => (g.cat || null) !== (cat || null))
    all.push({ id: String(Date.now()), cat: cat || null, monthly_limit: limit })
    localStorage.setItem(LS, JSON.stringify(all)); return
  }
  const { data: u } = await supabase.auth.getUser()
  const q = supabase.from('budget_goals').delete().eq('year', YEAR).eq('user_id', u.user.id)
  await (cat ? q.eq('cat', cat) : q.is('cat', null))
  const { error } = await supabase.from('budget_goals').insert({ year: YEAR, cat: cat || null, monthly_limit: limit })
  if (error) throw error
}
async function deleteGoal(g) {
  if (!supabase) { localStorage.setItem(LS, JSON.stringify((await loadGoals()).filter(x => x.id !== g.id))); return }
  await supabase.from('budget_goals').delete().eq('id', g.id)
}

// Upphæð kvittunar í flokki (null = heild). Vörulínur flokkaðar eins og annars staðar í bókhaldinu.
function amountFor(p, cat) {
  if (!cat) return Number(p.total) || 0
  const its = p.items || []
  if (!its.length) return (p.category || 'annad') === cat ? (Number(p.total) || 0) : 0
  return its.reduce((a, it) => a + (effectiveItemCat(it) === cat ? (Number(it.price) || 0) : 0), 0)
}

export default function BudgetGoals({ purchases = [], allCats = [], catOf }) {
  const [goals, setGoals] = useState(null)
  const [edit, setEdit] = useState(null) // { cat, limit } — gluggi opinn
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useBackClose(!!edit, () => setEdit(null))
  useEffect(() => { loadGoals().then(setGoals).catch(() => setGoals([])) }, [])

  const now = new Date()
  const curYm = now.toISOString().slice(0, 7)
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const day = now.getDate()
  const months = useMemo(() => {
    const out = []
    for (let i = 1; i <= 3; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push(d.toISOString().slice(0, 7)) }
    return out
  }, [curYm])

  const spent = (cat, m) => purchases.filter(p => ym(p.purchased_at) === m).reduce((a, p) => a + amountFor(p, cat), 0)
  const suggest = (cat) => {
    const vals = months.map(m => spent(cat, m)).filter(v => v > 0)
    if (!vals.length) return null
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length
    return { avg, limit: Math.max(1000, Math.round(avg * 0.9 / 1000) * 1000) }
  }
  // Hve marga mánuði ársins var verið innan marka (aðeins liðnir mánuðir YEAR með skráðum kvittunum)
  const hits = (g) => {
    let ok = 0, n = 0
    for (let m = 0; m < 12; m++) {
      const key = YEAR + '-' + String(m + 1).padStart(2, '0')
      if (key >= curYm) break
      const s = spent(g.cat, key); if (!s) continue
      n++; if (s <= g.monthly_limit) ok++
    }
    return { ok, n }
  }

  if (goals === null) return null
  const used = new Set(goals.map(g => g.cat || '__total'))
  const choices = [{ key: null, name: 'Heildarútgjöld' }, ...allCats.filter(c => c.key !== 'annad').map(c => ({ key: c.key, name: c.name }))]
    .filter(c => !used.has(c.key || '__total') || (edit && (edit.cat || null) === (c.key || null)))

  const openNew = () => {
    const first = choices.find(c => c.key === 'matur') || choices[0]
    const s = first ? suggest(first.key) : null
    setErr(''); setEdit({ cat: first ? first.key : null, limit: s ? String(s.limit) : '', isNew: true })
  }
  const pickCat = (key) => { const s = suggest(key || null); setEdit(e => ({ ...e, cat: key || null, limit: s ? String(s.limit) : e.limit })) }
  const doSave = async () => {
    const lim = Math.round(parseFloat(String(edit.limit).replace(/\./g, '').replace(',', '.')) || 0)
    if (lim < 1000) { setErr('Settu inn upphæð á mánuði, a.m.k. 1.000 kr.'); return }
    setBusy(true); setErr('')
    try { await saveGoal(edit.cat, lim); setGoals(await loadGoals()); setEdit(null) }
    catch (e) { setErr('Tókst ekki að vista. Reyndu aftur.') }
    finally { setBusy(false) }
  }
  const sug = edit ? suggest(edit.cat) : null

  return (
    <div className="bgoals">
      <div className="bgoals-h">
        <span className="bgoals-ic"><IconTarget size={20} stroke={1.9} /></span>
        <b>Markmið {YEAR}</b>
        {goals.length > 0 && choices.length > 0 && <button className="bgoals-add" onClick={openNew}><IconPlus size={15} stroke={2.2} /> Bæta við</button>}
      </div>

      {goals.length === 0 && (
        <button className="bgoals-empty" onClick={openNew}>
          <b>Settu þér markmið fyrir {YEAR}</b>
          <small>Til dæmis: matur undir 120 þ. kr. á mánuði. Appið fylgist með úr kvittunum og sýnir hvernig gengur.</small>
        </button>
      )}

      {goals.map(g => {
        const s = spent(g.cat, curYm)
        const pct = Math.min(100, Math.round(100 * s / g.monthly_limit))
        const pace = g.monthly_limit * day / dim          // þar sem maður „ætti“ að vera í dag
        const state = s > g.monthly_limit ? 'over' : s > pace * 1.1 ? 'warn' : 'ok'
        const left = g.monthly_limit - s
        const h = hits(g)
        const name = g.cat ? (catOf ? catOf(g.cat).name : g.cat) : 'Heildarútgjöld'
        return (
          <button key={g.id} className={'bgoal bgoal-' + state} onClick={() => { setErr(''); setEdit({ cat: g.cat, limit: String(Math.round(g.monthly_limit)), id: g.id }) }}>
            <div className="bgoal-top"><b>{name}</b><span>{kr(s)} <small>af {kr(g.monthly_limit)}</small></span></div>
            <div className="bgoal-bar"><em style={{ width: pct + '%' }} /><i style={{ left: Math.min(100, Math.round(100 * day / dim)) + '%' }} /></div>
            <div className="bgoal-sub">
              {state === 'over' ? `${kr(-left)} yfir markinu í þessum mánuði`
                : state === 'warn' ? `Á undan áætlun · ${kr(left)} eftir á ${dim - day + 1} dögum`
                : `Á góðu róli · ${kr(left)} eftir á ${dim - day + 1} dögum`}
              {h.n > 0 ? ` · ${h.ok} af ${h.n} mánuðum innan marks` : ''}
            </div>
          </button>
        )
      })}

      {edit && (
        <div className="modal-bg" onClick={() => !busy && setEdit(null)}>
          <div className="modal bgoal-modal" onClick={e => e.stopPropagation()}>
            <div className="bgoal-mh"><b>{edit.isNew ? 'Nýtt markmið' : 'Breyta markmiði'}</b><button onClick={() => setEdit(null)} aria-label="Loka"><IconX size={20} stroke={2} /></button></div>
            <label className="bgoal-l">Hverju viltu halda niðri?</label>
            <select className="bgoal-in" value={edit.cat || ''} disabled={!edit.isNew} onChange={e => pickCat(e.target.value)}>
              {choices.map(c => <option key={c.key || '__total'} value={c.key || ''}>{c.name}</option>)}
            </select>
            <label className="bgoal-l">Hámark á mánuði (kr.)</label>
            <input className="bgoal-in" inputMode="numeric" value={edit.limit} onChange={e => setEdit({ ...edit, limit: e.target.value })} placeholder="t.d. 120000" />
            {sug && <p className="bgoal-hint">Síðustu mánuði: að meðaltali {thous(sug.avg)} kr. á mánuði. Tillaga, 10% lægra: <button onClick={() => setEdit({ ...edit, limit: String(sug.limit) })}>{thous(sug.limit)} kr.</button></p>}
            {!sug && <p className="bgoal-hint">Ekki nógu margar kvittanir enn til að gera tillögu. Settu inn upphæð sem þér finnst raunhæf.</p>}
            {err && <p className="bgoal-err">{err}</p>}
            <div className="bgoal-actions">
              {!edit.isNew && <button className="ghost-btn" disabled={busy} onClick={async () => { setBusy(true); await deleteGoal({ id: edit.id }); setGoals(await loadGoals()); setBusy(false); setEdit(null) }}><IconTrash size={16} stroke={2} /> Eyða</button>}
              <button className="primary-btn" disabled={busy} onClick={doSave}>{busy ? 'Vista…' : 'Vista markmið'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
