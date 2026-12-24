// Gagnalag appsins. Eitt viðmót, tvær útfærslur:
//  - Staðbundið (localStorage): virkar strax, engin uppsetning.
//  - Ský (Supabase): margir notendur, deiling, rauntíma-samstilling.
import { supabase, isCloud } from './supabaseClient.js'
import { departmentFor } from '../data/products.js'

const LS_KEY = 'korfan.lists.v1'
const KIDS_KEY = 'korfan.kids'
const uid = () => Math.random().toString(36).slice(2, 10)

// Tilvísun á einstakling: annað hvort innskráður notandi eða krakka-prófíll.
//  - null/undefined  → enginn
//  - strengur        → notanda-id (eldri kallanir)
//  - { kind, id }     → 'user' eða 'kid'
function personRef(ref) {
  if (!ref) return { user: null, kid: null }
  if (typeof ref === 'string') return { user: ref, kid: null }
  if (ref.kind === 'kid') return { user: null, kid: ref.id }
  return { user: ref.id || null, kid: null }
}

/* ---------------- Staðbundið (localStorage) ---------------- */
function lsRead() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || null } catch { return null }
}
function lsWrite(lists) { localStorage.setItem(LS_KEY, JSON.stringify(lists)) }

// Kvittana-fingrafar til að þekkja tvítekningar (sama kvittun skönnuð oft).
// Byggt á verslun + dagsetningu + upphæð + vörulínum, svo aðeins SAMA kvittun rekst á.
function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(16).padStart(8, '0')
}
// Er nýtt verslunarheiti sama verslun og eitthvað sem notandinn á þegar, bara í annarri beygingu?
// Sama fjöldi orða, fyrsta orðið (keðjan) eins, og hin orðin eins eða mismuna aðeins í 1–2 síðustu stöfum.
// Skilar eldra heitinu (algengasta) eða null.
export function sameStoreName(name, existing = []) {
  const words = s => String(s || '').toLowerCase().replace(/[.,]/g, ' ').trim().split(/\s+/).filter(Boolean)
  const wordEq = (a, b) => {
    if (a === b) return true
    if (Math.min(a.length, b.length) < 5) return false
    let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++
    return i >= Math.max(a.length, b.length) - 2
  }
  const w = words(name)
  if (w.length < 2) return null
  const counts = {}
  for (const e of existing) {
    if (!e || e === name) { if (e === name) return null; continue }
    const v = words(e)
    if (v.length !== w.length || v[0] !== w[0]) continue
    if (v.every((x, i) => wordEq(x, w[i]))) counts[e] = (counts[e] || 0) + 1
  }
  const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0]
  return best || null
}

export function purchaseFingerprint(p = {}) {
  const store = (p.store || '').toLowerCase().trim()
  const date = p.purchased_at || ''
  const total = Math.round(Number(p.total) || 0)
  const items = (p.items || []).map(i => `${(i.name || '').toLowerCase().trim()}:${Math.round(Number(i.price) || 0)}`).sort().join('|')
  return fnv1a(`${store}|${date}|${total}|${(p.items || []).length}|${items}`)
}

// Para kvittanalínur við verðlaunavörur og reikna cashback (föst upphæð eða hlutfall).
// Normaliserar texta fyrir samanburð: lágstafir, íslenskir stafir einfaldaðir, allt nema a-z0-9 burt.
export function normMatch(s) {
  return (s || '').toLowerCase()
    .replace(/[áàâä]/g, 'a').replace(/[éèê]/g, 'e').replace(/[íìî]/g, 'i')
    .replace(/[óòô]/g, 'o').replace(/[úùû]/g, 'u').replace(/ý/g, 'y')
    .replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/ð/g, 'd').replace(/ö/g, 'o')
    .replace(/[^a-z0-9]/g, '')
}

// Finnur verðlaunavöru sem passar við vöruheiti — öll leitarorð verða að finnast eftir normaliseringu.
export function rewardForName(name, products) {
  const n = normMatch(name)
  if (!n) return null
  return (products || []).find(p => {
    if (p.active === false) return false
    if (p.status && p.status !== 'approved') return false
    // Hvert leitarorð er valkostur (eitt dugar); orð með bili = öll orðin verða að vera í línunni. (Sama og kw_match í SQL.)
    const kws = (p.match_keywords || []).filter(Boolean)
    return kws.some(k => { const ws = String(k).split(/\s+/).map(normMatch).filter(Boolean); return ws.length > 0 && ws.every(w => n.includes(w)) })
  }) || null
}

function matchRewards(items, products) {
  const out = []
  const byId = new Map((products || []).filter(p => p.active !== false).map(p => [p.id, p]))
  for (const it of (items || [])) {
    // 1) AI-pörun úr kvittanalestrinum (Gemini merkti línuna), 2) leitarorð til vara.
    const prod = (it.reward_product_id && byId.get(it.reward_product_id)) || rewardForName(it.name, products)
    if (!prod) continue
    const qty = Number(it.qty) || 1
    const price = Number(it.price) || 0
    const value = prod.reward_type === 'percent'
      ? Math.round(price * (Number(prod.reward_value) || 0) / 100)
      : (Number(prod.reward_value) || 0) * qty
    if (value > 0) out.push({ product_id: prod.id, product_name: prod.name, brand_id: prod.brand_id, qty, value, campaign_id: prod.campaign_id || null })
  }
  return out
}

// Sækir vöruupplýsingar (heiti, stærð, mynd) úr Open Food Facts eftir strikamerki.
async function offLookup(barcode) {
  const code = (barcode || '').replace(/\D/g, '')
  if (!code) return null
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,generic_name,brands,quantity,image_front_url,image_url`)
    const j = await r.json()
    if (!j || j.status !== 1 || !j.product) return null
    const p = j.product
    const brand = (p.brands || '').split(',')[0].trim()
    const name = (p.product_name || p.generic_name || '').trim()
    return {
      name: name || brand || '',
      size: (p.quantity || '').trim(),
      image_url: p.image_front_url || p.image_url || '',
      brand,
    }
  } catch { return null }
}

function lsSeed() {
  const lists = [
    {
      id: uid(), name: 'Vikuinnkaup', type: 'shopping', created_at: Date.now(), shared: false,
      items: [
        { id: uid(), name: 'mjólk', dept: 'dairy', checked: false },
        { id: uid(), name: 'banani', dept: 'produce', checked: false },
        { id: uid(), name: 'kjúklingabringur', dept: 'meat', checked: false },
        { id: uid(), name: 'kaffi', dept: 'pantry', checked: true },
      ],
    },
    { id: uid(), name: 'Matarboð', type: 'shopping', created_at: Date.now() + 1, shared: false, items: [] },
    { id: uid(), name: 'Verkefni heima', type: 'task', created_at: Date.now() + 2, shared: false, items: [] },
  ]
  lsWrite(lists)
  return lists
}

const local = {
  async getLists() { return lsRead() || lsSeed() },
  async createList(name, type = 'shopping') {
    const lists = lsRead() || []
    const list = { id: uid(), name, type, created_at: Date.now(), shared: false, items: [] }
    lsWrite([...lists, list]); return list
  },
  async deleteList(id) { lsWrite((lsRead() || []).filter(l => l.id !== id)) },
  async addItem(listId, name, opts = {}) {
    const { points, dept, weekday, time, assignee, image } = opts
    const lists = lsRead() || []
    const list = lists.find(l => l.id === listId); if (!list) return
    const n = name.toLowerCase().trim()
    if (list.items.some(i => i.name === n)) return
    const rec = weekday === 'daily' ? 'daily' : (weekday ? 'weekly' : 'none')
    const a = personRef(assignee)
    list.items.push({ id: uid(), name: n, dept: dept || departmentFor(name), checked: false, qty: 1, points: points ?? 10, recurrence: rec, weekday: weekday || null, time: time || null, assignee: a.user, assignee_kid: a.kid, due_at: null, completed_by: null, completed_by_kid: null, image_url: image || null })
    lsWrite(lists)
  },
  async setItemDept(listId, itemId, dept) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.dept = dept; lsWrite(lists) }
  },
  async setQty(listId, itemId, qty) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.qty = Math.max(1, qty); lsWrite(lists) }
  },
  async lookupCatalogBarcode(barcode) {
    const c = JSON.parse(localStorage.getItem('korfan.catalog') || '{}')
    for (const v of Object.values(c)) { if (v.barcode && String(v.barcode) === String(barcode)) return { name: v.name, image: v.image || null, dept: v.dept || null } }
    return null
  },
  async setDue(listId, itemId, due) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.due_at = due || null; lsWrite(lists) }
  },
  async setWeekday(listId, itemId, weekday) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.weekday = weekday; it.recurrence = weekday === 'daily' ? 'daily' : 'weekly'; lsWrite(lists) }
  },
  async setTime(listId, itemId, time) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.time = time || null; lsWrite(lists) }
  },
  async getCustomProducts() { return JSON.parse(localStorage.getItem('korfan.customprod') || '[]') },
  async addCustomProduct(name, dept) {
    const list = JSON.parse(localStorage.getItem('korfan.customprod') || '[]').filter(p => p.name !== name.toLowerCase().trim())
    list.push({ name: name.toLowerCase().trim(), dept })
    localStorage.setItem('korfan.customprod', JSON.stringify(list))
  },
  async toggleItem(listId, item) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === item.id)
    if (!it) return
    const recurring = it.recurrence && it.recurrence !== 'none'
    const kidId = it.assignee_kid || null
    if (recurring) { it.checked = false; lsWrite(lists); return }
    const comp = JSON.parse(localStorage.getItem('korfan.comp') || '[]')
    if (!it.checked) {
      it.checked = true; it.completed_by = kidId ? null : 'me'; it.completed_by_kid = kidId
      lsWrite(lists)
      comp.push({ list_id: listId, item_id: it.id, user_id: kidId ? null : 'me', kid_id: kidId, points: it.points ?? 10, completed_at: new Date().toISOString() })
    } else {
      it.checked = false; it.completed_by = null; it.completed_by_kid = null
      lsWrite(lists)
      for (let i = comp.length - 1; i >= 0; i--) { if (comp[i].item_id === it.id) { comp.splice(i, 1); break } }
    }
    localStorage.setItem('korfan.comp', JSON.stringify(comp))
  },
  async setPoints(listId, itemId, points) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.points = points; lsWrite(lists) }
  },
  async setRecurrence(listId, itemId, recurrence) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.recurrence = recurrence; lsWrite(lists) }
  },
  async getCompletions(listId) {
    return (JSON.parse(localStorage.getItem('korfan.comp') || '[]')).filter(c => c.list_id === listId)
  },
  async completeItem(listId, item) {
    const kidId = item.assignee_kid || null
    const comp = JSON.parse(localStorage.getItem('korfan.comp') || '[]')
    comp.push({ list_id: listId, item_id: item.id, user_id: kidId ? null : 'me', kid_id: kidId, points: item.points ?? 10, completed_at: new Date().toISOString() })
    localStorage.setItem('korfan.comp', JSON.stringify(comp))
  },
  async uncompleteItem(listId, item, sinceISO) {
    const comp = JSON.parse(localStorage.getItem('korfan.comp') || '[]')
      .filter(c => !(c.item_id === item.id && c.completed_at >= sinceISO))
    localStorage.setItem('korfan.comp', JSON.stringify(comp))
  },
  async removeItem(listId, itemId) {
    const lists = lsRead() || []
    const list = lists.find(l => l.id === listId); if (!list) return
    list.items = list.items.filter(i => i.id !== itemId); lsWrite(lists)
  },
  async addManyItems(listId, names) { for (const n of names) await local.addItem(listId, n) },
  async getPurchases() {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    return all.sort((a, b) => (b.purchased_at || '').localeCompare(a.purchased_at || ''))
  },
  // Kvittanasafn (staðbundið): engin myndageymsla án innskráningar — ábyrgð/skilafrestur vistast.
  async uploadReceiptImage() { return null },
  async walletList() { return [] }, async walletSave() { throw new Error('local') }, async walletDelete() {}, async walletImageUrl() { return null }, async walletParse() { return null },
  async removeReceiptImage() {},
  async getReceiptUrl() { return null },
  async inboundDomain() { return '' },
  async myReceiptMail() { return null },
  async listMailReceipts() { return [] },
  async getMailReceiptFile() { throw new Error('local') },
  async finishMailReceipt() {},
  async setItemWarranty(itemId, until) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    for (const p of all) for (const it of (p.items || [])) if (it.id === itemId) it.warranty_until = until || null
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async setReturnUntil(purchaseId, until) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    for (const p of all) if (p.id === purchaseId) p.return_until = until || null
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async checkDuplicatePurchase(p) {
    const fp = purchaseFingerprint(p)
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    return all.find(x => x.fingerprint === fp) || null
  },
  async addPurchase(p) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    const rec = {
      id: uid(), list_id: p.list_id || null, store: p.store || '',
      purchased_at: p.purchased_at || new Date().toISOString().slice(0, 10),
      total: p.total ?? null, category: p.category || null, user_id: 'me', fingerprint: purchaseFingerprint(p),
      return_until: p.return_until || null,
      items: (p.items || []).map(i => ({ id: uid(), name: i.name, price: i.price ?? null, qty: i.qty ?? null, category: i.category || null, warranty_until: i.warranty_until || null })),
    }
    all.push(rec); localStorage.setItem('korfan.purchases', JSON.stringify(all)); return rec
  },
  async deletePurchase(id) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]').filter(p => p.id !== id)
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async updatePurchase(id, patch) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    const p = all.find(x => x.id === id)
    if (!p) return
    if (patch.store != null) p.store = patch.store
    if (patch.purchased_at) p.purchased_at = patch.purchased_at
    if (patch.total !== undefined) p.total = patch.total
    if (patch.category !== undefined) p.category = patch.category
    if (patch.items) p.items = patch.items
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async setPurchaseCategory(id, category) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    const p = all.find(x => x.id === id); if (!p) return
    p.category = category || null
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async setItemCategory(itemId, category) {
    const all = JSON.parse(localStorage.getItem('korfan.purchases') || '[]')
    for (const p of all) { const it = (p.items || []).find(i => i.id === itemId); if (it) { it.category = category || null; break } }
    localStorage.setItem('korfan.purchases', JSON.stringify(all))
  },
  async getLearnedCategories() { return JSON.parse(localStorage.getItem('korfan.learned') || '{}') },
  async learnCategory(name, category) {
    const nn = (name || '').toLowerCase().trim(); if (!nn || !category) return
    const m = JSON.parse(localStorage.getItem('korfan.learned') || '{}'); m[nn] = category
    localStorage.setItem('korfan.learned', JSON.stringify(m))
  },
  async getCustomCategories() { return JSON.parse(localStorage.getItem('korfan.expcats') || '[]') },
  async addCustomCategory({ name, icon, color } = {}) {
    const all = JSON.parse(localStorage.getItem('korfan.expcats') || '[]')
    const c = { id: uid(), name: (name || '').trim(), icon: icon || '🏷️', color: color || '#6b7a93' }
    all.push(c); localStorage.setItem('korfan.expcats', JSON.stringify(all)); return c
  },
  async deleteCustomCategory(id) {
    localStorage.setItem('korfan.expcats', JSON.stringify((JSON.parse(localStorage.getItem('korfan.expcats') || '[]')).filter(c => c.id !== id)))
  },
  async upsertCatalog({ barcode, name, image, dept } = {}) {
    if (!name) return
    const c = JSON.parse(localStorage.getItem('korfan.catalog') || '{}')
    c[name.toLowerCase().trim()] = { image: image || null, barcode: barcode || null, dept: dept || null, name }
    localStorage.setItem('korfan.catalog', JSON.stringify(c))
  },
  async getCatalogImages() {
    const c = JSON.parse(localStorage.getItem('korfan.catalog') || '{}')
    return Object.entries(c).map(([name_norm, v]) => ({ name_norm, image_url: v.image }))
  },
  async getGenericImages() {
    const g = JSON.parse(localStorage.getItem('korfan.generic') || '{}')
    return Object.entries(g).filter(([, v]) => v).map(([name_norm, image_url]) => ({ name_norm, image_url }))
  },
  async ensureGenericImage() { return null },
  async setGenericImage() { return null },
  async myStaples() { return { items: [], receipts: 0 } },
  async setStaplePref() {},
  async adminStats() { return null },
  async adminActivity() { return [] },
  async homeSummary() { return { week_points: 0, week_done: 0, feed: [] } },
  async duplicateList(id, name) {
    const lists = lsRead() || []
    const src = lists.find(l => l.id === id)
    const nl = {
      id: uid(), name: name || ((src ? src.name : 'Listi') + ' (afrit)'),
      type: src ? src.type : 'shopping', created_at: Date.now(), shared: false,
      items: (src ? src.items : []).map(i => ({ id: uid(), name: i.name, dept: i.dept, checked: false })),
    }
    lsWrite([...lists, nl]); return nl
  },
  async renameList(id, name) {
    const lists = lsRead() || []
    const l = lists.find(x => x.id === id); if (l) { l.name = name; lsWrite(lists) }
  },
  async recordRecipeUse(recipeId) {
    const u = JSON.parse(localStorage.getItem('korfan.uses') || '{}')
    u[recipeId] = (u[recipeId] || 0) + 1
    localStorage.setItem('korfan.uses', JSON.stringify(u))
  },
  async getMyRecipeUses() {
    const u = JSON.parse(localStorage.getItem('korfan.uses') || '{}')
    return Object.entries(u).map(([recipe_id, uses]) => ({ recipe_id, uses }))
  },
  async getPopular() {
    const u = JSON.parse(localStorage.getItem('korfan.uses') || '{}')
    return Object.entries(u).map(([recipe_id, total]) => ({ recipe_id, total }))
  },
  async getRatingStats() {
    const r = JSON.parse(localStorage.getItem('korfan.ratings') || '{}')
    return Object.entries(r).map(([recipe_id, stars]) => ({ recipe_id, avg_stars: stars, num: 1 }))
  },
  async getMyRatings() {
    const r = JSON.parse(localStorage.getItem('korfan.ratings') || '{}')
    return Object.entries(r).map(([recipe_id, stars]) => ({ recipe_id, stars }))
  },
  async rateRecipe(recipeId, stars) {
    const r = JSON.parse(localStorage.getItem('korfan.ratings') || '{}')
    r[recipeId] = stars
    localStorage.setItem('korfan.ratings', JSON.stringify(r))
  },
  async getRecipes() {
    return (JSON.parse(localStorage.getItem('korfan.recipes') || '[]')).map(r => ({ ...r, custom: true, mine: true }))
  },
  async createRecipe(data) {
    const list = JSON.parse(localStorage.getItem('korfan.recipes') || '[]')
    const r = { id: uid(), ...data }
    list.unshift(r); localStorage.setItem('korfan.recipes', JSON.stringify(list))
    return r
  },
  async deleteRecipe(id) {
    const list = JSON.parse(localStorage.getItem('korfan.recipes') || '[]').filter(r => r.id !== id)
    localStorage.setItem('korfan.recipes', JSON.stringify(list))
  },
  async getListMembers() { return [{ user_id: 'me', name: 'Ég' }] },
  async getKids(listId) {
    return (JSON.parse(localStorage.getItem(KIDS_KEY) || '[]')).filter(k => k.list_id === listId)
  },
  async createKid(listId, { name, color, avatar_url } = {}) {
    const kids = JSON.parse(localStorage.getItem(KIDS_KEY) || '[]')
    const k = { id: uid(), list_id: listId, name: (name || '').trim(), color: color || null, avatar_url: avatar_url || null }
    kids.push(k); localStorage.setItem(KIDS_KEY, JSON.stringify(kids)); return k
  },
  async updateKid(id, patch = {}) {
    const kids = JSON.parse(localStorage.getItem(KIDS_KEY) || '[]')
    const k = kids.find(x => x.id === id); if (!k) return
    if (patch.name != null) k.name = patch.name.trim()
    if (patch.color !== undefined) k.color = patch.color
    if (patch.avatar_url !== undefined) k.avatar_url = patch.avatar_url
    localStorage.setItem(KIDS_KEY, JSON.stringify(kids))
  },
  async deleteKid(id) {
    const kids = JSON.parse(localStorage.getItem(KIDS_KEY) || '[]').filter(x => x.id !== id)
    localStorage.setItem(KIDS_KEY, JSON.stringify(kids))
  },
  async setItemImage(listId, itemId, image) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { it.image_url = image || null; lsWrite(lists) }
  },
  // ---- Skema sem áþreifanleg vika (staðbundið) ----
  // Býr til sjálfstæð verk (recurrence 'none') — daglega = ein lína á hvern valinn dag.
  async addScheduleTasks(listId, name, { days = ['mon'], time, assignee, points, image } = {}) {
    const lists = lsRead() || []
    const list = lists.find(l => l.id === listId); if (!list) return
    const n = (name || '').toLowerCase().trim(); if (!n) return
    const a = personRef(assignee)
    for (const wd of days) {
      list.items.push({ id: uid(), name: n, dept: 'other', checked: false, qty: 1, points: points ?? 10, recurrence: 'none', weekday: wd, time: time || null, assignee: a.user, assignee_kid: a.kid, due_at: null, completed_by: null, completed_by_kid: null, image_url: image || null })
    }
    lsWrite(lists)
  },
  // Byrja nýja viku: af-haka öll verk en halda afrekum (stigasögu).
  async resetWeek(listId) {
    const lists = lsRead() || []
    const list = lists.find(l => l.id === listId); if (!list) return
    for (const it of list.items) { it.checked = false; it.completed_by = null; it.completed_by_kid = null }
    lsWrite(lists)
  },
  // ---- Verðlaunabúð (staðbundið) ----
  async getRewards(listId) {
    return (JSON.parse(localStorage.getItem('korfan.rewards') || '[]')).filter(r => r.list_id === listId && r.active !== false)
  },
  async createReward(listId, { title, emoji, cost } = {}) {
    const all = JSON.parse(localStorage.getItem('korfan.rewards') || '[]')
    const r = { id: uid(), list_id: listId, title: (title || '').trim(), emoji: emoji || null, cost: Math.max(0, cost ?? 50), active: true }
    all.push(r); localStorage.setItem('korfan.rewards', JSON.stringify(all)); return r
  },
  async updateReward(id, patch = {}) {
    const all = JSON.parse(localStorage.getItem('korfan.rewards') || '[]')
    const r = all.find(x => x.id === id); if (!r) return
    if (patch.title != null) r.title = patch.title.trim()
    if (patch.emoji !== undefined) r.emoji = patch.emoji
    if (patch.cost != null) r.cost = Math.max(0, patch.cost)
    if (patch.active !== undefined) r.active = patch.active
    localStorage.setItem('korfan.rewards', JSON.stringify(all))
  },
  async deleteReward(id) {
    localStorage.setItem('korfan.rewards', JSON.stringify(
      (JSON.parse(localStorage.getItem('korfan.rewards') || '[]')).filter(r => r.id !== id)))
  },
  async getRedemptions(listId) {
    return (JSON.parse(localStorage.getItem('korfan.redemptions') || '[]')).filter(r => r.list_id === listId)
  },
  async redeemReward(listId, reward, person) {
    const all = JSON.parse(localStorage.getItem('korfan.redemptions') || '[]')
    const a = personRef(person)
    const rec = { id: uid(), list_id: listId, reward_id: reward.id, title: reward.title, cost: reward.cost ?? 0, user_id: a.user, kid_id: a.kid, redeemed_at: new Date().toISOString() }
    all.push(rec); localStorage.setItem('korfan.redemptions', JSON.stringify(all)); return rec
  },
  async deleteRedemption(id) {
    localStorage.setItem('korfan.redemptions', JSON.stringify(
      (JSON.parse(localStorage.getItem('korfan.redemptions') || '[]')).filter(r => r.id !== id)))
  },
  async createInvite() { throw new Error('local') },
  async leaveList() { throw new Error('local') },
  async removeMember() { throw new Error('local') },
  async setHousehold() { throw new Error('local') },
  async myHousehold() { return [] },
  async mailAuto() { return false },
  async setMailAuto() { throw new Error('local') },
  async createHousehold() { throw new Error('local') },
  async setShareReceipts() { throw new Error('local') },
  async guestMergeToken() { return null },
  async claimGuest() { return null },
  async acceptInvite() { return null },
  async hasSharedList() { return false },
  async recordAttribution() {},
  async savePushSubscription() {},
  async deleteMyAccount() { return { ok: false, reason: 'local' } },
  async myRestock() { return [] }, async dismissRestock() {},
  async removePushSubscription() {},
  async getNotifSettings() {
    return JSON.parse(localStorage.getItem('korfan.notif') || 'null') || { push_enabled: false, daily_tasks: false, daily_tasks_hour: 16, weekly_summary: true, quiet_start: 21, quiet_end: 8 }
  },
  async setNotifSettings(patch) {
    const cur = JSON.parse(localStorage.getItem('korfan.notif') || '{}')
    localStorage.setItem('korfan.notif', JSON.stringify({ ...cur, ...patch }))
  },
  async setItemReminder(itemId, { enabled, at } = {}) {
    const lists = lsRead() || []
    for (const l of lists) { const it = (l.items || []).find(i => i.id === itemId); if (it) { it.reminder_enabled = !!enabled; it.reminder_at = at || null; lsWrite(lists); break } }
  },
  async setItemReminderFull(itemId, { enabled, time, due, weekday } = {}) {
    const lists = lsRead() || []
    for (const l of lists) { const it = (l.items || []).find(i => i.id === itemId); if (it) { it.reminder_enabled = !!enabled; if (time !== undefined) it.time = time || null; if (due !== undefined) it.due_at = due || null; if (weekday !== undefined) it.weekday = weekday || null; lsWrite(lists); break } }
  },
  async getMyProfile() { return JSON.parse(localStorage.getItem('korfan.profile') || 'null') },
  async updateProfile(p) { localStorage.setItem('korfan.profile', JSON.stringify(p)) },
  async recordConsent(version) { const p = JSON.parse(localStorage.getItem('korfan.profile') || '{}'); p.consent_at = new Date().toISOString(); p.consent_version = version || 'v1'; localStorage.setItem('korfan.profile', JSON.stringify(p)) },
  async getAppSettings() { return JSON.parse(localStorage.getItem('korfan.appsettings') || '{"ads_enabled":false}') },
  async setAppSetting(key, value) { const s = JSON.parse(localStorage.getItem('korfan.appsettings') || '{}'); s[key] = value; localStorage.setItem('korfan.appsettings', JSON.stringify(s)) },
  async logPageview() {},
  async adminPageviews() { return null }, async adminFunnel() { return null }, async adminLanding() { return null }, async adminLive() { return null }, async adminFeatures() { return null }, async noteSession() {}, async scanStats() { return null },
  async getRewardData() { return { brands: [], products: [], offers: [] } },
  async getMyRewards() { return { balance: 0, pending: 0, approved: 0, items: [] } },
  async addRewardBrand() {}, async addRewardProduct() {}, async updateRewardProduct() {},
  async deleteRewardProduct() {}, async addRewardOffer() {}, async deleteRewardOffer() {},
  async uploadRewardImage() { throw new Error('local') },
  async lookupBarcode(bc) { return offLookup(bc) },
  async getRewardCatalog() { return [] },
  async getRewardMatchList() { return [] },
  async getRewardBrands() { return [] },
  async brandDashboard() { return null },
  async brandInsights() { return null },
  async myBrand() { return null },
  async brandCampaigns() { return [] },
  async brandProducts() { return [] }, async brandLiveCounts() { return null }, async reviewRewardProduct() {},
  async pointsAvailable() { return 0 }, async requestRedemption() { return { ok: false, reason: 'local' } }, async myRedemptions() { return [] }, async adminRedemptions() { return [] }, async adminUserReceipts() { return [] }, async reviewRedemption() {}, async markDelivered() {}, async brandRedemptions() { return [] },
  async myPilot() { return { member: true, pilot_only: false } }, async joinPilot() { return { ok: false, reason: 'local' } }, async pilotOverview() { return [] }, async addPilotInvite() {}, async setPilotInviteActive() {}, async pilotEmails() { return [] }, async addPilotEmails() { return { added: 0, invalid: [] } }, async removePilotEmail() {},
  async addCampaign() { throw new Error('local') }, async updateCampaign() {}, async deleteCampaign() {}, async retryPendingAwards() { return 0 },
  async brandPrizes() { return [] }, async addPrize() { throw new Error('local') }, async updatePrize() {}, async addPrizeCodes() { return { added: 0 } }, async generatePrizeCodes() { return { generated: 0 } }, async setPrizePin() { return { ok: false } }, async myCampaigns() { return [] }, async myAwards() { return [] }, async adminAwards() { return [] }, async reviewAward() {},
  async getBrandMembers() { return [] }, async addBrandMember() {}, async removeBrandMember() {},
  async getReceiptTerms() { return [] },
  async assignItem(listId, itemId, person) {
    const lists = lsRead() || []
    const it = lists.find(l => l.id === listId)?.items.find(i => i.id === itemId)
    if (it) { const a = personRef(person); it.assignee = a.user; it.assignee_kid = a.kid; lsWrite(lists) }
  },
  async shareList() { throw new Error('local') }, // deiling krefst innskráningar
  async sendInviteEmail() { return 'error' },
  async kronanStatus() { return null }, async kronanSetToken() { return { ok: false } }, async kronanClearToken() { return { ok: false } },
  subscribe() { return () => {} },
}

/* ---------------- Ský (Supabase) ---------------- */
// Gildandi stig vöru í dag: herferð í gangi yfirskrifar grunnstig; annars gilda grunnstig vörunnar
// (sama regla og award_purchase á netþjóni). Lesið úr opinberri sýn sem sýnir aðeins herferðir í gildi, ekki budget/þök.
async function withLiveCampaigns(prods) {
  if (!prods || !prods.length) return prods || []
  const { data: camps } = await supabase.from('reward_campaigns_public').select('brand_id,product_id,reward_type,reward_value,created_at')
  const all = camps || []
  return prods.map(p => {
    const live = all.filter(c => c.brand_id === p.brand_id && (!c.product_id || c.product_id === p.id))
      .sort((a, b) => (a.product_id ? 0 : 1) - (b.product_id ? 0 : 1) || String(a.created_at).localeCompare(String(b.created_at)))[0]
    return live ? { ...p, reward_type: live.reward_type, reward_value: live.reward_value, in_campaign: true } : { ...p, in_campaign: false }
  })
}

// Kaup sem fengu ekki award_purchase-svar (net datt út eftir vistun). Geymt á tækinu, reynt aftur síðar.
const pendingAwards = {
  key: 'korfan.pendingAwards',
  list() { try { return JSON.parse(localStorage.getItem(this.key) || '[]') } catch { return [] } },
  add(id) { const l = this.list(); if (!l.includes(id)) { l.push(id); try { localStorage.setItem(this.key, JSON.stringify(l.slice(-20))) } catch {} } },
  remove(id) { try { localStorage.setItem(this.key, JSON.stringify(this.list().filter(x => x !== id))) } catch {} },
}

const cloud = {
  async getLists() {
    const { data: lists, error } = await supabase.from('lists').select('*').order('created_at') // * tekur owner og is_household með
    if (error) throw error
    const ids = (lists || []).map(l => l.id)
    if (!ids.length) return []
    // Keyptar vörur sem hafa verið hreinsaðar sjálfkrafa (archived_at) eru geymdar fyrir mælingar en ekki sýndar
    const { data: items } = await supabase.from('list_items').select('*').in('list_id', ids).is('archived_at', null)
    const { data: members } = await supabase.from('list_members').select('list_id').in('list_id', ids)
    const counts = {}
    for (const m of members || []) counts[m.list_id] = (counts[m.list_id] || 0) + 1
    return (lists || []).map(l => ({
      ...l,
      shared: (counts[l.id] || 0) > 1,
      items: (items || []).filter(i => i.list_id === l.id),
    }))
  },
  async createList(name, type = 'shopping') {
    const { data: { user } } = await supabase.auth.getUser()
    const { data, error } = await supabase.from('lists').insert({ name, owner: user.id, type }).select().single()
    if (error) throw error
    const { error: mErr } = await supabase.from('list_members').insert({ list_id: data.id, user_id: user.id, role: 'owner' })
    if (mErr) throw mErr
    return { ...data, shared: false, items: [] }
  },
  async deleteList(id) {
    const { data, error } = await supabase.from('lists').delete().eq('id', id).select('id')
    if (error) throw error
    if (!data || !data.length) throw new Error('Aðeins eigandi getur eytt listanum')
  },
  // Fara af lista sem einhver annar á / eigandi fjarlægir meðlim / heimilislisti (kvittanir, krakkar og verðlaun deilast)
  async leaveList(id) { const { error } = await supabase.rpc('leave_list', { p_list: id }); if (error) throw error },
  async removeMember(listId, userId) { const { error } = await supabase.rpc('remove_member', { p_list: listId, p_user: userId }); if (error) throw error },
  async setHousehold(listId, on) { const { error } = await supabase.rpc('set_household', { p_list: listId, p_on: !!on }); if (error) throw error },
  // HEIMILI (1.12.2026): heimilislisti = sameiginlegur listi + kvittanir þeirra sem SJÁLFIR samþykkja að deila (list_members.share_receipts).
  // myHousehold → [{ list_id, name, owner, i_share, members: [{ id, name, me, shares, owner }] }]
  async myHousehold() { const { data, error } = await supabase.rpc('my_household'); if (error) throw error; return data || [] },
  async createHousehold(name) { const { data, error } = await supabase.rpc('create_household', name ? { p_name: name } : {}); if (error) throw error; return data },
  async setShareReceipts(listId, on) { const { error } = await supabase.rpc('set_share_receipts', { p_list: listId, p_on: !!on }); if (error) throw error },
  async addItem(listId, name, opts = {}) {
    const { points, dept, weekday, time, assignee, image, sku, price, source } = opts
    const { data: { user } } = await supabase.auth.getUser()
    const row = { list_id: listId, name: name.toLowerCase().trim(), dept: dept || departmentFor(name), checked: false, created_by: user?.id }
    if (sku) { row.ext_sku = String(sku); row.ext_price = Number.isFinite(+price) ? Math.round(+price) : null; row.ext_source = source || 'kronan' }
    // Verðvakt: vara af vefslóð (heiti, mynd og verð lesin af síðunni í edge-fallinu price-watch)
    if (opts.url) {
      row.url = String(opts.url).slice(0, 600); row.ext_source = 'web'
      if (price != null && Number.isFinite(+price)) { row.ext_price = Math.round(+price); row.price_first = row.ext_price }
      if (opts.watchId) row.watch_id = opts.watchId
      if (opts.cur) row.ext_cur = String(opts.cur).slice(0, 3)
    }
    if (opts.qty && +opts.qty > 1) row.qty = Math.min(99, Math.round(+opts.qty))
    if (points != null) row.points = points
    if (weekday) { row.weekday = weekday; row.recurrence = weekday === 'daily' ? 'daily' : 'weekly' }
    if (time) row.time = time
    const a = personRef(assignee)
    if (a.user) row.assignee = a.user
    if (a.kid) row.assignee_kid = a.kid
    if (image) row.image_url = image
    const { error } = await supabase.from('list_items').insert(row)
    if (error) throw error
  },
  async setItemDept(listId, itemId, dept) {
    await supabase.from('list_items').update({ dept }).eq('id', itemId)
  },
  async setQty(listId, itemId, qty) {
    await supabase.from('list_items').update({ qty: Math.max(1, qty) }).eq('id', itemId)
  },
  async lookupCatalogBarcode(barcode) {
    const { data } = await supabase.from('product_catalog').select('name,image_url,dept').eq('barcode', String(barcode)).maybeSingle()
    return data ? { name: data.name, image: data.image_url || null, dept: data.dept || null } : null
  },
  async setDue(listId, itemId, due) {
    await supabase.from('list_items').update({ due_at: due || null }).eq('id', itemId)
  },
  async setWeekday(listId, itemId, weekday) {
    await supabase.from('list_items').update({ weekday, recurrence: weekday === 'daily' ? 'daily' : 'weekly' }).eq('id', itemId)
  },
  async setTime(listId, itemId, time) {
    await supabase.from('list_items').update({ time: time || null }).eq('id', itemId)
  },
  async getCustomProducts() {
    const { data } = await supabase.from('custom_products').select('name,dept')
    return data || []
  },
  async addCustomProduct(name, dept) {
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('custom_products').upsert({ user_id: user.id, name: name.toLowerCase().trim(), dept })
  },
  async toggleItem(listId, item, opts = {}) {
    const { data: { user } } = await supabase.auth.getUser()
    const recurring = item.recurrence && item.recurrence !== 'none'
    const kidId = item.assignee_kid || null
    // Innkaupavörur gefa ekki stig — aðeins verk (opts.chore). Hak á innkaupalista = ein uppfærsla.
    if (opts.chore === false) {
      const { error } = await supabase.from('list_items').update(item.checked
        ? { checked: false, completed_by: null, completed_by_kid: null }
        : { checked: true, completed_by: user?.id || null, completed_by_kid: null }).eq('id', item.id)
      if (error) throw error
      return
    }
    if (!item.checked) {
      // Verk klárað → skrá afrek og gefa stig (krakka ef verk er úthlutað á krakka).
      // Vörn gegn tvískráningu (tvísmellur / stöðu-tvíhleðsla):
      if (!recurring) {
        // Einnota verk: aðeins eitt afrek má vera til. Ef það er þegar skráð, ekki bæta öðru við.
        let dq = supabase.from('completions').select('id').eq('item_id', item.id).limit(1)
        dq = kidId ? dq.eq('kid_id', kidId) : dq.eq('user_id', user?.id)
        const { data: dupe } = await dq
        if (!dupe || !dupe.length) {
          await supabase.from('completions').insert({ list_id: listId, item_id: item.id, points: item.points ?? 10, ...(kidId ? { kid_id: kidId } : { user_id: user?.id }) })
        }
      } else {
        // Endurtekið verk: mörg afrek leyfð, en sleppa ef nákvæmlega eins færsla < 3 sek gömul (tvísmellur).
        const since = new Date(Date.now() - 3000).toISOString()
        let rq = supabase.from('completions').select('id').eq('item_id', item.id).gte('completed_at', since)
        rq = kidId ? rq.eq('kid_id', kidId) : rq.eq('user_id', user?.id)
        const { data: recent } = await rq
        if (!recent || !recent.length) {
          await supabase.from('completions').insert({ list_id: listId, item_id: item.id, points: item.points ?? 10, ...(kidId ? { kid_id: kidId } : { user_id: user?.id }) })
        }
      }
      const { error } = await supabase.from('list_items').update({
        checked: recurring ? false : true,
        completed_by: kidId ? null : user?.id,
        completed_by_kid: kidId,
      }).eq('id', item.id)
      if (error) throw error
    } else {
      // Af-haka (einnota verk) → fjarlægja afrek þess sem kláraði (ekki endilega þess sem smellir)
      const { error } = await supabase.from('list_items').update({ checked: false, completed_by: null, completed_by_kid: null }).eq('id', item.id)
      if (error) throw error
      let q = supabase.from('completions').select('id').eq('item_id', item.id).order('completed_at', { ascending: false }).limit(1)
      if (item.completed_by_kid) q = q.eq('kid_id', item.completed_by_kid)
      else if (item.completed_by) q = q.eq('user_id', item.completed_by)
      else q = kidId ? q.eq('kid_id', kidId) : q.eq('user_id', user?.id)
      const { data: c } = await q
      if (c && c[0]) await supabase.from('completions').delete().eq('id', c[0].id)
    }
  },
  async setPoints(listId, itemId, points) {
    await supabase.from('list_items').update({ points }).eq('id', itemId)
  },
  async setRecurrence(listId, itemId, recurrence) {
    await supabase.from('list_items').update({ recurrence }).eq('id', itemId)
  },
  async getCompletions(listId) {
    const { data } = await supabase.from('completions').select('item_id,user_id,kid_id,points,completed_at').eq('list_id', listId)
    return data || []
  },
  async completeItem(listId, item) {
    const { data: { user } } = await supabase.auth.getUser()
    const kidId = item.assignee_kid || null
    // Vörn gegn tvískráningu: sleppa ef nákvæmlega eins færsla < 3 sek gömul.
    const since = new Date(Date.now() - 3000).toISOString()
    let rq = supabase.from('completions').select('id').eq('item_id', item.id).gte('completed_at', since)
    rq = kidId ? rq.eq('kid_id', kidId) : rq.eq('user_id', user?.id)
    const { data: recent } = await rq
    if (recent && recent.length) return
    const comp = { list_id: listId, item_id: item.id, points: item.points ?? 10 }
    if (kidId) comp.kid_id = kidId; else comp.user_id = user?.id
    await supabase.from('completions').insert(comp)
  },
  async uncompleteItem(listId, item, sinceISO) {
    const { data: { user } } = await supabase.auth.getUser()
    const kidId = item.assignee_kid || null
    let q = supabase.from('completions').delete().eq('item_id', item.id).gte('completed_at', sinceISO)
    q = kidId ? q.eq('kid_id', kidId) : q.eq('user_id', user?.id)
    await q
  },
  async removeItem(listId, itemId) { const { error } = await supabase.from('list_items').delete().eq('id', itemId); if (error) throw error },
  async addManyItems(listId, names) {
    const { data: { user } } = await supabase.auth.getUser()
    const rows = names.map(n => ({ list_id: listId, name: n.toLowerCase().trim(), dept: departmentFor(n), checked: false, created_by: user?.id }))
    await supabase.from('list_items').insert(rows)
  },
  async getPurchases() {
    const { data: ps } = await supabase.from('purchases').select('*').order('purchased_at', { ascending: false })
    if (!ps || !ps.length) return ps || []
    const ids = ps.map(p => p.id)
    const { data: its } = await supabase.from('purchase_items').select('*').in('purchase_id', ids)
    const byP = {}
    for (const it of (its || [])) { (byP[it.purchase_id] || (byP[it.purchase_id] = [])).push(it) }
    return ps.map(p => ({ ...p, items: byP[p.id] || [] }))
  },
  async checkDuplicatePurchase(p) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const fp = purchaseFingerprint(p)
    const { data } = await supabase.from('purchases').select('id,store,purchased_at,total').eq('user_id', user.id).eq('fingerprint', fp).limit(1)
    if (data && data[0]) return data[0]
    // Sama kvittun lesin aðeins öðruvísi (verslunarheiti, dagsetning eða lína mislesin) → nákvæma fingrafarið passar ekki.
    // 1) Sama kvittananúmer   2) sama heildarupphæð og (sami kaupdagur eða sama verslunarkeðja) síðustu 120 daga
    const since = new Date(Date.now() - 120 * 864e5).toISOString()
    if (p.receipt_no) {
      const { data: byNo } = await supabase.from('purchases').select('id,store,purchased_at,total').eq('user_id', user.id).eq('receipt_no', p.receipt_no).gte('created_at', since).limit(1)
      if (byNo && byNo[0]) return byNo[0]
    }
    const tot = Math.round(Number(p.total) || 0)
    if (tot > 0) {
      const { data: same } = await supabase.from('purchases').select('id,store,purchased_at,total').eq('user_id', user.id).gte('created_at', since).gte('total', tot - 0.5).lte('total', tot + 0.5).limit(10)
      const chain = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)[0]
      const hit = (same || []).find(x => x.purchased_at === p.purchased_at || (chain(x.store) && chain(x.store) === chain(p.store)))
      if (hit) return hit
    }
    return null
  },
  async addPurchase(p) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Innskráningin rann út. Skráðu þig inn aftur og vistaðu kvittunina á ný.')
    // Samræma heiti útibús við verslun sem notandinn á þegar (t.d. „Krónan Mosfellsbæ“ = „Krónan Mosfellsbær“,
    // „Grafarholti“ = „Grafarholt“), svo sama verslunin birtist ekki tvisvar í bókhaldinu.
    let storeName = p.store || null
    if (storeName) {
      try {
        const { data: prev } = await supabase.from('purchases').select('store').eq('user_id', user.id).not('store', 'is', null).order('created_at', { ascending: false }).limit(300)
        const hit = sameStoreName(storeName, (prev || []).map(r => r.store))
        if (hit) storeName = hit
      } catch {}
    }
    const { data: pr, error } = await supabase.from('purchases').insert({
      user_id: user.id, list_id: p.list_id || null, store: storeName,
      purchased_at: p.purchased_at || new Date().toISOString().slice(0, 10), total: p.total ?? null,
      category: p.category || null, fingerprint: purchaseFingerprint(p),
      ...(p.return_until ? { return_until: p.return_until } : {}),
      receipt_no: p.receipt_no || null, register: p.register || null, receipt_time: p.receipt_time || null, vat_total: p.vat_total ?? null,
      scan_id: p.scan_id || null,
      // Erlend kvittun: total er í krónum, upphafleg upphæð og gengi geymd með
      ...(p.currency ? { currency: p.currency, total_orig: p.total_orig ?? null, fx_rate: p.fx_rate ?? null, fx_date: p.fx_date || null } : {}),
    }).select().single()
    if (error) throw error
    if (p.items && p.items.length) {
      const rows = p.items.map(i => ({ purchase_id: pr.id, name: i.name, price: i.price ?? null, qty: i.qty ?? null, barcode: i.barcode || null, category: i.category || null, reward_product_id: i.reward_product_id || null, warranty_until: i.warranty_until || null }))
      const { error: ie } = await supabase.from('purchase_items').insert(rows)
      // Varaleið: ef dálkar eru ekki til (eldri gagnagrunnur) — vista án AI-pörunar/ábyrgðar.
      if (ie) {
        const { error: ie2 } = await supabase.from('purchase_items').insert(rows.map(({ reward_product_id, warranty_until, ...r }) => r))
        if (ie2) { await supabase.from('purchases').delete().eq('id', pr.id); throw new Error('Ekki tókst að vista vörulínurnar: ' + ie2.message) }
      }
    }
    // Kvittanasafn: geyma mynd af kvittuninni (einkageymsla, aðeins eigandi og meðlimir lista sjá).
    // Fyrir boðshóp (p.scan_id) er myndin skylda — hún er skoðuð áður en karfa er afhent. Tvær tilraunir; annars afturkallað.
    if (p.archive) {
      let upErr = null
      for (let attempt = 0; attempt < 2 && !pr.receipt_path; attempt++) {
        try { pr.receipt_path = await cloud.uploadReceiptImage(pr.id, p.archive); upErr = null } catch (e) { upErr = e }
      }
      if (upErr && p.scan_id) {
        await supabase.from('purchases').delete().eq('id', pr.id)
        throw new Error('Ekki tókst að hlaða upp mynd af kvittuninni (hún þarf að fylgja fyrir stig). Athugaðu netið og reyndu aftur.')
      }
    }
    // Verðlaun (cashback) eru reiknuð á NETÞJÓNI (award_purchase): pörun, herferðir, þak, fjárhagsrammi
    // og svikavörn (tvítekin kvittun, 14 daga aldur, 3 kvittanir á dag, 5 stk. á vöru). Notandi getur ekki skrifað stig sjálfur.
    // Ef kallið nær ekki í gegn er kaupið sett í biðröð og reynt aftur við næstu ræsingu (retryPendingAwards).
    let earned = 0, rewardNote = null
    try {
      const { data: aw, error: ae } = await supabase.rpc('award_purchase', { p_purchase: pr.id })
      if (ae) throw ae
      earned = Number(aw && aw.earned) || 0
      rewardNote = (aw && aw.reason) || null
    } catch {
      if (p.scan_id) { pendingAwards.add(pr.id); rewardNote = 'award_failed' }
    }
    return { ...pr, earned, rewardNote }
  },
  // Stig sem náðust ekki í gegn við vistun: reynt aftur (kallað við ræsingu og þegar app kemur í forgrunn).
  async retryPendingAwards() {
    const ids = pendingAwards.list()
    let earned = 0
    for (const id of ids) {
      try {
        const { data: aw, error } = await supabase.rpc('award_purchase', { p_purchase: id })
        if (error) continue
        pendingAwards.remove(id)
        earned += Number(aw && aw.earned) || 0
      } catch { /* reynt aftur næst */ }
    }
    return earned
  },
  async getMyRewards() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { balance: 0, pending: 0, approved: 0, items: [] }
    const { data } = await supabase.from('reward_earnings').select('product_name,value,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false })
    const items = data || []
    const sum = (st) => items.filter(i => i.status === st).reduce((s, i) => s + Number(i.value), 0)
    const pending = sum('pending'), approved = sum('approved'), redeemed = sum('redeemed')
    return { pending, approved, redeemed, balance: pending + approved - redeemed, items }
  },
  async deletePurchase(id) {
    try {
      const { data } = await supabase.from('purchases').select('receipt_path').eq('id', id).maybeSingle()
      if (data && data.receipt_path) await supabase.storage.from('receipts').remove([data.receipt_path])
    } catch (e) { /* ekki stöðva eyðingu */ }
    await supabase.from('purchases').delete().eq('id', id)
  },
  async updatePurchase(id, patch) {
    const upd = { store: patch.store || null, purchased_at: patch.purchased_at, total: patch.total ?? null }
    if (patch.category !== undefined) upd.category = patch.category
    await supabase.from('purchases').update(upd).eq('id', id)
    await supabase.from('purchase_items').delete().eq('purchase_id', id)
    if (patch.items && patch.items.length) {
      // Halda ábyrgðardagsetningu ef hún var skráð (annars týnist hún við breytingu).
      const rows = patch.items.map(i => ({ purchase_id: id, name: i.name, price: i.price ?? null, qty: i.qty ?? null, category: i.category || null, warranty_until: i.warranty_until || null }))
      const { error: ie } = await supabase.from('purchase_items').insert(rows)
      if (ie) await supabase.from('purchase_items').insert(rows.map(({ warranty_until, ...r }) => r))
    }
  },
  // ── Veskið: gjafakort, inneignarnótur, afsláttarkóðar ──
  async walletList() {
    const { data, error } = await supabase.from('wallet_items').select('*').order('used_at', { ascending: true, nullsFirst: true }).order('expires_on', { ascending: true, nullsFirst: false })
    if (error) throw error
    return data || []
  },
  // item: {id?, kind, store, title, amount, balance, code, pin, expires_on, notes, used_at}; image: Blob (valkvætt)
  async walletSave(item, image) {
    const row = { kind: item.kind || 'gift_card', store: item.store || null, title: item.title || null,
      amount: item.amount === '' || item.amount == null ? null : Number(item.amount),
      balance: item.balance === '' || item.balance == null ? null : Number(item.balance),
      code: item.code || null, pin: item.pin || null, expires_on: item.expires_on || null, notes: item.notes || null,
      used_at: item.used_at || null }
    let saved
    if (item.id) {
      const { data, error } = await supabase.from('wallet_items').update(row).eq('id', item.id).select().single()
      if (error) throw error; saved = data
    } else {
      const { data, error } = await supabase.from('wallet_items').insert(row).select().single()
      if (error) throw error; saved = data
    }
    if (image) {
      const { data: { user } } = await supabase.auth.getUser()
      const path = `${user.id}/wallet-${saved.id}.jpg`
      const { error } = await supabase.storage.from('receipts').upload(path, image, { upsert: true, contentType: image.type || 'image/jpeg' })
      if (!error) { await supabase.from('wallet_items').update({ image_path: path }).eq('id', saved.id); saved.image_path = path }
    }
    return saved
  },
  async walletDelete(item) {
    if (item.image_path) await supabase.storage.from('receipts').remove([item.image_path])
    const { error } = await supabase.from('wallet_items').delete().eq('id', item.id)
    if (error) throw error
  },
  async walletImageUrl(path) {
    if (!path) return null
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 600)
    return error ? null : data.signedUrl
  },
  async walletParse(base64, mime) {
    const { data, error } = await supabase.functions.invoke('parse-wallet', { body: { image: base64, mime: mime || 'image/jpeg' } })
    if (error || !data || data.error) return null
    return data
  },
  // ── Kvittana- og ábyrgðageymsla ──
  async uploadReceiptImage(purchaseId, blob) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !blob) return null
    const ext = (blob.type || '').includes('pdf') ? 'pdf' : (blob.type || '').includes('png') ? 'png' : (blob.type || '').includes('webp') ? 'webp' : 'jpg'
    const path = `${user.id}/${purchaseId}.${ext}`
    const { error } = await supabase.storage.from('receipts').upload(path, blob, { upsert: true, contentType: blob.type || 'image/jpeg' })
    if (error) throw error
    await supabase.from('purchases').update({ receipt_path: path }).eq('id', purchaseId)
    return path
  },
  async removeReceiptImage(purchaseId, path) {
    if (path) await supabase.storage.from('receipts').remove([path])
    await supabase.from('purchases').update({ receipt_path: null }).eq('id', purchaseId)
  },
  async getReceiptUrl(path) {
    if (!path) return null
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 600)
    return error ? null : data.signedUrl
  },
  // ── Áframsendar kvittanir (tölvupóstur → Tossalisti) ──
  // Netfang notandans: <tóki>@<lén>. Lénið er í app_settings ('inbound_domain'); engin færsla = eiginleikinn falinn.
  async inboundDomain() {
    const { data } = await supabase.from('app_settings').select('value').eq('key', 'inbound_domain').maybeSingle()
    const v = data && data.value
    return typeof v === 'string' && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v) ? v.toLowerCase() : ''
  },
  // reset: nýtt netfang (nýir 3 stafir); alias: nýtt gælunafn
  async myReceiptMail(reset = false, alias = null) {
    const { data, error } = reset ? await supabase.rpc('reset_receipt_mail', { p_alias: alias }) : await supabase.rpc('my_receipt_mail')
    if (error) throw error
    return data || null
  },
  // Sjálfvirkur innlestur kvittana úr tölvupósti (stilling notanda, sjálfgefið slökkt)
  async mailAuto() { const { data, error } = await supabase.rpc('mail_auto_get'); if (error) return false; return !!data },
  async setMailAuto(on) { const { error } = await supabase.rpc('mail_auto_set', { p_on: !!on }); if (error) throw error; return !!on },
  async listMailReceipts() {
    const { data, error } = await supabase.from('mail_receipts').select('id,subject,from_addr,path,mime,filename,created_at')
      .eq('status', 'new').not('path', 'is', null).order('created_at', { ascending: false }).limit(30)
    if (error) return []
    return data || []
  },
  // Sækir skrána sem File svo kvittanaskanninn lesi hana eins og mynd úr síma
  async getMailReceiptFile(m) {
    const { data, error } = await supabase.storage.from('receipts').download(m.path)
    if (error || !data) throw error || new Error('download')
    const name = m.filename || ('kvittun.' + ((m.mime || '').includes('pdf') ? 'pdf' : (m.mime || '').includes('text') ? 'txt' : 'jpg'))
    return new File([data], name, { type: m.mime || data.type || 'application/pdf' })
  },
  // Lokið (vistuð) eða hent: skráin í biðhólfinu er fjarlægð (vistaða kvittunin á sitt eigið afrit)
  async finishMailReceipt(m, status = 'done', purchaseId = null) {
    await supabase.from('mail_receipts').update({ status, purchase_id: purchaseId, done_at: new Date().toISOString(), path: null }).eq('id', m.id)
    if (m.path) await supabase.storage.from('receipts').remove([m.path])
  },
  async setItemWarranty(itemId, until) {
    const { error } = await supabase.from('purchase_items').update({ warranty_until: until || null, warranty_reminded_at: null }).eq('id', itemId)
    if (error) throw error
  },
  async setReturnUntil(purchaseId, until) {
    const { error } = await supabase.from('purchases').update({ return_until: until || null, return_reminded_at: null }).eq('id', purchaseId)
    if (error) throw error
  },
  async setPurchaseCategory(id, category) {
    const { error } = await supabase.from('purchases').update({ category: category || null }).eq('id', id)
    if (error) throw error
  },
  async setItemCategory(itemId, category) {
    const { error } = await supabase.from('purchase_items').update({ category: category || null }).eq('id', itemId)
    if (error) throw error
  },
  async getLearnedCategories() {
    const { data } = await supabase.from('learned_categories').select('name_norm,category')
    const out = {}; for (const r of (data || [])) out[r.name_norm] = r.category
    return out
  },
  async learnCategory(name, category) {
    const nn = (name || '').toLowerCase().trim()
    if (!nn || !category) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('learned_categories').upsert({ user_id: user.id, name_norm: nn, category, updated_at: new Date().toISOString() }, { onConflict: 'user_id,name_norm' })
  },
  async getCustomCategories() {
    const { data, error } = await supabase.from('expense_categories').select('id,name,icon,color').order('created_at')
    if (error) return []
    return data || []
  },
  async addCustomCategory({ name, icon, color } = {}) {
    const { data: { user } } = await supabase.auth.getUser()
    const { data, error } = await supabase.from('expense_categories')
      .insert({ user_id: user?.id, name: (name || '').trim(), icon: icon || '🏷️', color: color || '#6b7a93' })
      .select('id,name,icon,color').single()
    if (error) throw error
    return data
  },
  async deleteCustomCategory(id) {
    const { error } = await supabase.from('expense_categories').delete().eq('id', id)
    if (error) throw error
  },
  async upsertCatalog({ barcode, name, image, dept } = {}) {
    if (!barcode || !name) return
    await supabase.from('product_catalog').upsert({
      barcode, name, name_norm: name.toLowerCase().trim(), image_url: image || null, dept: dept || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'barcode' })
  },
  async getCatalogImages() {
    const { data } = await supabase.from('product_catalog').select('name_norm,image_url').not('image_url', 'is', null)
    return data || []
  },
  async getGenericImages() {
    const { data } = await supabase.from('generic_images').select('name_norm,image_url').not('image_url', 'is', null)
    return data || []
  },
  // Stjórnandi: eigin mynd af vöru (strikamerki) í opinberu fötuna → slóð
  async uploadProductPhoto(barcode, blob) {
    const path = 'products/' + String(barcode || 'x').replace(/\D/g, '') + '-' + Date.now() + '.jpg'
    const { error } = await supabase.storage.from('product-images').upload(path, blob, { contentType: 'image/jpeg', upsert: true })
    if (error) throw error
    return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
  },
  // Stjórnandi: sjálfgefin mynd fyrir almennt heiti (blob = minnkuð mynd). Hleðst í opinberu fötuna product-images.
  async setGenericImage(name, blob) {
    const key = (name || '').toLowerCase().trim()
    if (!key) return null
    let url = typeof blob === 'string' ? blob : null
    if (blob && typeof blob !== 'string') {
      const path = 'generic/' + encodeURIComponent(key).replace(/%/g, '_') + '-' + Date.now() + '.jpg'
      const { error } = await supabase.storage.from('product-images').upload(path, blob, { contentType: 'image/jpeg', upsert: true })
      if (error) throw error
      url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
    }
    if (url) {
      const { error } = await supabase.from('generic_images').upsert({ name_norm: key, image_url: url, updated_at: new Date().toISOString() }, { onConflict: 'name_norm' })
      if (error) throw error
    } else {
      await supabase.from('generic_images').delete().eq('name_norm', key)
    }
    return url
  },
  async ensureGenericImage(name) {
    const nn = (name || '').toLowerCase().trim()
    if (!nn) return null
    const { data: existing } = await supabase.from('generic_images').select('image_url').eq('name_norm', nn).maybeSingle()
    if (existing) return existing.image_url || null
    let url = null
    try {
      const { data } = await supabase.functions.invoke('product-image', { body: { name } })
      url = (data && data.url) || null
    } catch (e) { url = null }
    await supabase.from('generic_images').upsert({ name_norm: nn, image_url: url, updated_at: new Date().toISOString() }, { onConflict: 'name_norm' })
    return url
  },
  // „Minn listi“: vörur sem notandinn kaupir oft (my_staples) + festa/fela
  async myStaples() {
    const { data, error } = await supabase.rpc('my_staples')
    if (error) throw error
    return data || { items: [], receipts: 0 }
  },
  async setStaplePref(key, state, label) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !key) return
    if (!state) { await supabase.from('staple_prefs').delete().eq('user_id', user.id).eq('name_norm', key); return }
    await supabase.from('staple_prefs').upsert({ user_id: user.id, name_norm: key, state, label: label || null }, { onConflict: 'user_id,name_norm' })
  },
  async adminStats() {
    const { data, error } = await supabase.rpc('admin_stats')
    if (error) throw error
    return data
  },
  async adminActivity() {
    const { data, error } = await supabase.rpc('admin_user_activity')
    if (error) throw error
    return data || []
  },
  async homeSummary() {
    const { data, error } = await supabase.rpc('home_summary')
    if (error) throw error
    return data || { week_points: 0, week_done: 0, feed: [] }
  },
  async duplicateList(id, name) {
    const all = await cloud.getLists()
    const src = all.find(l => l.id === id)
    const nl = await cloud.createList(name || ((src ? src.name : 'Listi') + ' (afrit)'), src ? src.type : 'shopping')
    if (src && src.items.length) {
      const rows = src.items.map(i => ({ list_id: nl.id, name: i.name, dept: i.dept, checked: false }))
      await supabase.from('list_items').insert(rows)
    }
    return nl
  },
  async renameList(id, name) {
    const { error } = await supabase.from('lists').update({ name }).eq('id', id)
    if (error) throw error
  },
  async recordRecipeUse(recipeId) { await supabase.rpc('record_recipe_use', { p_recipe: recipeId }) },
  async getMyRecipeUses() {
    const { data } = await supabase.from('recipe_uses').select('recipe_id,uses').order('uses', { ascending: false })
    return data || []
  },
  async getPopular() { const { data } = await supabase.rpc('popular_recipes'); return data || [] },
  async getRatingStats() { const { data } = await supabase.rpc('recipe_rating_stats'); return data || [] },
  async getMyRatings() { const { data } = await supabase.from('recipe_ratings').select('recipe_id,stars'); return data || [] },
  async rateRecipe(recipeId, stars) { await supabase.rpc('rate_recipe', { p_recipe: recipeId, p_stars: stars }) },
  async getRecipes() {
    const { data: { user } } = await supabase.auth.getUser()
    const { data } = await supabase.from('recipes').select('*').order('created_at', { ascending: false })
    return (data || []).map(r => ({
      id: r.id, name: r.name, emoji: r.emoji || '🍽', time: r.time || '', serves: r.serves || 4,
      ingredients: r.ingredients || [], steps: r.steps || [],
      isPublic: r.is_public, authorType: r.author_type, authorName: r.author_name, sourceUrl: r.source_url,
      custom: true, mine: r.owner === user?.id,
    }))
  },
  async createRecipe(data) {
    const { data: { user } } = await supabase.auth.getUser()
    const { data: row, error } = await supabase.from('recipes').insert({
      owner: user.id, name: data.name, emoji: data.emoji, time: data.time, serves: data.serves,
      ingredients: data.ingredients, steps: data.steps, is_public: data.isPublic,
      author_type: data.authorType, author_name: data.authorName, source_url: data.sourceUrl,
    }).select().single()
    if (error) throw error
    return row
  },
  async deleteRecipe(id) { const { error } = await supabase.from('recipes').delete().eq('id', id); if (error) throw error },
  async getListMembers(listId) { const { data } = await supabase.rpc('list_members_emails', { p_list: listId }); return data || [] },
  async getKids(listId) {
    const { data } = await supabase.from('kids').select('id,name,color,avatar_url').eq('list_id', listId).order('created_at')
    return data || []
  },
  async createKid(listId, { name, color, avatar_url } = {}) {
    const { data: { user } } = await supabase.auth.getUser()
    const { data, error } = await supabase.from('kids').insert({
      list_id: listId, name: (name || '').trim(), color: color || null, avatar_url: avatar_url || null, created_by: user?.id,
    }).select().single()
    if (error) throw error
    return data
  },
  async updateKid(id, patch = {}) {
    const upd = {}
    if (patch.name != null) upd.name = patch.name.trim()
    if (patch.color !== undefined) upd.color = patch.color
    if (patch.avatar_url !== undefined) upd.avatar_url = patch.avatar_url
    const { error } = await supabase.from('kids').update(upd).eq('id', id)
    if (error) throw error
  },
  async deleteKid(id) { const { error } = await supabase.from('kids').delete().eq('id', id); if (error) throw error },
  async setItemImage(listId, itemId, image) {
    await supabase.from('list_items').update({ image_url: image || null }).eq('id', itemId)
  },
  // ---- Skema sem áþreifanleg vika (Supabase) ----
  async addScheduleTasks(listId, name, { days = ['mon'], time, assignee, points, image } = {}) {
    const { data: { user } } = await supabase.auth.getUser()
    const a = personRef(assignee)
    const base = { list_id: listId, name: (name || '').toLowerCase().trim(), checked: false, recurrence: 'none', created_by: user?.id }
    if (points != null) base.points = points
    if (time) base.time = time
    if (a.user) base.assignee = a.user
    if (a.kid) base.assignee_kid = a.kid
    if (image) base.image_url = image
    const rows = days.map(wd => ({ ...base, weekday: wd }))
    await supabase.from('list_items').insert(rows)
  },
  async resetWeek(listId) {
    await supabase.from('list_items').update({ checked: false, completed_by: null, completed_by_kid: null }).eq('list_id', listId)
  },
  // ---- Verðlaunabúð (Supabase) ----
  async getRewards(listId) {
    const { data } = await supabase.from('rewards').select('id,title,emoji,cost,active').eq('list_id', listId).eq('active', true).order('cost')
    return data || []
  },
  async createReward(listId, { title, emoji, cost } = {}) {
    const { data: { user } } = await supabase.auth.getUser()
    const { data, error } = await supabase.from('rewards').insert({
      list_id: listId, title: (title || '').trim(), emoji: emoji || null, cost: Math.max(0, cost ?? 50), created_by: user?.id,
    }).select().single()
    if (error) throw error
    return data
  },
  async updateReward(id, patch = {}) {
    const upd = {}
    if (patch.title != null) upd.title = patch.title.trim()
    if (patch.emoji !== undefined) upd.emoji = patch.emoji
    if (patch.cost != null) upd.cost = Math.max(0, patch.cost)
    if (patch.active !== undefined) upd.active = patch.active
    const { error } = await supabase.from('rewards').update(upd).eq('id', id)
    if (error) throw error
  },
  async deleteReward(id) { const { error } = await supabase.from('rewards').delete().eq('id', id); if (error) throw error },
  async getRedemptions(listId) {
    const { data } = await supabase.from('reward_redemptions').select('id,reward_id,title,cost,user_id,kid_id,redeemed_at').eq('list_id', listId).order('redeemed_at', { ascending: false })
    return data || []
  },
  async redeemReward(listId, reward, person) {
    const { data: { user } } = await supabase.auth.getUser()
    const a = personRef(person)
    const row = { list_id: listId, reward_id: reward.id, title: reward.title, cost: reward.cost ?? 0 }
    if (a.kid) row.kid_id = a.kid; else row.user_id = a.user || user?.id
    const { data, error } = await supabase.from('reward_redemptions').insert(row).select().single()
    if (error) throw error
    return data
  },
  async deleteRedemption(id) { const { error } = await supabase.from('reward_redemptions').delete().eq('id', id); if (error) throw error },
  async createInvite(listId, single = false) { const { data, error } = await supabase.rpc('create_invite', single ? { p_list: listId, p_single: true } : { p_list: listId }); if (error) throw error; return data },
  async acceptInvite(token) { const { data, error } = await supabase.rpc('accept_invite', { p_token: token }); if (error) throw error; return data },
  async hasSharedList() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false
    // Gagnagrunnsfall: telur ekki eigandann sjálfan (áður var svarið alltaf „já“ því eigandinn er líka skráður meðlimur)
    const { data: rpcShared, error: rpcErr } = await supabase.rpc('has_shared_list')
    if (!rpcErr) return !!rpcShared
    // (a) ég er meðlimur á lista einhvers annars
    const { count: asMember } = await supabase.from('list_members').select('*', { count: 'exact', head: true }).eq('user_id', user.id)
    if (asMember && asMember > 0) return true
    // (b) ég á lista sem einhverjum hefur verið boðið á
    const { data: myLists } = await supabase.from('lists').select('id').eq('owner', user.id)
    const ids = (myLists || []).map(l => l.id)
    if (!ids.length) return false
    const { count: invitees } = await supabase.from('list_members').select('*', { count: 'exact', head: true }).in('list_id', ids)
    return !!(invitees && invitees > 0)
  },
  // Gestur → eldri aðgangur: gesturinn fær einnota tákn (meðan hann er enn innskráður sem gestur) og eftir innskráningu
  // á eldri aðganginn flytjast listar, aðild, kvittanir og stig gestsins yfir (claim_guest).
  async guestMergeToken() { const { data, error } = await supabase.rpc('create_guest_merge_token'); if (error) return null; return data || null },
  async claimGuest(token) { const { data, error } = await supabase.rpc('claim_guest', { p_token: token }); if (error) throw error; return data },
  async recordAttribution(a) {
    if (!a) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('signup_attribution').upsert({
      user_id: user.id,
      source: a.source || 'direct',
      utm_source: a.utm_source || null,
      utm_medium: a.utm_medium || null,
      utm_campaign: a.utm_campaign || null,
      referrer: a.referrer || null,
    }, { onConflict: 'user_id', ignoreDuplicates: true })
  },
  // „Líklega að klárast“: tillögur út frá kaupmynstri (≥6 kvittanir/60 d, vara keypt ≥3× reglulega). Tómt ef ekki nóg gögn.
  async myRestock(limit = 6) {
    const { data, error } = await supabase.rpc('my_restock', { p_limit: limit })
    if (error) throw error
    return Array.isArray(data) ? data : []
  },
  async dismissRestock(canon) {
    const { error } = await supabase.rpc('dismiss_restock', { p_canon: canon })
    if (error) throw error
  },
  // Eyða eigin reikningi: fyrst kvittanamyndir úr storage (SQL má ekki eyða þeim), svo RPC sem eyðir öllu öðru + auth-notanda.
  async deleteMyAccount(confirm) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { ok: false, reason: 'not_signed_in' }
    if (confirm !== 'EYÐA') return { ok: false, reason: 'confirm' }
    try {
      for (let page = 0; page < 20; page++) {
        const { data: files } = await supabase.storage.from('receipts').list(user.id, { limit: 100 })
        if (!files || files.length === 0) break
        await supabase.storage.from('receipts').remove(files.map(f => `${user.id}/${f.name}`))
      }
    } catch { /* myndir sem standa eftir eru taldar í svari RPC */ }
    const { data, error } = await supabase.rpc('delete_my_account', { p_confirm: confirm })
    if (error) throw error
    if (data && data.ok) { try { localStorage.clear() } catch {} ; try { await supabase.auth.signOut({ scope: 'local' }) } catch {} }
    return data
  },
  async savePushSubscription(sub) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Ekki innskráð(ur)')
    if (!sub || !sub.endpoint) throw new Error('Áskrift án endpoint')
    const { error } = await supabase.from('push_subscriptions').upsert({
      user_id: user.id, endpoint: sub.endpoint, subscription: sub, user_agent: navigator.userAgent,
    }, { onConflict: 'endpoint' })
    if (error) throw error
  },
  async removePushSubscription(endpoint) {
    if (!endpoint) return
    await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
  },
  async getNotifSettings() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data } = await supabase.from('notification_settings').select('*').eq('user_id', user.id).maybeSingle()
    return data || { push_enabled: false, daily_tasks: false, daily_tasks_hour: 16, weekly_summary: true, quiet_start: 21, quiet_end: 8 }
  },
  async setNotifSettings(patch) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('notification_settings').upsert({ user_id: user.id, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  },
  async setItemReminder(itemId, { enabled, at } = {}) {
    await supabase.from('list_items').update({ reminder_enabled: !!enabled, reminder_at: at || null, last_reminded_at: null }).eq('id', itemId)
  },
  async setItemReminderFull(itemId, { enabled, time, due, weekday } = {}) {
    const patch = { reminder_enabled: !!enabled, last_reminded_at: null }
    if (time !== undefined) patch.time = time || null
    if (due !== undefined) patch.due_at = due || null
    if (weekday !== undefined) patch.weekday = weekday || null
    const { data, error } = await supabase.from('list_items').update(patch).eq('id', itemId).select('id')
    if (error) throw error
    if (!data || !data.length) throw new Error('Engin lína uppfærð (RLS?)')
  },
  async getMyProfile() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data } = await supabase.from('profiles').select('id,email,name,color,consent_at,consent_version').eq('id', user.id).single()
    return data || { id: user.id, email: user.email }
  },
  async updateProfile({ name, color }) {
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('profiles').upsert({ id: user.id, email: user.email, name, color })
    if (error) throw error
  },
  async recordConsent(version) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').upsert({ id: user.id, email: user.email, consent_at: new Date().toISOString(), consent_version: version || 'v1' })
  },
  async getAppSettings() {
    const { data } = await supabase.from('app_settings').select('key,value')
    const out = {}; for (const r of (data || [])) out[r.key] = r.value
    return out
  },
  async setAppSetting(key, value) {
    const { error } = await supabase.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) throw error
  },
  async logPageview(ctx = {}) {
    try {
      await supabase.from('pageviews').insert({
        path: ctx.path || null, source: ctx.source || null, utm_campaign: ctx.utm_campaign || null, utm_content: ctx.utm_content || null,
        referrer: ctx.referrer || null, visitor: ctx.visitor || null,
      })
    } catch {}
  },
  async scanStats(days = 7) { const { data, error } = await supabase.rpc('scan_stats', { p_days: days }); return error ? null : data },
  // Lætur netþjóninn þekkja tæki/tengingu stjórnanda (og prufuaðganga af henni) svo þau teljist ekki með í tölfræði.
  async adminLanding(days = 7) { const { data, error } = await supabase.rpc('admin_landing', { p_days: days }); return error ? null : data },
  async adminLive() { const { data, error } = await supabase.rpc('admin_live'); return error ? null : data },
  async adminFeatures(days = 7) { const { data, error } = await supabase.rpc('admin_features', { p_days: days }); return error ? null : data },
  async noteSession() { try { await supabase.rpc('note_session') } catch {} },
  async adminFunnel(days = 7) { const { data, error } = await supabase.rpc('admin_funnel', { p_days: days }); return error ? null : data },
  async adminPageviews() {
    const { data, error } = await supabase.rpc('admin_pageviews')
    if (error) throw error
    return data
  },
  // ---- Verðlaunakerfi (admin CMS) ----
  async getRewardData() {
    const [{ data: brands }, { data: products }, { data: offers }] = await Promise.all([
      supabase.from('reward_brands').select('*').order('name'),
      supabase.from('reward_products').select('*').order('name'),
      supabase.from('reward_offers').select('*').order('threshold'),
    ])
    return { brands: brands || [], products: products || [], offers: offers || [] }
  },
  async addRewardBrand(name) {
    const { data, error } = await supabase.from('reward_brands').insert({ name: (name || '').trim() }).select().single()
    if (error) throw error; return data
  },
  async addRewardProduct(p) {
    const { error } = await supabase.from('reward_products').insert({
      brand_id: p.brand_id, name: (p.name || '').trim(), match_keywords: p.match_keywords || [],
      reward_type: p.reward_type || 'fixed', reward_value: Number(p.reward_value) || 0, active: true,
      barcode: (p.barcode || '').trim() || null, size: (p.size || '').trim() || null, image_url: p.image_url || null,
    })
    if (error) throw error
  },
  // Myndir: stjórnandi í eigin möppu; vörumerki í möppu brand_id (RLS: brand_folder_ok).
  async uploadRewardImage(file, brandId) {
    const { data: { user } } = await supabase.auth.getUser()
    const ext = ((file.name || 'img.jpg').split('.').pop() || 'jpg').toLowerCase()
    const path = `${brandId || user?.id || 'anon'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const { error } = await supabase.storage.from('reward-products').upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' })
    if (error) throw error
    const { data } = supabase.storage.from('reward-products').getPublicUrl(path)
    return data.publicUrl
  },
  async lookupBarcode(bc) { return offLookup(bc) },
  async getRewardCatalog() {
    const { data } = await supabase.from('reward_products').select('id,name,brand_id,size,image_url,match_keywords,reward_type,reward_value,active').eq('active', true).eq('status', 'approved')
    return (await withLiveCampaigns(data || [])).filter(p => Number(p.reward_value) > 0)
  },
  async getRewardBrands() {
    const { data } = await supabase.from('reward_brands').select('id,name').order('name')
    return data || []
  },
  // Vörumerkja-mælaborð: allar tölur reiknaðar í gagnagrunninum (k-nafnleysi, aðeins stjórnandi).
  async brandDashboard(brandId, days = 90, min = 5) {
    const { data, error } = await supabase.rpc('brand_dashboard', { p_brand_id: brandId, p_days: days, p_min: min })
    if (error) throw error
    return data
  },
  // Vörumerkja-gátt: er innskráður notandi skráður hjá vörumerki? → { brand_id, name, role } eða null.
  async myBrand() {
    const { data, error } = await supabase.rpc('my_brand')
    return error ? null : (data || null)
  },
  async brandCampaigns(brandId) {
    const { data, error } = await supabase.rpc('brand_campaigns', { p_brand_id: brandId })
    if (error) throw error
    return data || []
  },
  async addCampaign(c) {
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('reward_campaigns').insert({
      brand_id: c.brand_id, product_id: c.product_id || null, title: (c.title || '').trim(),
      reward_type: c.reward_type || 'fixed', reward_value: Number(c.reward_value) || 0,
      starts_on: c.starts_on, ends_on: c.ends_on,
      max_redemptions: c.max_redemptions ? Number(c.max_redemptions) : null,
      budget_kr: c.budget_kr ? Number(c.budget_kr) : null,
      active: true, created_by: user?.email || null,
      // Herferðavél: 'points' (sjálfgefið) | 'instant' (kaup → verðlaun strax) | 'stamps' (N kvittanir → verðlaun)
      kind: c.kind || 'points', prize_id: c.prize_id || null,
      stamps_required: c.kind === 'stamps' ? Number(c.stamps_required) || null : null,
      min_line_qty: c.kind === 'instant' && c.min_line_qty ? Number(c.min_line_qty) : null,
      per_user_limit: c.per_user_limit ? Number(c.per_user_limit) : 1,
      description: (c.description || '').trim() || null,
      open_to_all: !!c.open_to_all,
    })
    if (error) throw error
  },
  // Verðlaun með kóðum (bíómiðar, máltíðir) — kóðabanki vörumerkis
  async brandPrizes(brandId) { const { data, error } = await supabase.rpc('brand_prizes', { p_brand: brandId }); return error ? [] : (data || []) },
  async addPrize(p) {
    const { data, error } = await supabase.from('reward_prizes').insert({ brand_id: p.brand_id, title: (p.title || '').trim(), description: (p.description || '').trim() || null, kind: p.kind || 'code', expires_at: p.expires_at || null }).select().single()
    if (error) throw error; return data
  },
  async updatePrize(id, patch) { const { error } = await supabase.from('reward_prizes').update(patch).eq('id', id); if (error) throw error },
  async generatePrizeCodes(prizeId, count) { const { data, error } = await supabase.rpc('brand_generate_codes', { p_prize: prizeId, p_count: Number(count) }); if (error) throw error; return data },
  async setPrizePin(prizeId, pin, hint) { const { data, error } = await supabase.rpc('brand_set_redeem_pin', { p_prize: prizeId, p_pin: pin, p_hint: hint || null }); if (error) throw error; return data },
  async addPrizeCodes(prizeId, text) { const { data, error } = await supabase.rpc('brand_add_codes', { p_prize: prizeId, p_codes: text }); if (error) throw error; return data },
  // Notandi: herferðir sem hann getur tekið þátt í og vinningar hans (kóðar)
  async myCampaigns() { const { data, error } = await supabase.rpc('my_campaigns'); return error ? [] : (data || []) },
  async myAwards() { const { data, error } = await supabase.rpc('my_awards'); return error ? [] : (data || []) },
  // Admin: yfirferð vinninga (grunsamlegar kvittanir / kóðar búnir)
  async adminAwards(status) { const { data, error } = await supabase.rpc('admin_awards', { p_status: status || null }); return error ? [] : (data || []) },
  async reviewAward(id, action, note) { const { data, error } = await supabase.rpc('review_award', { p_id: id, p_action: action, p_note: note || null }); if (error) throw error; return data },
  async updateCampaign(id, patch) {
    const { error } = await supabase.from('reward_campaigns').update(patch).eq('id', id)
    if (error) throw error
  },
  async deleteCampaign(id) {
    const { error } = await supabase.from('reward_campaigns').delete().eq('id', id)
    if (error) throw error
  },
  // Vörur vörumerkis (sér allar sínar: pending/approved/rejected). Nýjar/breyttar vörur fara sjálfkrafa í bið (trigger).
  async brandProducts(brandId) {
    const { data, error } = await supabase.from('reward_products').select('*').eq('brand_id', brandId).order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  },
  // Boðshópur (pilot): aðeins meðlimir safna stigum meðan pilot_only er kveikt.
  async myPilot() { const { data, error } = await supabase.rpc('my_pilot'); return error ? { member: false, pilot_only: true } : (data || { member: false, pilot_only: true }) },
  async joinPilot(code) { const { data, error } = await supabase.rpc('join_pilot', { p_code: code }); if (error) throw error; return data },
  async pilotOverview() { const { data, error } = await supabase.rpc('pilot_overview'); return error ? [] : (data || []) },
  // Prufuhópur eftir netfangi (í stað boðskóða). Netfang má bæta við áður en notandi skráir sig.
  async pilotEmails() { const { data, error } = await supabase.rpc('pilot_emails_overview'); return error ? [] : (data || []) },
  async addPilotEmails(text, note) { const { data, error } = await supabase.rpc('pilot_emails_add', { p_emails: text, p_note: note || null }); if (error) throw error; return data },
  async removePilotEmail(email) { const { error } = await supabase.from('pilot_emails').delete().eq('email', String(email).toLowerCase().trim()); if (error) throw error },
  async addPilotInvite(code, label, maxUses) {
    const { error } = await supabase.from('pilot_invites').insert({ code: (code || '').trim().toUpperCase(), label: (label || '').trim() || null, max_uses: maxUses ? Number(maxUses) : null })
    if (error) throw error
  },
  async setPilotInviteActive(code, active) { const { error } = await supabase.from('pilot_invites').update({ active }).eq('code', code); if (error) throw error },
  // Útleysingar (Gríptu): þátttakandi biður → stjórnandi fer yfir kvittanir → vörumerki afhendir.
  async pointsAvailable() { const { data: { user } } = await supabase.auth.getUser(); if (!user) return 0; const { data } = await supabase.rpc('points_available', { p_user: user.id }); return Number(data) || 0 },
  async requestRedemption(offerId, { name, phone, delivery, address }) {
    const { data, error } = await supabase.rpc('request_redemption', { p_offer: offerId, p_name: name, p_phone: phone, p_delivery: delivery, p_address: address || null })
    if (error) throw error; return data
  },
  async myRedemptions() { const { data, error } = await supabase.rpc('my_redemptions'); return error ? [] : (data || []) },
  async adminRedemptions() { const { data, error } = await supabase.rpc('admin_redemptions'); return error ? [] : (data || []) },
  async adminUserReceipts(userId, days = 60) { const { data, error } = await supabase.rpc('admin_user_receipts', { p_user: userId, p_days: days }); return error ? [] : (data || []) },
  async reviewRedemption(id, action, note) { const { data, error } = await supabase.rpc('review_redemption', { p_id: id, p_action: action, p_note: note || null }); if (error) throw error; return data },
  async markDelivered(id) { const { data, error } = await supabase.rpc('mark_delivered', { p_id: id }); if (error) throw error; return data },
  async brandRedemptions(brandId) { const { data, error } = await supabase.rpc('brand_redemptions', { p_brand: brandId }); return error ? [] : (data || []) },
  // Snemmbúin talning án sundurliðunar: { receipts, units, points, today, last_at } — birtist frá fyrsta degi.
  async brandLiveCounts(brandId) {
    const { data, error } = await supabase.rpc('brand_live_counts', { p_brand: brandId })
    return error ? null : (data || null)
  },
  // Samþykkt stjórnanda á vörum í bið.
  async reviewRewardProduct(id, status, note) {
    const { error } = await supabase.from('reward_products').update({ status, review_note: note || null, active: status === 'approved' }).eq('id', id)
    if (error) throw error
  },
  async getBrandMembers() {
    const { data } = await supabase.from('brand_members').select('email,brand_id,role,created_at').order('created_at')
    return data || []
  },
  async addBrandMember(email, brandId, role = 'editor') {
    const { error } = await supabase.from('brand_members').upsert({ email: (email || '').trim().toLowerCase(), brand_id: brandId, role })
    if (error) throw error
  },
  async removeBrandMember(email, brandId) {
    const { error } = await supabase.from('brand_members').delete().eq('email', email).eq('brand_id', brandId)
    if (error) throw error
  },
  // AI-innsýn: { bullets, action } eða { answer } ef spurning fylgir. Gögnin eru samantekin (ekkert persónugreinanlegt).
  async brandInsights(data, { demo = false, question = '' } = {}) {
    const { data: res, error } = await supabase.functions.invoke('brand-insights', { body: { data, demo, ...(question ? { question } : {}) } })
    if (error || !res || res.error) throw new Error((res && res.error) || 'insights')
    return res
  },
  // Listi fyrir AI-pörun í kvittanalestri: [{ id, name, brand, image_url, reward_type, reward_value }].
  async getRewardMatchList() {
    const [{ data: prods }, { data: brands }] = await Promise.all([
      supabase.from('reward_products').select('id,name,brand_id,image_url,reward_type,reward_value').eq('active', true).eq('status', 'approved'),
      supabase.from('reward_brands').select('id,name'),
    ])
    const bn = new Map((brands || []).map(b => [b.id, b.name]))
    return (await withLiveCampaigns(prods || [])).map(p => ({ ...p, brand: bn.get(p.brand_id) || '' }))
  },
  // Sækir raunverulegar kvittanalínur (til að stinga upp á leitarorðum) — eigin + deildar kvittanir.
  async getReceiptTerms(query) {
    const q = (query || '').trim()
    if (q.length < 2) return []
    const { data } = await supabase.from('purchase_items')
      .select('name, created_at').ilike('name', `%${q}%`)
      .order('created_at', { ascending: false }).limit(200)
    const freq = new Map(), disp = new Map()
    for (const r of (data || [])) {
      const nm = (r.name || '').trim(); if (!nm) continue
      const k = nm.toLowerCase()
      freq.set(k, (freq.get(k) || 0) + 1)
      if (!disp.has(k)) disp.set(k, nm)
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, c]) => ({ name: disp.get(k), count: c }))
  },
  async updateRewardProduct(id, patch) {
    const { error } = await supabase.from('reward_products').update(patch).eq('id', id)
    if (error) throw error
  },
  async deleteRewardProduct(id) {
    const { error } = await supabase.from('reward_products').delete().eq('id', id)
    if (error) throw error
  },
  async addRewardOffer(o) {
    const { error } = await supabase.from('reward_offers').insert({
      brand_id: o.brand_id || null, title: (o.title || '').trim(), threshold: Number(o.threshold) || 0,
      reward_desc: o.reward_desc || null, kind: o.kind || 'giftcard', active: true,
    })
    if (error) throw error
  },
  async deleteRewardOffer(id) {
    const { error } = await supabase.from('reward_offers').delete().eq('id', id)
    if (error) throw error
  },
  async assignItem(listId, itemId, person) {
    const a = personRef(person)
    await supabase.from('list_items').update({ assignee: a.user, assignee_kid: a.kid }).eq('id', itemId)
  },
  // Deila lista með netfangi. Notar share_list fall í Supabase (sjá schema.sql).
  async shareList(listId, email) {
    const { data, error } = await supabase.rpc('share_list', { p_list: listId, p_email: email.trim().toLowerCase() })
    if (error) throw error
    if (data === false) throw new Error('Notandi með þetta netfang fannst ekki')
    return true
  },
  // Krónan (lokuð prófun): staða notandans og eigin Krónu-lykill. Lykillinn fer aðeins á netþjóninn (edge-fallið kronan),
  // er prófaður þar og geymdur dulkóðaður; hann er aldrei geymdur í vafranum né sóttur til baka.
  async kronanStatus() { const { data, error } = await supabase.rpc('kronan_status'); if (error) return null; return data },
  async kronanSetToken(token) {
    const { data, error } = await supabase.functions.invoke('kronan', { body: { action: 'token_set', token } })
    if (!error && data) return data
    try { return await error.context.json() } catch (e) { return { ok: false, error: 'net' } }
  },
  async kronanClearToken() {
    const { data, error } = await supabase.functions.invoke('kronan', { body: { action: 'token_clear' } })
    return !error && data ? data : { ok: false }
  },
  // Boð á lista í tölvupósti, sent frá Tossalista (edge-fall invite-email). Skilar 'ok' | 'guest' | 'rate' | 'self' | 'error'.
  async sendInviteEmail(listId, email) {
    const { data, error } = await supabase.functions.invoke('invite-email', { body: { list_id: listId, email: String(email || '').trim().toLowerCase() } })
    if (!error && data && data.ok) return 'ok'
    let code = ''
    try { const j = await error.context.json(); code = (j && j.error) || '' } catch (e) {}
    return ['guest', 'rate', 'self'].includes(code) ? code : 'error'
  },
  subscribe(listId, onChange) {
    const ch = supabase.channel('list-' + listId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items', filter: 'list_id=eq.' + listId }, onChange)
      .subscribe()
    return () => supabase.removeChannel(ch)
  },
}

export const store = isCloud ? cloud : local
export { isCloud }
