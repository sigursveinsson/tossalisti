import React, { useEffect, useRef, useState } from 'react'
import { IconCamera, IconCheck, IconPhoto, IconX } from '@tabler/icons-react'
import { fileToScanImage, parsePhoto, photoScanStatus } from '../lib/photoScan.js'
import { normMatch } from '../lib/store.js'
import { landingEvent } from '../lib/landing.js'
import { useBackClose } from '../lib/backstack.js'

// Vörumynd (14.12.2026): taktu EINA mynd af mörgum vörum (t.d. á eldhúsborðinu) → gervigreind
// finnur vörurnar → notandinn fer yfir listann, lagar heiti/magn og hakar af → „Bæta X við“.
// Ekkert fer á listann án yfirferðar. Mánaðarkvóti á notanda (parse-photo / take_photo_scan).
export default function PhotoScan({ existing = [], onCommit, onClose }) {
  const [stage, setStage] = useState('start') // start | think | review | error
  const [items, setItems] = useState([])
  const [preview, setPreview] = useState(null)
  const [err, setErr] = useState('')
  const [quota, setQuota] = useState(null)
  const camRef = useRef(null)
  const galRef = useRef(null)
  useBackClose(true, onClose)

  useEffect(() => { landingEvent('photo_open', { once: false }); photoScanStatus().then(setQuota) }, [])

  const have = new Set(existing.map(normMatch))
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!f) { landingEvent('photo_nofile', { once: false }); return }
    setErr(''); setStage('think')
    try {
      const img = await fileToScanImage(f)
      setPreview(img.preview)
      const res = await parsePhoto({ image: img.base64, existing })
      if (typeof res.left === 'number') setQuota({ left: res.left, limit: res.limit })
      if (!res.items.length) {
        landingEvent('photo_empty', { once: false })
        setErr('Ég fann engar vörur á myndinni. Reyndu aftur með betri birtu og merkingarnar snúandi að myndavélinni.')
        setStage('error'); return
      }
      landingEvent('photo_ok', { once: false })
      setItems(res.items.map((it, k) => {
        const dup = have.has(normMatch(it.name))
        return { key: k, name: it.name, qty: it.qty || '', unit: it.unit || '', sure: it.sure !== false, dup, sel: !dup && it.sure !== false }
      }))
      setStage('review')
    } catch (ex) {
      const m = ex && ex.message
      landingEvent('photo_err_' + (m || 'x').slice(0, 12), { once: false })
      if (m === 'limit') { setQuota(q => ({ ...(q || {}), left: 0, limit: ex.limit || (q && q.limit) })); setErr('Þú hefur notað allar vörumyndir þessa mánaðar' + (ex.limit ? ` (${ex.limit})` : '') + '. Þær endurnýjast um mánaðamótin.') }
      else if (m === 'login') setErr('Skráðu þig inn til að nota vörumynd.')
      else if (m === 'badimage') setErr('Gat ekki opnað myndina. Prófaðu aðra mynd.')
      else setErr('Náði ekki að greina myndina núna. Reyndu aftur eftir smástund.')
      setStage('error')
    }
  }

  const upd = (key, patch) => setItems(list => list.map(i => i.key === key ? { ...i, ...patch } : i))
  const addRow = () => setItems(list => [...list, { key: Date.now(), name: '', qty: '', unit: '', sure: true, dup: false, sel: true, fresh: true }])
  const picks = items.filter(i => i.sel && i.name.trim())
  const commit = async () => {
    landingEvent('photo_commit', { once: false })
    const names = picks.map(p => {
      const base = p.name.trim()
      return p.qty.trim() ? `${base} ${p.qty.trim()}${p.unit.trim() ? ' ' + p.unit.trim() : ''}` : base
    })
    await onCommit(names)
  }

  const pickers = (
    <>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={onFile} />
    </>
  )
  const quotaLine = quota && quota.limit && quota.limit < 1000
    ? <div className="ps-quota">{quota.left} af {quota.limit} vörumyndum eftir í þessum mánuði</div> : null

  return (
    <div className="sheet-bg center" onClick={stage === 'think' ? undefined : onClose}>
      <div className="modal voice-modal photo-scan" onClick={e => e.stopPropagation()}>
        {pickers}
        {stage === 'start' && (
          <>
            <h2>Mynd af vörum <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
            <div className="voice-orb"><IconCamera size={40} stroke={1.75} /></div>
            <p className="ps-tip">Raðaðu vörunum á borð og taktu <b>eina mynd</b>. Ég finn vörurnar og þú ferð yfir listann áður en hann fer á innkaupalistann.</p>
            <ul className="ps-tips">
              <li>Láttu merkingarnar snúa að myndavélinni</li>
              <li>Góð birta, ekkert hylur vörurnar</li>
            </ul>
            {quotaLine}
            <div className="voice-actions">
              <button className="voice-cancel" onClick={() => { landingEvent('photo_gallery', { once: false }); galRef.current && galRef.current.click() }} disabled={quota && quota.left === 0}><IconPhoto size={17} stroke={2} /> Úr safni</button>
              <button className="voice-done" onClick={() => { landingEvent('photo_camera', { once: false }); camRef.current && camRef.current.click() }} disabled={quota && quota.left === 0}><IconCamera size={18} stroke={2} /> Taka mynd</button>
            </div>
          </>
        )}
        {stage === 'think' && (
          <>
            {preview ? <img className="ps-preview think" src={preview} alt="" /> : <div className="voice-orb think"><IconCamera size={40} stroke={1.75} /></div>}
            <div className="voice-hint">Finn vörurnar á myndinni…</div>
          </>
        )}
        {stage === 'error' && (
          <>
            <div className="voice-orb"><IconCamera size={40} stroke={1.75} /></div>
            <div className="voice-hint">{err}</div>
            {quotaLine}
            <div className="voice-actions">
              <button className="voice-cancel" onClick={onClose}>Loka</button>
              {!(quota && quota.left === 0) && <button className="voice-done" onClick={() => camRef.current && camRef.current.click()}><IconCamera size={18} stroke={2} /> Reyna aftur</button>}
            </div>
          </>
        )}
        {stage === 'review' && (
          <>
            <h2>Fara yfir vörurnar <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
            <div className="ps-head">
              {preview && <img className="ps-thumb" src={preview} alt="" />}
              <span>Lagaðu heiti eða magn ef þarf og taktu hakið af því sem á ekki að fara á listann.</span>
            </div>
            <div className="voice-items">
              {items.map(it => (
                <div key={it.key} className={'voice-item ps-item' + (it.sel ? ' on' : '') + (!it.sure ? ' unsure' : '')}>
                  <input type="checkbox" checked={it.sel} onChange={() => upd(it.key, { sel: !it.sel })} aria-label={'Velja ' + it.name} />
                  <input className="ps-name" value={it.name} onChange={e => upd(it.key, { name: e.target.value, sel: true })} placeholder="Heiti vöru" autoFocus={!!it.fresh} />
                  <input className="ps-qty" value={it.qty} onChange={e => upd(it.key, { qty: e.target.value })} placeholder="magn" inputMode="decimal" />
                  {!it.sure && <span className="vi-unsure" title="Gervigreindin var ekki viss">óviss</span>}
                  {it.dup && <span className="vi-dup">á lista</span>}
                </div>
              ))}
            </div>
            <button className="ps-addrow" onClick={addRow}>+ Bæta við vöru sem vantar</button>
            {quotaLine}
            <div className="voice-actions">
              <button className="voice-cancel" onClick={() => camRef.current && camRef.current.click()} disabled={quota && quota.left === 0}><IconCamera size={17} stroke={2} /> Ný mynd</button>
              <button className="voice-done" onClick={commit} disabled={!picks.length}><IconCheck size={18} stroke={2.5} /> Bæta {picks.length} við</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
