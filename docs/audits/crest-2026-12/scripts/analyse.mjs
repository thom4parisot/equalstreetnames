// Analyse hors-ligne des données EqualStreetNames de Crest.
// Usage : node analyse.mjs <dossier-ville>
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]

/** @typedef {{ type: 'Feature', id: number, properties: { name: string, wikidata: string|null, gender: string|null, source: string|null, details: any }, geometry: { type: string, coordinates: any } }} Feature */

/** @type {Feature[]} */
const ways = JSON.parse(readFileSync(join(dir, 'data/ways.geojson'), 'utf8')).features
/** @type {Feature[]} */
const relations = JSON.parse(readFileSync(join(dir, 'data/relations.geojson'), 'utf8')).features
const boundary = JSON.parse(readFileSync(join(dir, 'data/boundary.geojson'), 'utf8'))
const configSrc = readFileSync(join(dir, 'config.php'), 'utf8')

const all = [
  ...ways.map((f) => ({ ...f, osmType: 'way' })),
  ...relations.map((f) => ({ ...f, osmType: 'relation' }))
]

// --- Config : identifiants de voies avec genre manuel
/** @type {Map<string, { gender: string, comment: string }>} */
const configWays = new Map()
for (const m of configSrc.matchAll(/'(\d+)'\s*=>\s*'([A-Z+?-]+)',\s*\/\/\s*(.*)/g)) {
  configWays.set(m[1], { gender: m[2], comment: m[3].trim() })
}

/**
 * @param {string} s
 * @returns {string}
 */
const normalize = (s) => s
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[-'’]/g, ' ')
  .replace(/\b(sainte|saint|ste|st)\b/g, 'st')
  .replace(/\btrois\b/g, '3')
  .replace(/\b(de la|de l|des|du|de|d|la|le|les|l)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

/**
 * Point dans polygone (ray casting) sur un anneau.
 * @param {[number, number]} pt
 * @param {[number, number][]} ring
 */
const inRing = ([x, y], ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const polys = boundary.type === 'FeatureCollection'
  ? boundary.features.map((f) => f.geometry)
  : [boundary.geometry ?? boundary]

/** @param {[number, number]} pt */
const inCommune = (pt) => polys.some((g) => {
  const ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  return ps.some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h)))
})

/** @param {Feature} f */
const points = (f) => f.geometry.type === 'LineString'
  ? f.geometry.coordinates
  : f.geometry.coordinates.flat()

/** @param {[number, number]} a @param {[number, number]} b */
const dist = ([x1, y1], [x2, y2]) => {
  const k = Math.cos((y1 * Math.PI) / 180)
  return Math.hypot((x2 - x1) * k, y2 - y1) * 111320
}

/** @param {Feature} f */
const lengthOf = (f) => {
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates
  return lines.reduce((acc, l) => acc + l.slice(1).reduce((a, p, i) => a + dist(l[i], p), 0), 0)
}

const out = {}

// 1. Regroupement par nom
/** @type {Map<string, typeof all>} */
const byName = new Map()
for (const f of all) {
  const n = f.properties.name
  if (!byName.has(n)) byName.set(n, [])
  byName.get(n).push(f)
}

// 1a. Tronçons oubliés : même nom, certains classés, d'autres non
out.troncons = []
out.conflitsGenre = []
for (const [name, fs] of byName) {
  const classified = fs.filter((f) => f.properties.gender !== null)
  const missing = fs.filter((f) => f.properties.gender === null)
  if (classified.length && missing.length) {
    out.troncons.push({
      name,
      genre: [...new Set(classified.map((f) => f.properties.gender))].join('/'),
      sources: [...new Set(classified.map((f) => f.properties.source))].join('/'),
      manquants: missing.map((f) => `${f.osmType}/${f.id}`),
      longueurManquante: Math.round(missing.reduce((a, f) => a + lengthOf(f), 0))
    })
  }
  const genders = new Set(classified.map((f) => f.properties.gender))
  if (genders.size > 1) {
    out.conflitsGenre.push({
      name,
      detail: classified.map((f) => `${f.osmType}/${f.id}=${f.properties.gender}(${f.properties.source}${f.properties.details?.wikidata ? ':' + f.properties.details.wikidata : ''})`)
    })
  }
}

// 1b. Variantes d'orthographe
/** @type {Map<string, string[]>} */
const byNorm = new Map()
for (const name of byName.keys()) {
  const k = normalize(name)
  if (!byNorm.has(k)) byNorm.set(k, [])
  byNorm.get(k).push(name)
}
out.variantes = [...byNorm.values()].filter((v) => v.length > 1).map((v) => v.map((n) => ({
  name: n,
  troncons: byName.get(n).length,
  genre: [...new Set(byName.get(n).map((f) => f.properties.gender ?? '∅'))].join('/'),
  ids: byName.get(n).map((f) => `${f.osmType}/${f.id}`)
})))

// 1c. Distance d'édition entre noms (fautes de frappe)
/** @param {string} a @param {string} b */
const lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return d[a.length][b.length]
}
const keys = [...byNorm.keys()]
out.prochesOrtho = []
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    const a = keys[i]
    const b = keys[j]
    if (Math.abs(a.length - b.length) > 2) continue
    const d = lev(a, b)
    if (d > 0 && d <= 2 && a.length > 8) out.prochesOrtho.push([byNorm.get(a)[0], byNorm.get(b)[0], d])
  }
}

// 2. Config
const featuresById = new Map(all.filter((f) => f.osmType === 'way').map((f) => [String(f.id), f]))
out.configAbsents = []
out.configEcrases = []
for (const [id, { gender, comment }] of configWays) {
  const f = featuresById.get(id)
  if (!f) {
    out.configAbsents.push({ id, gender, comment })
    continue
  }
  if (f.properties.source === 'wikidata') {
    out.configEcrases.push({
      id,
      comment,
      nomOSM: f.properties.name,
      config: gender,
      wikidata: `${f.properties.gender}(${f.properties.details?.wikidata ?? (Array.isArray(f.properties.details) ? f.properties.details.map((d) => d.wikidata).join(';') : '?')})`,
      conflit: gender !== f.properties.gender
    })
  } else if (normalize(f.properties.name) !== normalize(comment)) {
    out.configEcrases.push({ id, comment, nomOSM: f.properties.name, config: gender, note: 'nom différent du commentaire' })
  }
}

// 3. Même QID pour des noms différents
/** @type {Map<string, Set<string>>} */
const byQid = new Map()
for (const f of all) {
  const d = f.properties.details
  const ds = Array.isArray(d) ? d : d ? [d] : []
  for (const x of ds) {
    if (!x.wikidata) continue
    if (!byQid.has(x.wikidata)) byQid.set(x.wikidata, new Set())
    byQid.get(x.wikidata).add(`${f.properties.name} → ${x.labels?.fr?.value ?? '?'}`)
  }
}
out.memeQid = [...byQid].filter(([, s]) => s.size > 1).map(([q, s]) => ({ qid: q, noms: [...s] }))

// 4. Étiquette Wikidata vs nom de rue (détection d'erreurs de QID)
out.labelsWikidata = []
for (const [name, fs] of byName) {
  const seen = new Set()
  for (const f of fs) {
    const d = f.properties.details
    const ds = Array.isArray(d) ? d : d ? [d] : []
    for (const x of ds) {
      const key = x.wikidata
      if (seen.has(key)) continue
      seen.add(key)
      out.labelsWikidata.push({
        name,
        qid: x.wikidata,
        label: x.labels?.fr?.value ?? null,
        description: x.descriptions?.fr?.value ?? null,
        person: x.person,
        gender: x.gender,
        frwiki: x.sitelinks?.frwiki?.title ?? null,
        birth: x.birth,
        death: x.death
      })
    }
  }
}

// 5. Voies majoritairement hors commune
out.horsCommune = []
for (const f of all) {
  const pts = points(f)
  const inside = pts.filter((p) => inCommune(p)).length
  const ratio = inside / pts.length
  if (ratio < 0.5) {
    out.horsCommune.push({
      id: `${f.osmType}/${f.id}`,
      name: f.properties.name,
      genre: f.properties.gender,
      dedans: `${inside}/${pts.length}`,
      longueur: Math.round(lengthOf(f))
    })
  }
}

// 6. Résumé
out.resume = {
  troncons: all.length,
  noms: byName.size,
  classes: [...byName.values()].filter((fs) => fs.some((f) => f.properties.gender !== null)).length
}

console.log(JSON.stringify(out, null, 2))
