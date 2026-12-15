import React, { useEffect, useState } from 'react'
import { IconX, IconCoffee, IconCheck } from '@tabler/icons-react'
import { TK_GOAL, tkReset, tkRedeemed, tkMarkRedeemed } from '../lib/tkStamps.js'

// Te & Kaffi stimpilkort — SÝNIPRUFA (aðeins stjórnandi) fyrir fundinn 16.12.2026.
// Sýnir stimpla, skilaboð eftir hverja kvittun og „strokið til að innleysa“ þegar kortið er fullt.
const p2 = (n) => String(n).padStart(2, '0')

export default function TkStampCard({ count: realCount = 0, lastTk = [], onClose, onReset }) {
  // „Sýna fullt kort“: til að sýna innlausnina á fundi án þess að skanna 6 vörur (aðeins á skjánum, ekkert vistað)
  const [preview, setPreview] = useState(false)
  const count = preview ? TK_GOAL : realCount
  const full = count >= TK_GOAL
  const left = Math.max(0, TK_GOAL - count)
  const [slide, setSlide] = useState(0)
  const [redeemedAt, setRedeemedAt] = useState(() => (full ? tkRedeemed() : null))
  const [now, setNow] = useState(new Date())
  useEffect(() => { if (!redeemedAt) return; const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [redeemedAt])

  const onSlide = (v) => {
    setSlide(v)
    if (v >= 96 && !redeemedAt) { tkMarkRedeemed(); setRedeemedAt(new Date().toISOString()); setNow(new Date()) }
  }

  if (redeemedAt) {
    const d = new Date(redeemedAt)
    return (
      <div className="sheet-bg center" onClick={onClose}>
        <div className="tk-redeemed" onClick={e => e.stopPropagation()}>
          <div className="tk-pulse"><IconCheck size={56} stroke={3} /></div>
          <div className="tk-r-title">Innleyst</div>
          <div className="tk-r-what">1 kaffibolli · Te &amp; Kaffi</div>
          <div className="tk-r-clock">{p2(now.getHours())}:{p2(now.getMinutes())}:{p2(now.getSeconds())}</div>
          <div className="tk-r-date">{d.getDate()}.{d.getMonth() + 1}.{d.getFullYear()} · innleyst kl. {p2(d.getHours())}:{p2(d.getMinutes())}</div>
          <div className="tk-r-note">Sýndu starfsmanni skjáinn. Klukkan gengur, svo skjáskot dugar ekki.</div>
          <button className="tk-r-close" onClick={onClose}>Loka</button>
        </div>
      </div>
    )
  }

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal tk-card" onClick={e => e.stopPropagation()}>
        <h2><span className="tk-brand">Te &amp; Kaffi</span> stimpilkort <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        {lastTk.length > 0 && <p className="tk-scanned">Á kvittuninni: {lastTk.slice(0, 3).join(', ')}{lastTk.length > 3 ? '…' : ''}</p>}
        <div className="tk-stamps" aria-label={`${Math.min(count, TK_GOAL)} af ${TK_GOAL} stimplum`}>
          {Array.from({ length: TK_GOAL }).map((_, i) => (
            <span key={i} className={'tk-stamp' + (i < count ? ' on' : '') + (i === TK_GOAL - 1 ? ' last' : '')}>
              {i === TK_GOAL - 1 ? <IconCoffee size={26} stroke={2} /> : (i < count ? <IconCheck size={24} stroke={3} /> : i + 1)}
            </span>
          ))}
        </div>
        {full ? (
          <>
            <p className="tk-msg"><b>Til hamingju!</b> Frír kaffibolli bíður þín á kaffihúsum Te &amp; Kaffi.</p>
            <div className="tk-slide">
              <span className="tk-slide-label">Strjúktu til að innleysa →</span>
              <input type="range" min="0" max="100" value={slide} onChange={e => onSlide(Number(e.target.value))} onMouseUp={() => slide < 96 && setSlide(0)} onTouchEnd={() => slide < 96 && setSlide(0)} aria-label="Strjúktu til að innleysa" />
            </div>
            <p className="tk-fine">Aðeins fyrir framan starfsmann. Gildir í 60 daga.</p>
          </>
        ) : (
          <p className="tk-msg">Þú hefur skannað <b>{count}</b> {count === 1 ? 'vöru' : 'vörur'} frá Te &amp; Kaffi. Skannaðu <b>{left}</b> í viðbót og fáðu <b>frían bolla</b>.</p>
        )}
        <div className="tk-admin">
          {!full && <button className="tk-reset" onClick={() => setPreview(true)}>Sýna fullt kort (sýnidæmi)</button>}
          <button className="tk-reset" onClick={() => { tkReset(); setPreview(false); onReset && onReset() }}>Byrja prufu upp á nýtt</button>
        </div>
      </div>
    </div>
  )
}
