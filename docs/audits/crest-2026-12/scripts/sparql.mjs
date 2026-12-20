// Requêtes SPARQL Wikidata (lecture seule).
// Usage : node sparql.mjs <fichier.rq>  → JSON des lignes
import { readFileSync } from 'node:fs'

const UA = 'esn-audit/0.1 (data quality script)'

/** @param {string} query */
export const sparql = async (query) => {
  for (let i = 0; i < 5; i++) {
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query })
    })
    if (res.status === 429 || res.status === 503) {
      const wait = Number(res.headers.get('retry-after') ?? 10)
      await new Promise((r) => setTimeout(r, (wait + 1) * 1000))
      continue
    }
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).split("\n").find((l) => l.includes("Exception")) ?? ""}`)
    const j = await res.json()
    return j.results.bindings.map((/** @type {Record<string, { value: string }>} */ b) =>
      Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace('http://www.wikidata.org/entity/', '')])))
  }
  throw new Error('SPARQL : trop de refus')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(await sparql(readFileSync(process.argv[2], 'utf8')), null, 1))
}
