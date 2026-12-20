// Produit les CSV de l'audit à partir des analyses (geo-ban.json, analyse.json).
// Usage : node gen-csv.mjs <dossier-sortie>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2]
const geo = JSON.parse(readFileSync('geo-ban.json', 'utf8'))
const ana = JSON.parse(readFileSync('analyse.json', 'utf8'))

/** @param {unknown[][]} rows */
const csv = (rows) => rows.map((r) => r.map((c) => {
  const s = String(c ?? '')
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}).join(',')).join('\n') + '\n'

// --- Voies officielles (BAN) absentes d'OSM ou nommées autrement
/** @type {Record<string, [string, string]>} verdict, note */
const verdicts = {
  'Impasse Saint Fransois': ['coquille BAN', 'OSM « Impasse Saint-François » est juste : signaler à la mairie'],
  'Montée de la Chavalerie': ['coquille BAN', 'OSM « Montée de la Chevalerie » : signaler à la mairie'],
  'Route de Peyrembert': ['coquille BAN', 'OSM « Route de Peyrambert » : signaler à la mairie'],
  'Rue du Père Marc Castalan': ['à vérifier', 'OSM « Castelan », BAN « Castalan » : voir la plaque'],
  'Rue Roderies': ['nom différent', 'OSM « Rue Roderie »'],
  'Rue Jean Claude Curnier': ['nom différent', 'OSM « Rue Curnier » ; voir aussi le lien Wikidata douteux'],
  'Place Digonnet': ['nom différent', 'OSM « Place Général Digonnet »'],
  'Place de la Halle au Blé': ['nom différent', 'OSM « Place Halle aux Blés »'],
  'Rue Neuve Moutier': ['nom différent', 'OSM « Rue Neuve Moutiers »'],
  'Rue Pierre Laurent Daly': ['nom différent', 'OSM « Rue Daly »'],
  'Chemin des Basses Seterees': ['nom différent', 'OSM « Chemins des Basses Sétérées » (pluriel fautif)'],
  'Chemin des Moyennes Setérées': ['nom différent', 'OSM « Chemins des Moyennes Sétérées » (pluriel fautif)'],
  'Impasse des Rouges Gorges': ['nom différent', 'OSM « Impasse des Rouge-Gorges » (l’orthographe correcte est « Rouges-Gorges »)'],
  'Impasse Joachim du Bellay': ['nom différent', 'OSM « Impasse du Bellay »'],
  'Rue Docteur Alcide Maurin': ['nom différent', 'OSM « Rue Alcide Maurin »'],
  'Rue Guynemer': ['nom différent', 'OSM « Rue Georges Guynemer »'],
  'Chemin de Leyronat': ['nom différent', 'OSM « Chemin de Leyronnat »'],
  'Avenue du Docteur Andre Ricateau': ['nom différent', 'OSM « Avenue du Docteur Ricateau »'],
  'Route des Blaches': ['nom différent', 'OSM « Routes des Blaches » (pluriel fautif)'],
  'Voie des Jardins d\'Heloïse': ['nom différent', 'OSM « Lotissement Les Jardins d’Héloïse »'],
  'Lotissement de la Collinette': ['nom différent', 'OSM « Allée de la Collinette »'],
  'Rue Peyrolerie': ['nom différent', 'OSM « Rue Peyrollerie »'],
  'Allée Félix Rozier': ['nom différent', 'OSM « Allée Félix Rosier » (Rosier → Rozier)'],
  'Place Docteur Maurice Rozier': ['nom différent', 'OSM « Place Docteur Rozier » (way 386765890)'],
  'Rue des Trinitaires': ['à vérifier', 'OSM « Rue des Religieuses Trinitaires » à 47 m : même rue ?'],
  'Impasse du Grand Saint Jean': ['nom différent', 'OSM « Chemin du Grand-Saint-Jean » (way 78260435) est sans doute cette impasse'],
  'Place André Petit': ['à vérifier', 'OSM « Place des Tilleuls » à 11 m (absente de la BAN) : ancien nom ?'],
  'Voie du Clos Saint Antoine': ['à vérifier', 'OSM « Le Clos Saint-Antoine » à 16 m'],
  'Impasse du Clos Saint Antoine': ['absente d’OSM (ou tracée sans nom)', 'proche de « Le Clos Saint-Antoine »'],
  'Chemin de Sainte Catherine': ['à vérifier', 'OSM « Montée Sainte-Catherine » à 57 m : même voie ou voie distincte ?'],
}
/** @type {Record<string, string>} */
const personnes = {
  'Quai Paul Laurent': 'M ? (à identifier)',
  'Place Alexandre Soljenitsyne': 'M (Q34474)',
  'Place André Petit': 'M ? (à identifier)',
  'Impasse Driss Chraibi': 'M (Q379960)',
  'Impasse Jules Ladoumegue': 'M (Q710790)',
  'Place Docteur Maurice Rozier': 'M (Maurice Rozier, conseiller général 1971-1983)',
  'Chemin de Sainte Catherine': 'F (sainte) ?',
  'Impasse Joachim du Bellay': 'M (Q18420)',
  'Allée Félix Rozier': 'M (Q3092600)',
  'Impasse Charabot': '? (cf. Rue Charabot)'
}
const rows = [['nom_ban', 'adresses', 'verdict', 'personne', 'voie_osm_proche', 'distance_m', 'lat', 'lon', 'note']]
for (const g of geo) {
  if (g.statut === 'ok' || g.numeros === 0) continue
  const [verdict, note] = verdicts[g.ban] ?? ['absente d’OSM (ou tracée sans nom)', '']
  const [lat, lon] = g.position.split(',')
  rows.push([g.ban, g.numeros, verdict, personnes[g.ban] ?? '', g.osmProche, g.distanceMediane, lat, lon, note])
}
rows.splice(1, rows.length - 1, ...rows.slice(1).sort((a, b) => String(a[2]).localeCompare(String(b[2])) || String(a[0]).localeCompare(String(b[0]))))
writeFileSync(join(out, 'voies-ban-absentes-osm.csv'), csv(rows))

// --- Tronçons oubliés
const t = [['voie', 'genre_actuel', 'source', 'troncons_sans_genre', 'longueur_m', 'ou_corriger']]
for (const x of ana.troncons) {
  const where = x.sources === 'config' ? 'config.php (patch fourni)' : 'OSM : ajouter name:etymology:wikidata sur ces tronçons'
  t.push([x.name, x.genre, x.sources, x.manquants.join(' '), x.longueurManquante, where])
}
writeFileSync(join(out, 'troncons-oublies.csv'), csv(t))

console.log(`voies BAN : ${rows.length - 1}, tronçons : ${t.length - 1}`)
