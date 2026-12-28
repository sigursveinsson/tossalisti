import React, { useEffect } from 'react'
import { IconX, IconShare2, IconSquarePlus, IconDotsVertical, IconDeviceMobile, IconCheck } from '@tabler/icons-react'
import { useBackClose } from '../lib/backstack.js'
import { landingEvent, isInAppBrowser } from '../lib/landing.js'

// „Notaðu Tossalista eins og app“ (28.12.2026). Leiðbeiningar um að setja vefappið á heimaskjá, eftir tæki og vafra.
// Opnað úr skilaboðum í innhólfinu (action: 'install_guide') og af spjaldinu á heimaskjánum.
export function isStandalone() {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true } catch { return false }
}
export function installPlatform() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || ''
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
  if (isStandalone()) return 'standalone'
  if (isInAppBrowser()) return ios ? 'inapp_ios' : 'inapp_android'
  if (ios) return /CriOS|FxiOS|EdgiOS/i.test(ua) ? 'ios_other' : 'ios_safari'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

const Step = ({ n, children }) => (
  <li className="ig-step"><span className="ig-n">{n}</span><span>{children}</span></li>
)

export default function InstallGuide({ canPrompt, onPrompt, onClose, isAnon = false, onSaveAccount }) {
  useBackClose(true, onClose)
  const plat = installPlatform()
  useEffect(() => { landingEvent('install_guide_open_' + plat, { once: false }) }, [])
  return (
    <div className="sheet-bg center" onClick={onClose}>
      <div className="modal ig" role="dialog" aria-label="Notaðu Tossalista eins og app" onClick={e => e.stopPropagation()}>
        <h2><span><IconDeviceMobile size={22} stroke={1.75} /> Tossalisti eins og app</span><button className="x" onClick={onClose} aria-label="Loka"><IconX size={20} stroke={1.75} /></button></h2>
        {plat === 'standalone' ? (
          <p className="ig-lead"><IconCheck size={18} stroke={2.5} /> Þú ert þegar með Tossalista á heimaskjánum. Ekkert meira að gera.</p>
        ) : (
          <p className="ig-lead">Tossalisti er vefsíða, en þú getur haft hann á heimaskjánum og opnað hann með einum smelli, eins og hvert annað app. Það tekur hálfa mínútu.</p>
        )}

        {isAnon && plat !== 'standalone' && (
          <p className="ig-warn">Þú ert gestur. <b>Vistaðu aðganginn fyrst</b>, annars fylgja listarnir þínir ekki með á heimaskjáinn.{onSaveAccount && <> <button className="linklike" onClick={() => { onClose(); onSaveAccount() }}>Vista aðganginn</button></>}</p>
        )}
        {plat === 'ios_safari' && (
          <ol className="ig-steps">
            <Step n="1">Ýttu á <b>Deila</b> <IconShare2 size={17} stroke={2} className="ig-ico" /> neðst á skjánum (eða efst á iPad).</Step>
            <Step n="2">Skrunaðu niður og veldu <b>„Bæta á heimaskjá“</b> <IconSquarePlus size={17} stroke={2} className="ig-ico" /> (Add to Home Screen).</Step>
            <Step n="3">Ýttu á <b>Bæta við</b>. Tossalisti er nú á heimaskjánum.</Step>
          </ol>
        )}
        {plat === 'ios_other' && (
          <ol className="ig-steps">
            <Step n="1">Ýttu á <b>Deila</b> <IconShare2 size={17} stroke={2} className="ig-ico" /> í vafranum.</Step>
            <Step n="2">Veldu <b>„Bæta á heimaskjá“</b> (Add to Home Screen).</Step>
            <Step n="3">Sérðu það ekki? Opnaðu <b>tossalisti.is</b> í Safari og gerðu það sama þar.</Step>
          </ol>
        )}
        {plat === 'android' && (canPrompt ? (
          <>
            <button className="add-recipe-btn" onClick={() => { landingEvent('install_guide_click', { once: false }); onPrompt && onPrompt() }}>Setja á heimaskjáinn</button>
            <p className="ig-note">Síminn spyr einu sinni hvort þú viljir setja Tossalista upp.</p>
          </>
        ) : (
          <ol className="ig-steps">
            <Step n="1">Ýttu á <b>valmyndina</b> <IconDotsVertical size={17} stroke={2} className="ig-ico" /> efst til hægri í vafranum.</Step>
            <Step n="2">Veldu <b>„Setja upp og búa til flýtileið“</b>. Í eldri útgáfum heitir það „Bæta á heimaskjá“ eða „Setja upp forrit“.</Step>
            <Step n="3">Veldu <b>Setja upp</b> og staðfestu. Tossalisti er nú á heimaskjánum.</Step>
          </ol>
        ))}
        {(plat === 'inapp_ios' || plat === 'inapp_android') && (
          <ol className="ig-steps">
            <Step n="1">Þú ert inni í Facebook- eða Instagram-glugga, þar er þetta ekki hægt.</Step>
            <Step n="2">Opnaðu <b>tossalisti.is</b> í {plat === 'inapp_ios' ? 'Safari' : 'Chrome'} og skráðu þig inn.</Step>
            <Step n="3">Opnaðu svo þessi skilaboð aftur þar, þá sérðu næstu skref.</Step>
          </ol>
        )}
        {plat === 'desktop' && (
          <ol className="ig-steps">
            <Step n="1">Opnaðu <b>tossalisti.is</b> í símanum og skráðu þig inn með sama netfangi.</Step>
            <Step n="2">Opnaðu þessi skilaboð þar (bjallan efst), þá sérðu skrefin fyrir þinn síma.</Step>
          </ol>
        )}
        {plat !== 'standalone' && <p className="ig-note">Listarnir og kvittanirnar þínar fylgja aðganginum, svo ekkert týnist.{(plat === 'ios_safari' || plat === 'ios_other') ? ' Þú gætir þurft að skrá þig inn einu sinni þegar þú opnar Tossalista af heimaskjánum.' : ''}</p>}
        <button className="ghost-btn" onClick={onClose}>{plat === 'standalone' ? 'Loka' : 'Geri þetta seinna'}</button>
      </div>
    </div>
  )
}
