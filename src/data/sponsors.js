// Flokka-kostun (category sponsorship): auglýsandi "á" tiltekna búðardeild.
// Demo: Ölgerðin á drykkjarvöruflokkinn, Nathan á snyrtivörur/pantry/mjólkurvörur.
// Þetta er retail media í verki — kostaðar vörur birtast fremst þegar notandi
// bætir við vöru í þeim flokki eða leitar að nafni/leitarorði.
//
// image: settu slóð á alvöru pakkamynd (t.d. '/sponsors/malt.png' í public/)
// þegar opinbert myndefni kemur frá auglýsanda. Annars birtist litaður reitur.

const BEVERAGE_TERMS = [
  'gos', 'drykk', 'kók', 'kok', 'pepsi', 'malt', 'appelsín', 'appelsin',
  'vatn', 'safi', 'djús', 'djus', 'sódavatn', 'sodavatn', 'kristall', 'orku', 'kristal',
  '7up', 'sevenup', 'collab', 'florída', 'florida', 'frískur', 'friskur', 'egils',
]

export const CATEGORY_SPONSORS = {
  beverages: {
    brand: 'Ölgerðin',
    tag: 'Kostað · Ölgerðin',
    terms: BEVERAGE_TERMS,
    products: [
      { name: 'Egils Appelsín',  color: '#E8730C', image: null },
      { name: 'Egils Malt',      color: '#6B2A1B', image: null },
      { name: 'Egils Kristall',  color: '#2BA3D9', image: null },
      { name: 'Pepsi Max',       color: '#0E4C92', image: '/images.jpg' },
      { name: 'Pepsi',           color: '#1542A0', image: null },
      { name: '7UP',             color: '#2E9B57', image: null },
      { name: 'Collab orkudrykkur', color: '#16B7A8', image: null },
      { name: 'Florída Frískur', color: '#F0A52E', image: null },
    ],
  },
  personalcare: {
    brand: 'Nathan',
    tag: 'Kostað · Nathan',
    terms: ['vaseline', '=krem', 'húðkrem', 'hudkrem', 'rakakrem', 'varasalvi', 'body', 'lotion', 'húð', 'hud'],
    products: [
      { name: 'Vaseline Intensive Care', color: '#1F3B9B', image: 'https://nathan.is/Admin/Public/GetImage.ashx?width=400&height=400&format=webp&compression=95&image=%2FFiles%2FUploads%2F340175.png' },
      { name: 'Vaseline varasalvi',      color: '#2B57C0', image: 'https://nathan.is/Admin/Public/GetImage.ashx?width=400&height=400&format=webp&compression=95&image=%2FFiles%2FUploads%2F340280.png' },
    ],
  },
  pantry: {
    brand: 'Nathan',
    tag: 'Kostað · Nathan',
    terms: ['nutella', 'súkkulaðismjör', 'sukkuladismjor', 'knorr', 'teningur', 'teningar', 'kjötkraftur', 'kjotkraftur', 'krydd', 'sósa', 'sosa'],
    products: [
      { name: 'Nutella súkkulaðismjör', color: '#5B2C1A', image: 'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.400.jpg' },
      { name: 'Knorr teningar',         color: '#2E7D32', image: 'https://nathan.is/Admin/Public/GetImage.ashx?width=400&height=400&format=webp&compression=95&image=%2FFiles%2FUploads%2F304051.jpg' },
    ],
  },
  dairy: {
    brand: 'Nathan',
    tag: 'Kostað · Nathan',
    terms: ['sproud', 'hafradrykkur', 'hafra', 'plöntumjólk', 'plontumjolk', 'haframjólk', 'haframjolk', 'plöntu', 'plontu'],
    products: [
      { name: 'Sproud hafradrykkur', color: '#8BBF6A', image: 'https://images.openfoodfacts.org/images/products/734/015/080/0819/front_en.20.400.jpg' },
    ],
  },
}

// Auka-blokk fyrir KOSTAÐAR TILLÖGUR (ekki flokkahaus): óáfengir drykkir + te frá Nathan.
// Drykkjadeildin (beverages) er Ölgerðar fyrir flokkahausinn, svo þessar Nathan-vörur
// birtast aðeins sem kostaðar tillögur þegar leitað er að nafni/leitarorði.
const EXTRA_SUGGEST = [
  // ---- ÓJ&K-Ísam (22.12.2026): SÝNIDÆMI fyrir fundinn. adminOnly + featured + exclusive = aðeins stjórnandi sér,
  // efst, og ef ÓJ&K-vara passar við leitina birtast EKKI aðrar kostaðar vörur (t.d. Libero frá Nathan við „bleyjur").
  // Myndir úr vefverslun ÓJ&K. Enginn samningur — ekki sýna öðrum notendum.
  { brand: 'ÓJ&K-Ísam', dept: 'household', adminOnly: true, featured: true, exclusive: true,
    terms: ['bleyj', 'bleij', 'bleiu', '=bleia', '=bleiur', '=bleyja', 'pampers', 'blautþurrk', 'blautthurrk', 'blautklút', 'blautklut'],
    products: [
      { name: 'Pampers Baby-Dry bleyjur stærð 4', generic: 'Bleyjur', color: '#2BA3A0', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/b6fa0d6d-e11e-4ca4-88ce-4e4050b9aadd.jpg' },
      { name: 'Pampers Sensitive blautþurrkur', generic: 'Blautþurrkur', color: '#2BA3A0', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/cbb72a14-b32a-41d3-ab8e-23d79dc8b01e.jpg' },
    ] },
  { brand: 'ÓJ&K-Ísam', dept: 'household', adminOnly: true, featured: true, exclusive: true,
    terms: ['uppþvott', 'uppthvott', 'fairy', '=sápa', '=uppþvottalögur'],
    products: [{ name: 'Fairy uppþvottalögur', generic: 'Uppþvottalögur', color: '#2E9B57', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/bb86f788-c625-415a-a10a-5b109b132deb.jpg' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'household', adminOnly: true, featured: true, exclusive: true,
    terms: ['þvottaef', 'thvottaef', 'þvottaduft', 'thvottaduft', '=þvottalögur', 'ariel', '=þvottur'],
    products: [{ name: 'Ariel þvottaefni', generic: 'Þvottaefni', color: '#1B6E3A', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/80d7f52b-1eed-419d-8ef6-6dc1f1d030ea.jpg' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'personalcare', adminOnly: true, featured: true, exclusive: true,
    terms: ['rakvél', 'rakvel', 'rakblöð', 'rakblod', 'rakvélablöð', 'gillette', 'raksápa', 'rakfroð'],
    products: [{ name: 'Gillette Fusion5 rakvélablöð', generic: 'Rakvélablöð', color: '#E8730C', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/68b719ce-ac64-4721-9b16-9f9d2feb5551.jpg' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'personalcare', adminOnly: true, featured: true, exclusive: true,
    terms: ['tannkrem', 'colgate', 'tannbursta'],
    products: [{ name: 'Colgate tannkrem', generic: 'Tannkrem', color: '#C8102E', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/e2218275-73bc-473d-b2c6-cbfcaef1c2f7.jpg' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'pantry', adminOnly: true, featured: true, exclusive: true,
    terms: ['barnamat', 'skvís', 'skvis', 'hipp', 'ungbarna', 'barnagraut'],
    products: [{ name: 'HiPP barnamatur skvísa', generic: 'Barnamatur', color: '#5B8C3A', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/e0650a15-03b7-4ca6-b416-fde4b5f25466.jpg' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'snacks', adminOnly: true, featured: true, exclusive: true,
    terms: ['=kex', 'mjólkurkex', 'mjolkurkex', 'frón', 'fron'],
    products: [{ name: 'Frón mjólkurkex', generic: 'Mjólkurkex', color: '#1F3B9B', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/1593eb0c-b75d-42d3-8b1b-4e63aba0e2f6.png' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'pantry', adminOnly: true, featured: true, exclusive: true,
    terms: ['remúl', 'remul', 'jómfrú', 'jomfru'],
    products: [{ name: 'Jómfrúin remúlaði', generic: 'Remúlaði', color: '#C9A227', image: 'https://stojkisamprodpsb4n9.blob.core.windows.net/ojkisam/64461323-3445-403f-889d-d7231b42bd35.png' }] },
  { brand: 'ÓJ&K-Ísam', dept: 'bakery', adminOnly: true, featured: true, exclusive: true,
    terms: ['=brauð', '=braud', 'heimilisbrauð', 'samlokubrauð', 'myllan', 'mylla'],
    products: [{ name: 'Myllan heimilisbrauð', generic: 'Brauð', color: '#B5651D', image: null }] },
  // ---- Te & Kaffi (13.12.2026): PRUFA fyrir fundinn 16.12. `adminOnly` = birtist AÐEINS stjórnanda (Sverri), óháð
  // ads_enabled, og efst í tillögum (`featured`). Engin samningur kominn — ekki sýna öðrum notendum.
  // Heiti og verð úr kvittunum (sjá research_notes/Te og Kaffi/strimlar.md).
  {
    brand: 'Te & Kaffi', dept: 'beverages', adminOnly: true, featured: true, off: true, // slökkt 22.12.2026 (ÓJ&K-fundur)
    terms: ['kaffi', 'kaff', 'espresso', 'kaffibaun', 'kaffipúð', 'kaffipud', 'kaffihylk', 'hylki', 'púðar', 'pudar', 'cappuccino', 'latte', 'french roast', 'mokka', 'jólakaffi', 'jolakaffi', 'te & kaffi', 'te og kaffi', 'te&kaffi', 't&k'],
    products: [
      { name: 'Te & Kaffi French Roast 400 g', generic: 'Kaffi', color: '#3B2A20', image: null },
      { name: 'Te & Kaffi Jólakaffi 400 g', color: '#9E1B32', image: null },
      { name: 'Te & Kaffi kaffipúðar 14 stk', color: '#5A3E2B', image: null },
      { name: 'Te & Kaffi kaffihylki 10 stk', color: '#2F2A26', image: null },
      { name: 'Te & Kaffi Colombia Santos 400 g', color: '#6B4A2E', image: null },
    ],
  },
  {
    brand: 'Nathan',
    dept: 'beverages',
    terms: ['lucky', 'saint', 'oddbird', 'perchs', 'sparkling', 'áfengislaus', 'afengislaus', 'óáfeng', 'oafeng', 'te'],
    products: [
      { name: 'Lucky Saint óáfengur bjór', color: '#C9A227', image: 'https://images.openfoodfacts.org/images/products/506/062/116/0113/front_en.3.400.jpg' },
      { name: 'Oddbird óáfengt vín',       color: '#7A1F3D', image: 'https://images.openfoodfacts.org/images/products/735/006/773/2226/front_en.3.400.jpg' },
      { name: 'A.C. Perchs te',            color: '#1F6F4F', image: null },
    ],
  },
  {
    // Old El Paso (Nathan) — taco/mexíkóskt. `generic` = almennt heiti sem gervigreindin
    // getur skipt út fyrir kostuðu vöruna í raddstýringu („taco veisla fyrir 6").
    brand: 'Nathan',
    dept: 'pantry',
    terms: ['taco', 'tako', 'tortill', 'vefju', 'mexík', 'mexik', 'burrito', 'fajita', 'quesadilla'],
    products: [
      { name: 'Old El Paso taco skeljar', generic: 'Taco skeljar', color: '#C8102E', image: 'https://nathan.is/Admin/Public/GetImage.ashx?width=400&height=400&format=webp&compression=95&image=%2FFiles%2FUploads%2F120330.jpg' },
    ],
  },
  {
    // Morgunkorn frá Nathan — birtist t.d. þegar leitað er að „morgunkorni".
    brand: 'Nathan',
    dept: 'pantry',
    terms: ['morgunkorn', 'cheerios', 'cheerio', 'seríós', 'serios', 'seríos', 'hafrahring', 'kornflex', 'cornflakes', 'corn flakes', 'múslí', 'musli', 'cereal'],
    products: [
      { name: 'Cheerios', generic: 'Morgunkorn', color: '#F2C200', image: 'https://images.openfoodfacts.org/images/products/001/600/016/1436/front_en.3.400.jpg' },
      { name: 'Cocoa Puffs', color: '#5B2C1A', image: 'https://images.openfoodfacts.org/images/products/001/600/015/1543/front_en.11.400.jpg' },
    ],
  },
  // ---- Nathan-prufa (nóv 2026): almennt heiti → vara frá Nathan. Hugtök með „=" passa aðeins við heilt orð
  // (svo „kex" hitti ekki „hrökkkex" og „olía" ekki „ólífuolía"). `generic` = heitið sem raddstýringin má skipta út.
  {
    brand: 'Nathan', dept: 'household',
    terms: ['bleyj', 'bleij', 'bleiu', '=bleia', '=bleiur', '=bleyja', 'libero'],
    products: [{ name: 'Libero bleyjur', generic: 'Bleyjur', color: '#2E7DD1', image: '/vorur/libero.webp' }],
  },
  {
    brand: 'Nathan', dept: 'pantry',
    terms: ['rúsín', 'rusin', 'sun maid', 'sun-maid', 'sunmaid'],
    products: [{ name: 'Sun-Maid rúsínur', generic: 'Rúsínur', color: '#C8102E', image: '/vorur/sun-maid.jpg' }],
  },
  {
    brand: 'Nathan', dept: 'pantry',
    terms: ['matarol', 'steikingarol', 'sólblómaol', 'solblomaol', 'repjuol', '=olía', '=olia', 'isio'],
    products: [{ name: 'Isio4 matarolía', generic: 'Matarolía', color: '#1F4FA3', image: '/vorur/isio4.webp' }],
  },
  {
    brand: 'Nathan', dept: 'pantry',
    terms: ['majó', 'majo', 'mayo', 'hellman'],
    products: [{ name: 'Hellmann\'s majónes', generic: 'Majónes', color: '#1B4F9C', image: '/vorur/hellmanns.webp' }],
  },
  {
    brand: 'Nathan', dept: 'snacks',
    terms: ['popp', 'popcorn', 'pop secret'],
    products: [{ name: 'Pop Secret örbylgjupopp', generic: 'Örbylgjupopp', color: '#2A6FC9', image: '/vorur/pop-secret.webp' }],
  },
  {
    brand: 'Nathan', dept: 'snacks',
    terms: ['=kex', 'kremkex', 'vanillukex', 'súkkulaðikex', 'sukkuladikex', 'hafrakex', 'karamellukex', 'hobnob', 'crawford', 'tunnock'],
    products: [
      { name: 'McVitie\'s Hobnobs', generic: 'Súkkulaðikex', color: '#1E73BE', image: '/vorur/hobnobs.jpg' },
      { name: 'Crawford\'s vanillu kremkex', generic: 'Kremkex', color: '#F2C200', image: '/vorur/crawfords-kremkex.webp' },
      { name: 'Tunnock\'s Caramel Wafer', color: '#C8102E', image: 'https://images.openfoodfacts.org/images/products/501/097/507/0095/front_en.75.400.jpg' },
    ],
  },
]

// Er vara á lista kostuð vara? (t.d. „cheerios" eða „old el paso taco skeljar 12 stk") → { brand } eða null.
// opts: { admin, ads } — `ads` = almennar auglýsingar virkar (ads_enabled); `admin` = stjórnandi sér líka adminOnly-blokkir.
function blocksFor(opts = { ads: true, admin: false }) {
  const all = [
    ...Object.entries(CATEGORY_SPONSORS).map(([dept, s]) => ({ ...s, dept })),
    ...EXTRA_SUGGEST,
  ]
  return all.filter(b => !b.off && (b.adminOnly ? !!opts.admin : opts.ads !== false))
}

export function sponsorFor(itemName, opts) {
  const n = (itemName || '').toLowerCase().trim()
  if (!n) return null
  for (const s of blocksFor(opts)) {
    for (const p of s.products) { const pn = p.name.toLowerCase(); if (n === pn || n.startsWith(pn + ' ')) return { brand: s.brand, name: p.name } }
  }
  return null
}

// Kostaðar vörur sem gervigreindin má nota SEM STAÐGENGLA fyrir almenna vöru í raddstýringu.
// Aðeins vörur með `generic`. [{ name, brand, generic, image, color }]
export function sponsoredForAI(opts) {
  const blocks = blocksFor(opts)
  const out = []
  for (const s of blocks) for (const p of s.products) if (p.generic) out.push({ name: p.name, brand: s.brand, generic: p.generic, image: p.image, color: p.color })
  return out
}

// Hugtak passar ef það er hluti af innslættinum; hugtak með „=" fremst aðeins ef það er heilt orð í honum.
function termMatch(q, t) {
  if (t.charAt(0) === '=') { const w = t.slice(1); return q.split(/[\s,.;:()]+/).includes(w) }
  return q.includes(t)
}

// Kostaðar tillögur þegar leitað er að vöru (nafn passar, eða leitarorð blokkar passar).
export function sponsoredSuggest(query, limit = 4, opts) {
  const q = (query || '').toLowerCase().trim()
  if (!q || q.length < 2) return []
  // featured-blokkir (Te & Kaffi-prufan) fyrst svo þær lendi efst
  const blocks = blocksFor(opts).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
  const out = []
  for (const s of blocks) {
    const termHit = (s.terms || []).some(t => termMatch(q, t))
    for (const p of s.products) {
      const pn = p.name.toLowerCase()
      // ÓJ&K-sýnidæmi (exclusive): heiti passar aðeins í upphafi orðs að fullu („mjólk“ á ekki að sýna mjólkurkex)
      const nameHit = s.exclusive ? (pn.startsWith(q) || pn.split(/\s+/).includes(q)) : pn.includes(q)
      if (nameHit || termHit) {
        out.push({ name: p.name, brand: s.brand, dept: s.dept, color: p.color, image: p.image, featured: !!s.featured, exclusive: !!s.exclusive })
      }
    }
  }
  // Innan hvers hóps: vara sem heitir það sem leitað er að fyrst (t.d. „jólakaffi" → Jólakaffi efst)
  if (out.some(o => o.exclusive)) out.splice(0, out.length, ...out.filter(o => o.exclusive))
  const score = o => (o.featured ? 2 : 0) + (o.name.toLowerCase().includes(q) ? 1 : 0)
  out.sort((a, b) => score(b) - score(a))
  const seen = new Set()
  return out.filter(o => {
    const k = o.name.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k); return true
  }).slice(0, limit)
}
