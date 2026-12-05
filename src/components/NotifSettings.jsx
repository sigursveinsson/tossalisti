import React, { useState, useEffect } from 'react'
import { store } from '../lib/store.js'
import { pushSupported, enablePush, disablePush } from '../lib/push.js'
import { useBackClose } from '../lib/backstack.js'
import { IconBell, IconBellOff, IconMoon, IconX } from '@tabler/icons-react'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const hh = (h) => String(h).padStart(2, '0') + ':00'

export default function NotifSettings({ onClose }) {
  const [s, setS] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useBackClose(true, onClose)
  useEffect(() => { store.getNotifSettings().then(v => setS(v || {})) }, [])

  const patch = async (p) => { setS(v => ({ ...v, ...p })); try { await store.setNotifSettings(p) } catch {} }

  const [testMsg, setTestMsg] = useState('')
  const reSubscribe = async () => {
    setErr(''); setTestMsg('Skrái tæki…')
    let sub
    try { sub = await enablePush() }
    catch (e) { setErr('Undirskráning mistókst: ' + (e.name || '') + ' – ' + (e.message || '')); setTestMsg(''); return }
    if (!sub || !sub.endpoint) { setErr('Áskrift skilaði engu endpoint (tækið styður ekki push).'); setTestMsg(''); return }
    try { await store.savePushSubscription(sub); await store.setNotifSettings({ push_enabled: true }) }
    catch (e) { setErr('Vistun í gagnagrunn mistókst: ' + (e.message || e)); setTestMsg(''); return }
    setS(v => ({ ...v, push_enabled: true })); setTestMsg('Tæki skráð — prófaðu áminningu núna.')
  }
  const sendTest = async () => {
    setTestMsg('')
    try {
      if (Notification.permission !== 'granted') { setTestMsg('Leyfi vantar — kveiktu á áminningum fyrst.'); return }
      const reg = await navigator.serviceWorker.ready
      await reg.showNotification('Tossalisti', { body: 'Prufa — tilkynningar virka! 🎉', icon: '/icon-192.png', badge: '/icon-192.png' })
      setTestMsg('Sendi prufu — sérðu tilkynninguna?')
    } catch (e) { setTestMsg('Tókst ekki: ' + (e.message || '')) }
  }

  const toggleMaster = async () => {
    setErr('')
    if (!s) return
    if (s.push_enabled) {
      const sub = await disablePush()
      if (sub) await store.removePushSubscription(sub.endpoint)
      await patch({ push_enabled: false })
    } else {
      if (!pushSupported()) { setErr('Tækið styður ekki tilkynningar. Settu appið á heimaskjáinn og reyndu aftur.'); return }
      setBusy(true)
      try {
        const sub = await enablePush()
        await store.savePushSubscription(sub)
        await patch({ push_enabled: true })
      } catch (e) { setErr(e.message || 'Tókst ekki að kveikja á tilkynningum') }
      finally { setBusy(false) }
    }
  }

  if (!s) return null
  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Áminningar <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        <p className="ns-intro">Áminningar eru slökktar þar til þú kveikir á þeim. Þú ræður öllu og getur slökkt hvenær sem er.</p>

        <button className={'ns-master' + (s.push_enabled ? ' on' : '')} onClick={toggleMaster} disabled={busy}>
          <span className="ns-master-lbl">{busy ? 'Augnablik…' : (s.push_enabled ? <><IconBell size={18} stroke={1.75} /> Áminningar virkar</> : <><IconBellOff size={18} stroke={1.75} /> Kveikja á áminningum</>)}</span>
          <span className={'ns-switch' + (s.push_enabled ? ' on' : '')} aria-hidden="true" />
        </button>
        {err && <p className="ns-err">{err}</p>}
        <label className="ns-row" style={{ marginTop: 10 }}>
          <span>Skilafrestur, ábyrgð og gjafakort í tölvupósti<small>Ef tilkynningar ná ekki í símann sendum við póst í staðinn</small></span>
          <input type="checkbox" checked={!!s.reminder_email} onChange={e => patch({ reminder_email: e.target.checked, ...(e.target.checked ? { reminder_email_at: new Date().toISOString() } : {}) })} />
        </label>

        {s.push_enabled && (
          <>
            <button className="ns-test" onClick={reSubscribe}>Skrá þetta tæki (laga áminningar)</button>
            <button className="ns-test" onClick={sendTest}>Senda prufu-tilkynningu</button>
            {testMsg && <p className="ns-hint" style={{ marginTop: 6 }}>{testMsg}</p>}
          </>
        )}

        {s.push_enabled && (
          <div className="ns-opts">
            <label className="ns-row">
              <span>Breytingar á sameiginlegum listum<small>„Anna bætti við mjólk“ og „Jón er að fara að versla“</small></span>
              <input type="checkbox" checked={s.list_activity !== false} onChange={e => patch({ list_activity: e.target.checked })} />
            </label>
            <label className="ns-row">
              <span>Vikulegt uppgjör<small>Stig og kláruð verk, einu sinni í viku</small></span>
              <input type="checkbox" checked={!!s.weekly_summary} onChange={e => patch({ weekly_summary: e.target.checked })} />
            </label>
            <label className="ns-row">
              <span>„Verk dagsins"<small>Dagleg áminning um verk sem bíða</small></span>
              <input type="checkbox" checked={!!s.daily_tasks} onChange={e => patch({ daily_tasks: e.target.checked })} />
            </label>
            {s.daily_tasks && (
              <label className="ns-row sub">
                <span>Tími dagsáminningar</span>
                <select value={s.daily_tasks_hour} onChange={e => patch({ daily_tasks_hour: +e.target.value })}>
                  {HOURS.map(h => <option key={h} value={h}>{hh(h)}</option>)}
                </select>
              </label>
            )}
            <div className="ns-quiet">
              <div className="ns-quiet-h"><IconMoon size={16} stroke={1.75} /> Hljóðlátur tími — ekkert sent á þessu bili</div>
              <div className="ns-quiet-row">
                <select value={s.quiet_start} onChange={e => patch({ quiet_start: +e.target.value })}>{HOURS.map(h => <option key={h} value={h}>{hh(h)}</option>)}</select>
                <span>til</span>
                <select value={s.quiet_end} onChange={e => patch({ quiet_end: +e.target.value })}>{HOURS.map(h => <option key={h} value={h}>{hh(h)}</option>)}</select>
              </div>
            </div>
            <p className="ns-hint">Til að fá áminningu um einstök verk á völdum tíma, kveiktu á bjöllunni við verkið í listanum.</p>
          </div>
        )}

        <div className="ns-offers">
          <label className="ns-row">
            <span>Nýjungar í Tossalista í tölvupósti<small>Stuttur póstur þegar eitthvað nýtt bætist við appið. Í mesta lagi einn á mánuði.</small></span>
            <input type="checkbox" checked={!!s.news_email} onChange={e => patch(e.target.checked ? { news_email: true, news_email_at: new Date().toISOString() } : { news_email: false })} />
          </label>
          <label className="ns-row">
            <span>Verðvakt í tölvupósti<small>Póstur þegar verð lækkar á vöru sem þú vaktar. Annars sérðu það bara í innhólfinu.</small></span>
            <input type="checkbox" checked={!!s.price_email} onChange={e => patch({ price_email: e.target.checked })} />
          </label>
          <label className="ns-row">
            <span>Tilboð og herferðir í tölvupósti<small>Láttu mig vita þegar nýjar herferðir byrja í Gríptu. Í mesta lagi einn póstur á viku. Netfangið þitt fer aldrei til vörumerkja.</small></span>
            <input type="checkbox" checked={!!s.offers_email} onChange={e => patch({ offers_email: e.target.checked })} />
          </label>
        </div>
      </div>
    </div>
  )
}
