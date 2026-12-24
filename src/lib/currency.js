// Erlendar kvittanir: gjaldmiðlar, gengi og snið. Gengið kemur úr edge-fallinu parse-receipt ({ fx }).
import { supabase } from './supabaseClient.js'

// [kóði, heiti í nefnifalli fleirtölu, þágufall („í evrum“)]
export const CURRENCIES = [
  ['EUR', 'Evrur', 'evrum'], ['USD', 'Bandaríkjadalir', 'bandaríkjadölum'], ['GBP', 'Sterlingspund', 'sterlingspundum'],
  ['DKK', 'Danskar krónur', 'dönskum krónum'], ['SEK', 'Sænskar krónur', 'sænskum krónum'], ['NOK', 'Norskar krónur', 'norskum krónum'],
  ['PLN', 'Pólsk slot', 'pólskum slotum'], ['CHF', 'Svissneskir frankar', 'svissneskum frönkum'], ['CZK', 'Tékkneskar krónur', 'tékkneskum krónum'],
  ['HUF', 'Ungverskar forintur', 'ungverskum forintum'], ['RON', 'Rúmensk lei', 'rúmenskum lei'], ['TRY', 'Tyrkneskar lírur', 'tyrkneskum lírum'],
  ['CAD', 'Kanadadalir', 'kanadadölum'], ['AUD', 'Ástralíudalir', 'ástralíudölum'], ['NZD', 'Nýsjálenskir dalir', 'nýsjálenskum dölum'],
  ['JPY', 'Japönsk jen', 'japönskum jenum'], ['THB', 'Taílensk böt', 'taílenskum bötum'], ['AED', 'Dirham (SAF)', 'dirham (SAF)'],
  ['MAD', 'Marokkósk dirham', 'marokkóskum dirham'], ['MXN', 'Mexíkóskir pesóar', 'mexíkóskum pesóum'],
]
export const curIn = (code) => { const c = CURRENCIES.find(x => x[0] === code); return c ? c[2] : code }

// 1234.5 → „1.234,50“ (óháð því hvort vafrinn kann is-IS)
const num = (n, dec) => {
  const [i, d] = Math.abs(Number(n) || 0).toFixed(dec).split('.')
  return (Number(n) < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : '')
}
export const fmtCur = (n, code) => num(n, 2) + ' ' + code
export const fmtRate = (r) => num(r, Number(r) < 1 ? 4 : 2) + ' kr.'

// Krónur fyrir eina einingu á kaupdegi: { currency, rate, date } eða null ef gengið næst ekki.
export async function fetchRate(currency, date) {
  try {
    const { data, error } = await supabase.functions.invoke('parse-receipt', { body: { fx: { currency, date } } })
    return !error && data && data.fx && Number(data.fx.rate) > 0 ? data.fx : null
  } catch { return null }
}
