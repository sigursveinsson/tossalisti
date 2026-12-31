import React, { useEffect, useState } from 'react'
import GenericImagesAdmin from './GenericImagesAdmin.jsx'
import { store } from '../lib/store.js'
import { useBackClose } from '../lib/backstack.js'
import RewardsAdmin from './RewardsAdmin.jsx'
import AdminLive from './AdminLive.jsx'
import AdminWeekly from './AdminWeekly.jsx'
import AdminIndex from './AdminIndex.jsx'
import AdminProducts from './AdminProducts.jsx'
import AdminFeatures from './AdminFeatures.jsx'
import ScanReview from './ScanReview.jsx'
import BrandDashboard from './BrandDashboard.jsx'
import { IconCamera, IconChartBar, IconGift, IconTrendingUp, IconX } from '@tabler/icons-react'

const kr = (n) => (n == null ? '—' : Math.round(Number(n)).toLocaleString('is-IS') + ' kr')
const num = (n) => (n == null ? '—' : Number(n).toLocaleString('is-IS'))

const isToday = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString()
const fmtDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('is-IS', { day: 'numeric', month: 'short' }) + ' ' +
    d.toLocaleTimeString('is-IS', { hour: '2-digit', minute: '2-digit' })
}
const sinceText = (iso) => {
  if (!iso) return 'aldrei'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'rétt í þessu'
  if (mins < 60) return 'fyrir ' + mins + ' mín'
  const h = Math.round(mins / 60)
  if (h < 24) return 'fyrir ' + h + ' klst'
  return 'fyrir ' + Math.round(h / 24) + ' d'
}
// Stutt virkni-samantekt fyrir notanda
const activitySummary = (u) => {
  const parts = []
  if (u.lists_owned > 0) parts.push(u.lists_owned + ' lista' + (u.lists_owned === 1 ? '' : ''))
  if (u.items > 0) parts.push(u.items + ' vörur/verk')
  if (u.completions > 0) parts.push(u.completions + ' verk')
  if (u.purchases > 0) parts.push(u.purchases + ' kvitt.')
  if (u.scans > 0) parts.push(u.scans + ' skannanir')
  if (u.kids > 0) parts.push(u.kids + ' börn')
  if (u.wallet > 0) parts.push(u.wallet + ' í Veski')
  if (u.memberships > u.lists_owned) parts.push('gekk í ' + (u.memberships - u.lists_owned) + ' deilda')
  return parts.length ? parts.join(' · ') : 'skráði sig, engin virkni enn'
}
// Uppruna-merki: hvaðan notandinn kom inn í kerfið
const SRC = {
  tossalisti: { letter: 'T', label: 'Tossalisti (boð frá notanda)', color: '#15315e' },
  facebook: { letter: 'F', label: 'Facebook', color: '#1877F2' },
  instagram: { letter: 'I', label: 'Instagram', color: '#E1306C' },
  google: { letter: 'G', label: 'Google', color: '#4285F4' },
  other: { letter: '↗', label: 'Annað', color: '#6b7a93' },
  direct: { letter: 'B', label: 'Beint', color: '#9aa6ba' },
}
const SRC_LABEL = { facebook: 'Facebook', instagram: 'Instagram', google: 'Google', tossalisti: 'Boð frá notanda', direct: 'Beint', beint: 'Beint', other: 'Annað' }
const srcBadge = (u) => {
  const s = SRC[u.source] || SRC.direct
  return { ...s, title: s.label + (u.utm_campaign ? ' · ' + u.utm_campaign : '') }
}

export default function AdminView({ onClose, adsEnabled, onToggleAds, bannerEnabled, onToggleBanner, onGenericChanged }) {
  const [stats, setStats] = useState(null)
  const [activity, setActivity] = useState(null)
  const [userFilter, setUserFilter] = useState('reg') // reg | guest
  const [pv, setPv] = useState(null)
  const [funnel, setFunnel] = useState(null)
  const [landing, setLanding] = useState(null)
  const [err, setErr] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showRewards, setShowRewards] = useState(false)
  const [showBrand, setShowBrand] = useState(false)
  const [showGeneric, setShowGeneric] = useState(false)
  const [tab, setTab] = useState('live') // live | stats | brands
  const [scan, setScan] = useState(null) // mæling á kvittanaskönnun (scan_stats)
  const [scanDays, setScanDays] = useState(7)
  useEffect(() => { store.scanStats(scanDays).then(setScan).catch(() => setScan(null)) }, [scanDays])
  useBackClose(true, onClose)

  const [refreshedAt, setRefreshedAt] = useState(null)
  const load = () => {
    setLoading(true); setErr(false)
    // Allt sótt samtímis; „Uppfært kl.“ sýnir hvenær síðast tókst (áður engin sýnileg svörun við smelli)
    Promise.allSettled([
      store.adminStats().then(setStats).catch(() => setErr(true)),
      store.adminActivity().then(setActivity).catch(() => {}),
      store.adminPageviews().then(setPv).catch(() => {}),
      store.adminFunnel(7).then(setFunnel).catch(() => {}),
      store.adminLanding(7).then(setLanding).catch(() => {}),
    ]).then(() => { setLoading(false); setRefreshedAt(new Date()) })
  }
  useEffect(load, [])
  // Uppfærist sjálft á mínútu fresti meðan stjórnborðið er opið og sýnilegt
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 60000)
    return () => clearInterval(t)
  }, [])
  const refreshBtn = (
    <button className="adm-refresh" onClick={load} disabled={loading}>
      {loading ? 'Uppfæri…' : '↻ Uppfæra'}
      {refreshedAt && <span className="adm-refreshed"> · uppfært kl. {refreshedAt.toLocaleTimeString('is-IS', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>}
    </button>
  )

  const metric = (label, value, sub) => (
    <div className="adm-card">
      <div className="adm-val">{value}</div>
      <div className="adm-label">{label}</div>
      {sub && <div className="adm-sub">{sub}</div>}
    </div>
  )

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal adm-modal" onClick={e => e.stopPropagation()}>
        <h2><span className="h2-ico"><IconChartBar size={20} stroke={1.75} /></span>Stjórnborð <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>

        <div className="adm-tabs">
          <button className={tab === 'live' ? 'on' : ''} onClick={() => setTab('live')}>Í beinni</button>
          <button className={tab === 'weeks' ? 'on' : ''} onClick={() => setTab('weeks')}>Vikur</button>
          <button className={tab === 'products' ? 'on' : ''} onClick={() => setTab('products')}>Vörur</button>
          <button className={tab === 'index' ? 'on' : ''} onClick={() => setTab('index')}>Vísitala</button>
          <button className={tab === 'feat' ? 'on' : ''} onClick={() => setTab('feat')}>Virkni</button>
          <button className={tab === 'stats' ? 'on' : ''} onClick={() => setTab('stats')}>Tölfræði</button>
          <button className={tab === 'review' ? 'on' : ''} onClick={() => setTab('review')}>Yfirferð</button>
          <button className={tab === 'brands' ? 'on' : ''} onClick={() => setTab('brands')}>Vörumerki</button>
        </div>

        {tab === 'live' && <AdminLive />}
        {tab === 'weeks' && <AdminWeekly />}
        {tab === 'products' && <AdminProducts />}
        {tab === 'index' && <AdminIndex />}
        {tab === 'feat' && <AdminFeatures />}
        {tab === 'review' && <ScanReview />}

        {tab === 'brands' && (
          <>
            <a className="adm-rewards-btn" href="/vorumyndir"><IconCamera size={18} stroke={1.75} /> Skanna vörur og myndir (tól)</a>
            <button className="adm-rewards-btn" onClick={() => setShowGeneric(true)}><IconCamera size={18} stroke={1.75} /> Gátlisti: myndir algengra vara</button>
            <button className="adm-rewards-btn" onClick={() => setShowRewards(true)}><IconGift size={18} stroke={1.75} /> Verðlaunakerfi (vörur, verðlaun, tilboð)</button>
            <button className="adm-rewards-btn adm-brand-btn" onClick={() => setShowBrand(true)}><IconTrendingUp size={18} stroke={1.75} /> Vörumerkja-mælaborð, herferðir og aðgangur</button>
            <p className="muted-p">Aðgangur heildsala (netföng) er skráður neðst í vörumerkja-mælaborðinu.</p>
          </>
        )}

        {tab === 'stats' && onToggleAds && (
          <div className="adm-ads">
            <div className="adm-ads-txt">
              <b>Kostaðar vörur</b>
              <small>Kostaðar vörutillögur við innslátt og í raddstýringu (t.d. bleyjur → Libero), „Kostað“-merki og „Kostað“-hilla. {adsEnabled ? 'Sýnilegt notendum núna.' : 'Falið.'}</small>
            </div>
            <button className={'adm-ads-switch' + (adsEnabled ? ' on' : '')} onClick={onToggleAds} aria-label="Kveikja/slökkva á kostuðum vörum" />
          </div>
        )}
        {tab === 'stats' && onToggleBanner && (
          <div className="adm-ads">
            <div className="adm-ads-txt">
              <b>Auglýsingaborði</b>
              <small>Borðinn á heimaskjá og listum (sýnidæmi, engir greiðandi auglýsendur enn). {bannerEnabled ? 'Sýnilegur notendum núna.' : 'Falinn — kveiktu fyrir kynningu.'}</small>
            </div>
            <button className={'adm-ads-switch' + (bannerEnabled ? ' on' : '')} onClick={onToggleBanner} aria-label="Kveikja/slökkva á auglýsingaborða" />
          </div>
        )}

        {tab === 'stats' && loading && <p className="muted-p">Sæki tölfræði…</p>}
        {tab === 'stats' && err && <p className="muted-p">Næ ekki í tölfræði (ertu skráð(ur) inn sem stjórnandi?).</p>}

        {tab === 'stats' && (
          <>
            <div className="adm-head adm-head-row">Kvittanaskönnun
              <span className="adm-seg">{[1, 7, 30].map(d => <button key={d} className={scanDays === d ? 'on' : ''} onClick={() => setScanDays(d)}>{d === 1 ? '24 klst' : d + ' dagar'}</button>)}</span>
            </div>
            {!scan && <p className="muted-p">Engar mælingar enn — hver skönnun í appinu skráist hér frá og með næstu útgáfu.</p>}
            {scan && scan.total === 0 && <p className="muted-p">Engin skönnun á tímabilinu.</p>}
            {scan && scan.total > 0 && (() => {
              const rate = Math.round(scan.ok / scan.total * 100)
              const bo = scan.by_outcome || {}
              const OUT = { empty: 'Lásust ekki', network: 'Náðist ekki í netþjón', decode: 'Myndin opnaðist ekki', crash: 'Hrun í síma' }
              return (
                <>
                  <div className="adm-grid">
                    {metric('Tilraunir', num(scan.total))}
                    {metric('Tókust', rate + '%', rate < 85 ? 'undir 85% — skoða' : null)}
                    {metric('Meðaltími', scan.avg_ms_ok ? (scan.avg_ms_ok / 1000).toFixed(1) + ' s' : '—', 'þegar tekst')}
                    {metric('Notendur með villu', num(scan.users_failing))}
                  </div>
                  <div className={'adm-scanbar' + (rate < 85 ? ' bad' : '')}><div style={{ width: rate + '%' }} /></div>
                  {Object.keys(bo).filter(k => k !== 'ok').length > 0 && (
                    <div className="adm-src-rows">
                      {Object.entries(bo).filter(([k]) => k !== 'ok').sort((a, b) => b[1] - a[1]).map(([k, n]) => <div className="adm-src-row" key={k}><span>{OUT[k] || k}</span><b>{num(n)}</b></div>)}
                    </div>
                  )}
                  {scan.by_device && scan.by_device.length > 1 && (
                    <div className="adm-src-rows">
                      {scan.by_device.map(d => <div className="adm-src-row" key={d.device}><span>{d.device}</span><b>{Math.round(d.ok / d.total * 100)}% af {num(d.total)}</b></div>)}
                    </div>
                  )}
                  {scan.recent_failures && scan.recent_failures.length > 0 && (
                    <details className="adm-fail">
                      <summary>Síðustu villur ({scan.recent_failures.length})</summary>
                      {scan.recent_failures.map((f, i) => (
                        <div className="adm-fail-row" key={i}>
                          <b>{OUT[f.outcome] || f.outcome}</b> · {f.stage || '—'} · {f.ms ? Math.round(f.ms / 1000) + ' s' : ''} · {f.kb ? f.kb + ' KB' : ''} {f.type || ''} · {f.decoded ? 'minnkuð' : 'ekki minnkuð'} · {f.mem ? f.mem + ' GB' : 'minni óþekkt'}
                          <small>{f.email || ''} · {new Date(f.at).toLocaleString('is-IS')} · {f.ua}{f.error ? ' · ' + f.error : ''}</small>
                        </div>
                      ))}
                    </details>
                  )}
                </>
              )
            })()}
          </>
        )}

        {tab === 'stats' && pv && (
          <>
            <div className="adm-head">Umferð á tossalisti.is</div>
            <div className="adm-grid">
              {metric('Gestir í dag', num(pv.visitors_24h), num(pv.views_24h) + ' síðuflettingar')}
              {metric('Gestir 7 daga', num(pv.visitors_7d), num(pv.views_7d) + ' síðuflettingar')}
              {metric('Nýskráningar 7d', num(pv.signups_7d), pv.visitors_7d > 0 ? Math.round((pv.signups_7d || 0) / pv.visitors_7d * 100) + '% af gestum' : null)}
              {metric('Prufuaðgangar 7d', num(pv.guests_7d), 'án skráningar')}
            </div>
            {landing && landing.viewed > 0 && (() => {
              const rows = [
                ['Sáu upphafssíðuna', landing.viewed],
                ['Skrunuðu niður', landing.scrolled],
                ['Ýttu á „Prófa strax“', landing.clicked_guest, landing.guest_err ? landing.guest_err + ' villur' : null],
                ['Smelltu í netfangsreit', landing.focused_email],
                ['Ýttu á „Stofna aðgang“', landing.clicked_signup],
                ['Fóru á innskráningu', landing.clicked_signin],
              ]
              const top = Math.max(1, landing.viewed)
              return (
                <div className="adm-chart">
                  <div className="adm-chart-h">Upphafssíðan · 7 dagar{landing.median_sec != null ? ' · miðgildi ' + landing.median_sec + ' sek. á síðu' : ''}</div>
                  {rows.map(([label, n, sub], i) => (
                    <div className="adm-funnel-row" key={i}>
                      <span className="adm-funnel-l">{label}{sub ? <small> {sub}</small> : null}</span>
                      <span className="adm-funnel-bar"><i style={{ width: Math.max(2, Math.round((n || 0) / top * 100)) + '%' }} /></span>
                      <b className="adm-funnel-n">{num(n || 0)}</b>
                    </div>
                  ))}
                  {landing.left_under_5s > 0 && <div className="adm-sub" style={{ marginTop: 6 }}>{landing.left_under_5s} fóru innan 5 sekúndna án þess að ýta á neitt</div>}
                  {(landing.esc_android + landing.esc_ios) > 0 && (
                    <div className="adm-sub" style={{ marginTop: 8 }}>
                      <b>Út úr Facebook-vafra</b>: Android {landing.esc_android || 0} · iPhone {landing.esc_ios || 0} → komust í Chrome/Safari {landing.escaped || 0} · ýttu á hnapp {landing.esc_click || 0} · héldu áfram þar {landing.esc_stay || 0}{landing.esc_fail ? ` · Chrome vantaði ${landing.esc_fail}` : ''}
                    </div>
                  )}
                  {landing.qs_shown > 0 && (
                    <div className="adm-sub" style={{ marginTop: 8 }}>
                      <b>„Hvað vantar?“</b> ({landing.qs_shown} sáu): skrifuðu/dæmi {landing.qs_text || 0} · töluðu {landing.qs_voice || 0} · slepptu {landing.qs_skip || 0}
                    </div>
                  )}
                  {landing.app_view > 0 && (
                    <div className="adm-sub" style={{ marginTop: 8 }}>
                      <b>Velkomuskjár</b> ({landing.app_view} beint inn): Skanna {landing.welcome_scan || 0} · Dæmi {landing.welcome_demo || 0} · Listi {landing.welcome_list || 0} · Rödd {landing.welcome_voice || 0} · Skoða fyrst {landing.welcome_skip || 0}
                    </div>
                  )}
                </div>
              )
            })()}
            {landing && landing.lp_view > 0 && (() => {
              // Lendingarsíðan /kvittun (auglýsingaumferðin): var ekki í tölfræðinni fyrir 1.12.
              const rows = [
                ['Sáu lendingarsíðuna', landing.lp_view],
                ['Skönnuðu prufukvittun', landing.lp_scan],
                ['Vildu skanna eigin kvittun', landing.lp_try, landing.lp_cam_fail ? 'myndavél brást hjá ' + landing.lp_cam_fail : null],
                ['Tóku mynd af eigin kvittun', landing.lp_photo],
                ['Báðu um áminningu', landing.lp_remind],
                ['Opnuðu skráningu', landing.lp_open_signup],
              ]
              const top = Math.max(1, landing.lp_view)
              return (
                <div className="adm-chart">
                  <div className="adm-chart-h">Lendingarsíðan /kvittun · 7 dagar</div>
                  {rows.map(([label, n, sub], i) => (
                    <div className="adm-funnel-row" key={i}>
                      <span className="adm-funnel-l">{label}{sub ? <small> {sub}</small> : null}</span>
                      <span className="adm-funnel-bar"><i style={{ width: Math.max(2, Math.round((n || 0) / top * 100)) + '%' }} /></span>
                      <b className="adm-funnel-n">{num(n || 0)}</b>
                    </div>
                  ))}
                  {(landing.lp_esc > 0 || landing.lp_escaped > 0) && <div className="adm-sub" style={{ marginTop: 6 }}><b>Út úr Facebook-vafra eftir að myndavél brást</b>: ýttu á hnapp {landing.lp_esc || 0} · komust í Chrome/Safari {landing.lp_escaped || 0}</div>}
                </div>
              )
            })()}
            {funnel && (() => {
              const steps = [
                ['Gestir á síðuna', funnel.visitors],
                ['Byrjuðu (prufa eða skráning)', funnel.started],
                ...(funnel.signups != null ? [['Stofnuðu aðgang (allar leiðir)', funnel.signups]] : []),
                ['Settu vöru á lista', funnel.added_item],
                ['Skoðuðu dæmakvittun', funnel.demo],
                ['Skönnuðu eigin kvittun', funnel.scanned],
                ['Gestir sem vistuðu aðgang', funnel.guest_saved, funnel.guests ? 'af ' + funnel.guests + ' gestum' : null],
              ]
              const top = Math.max(1, funnel.visitors || 0)
              return (
                <div className="adm-chart">
                  <div className="adm-chart-h">Hvar fólk dettur út · nýir síðustu 7 daga</div>
                  {steps.map(([label, n, sub], i) => (
                    <div className="adm-funnel-row" key={i}>
                      <span className="adm-funnel-l">{label}{sub ? <small> {sub}</small> : null}</span>
                      <span className="adm-funnel-bar"><i style={{ width: Math.max(2, Math.round((n || 0) / top * 100)) + '%' }} /></span>
                      <b className="adm-funnel-n">{num(n || 0)}</b>
                    </div>
                  ))}
                  {funnel.cohorts && Object.keys(funnel.cohorts).length > 0 && (
                    <table className="adm-cohort">
                      <thead><tr><th></th><th>Byrjuðu</th><th>1+ vara</th><th>3+ vörur</th><th>Dæmi</th><th>Kvittun</th><th>Vistuðu</th></tr></thead>
                      <tbody>
                        {[['auto', 'Beint inn (FB/IG)'], ['landing', 'Ýttu á „Prófa“'], ['registered', 'Skráðu sig']].filter(([k]) => funnel.cohorts[k]).map(([k, label]) => {
                          const c = funnel.cohorts[k]
                          const pc = (v) => c.n ? Math.round(v / c.n * 100) + '%' : '—'
                          return (
                            <tr key={k}><td>{label}</td><td>{c.n}</td><td>{c.added_item} <small>{pc(c.added_item)}</small></td><td>{c.items3}</td><td>{c.demo}</td><td>{c.scanned}</td><td>{k === 'registered' ? '—' : c.saved}</td></tr>
                          )
                        })}
                      </tbody>
                    </table>
                  )}
                  {funnel.app_median_sec != null && <div className="adm-sub" style={{ marginTop: 6 }}>Gestir eru að miðgildi {funnel.app_median_sec} sek. inni í appinu</div>}
                </div>
              )
            })()}
            {pv.by_day && pv.by_day.length > 0 && (() => {
              const mx = Math.max(1, ...pv.by_day.map(d => d.visitors || 0))
              return (
                <div className="adm-chart">
                  <div className="adm-chart-h">Gestir á dag · 14 dagar <span className="adm-legend"><i className="lg-v" /> gestir <i className="lg-s" /> skráðir <i className="lg-g" /> prufa</span></div>
                  <div className="adm-bars">
                    {pv.by_day.map(d => {
                      const dt = new Date(d.day)
                      return (
                        <div className="adm-bar-col" key={d.day} title={dt.toLocaleDateString('is-IS', { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + d.visitors + ' gestir, ' + d.signups + ' skráðir, ' + d.guests + ' prufa'}>
                          <span className="adm-bar-n">{d.visitors || ''}</span>
                          <div className="adm-bar" style={{ height: Math.round((d.visitors || 0) / mx * 90) + 'px' }} />
                          <div className="adm-bar-dots">{d.signups > 0 && <i className="lg-s" title={d.signups + ' skráðir'} />}{d.guests > 0 && <i className="lg-g" title={d.guests + ' prufa'} />}</div>
                          <span className="adm-bar-l">{dt.getDate()}.</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
            {pv.by_hour && pv.by_hour.length > 0 && (() => {
              const mx = Math.max(1, ...pv.by_hour.map(h => h.n || 0))
              return (
                <div className="adm-chart">
                  <div className="adm-chart-h">Hvenær dags · síðustu 7 dagar (gestir)</div>
                  <div className="adm-bars adm-bars-h">
                    {pv.by_hour.map(h => (
                      <div className="adm-bar-col" key={h.h} title={'kl. ' + h.h + ':00–' + h.h + ':59 — ' + h.n + ' gestir'}>
                        <div className="adm-bar" style={{ height: Math.round((h.n || 0) / mx * 60) + 'px' }} />
                        <span className="adm-bar-l">{h.h % 3 === 0 ? h.h : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()}
            {pv.by_source && pv.by_source.length > 0 && (
              <div className="adm-src-rows">
                <div className="adm-chart-h">Hvaðan gestir komu · 7 dagar</div>
                {pv.by_source.map(r => (
                  <div className="adm-src-row" key={r.source}><span>{SRC_LABEL[r.source] || r.source}</span><b>{num(r.n)}</b></div>
                ))}
              </div>
            )}
            {pv.recent && pv.recent.length > 0 && (
              <details className="adm-recent">
                <summary>Nýjustu heimsóknir ({pv.recent.length})</summary>
                {pv.recent.map((r, i) => {
                  const ref = r.ref ? r.ref.replace(/^https?:\/\/(www\.|m\.|l\.)?/, '').replace(/\/.*$/, '') : ''
                  const fromAd = r.campaign && /^\d{8,}$/.test(r.campaign)
                  return (
                    <div className="adm-recent-row" key={i}>
                      <span className="adm-recent-t">{fmtDate(r.at)}</span>
                      <span className="adm-recent-s">{fromAd ? 'Meta-auglýsing' : (SRC_LABEL[r.source] || r.source)}{r.campaign && !fromAd ? ' · ' + r.campaign : (ref && !fromAd ? ' · ' + ref : '')}</span>
                      <span className="adm-recent-p">{r.path && r.path !== '/' ? r.path : ''}</span>
                    </div>
                  )
                })}
              </details>
            )}
          </>
        )}

        {tab === 'stats' && stats && (
          <>
            <div className="adm-grid">
              {metric('Skráðir notendur', num(stats.registered_total ?? stats.users_total), stats.reg_new_7d != null ? '+' + num(stats.reg_new_7d) + ' síðustu 7 daga' : undefined)}
              {metric('Opnuðu appið í dag', num(stats.reg_opened_today ?? stats.users_active_today), 'skráðir notendur')}
              {metric('Komu aftur (7 d)', num(stats.reg_returning_7d ?? 0), (stats.reg_opened_7d != null ? num(stats.reg_opened_7d) + ' opnuðu 7 d · ' : '') + '2+ dagar')}
              {metric('Gestir án virkni (7 d)', num(stats.guests_idle_7d ?? 0), 'faldir í listanum')}
            </div>
            <div className="adm-head">Notkun</div>
            <div className="adm-grid">
              {metric('Listar', num(stats.lists_total))}
              {metric('Vörur á listum', num(stats.items_total), '+' + num(stats.items_today) + ' í dag')}
              {metric('Vörur í banka', num(stats.catalog_total), '+' + num(stats.catalog_today) + ' í dag')}
            </div>
            <div className="adm-head">Kvittanir & útgjöld</div>
            <div className="adm-grid">
              {metric('Kvittanir', num(stats.receipts_total), '+' + num(stats.receipts_today) + ' í dag')}
              {stats.scans_total != null && metric('Skannanir', num(stats.scans_total), '+' + num(stats.scans_today) + ' í dag')}
              {metric('Útgjöld (mánuður)', kr(stats.spend_month))}
              {metric('Útgjöld alls', kr(stats.spend_total))}
            </div>
            {refreshBtn}
          </>
        )}

        {tab === 'stats' && activity && activity.length > 0 && (
          <>
            <div className="adm-head adm-head-row">Notendur
              <span className="adm-filter">
                <button className={userFilter === 'reg' ? 'on' : ''} onClick={() => setUserFilter('reg')}>Skráðir ({activity.filter(u => !u.is_anonymous).length})</button>
                <button className={userFilter === 'guest' ? 'on' : ''} onClick={() => setUserFilter('guest')}>Gestir með virkni ({activity.filter(u => u.is_anonymous).length})</button>
              </span>
            </div>
            <div className="adm-users">
              {activity.filter(u => userFilter === 'guest' ? u.is_anonymous : !u.is_anonymous).map((u, i) => (
                <div className={'adm-user' + (isToday(u.created_at) ? ' new' : '')} key={(u.email || 'gestur') + i}>
                  <span className="adm-user-ava">{(u.name || u.email || 'Gestur').slice(0, 2).toUpperCase()}</span>
                  <div className="adm-user-main">
                    <div className="adm-user-top">
                      {(() => { const b = srcBadge(u); return <span className="adm-user-src" style={{ background: b.color }} title={b.title}>{b.letter}</span> })()}
                      <span className="adm-user-name">{u.name || (u.email ? u.email.split("@")[0] : "gestur")}</span>
                      {isToday(u.created_at) && <span className="adm-user-new">NÝR</span>}
                      {u.opened_today && !isToday(u.created_at) && <span className="adm-user-new back">Í DAG</span>}
                      {u.active_days > 1 && <span className="adm-user-days" title="Dagar sem notandinn opnaði appið eða gerði eitthvað">{u.active_days} dagar</span>}
                    </div>
                    <div className="adm-user-email">{u.email || 'Gestur — prufa án skráningar'}</div>
                    <div className="adm-user-act">{activitySummary(u)}</div>
                  </div>
                  <div className="adm-user-time">
                    <div title={'Skráði sig ' + fmtDate(u.created_at)}>{fmtDate(u.created_at)}</div>
                    <div className="adm-user-seen">virkur {sinceText(u.last_activity)}</div>
                  </div>
                </div>
              ))}
            </div>
            {refreshBtn}
          </>
        )}
      </div>
      {showRewards && <RewardsAdmin onClose={() => setShowRewards(false)} />}
      {showBrand && <BrandDashboard onClose={() => setShowBrand(false)} />}
      {showGeneric && <GenericImagesAdmin onClose={() => setShowGeneric(false)} onChanged={onGenericChanged} />}
    </div>
  )
}
