// Pour chaque voie BAL, cherche la voie OSM nommée la plus proche de ses adresses.
// Usage : node geo-ban.mjs <bal.csv> <dossier-ville>
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [balPath, dir] = process.argv.slice(2)

/** @param {string} s */
const normalize = (s) => s
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/œ/g, 'oe')
  .replace(/[-'’.,]/g, ' ')
  .replace(/\b(sainte|saint|ste|st)\b/g, 'st')
  .replace(/\btrois\b/g, '3')
  .replace(/\bxxiii\b/g, '23')
  .replace(/\b(de la|de l|des|du|de|d|la|le|les|l|et)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

// --- BAL : une ligne par adresse, séparateur « ; », champs entre guillemets possibles
const lines = readFileSync(balPath, 'utf8').trim().split('\n')
const head = lines[0].split(';')
const col = (/** @type {string} */ n) => head.indexOf(n)
/** @type {Map<string, { nom: string, pts: [number, number][], numeros: number, toponyme: boolean }>} */
const voies = new Map()
for (const line of lines.slice(1)) {
  const c = line.split(';')
  const nom = c[col('voie_nom')]
  const num = Number(c[col('numero')])
  const pt = /** @type {[number, number]} */ ([Number(c[col('long')]), Number(c[col('lat')])])
  const v = voies.get(nom) ?? { nom, pts: [], numeros: 0, toponyme: false }
  if (num === 99999) v.toponyme = true
  else v.numeros++
  if (!Number.isNaN(pt[0])) v.pts.push(pt)
  voies.set(nom, v)
}

// --- OSM
const features = [
  ...JSON.parse(readFileSync(join(dir, 'data/ways.geojson'), 'utf8')).features,
  ...JSON.parse(readFileSync(join(dir, 'data/relations.geojson'), 'utf8')).features
]
/** @type {{ id: number, name: string, gender: string|null, segs: [number, number][][] }[]} */
const osm = features.map((f) => ({
  id: f.id,
  name: f.properties.name,
  gender: f.properties.gender,
  segs: f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates
}))
const osmNames = new Set(osm.map((o) => normalize(o.name)))

const K = Math.cos((44.73 * Math.PI) / 180) * 111320
const M = 111320
/** Distance point-segment en mètres (projection locale). */
const distSeg = (/** @type {[number, number]} */ p, /** @type {[number, number]} */ a, /** @type {[number, number]} */ b) => {
  const [px, py] = [p[0] * K, p[1] * M]
  const [ax, ay] = [a[0] * K, a[1] * M]
  const [bx, by] = [b[0] * K, b[1] * M]
  const dx = bx - ax
  const dy = by - ay
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
/** @param {[number, number]} p */
const nearest = (p) => {
  let best = { d: Infinity, o: osm[0] }
  for (const o of osm) {
    for (const s of o.segs) {
      for (let i = 1; i < s.length; i++) {
        const d = distSeg(p, s[i - 1], s[i])
        if (d < best.d) best = { d, o }
      }
    }
  }
  return best
}

const rows = []
for (const v of voies.values()) {
  const known = osmNames.has(normalize(v.nom))
  if (known || v.pts.length === 0) {
    rows.push({ ban: v.nom, numeros: v.numeros, toponyme: v.toponyme, statut: known ? 'ok' : 'sans-point' })
    continue
  }
  /** @type {Map<string, number>} */
  const votes = new Map()
  const dists = []
  for (const p of v.pts) {
    const n = nearest(p)
    dists.push(n.d)
    votes.set(n.o.name, (votes.get(n.o.name) ?? 0) + 1)
  }
  dists.sort((a, b) => a - b)
  const median = dists[Math.floor(dists.length / 2)]
  const [proche] = [...votes].sort((a, b) => b[1] - a[1])
  const lat = v.pts.reduce((a, p) => a + p[1], 0) / v.pts.length
  const lon = v.pts.reduce((a, p) => a + p[0], 0) / v.pts.length
  rows.push({
    ban: v.nom,
    numeros: v.numeros,
    toponyme: v.toponyme,
    statut: median <= 35 ? 'nom-different' : 'absente-ou-sans-nom',
    osmProche: proche[0],
    distanceMediane: Math.round(median),
    position: `${lat.toFixed(5)},${lon.toFixed(5)}`
  })
}
console.log(JSON.stringify(rows, null, 2))
