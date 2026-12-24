import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'

// Stjórnborð → „Vísitala“ (PILOT 24.12.2026, aðeins stjórnandi). Tossalista-vísitalan úr kvittunum.
// Gögn: RPC admin_price_index(p_months, p_min_obs). Línur flokkaðar í COICOP2018 eins og Hagstofan (coicop_of).
// Aðferð: vara = canon (heiti + stærð). Miðgildi einingaverðs á vöru í mánuði. Hlutfall milli mánaða (útlagar utan 0,5–2 hunsaðir).
// Undirflokkur = margfeldismeðaltal (Jevons). Heild = vegið með vogum Hagstofu (VIS01306, des. 2025) yfir þá flokka sem hafa gögn.
const MON = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des']
const ml = (m) => m ? MON[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4) : ''
const pct = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + Number(v).toLocaleString('is-IS', { maximumFractionDigits: 1 }) + '%')
const num = (n) => Number(n || 0).toLocaleString('is-IS')

export default function AdminIndex() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [minObs, setMinObs] = useState(3)
  useEffect(() => {
    setD(null); setErr('')
    supabase.rpc('admin_price_index', { p_months: 4, p_min_obs: minObs }).then(({ data, error }) => { if (error) setErr(error.message); else setD(data) })
  }, [minObs])

  const W = useMemo(() => Object.fromEntries(((d && d.weights) || []).map(w => [w.code, w])), [d])
  if (err) return <p className="muted-p">Næ ekki í vísitöluna: {err}</p>
  if (!d) return <p className="muted-p">Reikna vísitölu…</p>

  const totals = d.total || []
  const last = totals[totals.length - 1]
  const groups = (d.groups || []).filter(g => last && g.m1 === last.m1 && g.g !== 'CP01_?').sort((a, b) => (W[b.g]?.w || 0) - (W[a.g]?.w || 0))
  const months = d.months || []
  const spendMonth = months.length > 1 ? months[months.length - 2] : months[0] // síðasti HEILI mánuður
  const sp = (d.spend || []).filter(s => s.m === spendMonth && s.g !== 'CP01_?')
  const spTot = sp.reduce((a, s) => a + Number(s.kr), 0) || 1
  const wTot = Object.values(W).filter(w => w.code.length === 6).reduce((a, w) => a + Number(w.w), 0) || 1
  const spRows = Object.values(W).filter(w => w.code.length === 6).map(w => {
    const s = sp.filter(x => x.g === w.code).reduce((a, x) => a + Number(x.kr), 0)
    return { code: w.code, name: w.name, ours: 100 * s / spTot, hag: 100 * Number(w.w) / wTot }
  }).sort((a, b) => b.hag - a.hag)
  const cov = d.coverage || {}

  return (
    <div className="ai">
      <div className="ai-warn"><b>Prufa – aðeins sýnileg þér.</b> Úrtakið er lítið og niðurstöður eru ekki birtingarhæfar. Viðmið fyrir birtingu: ~200–300 heimili á mánuði, 15–20+ athuganir á vöru, 3 mánuðir af sögu.</div>

      <div className="aw-tiles">
        <div className="aw-tile"><b>{last ? pct(last.chg) : '—'}</b><small>Matarkarfan {last ? ml(last.m0) + ' → ' + ml(last.m1) : ''}</small></div>
        <div className="aw-tile"><b>{last ? num(last.products) : 0}</b><small>Vörur í samanburði (≥{minObs} athuganir hvorn mánuð)</small></div>
        <div className="aw-tile"><b>{last ? last.wcov + '%' : '—'}</b><small>Hlutfall af vægi matar sem hefur gögn</small></div>
        <div className="aw-tile"><b>{num(cov.scanners)}</b><small>Heimili/notendur í úrtaki ({months.length} mán.)</small></div>
        <div className="aw-tile"><b>{cov.food_lines ? Math.round(100 * (1 - cov.unclassified / cov.food_lines)) + '%' : '—'}</b><small>Matarlínur flokkaðar ({num(cov.food_lines)} línur)</small></div>
      </div>

      <div className="aw-range">
        {[3, 5, 10].map(k => <button key={k} className={minObs === k ? 'on' : ''} onClick={() => setMinObs(k)}>Lágmark {k} athuganir</button>)}
      </div>

      <h3 className="ai-h">Breyting milli mánaða</h3>
      <div className="aw-table-wrap"><table className="aw-table">
        <thead><tr><th>Tímabil</th><th>Breyting</th><th>Vörur</th><th>Vægi með gögn</th></tr></thead>
        <tbody>{totals.slice().reverse().map(t => <tr key={t.m1}><td>{ml(t.m0)} → {ml(t.m1)}</td><td>{pct(t.chg)}</td><td>{num(t.products)}</td><td>{t.wcov}%</td></tr>)}</tbody>
      </table></div>

      {last && <>
        <h3 className="ai-h">Undirflokkar {ml(last.m0)} → {ml(last.m1)}</h3>
        <div className="aw-table-wrap"><table className="aw-table">
          <thead><tr><th>Flokkur (COICOP)</th><th>Breyting</th><th>Vörur</th><th>Athuganir</th><th>Vægi Hagstofu</th></tr></thead>
          <tbody>{groups.map(g => <tr key={g.g}><td>{W[g.g]?.name || g.g}</td><td>{pct(g.chg)}</td><td>{num(g.products)}</td><td>{num(g.obs)}</td><td>{W[g.g] ? (100 * W[g.g].w / 1544).toLocaleString('is-IS', { maximumFractionDigits: 1 }) + '%' : ''}</td></tr>)}</tbody>
        </table></div>
      </>}

      <h3 className="ai-h">Hvað fólk kaupir: Tossalisti á móti vogum Hagstofu ({ml(spendMonth)})</h3>
      <div className="ai-cmp">
        {spRows.map(r => (
          <div key={r.code} className="ai-cmp-row">
            <span className="ai-cmp-n">{r.name}</span>
            <span className="ai-cmp-bars">
              <i className="ours" style={{ width: Math.min(100, r.ours * 3) + '%' }} />
              <i className="hag" style={{ width: Math.min(100, r.hag * 3) + '%' }} />
            </span>
            <span className="ai-cmp-v">{r.ours.toFixed(1)}% <small>/ {r.hag.toFixed(1)}%</small></span>
          </div>
        ))}
        <p className="muted-p">Dökkt = hlutfall útgjalda notenda Tossalista · ljóst = vægi í vísitölu neysluverðs (innan matar og óáfengra drykkja).</p>
      </div>

      <h3 className="ai-h">Vörur með flestar athuganir</h3>
      <div className="aw-table-wrap"><table className="aw-table">
        <thead><tr><th>Vara</th><th>Flokkur</th><th>Tímabil</th><th>Breyting</th><th>Athuganir</th></tr></thead>
        <tbody>{(d.top || []).map((t, i) => <tr key={i}><td>{t.k}</td><td>{W[t.g]?.name || t.g}</td><td>{ml(t.m0)} → {ml(t.m1)}</td><td>{pct(t.chg)}</td><td>{num(t.n)}</td></tr>)}</tbody>
      </table></div>

      <p className="muted-p aw-note">Aðferð: vara = heiti og stærð á kvittun. Miðgildi einingaverðs á vöru í hverjum mánuði; aðeins vörur með næg gögn báða mánuði. Verðhlutföll utan 0,5–2 hunsuð (mislestur). Undirflokkur = margfeldismeðaltal (eins og hagstofur). Heild vegin með vogum Hagstofu (VIS01306, des. 2025) yfir þá flokka sem hafa gögn. Allar verslanir saman, aldrei eftir keðjum. Prófunaraðgangar ekki taldir.</p>
    </div>
  )
}
