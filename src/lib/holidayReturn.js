// Jólaskil: margar verslanir lengja skilafrest á jólagjöfum fram í janúar. Fyrir kaup frá 15. nóvember til
// áramóta býður appið upp á „Jólaskil til 15.1.“ sem skilafrest (notandinn velur; skilmálar verslana eru misjafnir).
export function jolUntil(dateISO) {
  if (!dateISO) return null
  const d = new Date(String(dateISO).slice(0, 10) + 'T00:00:00Z')
  if (isNaN(d)) return null
  const m = d.getUTCMonth(), day = d.getUTCDate(), y = d.getUTCFullYear()
  if ((m === 10 && day >= 15) || m === 11) return (y + 1) + '-01-15'
  return null
}
