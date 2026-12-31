import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'

// Stjórnborð → „Vörur“ (31.12.2026, aðeins stjórnandi): hvaða vörur eru skannaðar og hve oft.
// Gögn: RPC admin_products(p_days). Vara = samræmt heiti (canon_label) úr kvittanalínum; sama vara í ólíkum stærðum er ein lína.
// Þekktar takmarkanir: sama vara getur enn verið til undir tveimur heitum (t.d. „Myllu“/„Myllan heimilisbrauð“) og vörumerki
// er ekki skráð sérstaklega. Vörumerki fá aðeins samanteknar tölur fyrir 5+ notendur (k≥5) — þetta yfirlit er eingöngu innanhúss.
const num = (n) => (n == null ? '—' : Number(n).toLocaleString('is-IS'))
const kr = (n) => (n == null ? '—' : Math.round(Number(n)).toLocaleString('is-IS') + ' kr')
const CAT = { matur: 'Matur', snakk: 'Snakk og sælgæti', drykkir: 'Drykkir', heimili: 'Heimili', snyrti: 'Snyrtivörur', heilsa: 'Heilsa', veitingar: 'Veitingar', fot: 'Föt', hreinlaeti: 'Hreinlæti', afengi: 'Áfengi', tomstundir: 'Tómstundir', born: 'Börn', afthreying: 'Afþreying', gaeludyr: 'Gæludýr', gjafir: 'Gjafir', samgongur: 'Samgöngur', reikningar: 'Reikningar', skemmtun: 'Skemmtun', ferdalog: 'Ferðalög', askriftir: 'Áskriftir', annad: 'Annað' }
const catName = (c) => CAT[c] || c
const SORTS = [['users', 'Notendur'], ['receipts', 'Kvittanir'], ['repeat_users', 'Endurkaup'], ['l14', 'Síðustu 14 daga']]

export default function AdminProducts() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [days, setDays] = useState(0)
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('users')
  const [k5, setK5] = useState(false)
  useEffect(() => {
    setErr(''); setD(null)
    supabase.rpc('admin_products', { p_days: days }).then(({ data, error }) => { if (error) setErr(error.message); else setD(data) })
  }, [days])
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return ((d && d.products) || [])
      .filter(p => (!cat || p.cat === cat) && (!s || (p.label || '').toLowerCase().includes(s)) && (!k5 || p.users >= 5))
      .slice().sort((a, b) => (Number(b[sort]) || 0) - (Number(a[sort]) || 0) || (b.users - a.users) || (b.receipts - a.receipts))
  }, [d, cat, q, sort, k5])
  if (err) return <p className="muted-p">Næ ekki í vörutölur: {err}</p>
  if (!d) return <p className="muted-p">Sæki vörutölur…</p>
  const t = d.totals || {}
  const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '—')
  const trend = (p) => { const x = (Number(p.l14) || 0) - (Number(p.p14) || 0); return x === 0 ? '' : x > 0 ? '▲' : '▼' }
  return (
    <div className="aw">
      <div className="aw-tiles">
        <div className="aw-tile"><b>{num(t.lines)}</b><small>Vörulínur · {num(t.receipts)} kvittanir</small></div>
        <div className="aw-tile"><b>{pct(t.lines_food, t.lines)}</b><small>Matur og drykkur (dagvara)</small></div>
        <div className="aw-tile"><b>{num(t.products)}</b><small>Ólíkar vörur · {num(t.products_once)} sáust einu sinni</small></div>
        <div className="aw-tile"><b>{num(t.products_k5)}</b><small>Vörur með 5+ notendur</small></div>
        <div className="aw-tile"><b>{num(t.users)}</b><small>Notendur með kvittun</small></div>
        <div className="aw-tile"><b>{pct(t.lines_canon, t.lines)}</b><small>Línur paraðar við vöruheiti</small></div>
      </div>

      <div className="aw-range">
        {[[30, '30 dagar'], [90, '90 dagar'], [0, 'Frá upphafi']].map(([k, l]) => <button key={k} className={days === k ? 'on' : ''} onClick={() => setDays(k)}>{l}</button>)}
      </div>
      <div className="ap-filters">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Leita að vöru, t.d. pepsi, mjólk, kex" aria-label="Leita að vöru" />
        <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Flokkur">
          <option value="">Allir flokkar</option>
          {(d.cats || []).map(c => <option key={c.c} value={c.c}>{catName(c.c)} ({num(c.n)})</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Raða eftir">
          {SORTS.map(([k, l]) => <option key={k} value={k}>Raða: {l}</option>)}
        </select>
        <label className="ap-k5"><input type="checkbox" checked={k5} onChange={e => setK5(e.target.checked)} /> Aðeins 5+ notendur</label>
      </div>

      <div className="aw-table-wrap">
        <table className="aw-table">
          <thead><tr><th>Vara</th><th>Flokkur</th><th>Notendur</th><th>Kvittanir</th><th>Línur</th><th title="Notendur sem keyptu vöruna á tveimur eða fleiri kvittunum">Endurkaup</th><th title="Fjöldi verslanakeðja þar sem varan sást">Keðjur</th><th title="Miðgildi línuverðs">Verð</th><th title="Línur síðustu 14 daga / 14 dagana þar á undan">14 d.</th></tr></thead>
          <tbody>
            {rows.slice(0, 200).map((p, i) => (
              <tr key={p.label + i}>
                <td>{p.label}</td>
                <td>{catName(p.cat)}</td>
                <td>{num(p.users)}</td>
                <td>{num(p.receipts)}</td>
                <td>{num(p.lines)}</td>
                <td>{num(p.repeat_users)}</td>
                <td>{num(p.chains)}</td>
                <td>{kr(p.med_price)}</td>
                <td>{num(p.l14)} / {num(p.p14)} {trend(p)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9}>Engin vara passar við síuna.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted-p aw-note">Sýni {num(Math.min(rows.length, 200))} af {num(rows.length)} vörum (600 algengustu eru sóttar). Vara = samræmt heiti úr kvittanalínum; sama vara í ólíkum stærðum er ein lína. Endurkaup = notendur með vöruna á tveimur eða fleiri kvittunum. Verð = miðgildi línuverðs. Athugið: sama vara getur enn verið til undir tveimur heitum og vörumerki er ekki skráð sérstaklega, svo tölur á vöru eru lágmark. Þetta yfirlit er innanhúss: vörumerki fá aðeins samanteknar tölur fyrir vörur með 5+ notendur. Tvíteknar kvittanir og prófunaraðgangar eru ekki taldir; kvittanir stjórnanda eru með.</p>
    </div>
  )
}
