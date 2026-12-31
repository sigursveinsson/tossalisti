import React, { useState, useEffect } from 'react'
import { IconLink, IconShare, IconX, IconUserMinus, IconHome } from '@tabler/icons-react'
import { store } from '../lib/store.js'
import { landingEvent, isInAppBrowser } from '../lib/landing.js'

export default function ShareModal({ list, inviterName, myId, onInviteLink, onEmail, onLeave, onChanged, onClose }) {
  const isOwner = !list.owner || list.owner === myId
  const [members, setMembers] = useState([])
  const [household, setHousehold] = useState(!!list.is_household)
  const loadMembers = () => store.getListMembers(list.id).then(setMembers).catch(() => setMembers([]))
  useEffect(() => { loadMembers() }, [list.id])
  const others = members.filter(m => m.user_id !== myId)

  const removeMember = async (m) => {
    if (!window.confirm('Fjarlægja ' + (m.name || 'meðlim') + ' af „' + list.name + '“? Viðkomandi hættir að sjá listann.')) return
    try { await store.removeMember(list.id, m.user_id); await loadMembers(); onChanged && onChanged() }
    catch (e) { setStatus(e?.message || 'Ekki tókst að fjarlægja meðliminn.') }
  }
  // HEIMILI: hver og einn velur sjálfur hvort hann deilir kvittunum sínum með heimilinu (list_members.share_receipts)
  const [house, setHouse] = useState(null) // { i_share, members: [{ id, shares, … }] } fyrir þennan lista
  const loadHouse = () => store.myHousehold().then(h => setHouse((h || []).find(x => x.list_id === list.id) || null)).catch(() => setHouse(null))
  useEffect(() => { loadHouse() }, [list.id])
  const sharesOf = (uid) => !!(house && (house.members || []).find(m => m.id === uid && m.shares))
  const iShare = !!(house && house.i_share)
  const toggleHousehold = async () => {
    const next = !household
    if (!next && others.length > 0 && !window.confirm('Hætta með heimili? Enginn á listanum sér þá lengur kvittanir annarra. Listinn sjálfur helst sameiginlegur.')) return
    setHousehold(next)
    try { await store.setHousehold(list.id, next); await loadHouse(); onChanged && onChanged() }
    catch (e) { setHousehold(!next); setStatus(e?.message || 'Ekki tókst að breyta stillingunni.') }
  }
  const toggleShare = async () => {
    const next = !iShare
    setHouse(h => h ? { ...h, i_share: next } : h)
    try { await store.setShareReceipts(list.id, next); await loadHouse(); onChanged && onChanged() }
    catch (e) { await loadHouse(); setStatus(e?.message || 'Ekki tókst að breyta stillingunni.') }
  }

  const [email, setEmail] = useState('')
  const [link, setLink] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const who = (() => {
    const base = (inviterName || '').split('@')[0]
    return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Vinur þinn'
  })()
  const message = household
    ? `${who} bauð þér í heimilið „${list.name}“ á Tossalista: sameiginlegur innkaupalisti og útgjöld heimilisins á einum stað. Smelltu á hlekkinn:`
    : `${who} bauð þér á listann „${list.name}“ á Tossalista. Smelltu á hlekkinn til að ganga í hann:`

  const ensureLink = async () => {
    if (link) return link
    setBusy(true)
    const url = await onInviteLink(list)
    setBusy(false)
    if (url) setLink(url)
    return url
  }
  // 5.12.2026: af 26 boðshlekkjum voru aðeins 4 opnaðir. Hlekkurinn var búinn til (netkall) EFTIR smellinn og
  // iPhone/Safari leyfir þá ekki deilingarvalmyndina (smellurinn „rennur út“ á meðan beðið er) → ekkert gerðist.
  // Nú er hlekkurinn sóttur um leið og glugginn opnast, svo „Senda“ opnar valmyndina strax.
  useEffect(() => { ensureLink() }, [list.id])

  const sent = (channel) => { try { landingEvent('share_' + channel, { once: false }) } catch {} }
  useEffect(() => { sent('open') }, [])
  // 30.12.2026: deiling brást hljóðlaust (t.d. Messenger/SMS í Facebook-glugganum á iPhone: 5 smellir í röð, endaði á tölvupósti).
  // Nú er smellurinn sjálfur mældur og ef síðan er enn á skjánum eftir 2 sek (appið opnaðist ekki) fær notandinn leið áfram:
  // hlekkinn sýnilegan og „Afrita“ áberandi. Atburðir: share_open, share_native_click/abort, share_<rás>_stuck, share_copy_fail.
  const [stuck, setStuck] = useState(false)
  const watchOpen = (channel) => {
    setTimeout(() => {
      try {
        if (document.visibilityState === 'visible' && document.hasFocus()) { sent(channel + '_stuck'); setStuck(true); setStatus(isInAppBrowser() ? 'Þetta opnast ekki inni í Facebook-glugganum. Ýttu á gula hnappinn „Afrita“ og límdu hlekkinn í skilaboð. Allt virkar ef þú opnar Tossalista í Safari eða Chrome (••• efst → „Opna í ytri vafra“).' : 'Opnaðist ekkert? Ýttu á gula hnappinn „Afrita“ og límdu hlekkinn í skilaboð.') }
      } catch {}
    }, 2000)
  }
  const copyText = async (url) => {
    try { await navigator.clipboard.writeText(message + ' ' + url); setStatus('Skilaboð og hlekkur afrituð. Límdu þau í Messenger, Instagram, SMS eða hvar sem er.'); return true }
    catch (e) { sent('copy_fail'); setStuck(true); setStatus('Tókst ekki að afrita sjálfkrafa. Haltu fingri á hlekknum í gula reitnum og veldu „Afrita“.'); return false }
  }
  const shareNative = async () => {
    const url = link || await ensureLink()
    if (!url) return
    sent('native_click')
    if (navigator.share) {
      try { await navigator.share({ title: 'Tossalisti', text: message, url }); sent('native') }
      catch (e) {
        if (e && e.name === 'AbortError') { sent('native_abort'); setStuck(true); setStatus('Hætt við. Þú getur líka ýtt á „Afrita“ og límt hlekkinn í skilaboð.') }
        else { await copyText(url); sent('native_fallback') }
      }
    } else { if (await copyText(url)) sent('copy') }
  }
  const copyLink = async () => {
    const url = link || await ensureLink()
    if (url && await copyText(url)) sent('copy')
  }
  const enc = encodeURIComponent
  const channels = link ? [
    { k: 'sms', label: 'SMS', href: 'sms:?&body=' + enc(message + ' ' + link) },
    ...(/Android|iPhone|iPad/i.test(navigator.userAgent) ? [{ k: 'messenger', label: 'Messenger', href: 'fb-messenger://share?link=' + enc(link) }] : []),
    { k: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/?text=' + enc(message + ' ' + link) },
    { k: 'email', label: 'Tölvupóstur', href: 'mailto:?subject=' + enc('Boð á Tossalista') + '&body=' + enc(message + '\n\n' + link) },
  ] : []

  // Bjóða með netfangi: Tossalisti sendir viðtakandanum póst með boðshlekk (App.emailInvite → invite-email).
  // Áður gerðist ekkert sýnilegt og enginn póstur fór nema viðtakandinn væri þegar með aðgang.
  const inviteEmail = async () => {
    const em = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { setStatus('Sláðu inn gilt netfang.'); return }
    setStatus(''); setBusy(true)
    const r = await onEmail(list, em)
    if (r === 'shared') return // boð sent — glugginn lokast í App
    setBusy(false)
    setStatus(r === 'guest' ? 'Stofnaðu aðgang til að senda boð í tölvupósti. Þangað til geturðu notað „Senda boðshlekk“ hér fyrir ofan.'
      : r === 'rate' ? 'Þú hefur sent mörg boð í dag. Notaðu „Senda boðshlekk“ hér fyrir ofan eða reyndu aftur á morgun.'
      : r === 'self' ? 'Þetta er þitt eigið netfang.'
      : 'Tókst ekki að senda boðið. Reyndu aftur eða notaðu „Senda boðshlekk“ hér fyrir ofan.')
  }

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>{household ? 'Heimilið' : 'Deila'} „{list.name}“ <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>

        <button className="add-recipe-btn" style={{ marginTop: 4 }} onClick={shareNative} disabled={busy && !link}>
          <IconShare size={18} stroke={1.9} /> {link ? 'Senda boð' : 'Útbý hlekk…'}
        </button>
        {link && <div className="share-channels">
          {channels.map(c => <a key={c.k} className="share-ch" href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener" onClick={() => { sent(c.k); if (!c.href.startsWith('http')) watchOpen(c.k) }}>{c.label}</a>)}
          <button className={'share-ch' + (stuck ? ' hot' : '')} onClick={copyLink}><IconLink size={15} stroke={1.75} style={{ verticalAlign: -2 }} /> Afrita</button>
        </div>}
        {stuck && status && <p className="signin-note" style={{ marginTop: 8, color: '#7a5a12', fontWeight: 600 }}>{status}</p>}
        {stuck && link && <input className="share-link" readOnly value={link} onFocus={e => e.target.select()} onClick={e => e.target.select()} aria-label="Boðshlekkur" />}
        <p className="signin-note" style={{ marginTop: 8 }}>{household ? 'Sá sem opnar hlekkinn sér listann strax, án skráningar, og er spurður hvort hann vilji deila kvittunum sínum með heimilinu.' : 'Sá sem opnar hlekkinn sér listann strax og getur bætt við og hakað við, án skráningar.'}</p>

        <div className="modal-label">Eða bjóða með netfangi</div>
        <div className="newrow">
          <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') inviteEmail() }} placeholder="netfang@daemi.is" type="email" />
          <button onClick={inviteEmail} disabled={busy}>{busy ? 'Sendi…' : 'Senda boð'}</button>
        </div>
        {status && !stuck && <p className="signin-note" style={{ marginTop: 8 }}>{status}</p>}

        {others.length > 0 && <>
          <div className="modal-label">Á listanum</div>
          {others.map(m => (
            <div key={m.user_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0' }}>
              <span>{m.name || 'Meðlimur'}{m.user_id === list.owner ? ' (eigandi)' : ''}{household ? <small style={{ color: 'var(--muted)' }}> · {sharesOf(m.user_id) ? 'deilir kvittunum' : 'deilir ekki kvittunum'}</small> : null}</span>
              {isOwner && m.user_id !== list.owner && (
                <button className="ghost-btn" style={{ width: 'auto', margin: 0, padding: '4px 10px' }} onClick={() => removeMember(m)} aria-label={'Fjarlægja ' + (m.name || 'meðlim')}>
                  <IconUserMinus size={16} stroke={1.75} /> Fjarlægja
                </button>
              )}
            </div>
          ))}
        </>}

        {isOwner ? (
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={household} onChange={toggleHousehold} style={{ marginTop: 3 }} />
            <span><b><IconHome size={15} stroke={1.75} style={{ verticalAlign: -2 }} /> Þetta er heimilið mitt</b><br />
              <small style={{ color: 'var(--muted)' }}>Fólkið á listanum getur deilt kvittunum sínum hvert með öðru og séð útgjöld heimilisins í heild. Allir geta líka stjórnað krökkum og verðlaunum. Hakaðu aðeins við fyrir fólk á heimilinu, ekki vini.</small></span>
          </label>
        ) : (
          <p className="signin-note" style={{ marginTop: 14 }}>{household ? 'Þetta er heimili: þeir sem velja að deila sjá kvittanir hver annars.' : 'Kvittanirnar þínar eru einkamál; aðrir á listanum sjá þær ekki.'}</p>
        )}
        {household && house && (
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={iShare} onChange={toggleShare} style={{ marginTop: 3 }} />
            <span><b>Deila mínum kvittunum með heimilinu</b><br />
              <small style={{ color: 'var(--muted)' }}>{iShare ? 'Allir í heimilinu sjá kvittanirnar þínar, líka eldri. Taktu hakið af til að hætta.' : 'Enginn annar sér kvittanirnar þínar. Hakaðu við til að bókhaldið sýni útgjöld heimilisins í heild.'}</small></span>
          </label>
        )}
        {!isOwner && onLeave && <button className="ghost-btn" onClick={() => onLeave(list)}>{household ? 'Fara úr heimilinu' : 'Fara af lista'}</button>}
      </div>
    </div>
  )
}
