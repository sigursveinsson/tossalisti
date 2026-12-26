// Myndir af ódýru uppskriftunum (26.12.2026). Allar af Pexels (pexels.com/license: frjálst að nota, án greiðslu,
// án skyldu um höfundargetningu; ekki selja óbreyttar né gefa í skyn að ljósmyndari mæli með vörunni).
// Gildi = Pexels-myndanúmer. Íslensku réttirnir (plokkfiskur, kjötsúpa, bjúgu) fá AI-myndir síðar → vantar hér.
// Valið eftir lýsingu á Pexels; sjá research_notes/uppskriftamyndir/cands.txt.
export const RECIPE_IMAGES = {
  'aglio-e-olio': 11654236,
  'bakadar-kartoflur-baunir': 4110470,
  'baunasupa': 17200447,
  'carbonara': 31779533,
  'chana-masala': 9287035,
  'chili-sin-carne': 28286173,
  'croque-monsieur': 15110224,
  'dahl': 30203314,
  'eggjahraera': 27221311,
  'eggjakaka': 25402351,
  'eggjakaka-spinat-feta': 5639286,
  'fiskibollur': 25315521,
  'fiskurraspi': 34019400,
  'franskt-braud': 4397304,
  'fried-rice': 37241099,
  'frittata': 33922142,
  'graenmetis-wok': 19105514,
  'graenmetisbuff': 7837694,
  'graenmetissupa': 32795462,
  'gulrotarsupa': 33972458,
  'hnetusmjorsnudlur': 4223948,
  'hvitkalssupa': 32912065,
  'kartoflu-bladlaukssupa': 29653177,
  'kartoflukarry': 6544375,
  'kjuklingaleggir-ofni': 10303257,
  'kjuklingasupa': 34326231,
  'linsu-bolognese': 26207761,
  'linsubaunasupa': 40135526,
  'macandcheese': 32083398,
  'maissupa': 6693174,
  'minestrone': 8599861,
  'ommeletta-sveppir': 11929161,
  'pasta-steikt-graenmeti': 31637791,
  'pasta-tomatsosa': 32535025,
  'pesto-pasta': 30910495,
  'pitubraudspizzur': 31596394,
  'ponnukokur': 1439319,
  'pylsupasta': 39022061,
  'pylsur-kartoflumus': 27643042,
  'quesadilla': 15662235,
  'shakshuka': 29843063,
  'steiktar-kartoflur-spaelegg': 34705700,
  'svartbaunaborgarar': 17851938,
  'taco-panna': 4929692,
  'tomat-rjomapasta': 37180268,
  'tomatsupa': 17302314,
  'tortilla-espanola': 14941247,
  'tunfiskpasta': 6896393,
}

// Smámynd (kort) eða stór mynd (uppskriftarsíða). Pexels-myndaþjónn sker og minnkar sjálfur.
export function recipeImage(id, size = 'card') {
  const p = RECIPE_IMAGES[id]
  if (!p) return null
  const [w, h] = size === 'hero' ? [900, 560] : [240, 240]
  return `https://images.pexels.com/photos/${p}/pexels-photo-${p}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`
}
