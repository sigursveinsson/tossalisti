import React, { useState } from 'react'
import { ingredientLine } from '../data/recipes.js'
import { IconCheck, IconX, IconPlus } from '@tabler/icons-react'

// Uppskrift → innkaupalisti. 26.12.2026: notandinn velur alltaf sjálfur listann (eða stofnar nýjan) svo hann
// staldri við og eignist listann. Sjálfvirki tómi listinn úr auglýsingahlekknum telst „nýr listi“ og er endurnefndur.
// Tómir listar með sjálfgefnu nafni (úr auglýsingahlekk eða „Nýr listi“-flís) teljast ekki listar notandans
const AUTO_NAMES = ['Innkaupalisti', 'Vikuinnkaup', 'Nýr listi']
const isFreshAuto = (l) => l && AUTO_NAMES.includes(l.name) && !(l.items || []).length

export default function AddToListModal({ recipe, servings, lists, defaultListId, onConfirm, onClose }) {
  const factor = servings / recipe.serves
  const lines = recipe.ingredients.map(ing => ingredientLine(ing, factor))
  const [checked, setChecked] = useState(() => lines.map(() => true))
  const shopping = (lists || []).filter(l => !l.type || l.type === 'shopping')
  const real = shopping.filter(l => !isFreshAuto(l))          // listar sem notandinn á í alvöru
  const reuse = shopping.find(isFreshAuto)                    // tómur sjálfgefinn listi → endurnýttur sem „nýr“
  const [pick, setPick] = useState(() => {
    if (!real.length) return 'new'
    if (real.length === 1) return real[0].id
    return null                                               // fleiri listar: notandinn velur
  })
  const [newName, setNewName] = useState('Matur vikunnar')
  const [busy, setBusy] = useState(false)

  const toggle = (i) => setChecked(c => c.map((v, idx) => (idx === i ? !v : v)))
  const count = checked.filter(Boolean).length
  const nameOk = pick !== 'new' || newName.trim().length > 0
  const ready = count > 0 && pick && nameOk && !busy
  const confirm = async () => {
    if (!ready) return
    setBusy(true)
    const target = pick === 'new' ? { newName: newName.trim(), reuseId: reuse ? reuse.id : null } : pick
    try { await onConfirm(target, lines.filter((_, i) => checked[i])) } catch (e) { setBusy(false) }
  }
  const btnLabel = busy ? 'Augnablik…'
    : !pick ? 'Veldu lista hér að ofan'
    : pick === 'new' ? `Stofna „${newName.trim() || '…'}“ með ${count} hráefnum`
    : `Setja ${count} hráefni á „${(real.find(l => l.id === pick) || {}).name || 'listann'}“`

  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>{recipe.emoji} {recipe.name} <button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>

        <div className="modal-label">1. Á hvaða innkaupalista?</div>
        <div className="atl-lists">
          {real.map(l => (
            <button key={l.id} className={'atl-opt' + (pick === l.id ? ' on' : '')} onClick={() => setPick(l.id)}>
              <span className="atl-dot" />
              <span className="atl-name">{l.name}</span>
              <span className="atl-n">{(l.items || []).filter(i => !i.checked).length} vörur</span>
            </button>
          ))}
          <button className={'atl-opt atl-new' + (pick === 'new' ? ' on' : '')} onClick={() => setPick('new')}>
            <span className="atl-dot" /><IconPlus size={15} stroke={2.2} /><span className="atl-name">{real.length ? 'Nýr listi' : 'Stofna innkaupalista'}</span>
          </button>
          {pick === 'new' && (
            <input className="atl-input" value={newName} onChange={e => setNewName(e.target.value)} maxLength={40}
              placeholder="Nafn á lista, t.d. Matur vikunnar" autoComplete="off" />
          )}
        </div>

        <div className="modal-label">2. Hráefni ({count} valin)</div>
        <p className="ing-hint">Taktu hakið af því sem þú átt nú þegar heima.</p>
        <div className="ing-check-list">
          {lines.map((line, i) => (
            <button key={i} className={'ing-check' + (checked[i] ? ' on' : '')} onClick={() => toggle(i)}>
              <span className="box">{checked[i] ? <IconCheck size={14} stroke={3} /> : ''}</span>
              <span>{line}</span>
            </button>
          ))}
        </div>

        {/* Hnappurinn límist neðst: á síma með 10+ hráefnum lenti hann neðan við skjáinn (26.12.2026) */}
        <div className="modal-sticky">
          <button className="add-recipe-btn" onClick={confirm} disabled={!ready}>{btnLabel}</button>
        </div>
      </div>
    </div>
  )
}
