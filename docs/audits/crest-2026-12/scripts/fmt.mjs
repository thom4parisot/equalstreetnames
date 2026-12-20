// Affiche un résumé lisible d'entités Wikidata (JSON sur stdin).
let s = ''
process.stdin.on('data', (d) => { s += d }).on('end', () => {
  for (const e of JSON.parse(s)) {
    console.log([e.id, e.label, e.description, e.nature.join(','), e.genre.join(','), `${e.naissance} ${e.lieuNaissance}`, `${e.deces} ${e.lieuDeces}`, e.nommeDApres.length ? `P138=${e.nommeDApres}` : '', `frwiki=${e.frwiki}`].join(' | '))
  }
})
