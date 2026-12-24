import React, { useEffect, useState } from 'react'
import { CURRENCIES, curIn, fetchRate, fmtCur, fmtRate } from '../lib/currency.js'

const day = (d) => { try { return new Date(d + 'T00:00:00').toLocaleDateString('is-IS', { day: 'numeric', month: 'long' }) } catch { return d } }

// Kvittun virðist erlend: spyrja um gjaldmiðil áður en upphæðir eru umreiknaðar í krónur og vistaðar.
// code: gjaldmiðillinn sem lesturinn fann (null = óþekktur); fx: gengi sem fylgdi lestrinum.
export default function CurrencyAsk({ store, date, total, code: initial, fx: initialFx, onConfirm, onIsk }) {
  const [code, setCode] = useState(initial || '')
  const [fx, setFx] = useState(initialFx || null)
  const [state, setState] = useState(null) // null | 'busy' | 'err'
  const [manual, setManual] = useState('')
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (!code || (fx && fx.currency === code)) return
    let alive = true
    setFx(null); setState('busy')
    fetchRate(code, date).then(r => { if (alive) { setFx(r); setState(r ? null : 'err') } })
    return () => { alive = false }
  }, [code, tries])

  const typed = Number(manual.replace(',', '.'))
  const rate = fx && fx.currency === code ? Number(fx.rate) : state === 'err' && typed > 0 ? typed : null
  const known = CURRENCIES.some(c => c[0] === code)

  return (
    <div className="rc-fx">
      <h3>{code ? `Er þessi kvittun í ${curIn(code)}?` : 'Í hvaða gjaldmiðli er kvittunin?'}</h3>
      <div className="rc-fx-row"><span>{store || 'Kvittun'}</span><b>{code ? fmtCur(total, code) : String(total).replace('.', ',')}</b></div>
      {rate && <div className="rc-fx-row"><span>{fx ? `Gengi ${day(fx.date)}: ${fmtRate(rate)}` : 'Þitt gengi'}</span><b>{Math.round(total * rate).toLocaleString('is-IS')} kr</b></div>}
      {state === 'busy' && <div className="rc-fx-row"><span>Sæki gengi…</span></div>}
      {state === 'err' && (
        <>
          <p className="rc-fx-err">Ekki tókst að sækja gengið. Reyndu aftur eða sláðu inn hvað ein eining kostar í krónum.</p>
          <input className="dialog-input" value={manual} onChange={e => setManual(e.target.value)} inputMode="decimal" placeholder="Gengi, t.d. 136,50" aria-label="Gengi í krónum" />
          <button className="ghost-btn" onClick={() => setTries(t => t + 1)}>Reyna aftur</button>
        </>
      )}
      <label htmlFor="rc-fx-cur">Gjaldmiðill</label>
      <select id="rc-fx-cur" className="dialog-input" value={code} onChange={e => { setManual(''); setCode(e.target.value) }}>
        {!code && <option value="">Veldu gjaldmiðil</option>}
        {code && !known && <option value={code}>{code}</option>}
        {CURRENCIES.map(([c, name]) => <option key={c} value={c}>{name} ({c})</option>)}
      </select>
      <button className="add-recipe-btn" disabled={!rate} onClick={() => onConfirm({ code, rate, date: fx ? fx.date : null })}>Já, umreikna í krónur</button>
      <button className="ghost-btn" onClick={onIsk}>Nei, hún er í íslenskum krónum</button>
    </div>
  )
}
