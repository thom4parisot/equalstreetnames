// Petit client Wikidata en lecture seule.
// Usage :
//   node wd.mjs get Q1 Q2 …          → résumé des entités
//   node wd.mjs search "nom" …       → candidats (personnes d'abord)
const API = 'https://www.wikidata.org/w/api.php'
const UA = 'esn-audit/0.1 (data quality script)'

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms))

/** @param {Record<string, string>} params */
const call = async (params) => {
  const url = `${API}?${new URLSearchParams({ format: 'json', ...params })}`
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.status === 429) { await sleep(2000 * (i + 1)); continue }
    return res.json()
  }
  throw new Error(`429 persistant : ${url}`)
}

const claim = (/** @type {any} */ e, /** @type {string} */ p) => (e.claims?.[p] ?? [])
  .map((/** @type {any} */ c) => c.mainsnak?.datavalue?.value)
  .filter(Boolean)

/** @param {string[]} ids */
export const getEntities = async (ids) => {
  const out = []
  for (let i = 0; i < ids.length; i += 50) {
    const j = await call({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props: 'labels|descriptions|claims|sitelinks', languages: 'fr|en' })
    out.push(...Object.values(j.entities ?? {}))
    await sleep(300)
  }
  // Résolution des libellés des valeurs (P31, P21, P19, P20)
  const refs = new Set()
  for (const e of out) for (const p of ['P31', 'P21', 'P19', 'P20', 'P138']) for (const v of claim(e, p)) refs.add(v.id)
  const labels = {}
  const r = [...refs]
  for (let i = 0; i < r.length; i += 50) {
    const j = await call({ action: 'wbgetentities', ids: r.slice(i, i + 50).join('|'), props: 'labels', languages: 'fr|en' })
    for (const [k, v] of Object.entries(j.entities ?? {})) labels[k] = v.labels?.fr?.value ?? v.labels?.en?.value ?? k
    await sleep(300)
  }
  const lab = (/** @type {string} */ id) => `${labels[id] ?? id} (${id})`
  return out.map((e) => ({
    id: e.id,
    label: e.labels?.fr?.value ?? e.labels?.en?.value ?? null,
    description: e.descriptions?.fr?.value ?? e.descriptions?.en?.value ?? null,
    nature: claim(e, 'P31').map((v) => lab(v.id)),
    genre: claim(e, 'P21').map((v) => lab(v.id)),
    naissance: claim(e, 'P569').map((v) => v.time?.slice(1, 11)),
    lieuNaissance: claim(e, 'P19').map((v) => lab(v.id)),
    deces: claim(e, 'P570').map((v) => v.time?.slice(1, 11)),
    lieuDeces: claim(e, 'P20').map((v) => lab(v.id)),
    nommeDApres: claim(e, 'P138').map((v) => lab(v.id)),
    frwiki: e.sitelinks?.frwiki?.title ?? null,
    nbWikis: Object.keys(e.sitelinks ?? {}).length
  }))
}

/** @param {string} q */
export const search = async (q) => {
  const j = await call({ action: 'wbsearchentities', search: q, language: 'fr', uselang: 'fr', type: 'item', limit: '7' })
  await sleep(300)
  return (j.search ?? []).map((/** @type {any} */ s) => ({ id: s.id, label: s.label, description: s.description ?? '' }))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...args] = process.argv.slice(2)
  if (cmd === 'get') console.log(JSON.stringify(await getEntities(args), null, 1))
  if (cmd === 'search') {
    const res = {}
    for (const q of args) res[q] = await search(q)
    console.log(JSON.stringify(res, null, 1))
  }
}
