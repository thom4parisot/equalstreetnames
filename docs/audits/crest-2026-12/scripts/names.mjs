// Génère une requête SPARQL de recherche exacte de personnes par libellé.
const names = process.argv.slice(2)
const values = names.flatMap((n) => ['fr', 'en', 'mul'].map((l) => `"${n.replace(/"/g, '\\"')}"@${l}`)).join(' ')
console.log(`SELECT DISTINCT ?name ?p ?pLabel ?desc ?naiss ?deces ?genreLabel ?lieuN ?frwiki WHERE {
  VALUES ?name { ${values} }
  ?p rdfs:label|skos:altLabel ?name ; wdt:P31 wd:Q5 .
  OPTIONAL { ?p wdt:P21 ?genre }
  OPTIONAL { ?p wdt:P569 ?n . BIND(YEAR(?n) AS ?naiss) }
  OPTIONAL { ?p wdt:P570 ?d . BIND(YEAR(?d) AS ?deces) }
  OPTIONAL { ?p wdt:P19 ?ln . ?ln rdfs:label ?lieuN . FILTER(LANG(?lieuN) = "fr") }
  OPTIONAL { ?a schema:about ?p ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?frwiki }
  OPTIONAL { ?p schema:description ?desc . FILTER(LANG(?desc) = "fr") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". }
}`)
