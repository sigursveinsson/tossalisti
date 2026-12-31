import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'

// Stjórnborð → „Vikur“ (24.12.2026): þróun viku fyrir viku. Gögn: RPC admin_weekly() (aðeins stjórnandi).
// Virkur (frá 30.12.2026) = SKRÁÐUR notandi sem opnaði appið (user_days) eða gerði eitthvað (kvittun, vara á lista).
// Nafnlausir gestir og prófunaraðgangar ekki taldir. Áður: aðeins aðgerðir, gestir með. Sjá skilgreiningar í TOSSALISTI-STADA.md.
// Kjarnanotandi = virkur í ≥3 af síðustu 4 vikum. Vikur byrja á mánudegi; yfirstandandi vika er ekki búin.
const num = (n) => (n == null ? '—' : Number(n).toLocaleString('is-IS'))
const mkr = (n) => (Number(n) || 0) >= 1e6 ? (Number(n) / 1e6).toLocaleString('is-IS', { maximumFractionDigits: 1 }) + ' m' : Math.round((Number(n) || 0) / 1000).toLocaleString('is-IS') + ' þ'
const wlabel = (w) => { const d = new Date(w + 'T00:00:00'); return d.getDate() + '.' + (d.getMonth() + 1) + '.' }

const COLS = [
  ['signups', 'Nýskráðir'],
  ['registered_total', 'Skráðir alls'],
  ['wau', 'Virkir'],
  ['core', 'Kjarni'],
  ['scanners', 'Skönnuðu'],
  ['new_scanners', 'Fyrsta skönnun'],
  ['receipts', 'Kvittanir'],
  ['lines', 'Vörulínur'],
  ['kr', 'Upphæð', mkr],
  ['list_items', 'Á lista'],
  ['list_users', 'Nota lista'],
  ['guests', 'Gestir'],
]

function Bars({ weeks, k, label, color }) {
  const max = Math.max(1, ...weeks.map(w => Number(w[k]) || 0))
  return (
    <div className="aw-chart">
      <div className="aw-chart-h">{label}</div>
      <div className="aw-bars">
        {weeks.map((w, i) => (
          <div key={w.w} className="aw-bar-col" title={wlabel(w.w) + ': ' + num(w[k])}>
            <span className="aw-bar-n">{num(w[k])}</span>
            <div className={'aw-bar' + (i === weeks.length - 1 ? ' cur' : '')} style={{ height: Math.max(2, Math.round(100 * (Number(w[k]) || 0) / max)) + '%', background: color }} />
            <span className="aw-bar-l">{wlabel(w.w)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminWeekly() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [n, setN] = useState(12)
  useEffect(() => {
    setErr('')
    supabase.rpc('admin_weekly', { p_weeks: n }).then(({ data, error }) => { if (error) setErr(error.message); else setD(data) })
  }, [n])
  if (err) return <p className="muted-p">Næ ekki í vikutölur: {err}</p>
  if (!d) return <p className="muted-p">Sæki vikutölur…</p>
  const weeks = d.weeks || []
  const t = d.totals || {}
  const cur = weeks[weeks.length - 1] || {}, prev = weeks[weeks.length - 2] || {}
  const delta = (k) => { const x = (Number(cur[k]) || 0) - (Number(prev[k]) || 0); return x === 0 ? '' : (x > 0 ? '+' : '') + x }
  return (
    <div className="aw">
      <div className="aw-tiles">
        <div className="aw-tile"><b>{num(t.registered)}</b><small>Skráðir notendur</small></div>
        <div className="aw-tile"><b>{num(cur.wau)}</b><small>Virkir þessa viku <i>{delta('wau')}</i></small></div>
        <div className="aw-tile"><b>{num(cur.core)}</b><small>Kjarnanotendur (3 af 4 vikum)</small></div>
        <div className="aw-tile"><b>{num(t.mau)}</b><small>Virkir síðustu 30 daga</small></div>
        <div className="aw-tile"><b>{num(t.scanners_30d)}</b><small>Skönnuðu síðustu 30 daga</small></div>
        <div className="aw-tile"><b>{num(t.receipts)}</b><small>Kvittanir alls · {num(t.scanners_ever)} hafa skannað</small></div>
      </div>

      <div className="aw-range">
        {[8, 12, 26].map(k => <button key={k} className={n === k ? 'on' : ''} onClick={() => setN(k)}>{k} vikur</button>)}
      </div>

      <div className="aw-charts">
        <Bars weeks={weeks} k="wau" label="Virkir notendur á viku" color="#15315e" />
        <Bars weeks={weeks} k="core" label="Kjarnanotendur" color="#14a37a" />
        <Bars weeks={weeks} k="signups" label="Nýskráðir" color="#f5a623" />
        <Bars weeks={weeks} k="receipts" label="Kvittanir" color="#1f8ac0" />
      </div>

      <div className="aw-table-wrap">
        <table className="aw-table">
          <thead><tr><th>Vika frá</th>{COLS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
          <tbody>
            {weeks.slice().reverse().map((w, i) => (
              <tr key={w.w} className={i === 0 ? 'cur' : ''}>
                <td>{wlabel(w.w)}{i === 0 ? ' (í gangi)' : ''}</td>
                {COLS.map(([k, , f]) => <td key={k}>{f ? f(w[k]) : num(w[k])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted-p aw-note">Virkur = skannaði eða áframsendi kvittun, skráði útgjöld eða bætti vöru á lista. Kjarni = virkur í a.m.k. 3 af síðustu 4 vikum. Prófunaraðgangar ekki taldir. Vikur byrja á mánudegi og yfirstandandi vika er ekki búin. „Á lista“ vanmetur aðeins, því hakaðar vörur hreinsast daginn eftir.</p>
    </div>
  )
}
