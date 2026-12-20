// Compare les voies officielles (BAN, lookup 26108) aux noms de voies OSM.
// Usage : node compare-ban.mjs <lookup.json> <dossier-ville>
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [lookupPath, dir] = process.argv.slice(2)
const lookup = JSON.parse(readFileSync(lookupPath, 'utf8'))
const ways = JSON.parse(readFileSync(join(dir, 'data/ways.geojson'), 'utf8')).features
const relations = JSON.parse(readFileSync(join(dir, 'data/relations.geojson'), 'utf8')).features

/**
 * Clé de comparaison tolérante : accents, casse, tirets, articles, saint/st,
 * chiffres romains et nombres écrits en lettres.
 * @param {string} s
 * @returns {string}
 */
export const normalize = (s) => s
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/œ/g, 'oe')
  .replace(/[-'’.,]/g, ' ')
  .replace(/\b(sainte|saint|ste|st)\b/g, 'st')
  .replace(/\btrois\b/g, '3')
  .replace(/\bxxiii\b/g, '23')
  .replace(/\b(docteur|dr)\b/g, 'docteur')
  .replace(/\b(de la|de l|des|du|de|d|la|le|les|l|et)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

/** Clé sans le type de voie (rue, chemin…) pour détecter les changements de type. */
const TYPES = /^(rue|chemin|chemins|impasse|allee|avenue|place|quai|montee|route|routes|boulevard|cours|esplanade|square|passage|pont|lotissement|escalier|rond point|traverse|voie|sentier|parvis|promenade|ruelle|clos|quartier|residence|hameau|lieu dit)\s+/
/** @param {string} s */
const core = (s) => normalize(s).replace(TYPES, '')

/** @type {Map<string, { name: string, gender: string|null, n: number }>} */
const osm = new Map()
for (const f of [...ways, ...relations]) {
  const k = normalize(f.properties.name)
  const cur = osm.get(k) ?? { name: f.properties.name, gender: null, n: 0 }
  cur.n++
  cur.gender = cur.gender ?? f.properties.gender
  osm.set(k, cur)
}
/** @type {Map<string, string[]>} */
const osmByCore = new Map()
for (const [, v] of osm) {
  const c = core(v.name)
  osmByCore.set(c, [...(osmByCore.get(c) ?? []), v.name])
}

const voies = lookup.voies
const matched = new Set()
const result = { exact: 0, typeDifferent: [], absentesOSM: [], absentesBAN: [], lieuxDitsAbsents: [] }

for (const v of voies) {
  const k = normalize(v.nomVoie)
  if (osm.has(k)) {
    result.exact++
    matched.add(k)
    continue
  }
  const c = core(v.nomVoie)
  if (osmByCore.has(c)) {
    result.typeDifferent.push({ ban: v.nomVoie, osm: osmByCore.get(c), type: v.type, numeros: v.nbNumeros })
    for (const n of osmByCore.get(c)) matched.add(normalize(n))
    continue
  }
  const row = { ban: v.nomVoie, type: v.type, numeros: v.nbNumeros, source: v.sourceNomVoie }
  if (v.type === 'lieu-dit') result.lieuxDitsAbsents.push(row)
  else result.absentesOSM.push(row)
}
for (const [k, v] of osm) {
  if (!matched.has(k)) result.absentesBAN.push({ osm: v.name, genre: v.gender, troncons: v.n })
}

const types = voies.reduce((acc, v) => ({ ...acc, [v.type]: (acc[v.type] ?? 0) + 1 }), {})
console.log(JSON.stringify({ totalBAN: voies.length, types, totalOSM: osm.size, ...result }, null, 2))
