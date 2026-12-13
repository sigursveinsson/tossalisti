import React, { useEffect, useState } from 'react'
import { store } from '../lib/store.js'

// Stjórnborð → „Virkni“: hvaða eiginleikar eru notaðir. Gögn: RPC admin_features(p_days) (aðeins stjórnandi).
// Prófunaraðgangar (excluded_users) og merktir gestir (landing_events.excluded) eru ekki taldir.
// Í síma: einn dálkur. Í tölvu (≥ 1024 px): þrír dálkar og breiðari gluggi.
const num = (n) => (n == null ? '—' : Number(n).toLocaleString('is-IS'))
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—')
const WD = ['sun', 'mán', 'þri', 'mið', 'fim', 'fös', 'lau']
const CH = { sms: 'SMS', messenger: 'Messenger', whatsapp: 'WhatsApp', email: 'Tölvupóstur', copy: 'Afritað', native: 'Deila (sími)' }
const ST = { done: 'Vistað', pending: 'Í bið', failed: 'Mistókst', error: 'Villa', review: 'Til yfirferðar', ignored: 'Hunsað' }

function Stat({ label, value, sub, warn }) {
  return (
    <div className={'feat-stat' + (warn ? ' warn' : '')}>
      <b>{num(value)}</b>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  )
}

function Card({ title, note, children, wide }) {
  return (
    <section className={'feat-card' + (wide ? ' wide' : '')}>
      <h3>{title}</h3>
      {note && <p className="feat-note">{note}</p>}
      {children}
    </section>
  )
}

function Chips({ obj, labels = {} }) {
  const e = Object.entries(obj || {}).sort((a, b) => b[1] - a[1])
  if (!e.length) return <p className="feat-empty">Ekkert skráð á tímabilinu.</p>
  return <div className="feat-chips">{e.map(([k, v]) => <span key={k}>{labels[k] || k} <b>{v}</b></span>)}</div>
}

// Litlar súlur fyrir eina mælingu á dag
function Spark({ series, field, label, color }) {
  const W = 300, H = 70, PB = 14
  const max = Math.max(1, ...series.map(d => d[field] || 0))
  const slot = W / Math.max(1, series.length)
  const total = series.reduce((a, d) => a + (d[field] || 0), 0)
  const step = series.length > 14 ? Math.ceil(series.length / 7) : 1
  return (
    <div className="feat-spark">
      <div className="feat-spark-h"><span>{label}</span><b>{num(total)}</b></div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <line x1="0" x2={W} y1={H - PB} y2={H - PB} stroke="var(--line)" />
        {series.map((d, i) => {
          const v = d[field] || 0, h = (v / max) * (H - PB - 6), dt = new Date(d.d + 'T00:00:00')
          return (
            <g key={d.d}>
              <title>{`${dt.getDate()}.${dt.getMonth() + 1}: ${v}`}</title>
              <rect x={i * slot + 1} y={H - PB - h} width={Math.max(1, slot - 2)} height={h} rx="2" fill={i === series.length - 1 ? 'var(--cta)' : color} />
              {i % step === 0 && <text x={i * slot + slot / 2} y={H - 2} textAnchor="middle" className="live-lbl">{series.length > 10 ? dt.getDate() + '.' : WD[dt.getDay()].slice(0, 2)}</text>}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default function AdminFeatures() {
  const [days, setDays] = useState(7)
  const [d, setD] = useState(null)
  const [err, setErr] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = () => {
    setBusy(true)
    store.adminFeatures(days).then(x => { setD(x); setErr(!x) }).catch(() => setErr(true)).finally(() => setBusy(false))
  }
  useEffect(load, [days])

  if (err) return <p className="muted-p">Næ ekki í virknitölur (ertu skráð(ur) inn sem stjórnandi?).</p>
  if (!d) return <p className="muted-p">Sæki virknitölur…</p>
  const u = d.users || {}, r = d.receipts || {}, m = d.mail || {}, iv = d.invites || {}, l = d.lists || {}, v = d.voice || {},
    rm = d.reminders || {}, w = d.wallet || {}, n = d.nudges || {}, series = d.series || []

  return (
    <div className="feat">
      <div className="feat-top">
        <div className="feat-period">
          {[7, 30, 90].map(x => <button key={x} className={days === x ? 'on' : ''} onClick={() => setDays(x)}>{x} dagar</button>)}
        </div>
        <button className="adm-refresh" onClick={load} disabled={busy}>{busy ? 'Uppfæri…' : '↻ Uppfæra'}</button>
      </div>

      <div className="feat-sparks">
        <Spark series={series} field="receipts" label="Kvittanir" color="var(--navy)" />
        <Spark series={series} field="accounts" label="Nýir aðgangar" color="#2e9e5b" />
        <Spark series={series} field="items" label="Vörur á lista" color="#1f8ac0" />
        <Spark series={series} field="invites_used" label="Boð þegin" color="#a83b66" />
      </div>

      <div className="feat-grid">
        <Card title="Notendur" note={`Síðustu ${days} daga. Virkur = vistaði kvittun eða setti vöru á lista.`}>
          <div className="feat-stats">
            <Stat label="Aðgangar" value={u.accounts} sub={`+${num(u.new_accounts)} nýir`} />
            <Stat label="Gestir" value={u.guests} sub={`+${num(u.new_guests)} nýir`} />
            <Stat label="Virkir" value={u.active} />
          </div>
        </Card>

        <Card title="Kvittanir">
          <div className="feat-stats">
            <Stat label="Vistaðar" value={r.saved} sub={`${num(r.users)} notendur`} />
            <Stat label="Opnuðu skanna" value={r.scan_opened} />
            <Stat label="Lestur mistókst" value={r.scan_failed} sub={pct(r.scan_failed, r.scan_opened) + ' af opnunum'} warn={r.scan_opened && r.scan_failed / r.scan_opened > 0.25} />
            <Stat label="Með mynd" value={r.with_photo} sub={pct(r.with_photo, r.saved)} />
            <Stat label="Skilafrestur skráður" value={r.return_set} />
            <Stat label="Vörur með ábyrgð" value={r.warranty_items} />
          </div>
          {(r.top_stores || []).length > 0 && (
            <div className="feat-bars">
              {r.top_stores.map(s => (
                <div key={s.s} className="feat-bar"><span>{s.s}</span><i><em style={{ width: Math.round(s.n / r.top_stores[0].n * 100) + '%' }} /></i><b>{s.n}</b></div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Netkvittanir" note="Kvittanir áframsendar á kvittananetfang notanda.">
          <div className="feat-stats">
            <Stat label="Netföng alls" value={m.addresses} sub={`+${num(m.new_addresses)} ný`} />
            <Stat label="Mótteknar" value={m.received} sub={`${num(m.users)} notendur`} />
            <Stat label="Vistaðar sem kaup" value={m.saved} sub={pct(m.saved, m.received)} />
          </div>
          <Chips obj={m.by_status} labels={ST} />
        </Card>

        <Card title="Boð og deiling" note="Hlekkir sem notendur bjuggu til og hvað varð um þá.">
          <div className="feat-stats">
            <Stat label="Boðshlekkir" value={iv.links} sub={`${num(iv.creators)} notendur`} />
            <Stat label="Opnaðir" value={iv.opened} sub={pct(iv.opened, iv.links)} warn={iv.links >= 5 && iv.opened / iv.links < 0.3} />
            <Stat label="Gengu í lista" value={iv.joined} sub={`${num(iv.used)} hlekkir notaðir`} />
            <Stat label="Boð í tölvupósti" value={iv.emails} />
            <Stat label="Vörur frá öðrum" value={iv.items_by_others} sub={`${num(iv.people_adding_to_others)} manns`} />
            <Stat label="Sameiginlegir listar" value={iv.shared_lists} sub={`${num(iv.household_lists)} heimili`} />
          </div>
          <Chips obj={iv.channels} labels={CH} />
        </Card>

        <Card title="Listar">
          <div className="feat-stats">
            <Stat label="Vörur á innkaupalista" value={l.items} sub={`${num(l.users)} notendur`} />
            <Stat label="Verkefni" value={l.tasks} />
            <Stat label="Óskalisti" value={l.wish_items} sub={`${num(l.wish_claims)} frátekið`} />
            <Stat label="Verðvakt" value={l.watch_items} />
          </div>
        </Card>

        <Card title="Raddskipun" note="Falin í Facebook- og Instagram-vafra síðan 11.12.">
          <div className="feat-stats">
            <Stat label="Byrjuðu" value={v.started} />
            <Stat label="Tókst" value={v.success} sub={pct(v.success, v.started)} />
            <Stat label="Hljóðnema hafnað" value={v.denied} warn={v.denied > 0} />
            <Stat label="Ábending í FB-vafra" value={v.inapp_hint} />
          </div>
        </Card>

        <Card title="Áminningar">
          <div className="feat-stats">
            <Stat label="Push á" value={rm.push_on} />
            <Stat label="Áminningar í pósti" value={rm.email_on} />
            <Stat label="Fréttapóstur" value={rm.news_on} />
          </div>
          <p className="feat-sub-h">Spurningin eftir fyrstu kvittun</p>
          <div className="feat-stats">
            <Stat label="Spurð" value={rm.asked} />
            <Stat label="Push" value={rm.said_push} sub={rm.push_unsupported ? `${rm.push_unsupported} gátu ekki` : null} />
            <Stat label="Póstur" value={rm.said_email} />
            <Stat label="Ekki núna" value={rm.said_later} warn={rm.asked >= 5 && rm.said_later / rm.asked > 0.6} />
          </div>
          <p className="feat-sub-h">Skilaboð send</p>
          <div className="feat-stats">
            <Stat label="Í innhólf" value={rm.inbox_sent} />
            <Stat label="Í síma (push)" value={rm.pushed} />
            <Stat label="Í tölvupósti" value={rm.emailed} />
          </div>
        </Card>

        <Card title="Veski og hvatar">
          <div className="feat-stats">
            <Stat label="Í veski (virkt)" value={w.total} sub={`+${num(w.new)} ný`} />
            <Stat label="Innsýn eftir kvittun" value={n.insights} />
            <Stat label="Ábendingar sýndar" value={n.tip_shown} sub={`${num(n.tip_clicked)} smellir`} />
            <Stat label="Kostaðir smellir" value={n.spon_clicks} />
          </div>
        </Card>
      </div>
    </div>
  )
}
