import React, { useState, useEffect } from 'react'
import { IconX, IconBell, IconSettings, IconTrendingDown, IconMailForward } from '@tabler/icons-react'
import { supabase } from '../lib/supabaseClient.js'
import { useBackClose } from '../lib/backstack.js'
import { store } from '../lib/store.js'
import { landingEvent } from '../lib/landing.js'

// Innhólf: skilaboð frá Tossalista inni í appinu (nýjungar til allra, Verðvakt til eins notanda).
// Kemur í stað tölvupósts fyrir kynningar: enginn sprettigluggi, aðeins umslag með punkti á Heim.
function when(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'rétt í þessu'
  if (mins < 60) return 'fyrir ' + mins + ' mín'
  const h = Math.round(mins / 60)
  if (h < 24) return 'fyrir ' + h + ' klst'
  const d = Math.round(h / 24)
  if (d === 1) return 'í gær'
  if (d < 14) return 'fyrir ' + d + ' d'
  const dt = new Date(iso)
  return dt.getDate() + '.' + (dt.getMonth() + 1) + '.'
}

export default function Inbox({ msgs = [], seen, isAdmin, hasEmail, onSettings, onClose, onOpenList, onOpenReceipts, onInstallGuide, onChanged }) {
  useBackClose(true, onClose)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [offer, setOffer] = useState(true) // stjórnandi: hnappur í skilaboðunum sem skráir á póstlistann
  // Tölvupóstur er alltaf val notandans: einn smellur hér, eða hökin undir Áminningum
  const [ns, setNs] = useState(null)
  useEffect(() => { if (hasEmail) store.getNotifSettings().then(v => setNs(v || {})).catch(() => setNs({})) }, [hasEmail])
  const optIn = async (p, ev) => {
    setNs(v => ({ ...(v || {}), ...p }))
    landingEvent(ev, { once: false })
    try { await store.setNotifSettings(p) } catch (e) {}
  }
  const isNew = (m) => !seen || new Date(m.created_at).getTime() > new Date(seen).getTime()
  // Skilaboð til stjórnanda (user_messages → notify-admin sendir í tölvupósti, svar fer á netfang notandans)
  const [fb, setFb] = useState('')
  const [fbState, setFbState] = useState(null) // null | 'busy' | 'sent' | villutexti
  const sendFb = async () => {
    const t = fb.trim()
    if (t.length < 2 || fbState === 'busy') return
    setFbState('busy')
    const { error } = await supabase.rpc('send_user_message', { p_body: t })
    if (error) { setFbState(error.message || 'Tókst ekki að senda. Reyndu aftur.'); return }
    setFb(''); setFbState('sent'); landingEvent('user_message_sent', { once: false })
  }

  const send = async () => {
    if (!title.trim() || busy) return
    if (!window.confirm('Senda þessa tilkynningu til ALLRA notenda?')) return
    setBusy(true); setErr('')
    const { error } = await supabase.from('inbox_messages').insert({ kind: 'news', title: title.trim().slice(0, 120), body: body.trim().slice(0, 600) || null, action: offer ? 'news_email' : null })
    setBusy(false)
    if (error) { setErr('Tókst ekki að senda.'); return }
    setTitle(''); setBody(''); onChanged && onChanged()
  }
  const remove = async (m) => {
    if (!window.confirm(m.user_id ? 'Eyða þessum skilaboðum?' : 'Eyða þessum skilaboðum hjá ÖLLUM notendum?')) return
    await supabase.from('inbox_messages').delete().eq('id', m.id)
    onChanged && onChanged()
  }

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal rc-modal inbox" onClick={e => e.stopPropagation()}>
        <h2>Tilkynningar <span className="inbox-head-btns">{onSettings && <button className="x" onClick={onSettings} aria-label="Stillingar: áminningar og tölvupóstur" title="Stillingar: áminningar og tölvupóstur"><IconSettings size={20} stroke={1.75} /></button>}<button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></span></h2>
        {msgs.length === 0 && <p className="empty">Engar tilkynningar enn. Hér birtast nýjungar í Tossalista og verðlækkanir frá Verðvaktinni.</p>}
        {msgs.map(m => (
          <div className={'inbox-msg' + (isNew(m) ? ' new' : '')} key={m.id}>
            {m.image_url
              ? <img className="inbox-img" src={m.image_url} alt="" loading="lazy" />
              : <span className="inbox-ic">{m.kind === 'price' ? <IconTrendingDown size={20} stroke={1.75} /> : m.kind === 'mail' ? <IconMailForward size={20} stroke={1.75} /> : <IconBell size={20} stroke={1.75} />}</span>}
            <div className="inbox-txt">
              <b>{m.title}</b>
              {m.body && <p>{m.body}</p>}
              <div className="inbox-act">
                <span>{when(m.created_at)}</span>
                {m.link && /^https:\/\//.test(m.link) && <a href={m.link} target="_blank" rel="noopener noreferrer">Skoða vöruna ↗</a>}
                {m.list_id && onOpenList && <button onClick={() => { onOpenList(m.list_id); onClose() }}>Opna listann</button>}
                {m.action === 'mail_receipt' && onOpenReceipts && <button onClick={() => { onClose(); onOpenReceipts() }}>Lesa inn kvittunina</button>}
                {m.action === 'install_guide' && onInstallGuide && <button onClick={() => { landingEvent('install_msg_click', { once: false }); onClose(); onInstallGuide() }}>Sýna mér hvernig</button>}
                {(m.user_id || isAdmin) && <button className="inbox-del" onClick={() => remove(m)}>Eyða</button>}
              </div>
              {hasEmail && ns && m.action === 'news_email' && (ns.news_email
                ? <div className="inbox-opt done">Þú færð fréttir af nýjungum í tölvupósti.</div>
                : <button className="inbox-opt" onClick={() => optIn({ news_email: true, news_email_at: new Date().toISOString() }, 'optin_news')}>Já, sendu mér fréttir af nýjungum í tölvupósti</button>)}
              {hasEmail && ns && m.kind === 'price' && (ns.price_email
                ? null
                : <button className="inbox-opt" onClick={() => optIn({ price_email: true }, 'optin_price')}>Fá verðlækkanir líka í tölvupósti</button>)}
            </div>
          </div>
        ))}
        {hasEmail && ns && ns.price_email && msgs.some(m => m.kind === 'price') && <p className="inbox-foot">Verðlækkanir koma líka í tölvupósti. Þú breytir því undir tannhjólinu hér efst.</p>}
        {!isAdmin && (
          <div className="inbox-compose">
            <div className="modal-label">Senda okkur skilaboð</div>
            {fbState === 'sent'
              ? <p className="inbox-foot">Takk! Skilaboðin bárust. {hasEmail ? 'Við svörum í tölvupósti.' : 'Stofnaðu aðgang ef þú vilt fá svar.'} <button className="linklike" onClick={() => setFbState(null)}>Senda önnur</button></p>
              : (<>
                <textarea value={fb} onChange={e => setFb(e.target.value)} placeholder="Spurning, hugmynd eða eitthvað sem virkar ekki?" rows={3} maxLength={2000} />
                {fbState && fbState !== 'busy' && <p className="ns-err">{fbState}</p>}
                <button className="primary-btn" disabled={fb.trim().length < 2 || fbState === 'busy'} onClick={sendFb}>{fbState === 'busy' ? 'Sendi…' : 'Senda'}</button>
              </>)}
          </div>
        )}
        {isAdmin && (
          <div className="inbox-compose">
            <div className="modal-label">Senda öllum (aðeins stjórnandi)</div>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Fyrirsögn" maxLength={120} />
            <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Texti (valfrjálst)" rows={3} maxLength={600} />
            <label className="inbox-chk"><input type="checkbox" checked={offer} onChange={e => setOffer(e.target.checked)} /> Hnappur í skilaboðunum: „Já, sendu mér fréttir í tölvupósti“</label>
            {err && <p className="ns-err">{err}</p>}
            <button className="primary-btn" disabled={!title.trim() || busy} onClick={send}>{busy ? 'Sendi…' : 'Senda öllum'}</button>
          </div>
        )}
      </div>
    </div>
  )
}
