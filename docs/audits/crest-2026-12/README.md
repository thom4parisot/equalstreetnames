# Audit de l'odonymie de Crest (décembre 2026)

Audit des données EqualStreetNames de Crest (Drôme, INSEE 26108). Il croise OpenStreetMap, la Base Adresse Nationale et Wikidata, et répond à trois questions :

1. Quelles voies manquent pour couvrir 100 % de la commune ?
2. Quelles corrections faire (tronçons oubliés, liens erronés, orthographe) ?
3. Quelles fiches Wikidata ou Wikipédia créer, en commençant par les femmes ?

Rien n'a été modifié dans OSM, Wikidata ni dans le dépôt `equalstreetnames-crest`. Tout ce qui suit est à relire et à valider.

## En bref

- **36 voies officielles (sur 345) manquent dans OSM**, ou y sont tracées sans nom. Une vingtaine d'autres y figurent sous un nom différent de la BAN. Voir [`voies-ban-absentes-osm.csv`](voies-ban-absentes-osm.csv).
- **10 liens Wikidata sont faux ou douteux** et faussent les chiffres. Exemples : le quai Henri Latune relié à Maurice Faure, la rue Saint-François reliée à une page d'homonymie, les rues Arbelet reliées à un romaniste parisien alors qu'elles portent le nom d'un lieu-dit. Voir la section 1.
- **19 rues ont des tronçons oubliés**, dont le Chemin Berthe Jouvet (10 tronçons sur environ 700 m). Un [patch de `config.php`](config.php.patch) les ajoute.
- **Une rue de femme est comptée deux fois** (Montée Saint-Catherine / Sainte-Catherine), à cause d'une coquille dans OSM.
- **Corriger les données fera baisser la part des femmes** : de 7,9 % à environ 6-7 %, selon les choix de méthode. Le vrai levier, ce sont les futures dénominations (section 6).

## Sources et limites

| Source | Utilisée | Remarque |
|---|---|---|
| OSM (`data/ways.geojson` du dépôt crest) | oui | Mise à jour du **2 novembre 2026**. Overpass était injoignable depuis la session d'audit, donc pas de données plus fraîches. |
| BAN / Base Adresse Locale de Crest | oui | 4 316 adresses, 345 voies, 105 lieux-dits, tenue par la commune. Elle a aussi ses coquilles. |
| Wikidata (API et SPARQL) | oui | Vérification des identifiants, liste des 92 personnes nées, mortes ou ayant vécu à Crest. |
| Article Wikipédia « Crest (Drôme) » | oui | Liste des maires et section « Personnalités liées à la commune ». |
| Tableau CryptPad de classification | **non** | Chiffré côté navigateur, illisible depuis l'audit. |
| Recherche plein texte Wikipédia | **non** | Refusée (limite de requêtes de Wikimedia). |
| Plaques de rue sur le terrain | **non** | En cas de désaccord OSM / BAN, c'est la plaque qui tranche. |

Le pipeline complet (`composer run update-data`) n'a pas été relancé : il a besoin d'Overpass. Le patch de config est seulement validé syntaxiquement (`php -l`) et appliqué à blanc.

## Chiffres actuels et effet estimé

Données du 2 novembre : 346 noms de voies, dont 140 portent un nom de personne (11 F, 128 M, 1 mixte), soit **7,9 % de femmes**.

| Si tu valides… | Femmes | Personnes | Part |
|---|---|---|---|
| Rien (actuel) | 11 | 140 | 7,9 % |
| Corrections certaines (section 1) et ajouts de la section 4 | 10 | 143 | 7,0 % |
| … et retrait des « Jardins d'Héloïse » | 9 | 142 | 6,3 % |
| … et voies nommées d'après un lieu-dit classées « pas une personne » (section 5) | 8 | 136 | 5,9 % |

Les voies absentes d'OSM ajouteraient environ 5 hommes : Soljenitsyne, l'impasse Driss Chraïbi, l'impasse Jules Ladoumègue, Paul Laurent et André Petit.

## 1. Liens Wikidata erronés ou douteux

Détail et identifiants de voies dans [`corrections-osm.csv`](corrections-osm.csv) (priorités 1 et 2).

| Voie | Lien actuel | Problème | Proposition |
|---|---|---|---|
| Quai Henri Latune | Q3300775 | C'est Maurice Faure (1922-2014), élu du Lot | Retirer ; la config (M) prend le relais |
| Quai Maurice Faure | Q3300775 | Mauvais Maurice Faure | Q3300286, Maurice Faure (1850-1919), sénateur de la Drôme né à Saillans |
| Rue et impasse Saint-François | Q227292 | Page d'homonymie : comptée « pas une personne », ce qui écrase ton M de la config | Q676555 (François d'Assise), si le lien avec le couvent des Cordeliers se confirme |
| Rue des Frères Montgolfier | Q193751 | Un « duo » n'est pas une personne pour le script | `Q2467332;Q3158089` (les deux frères) |
| Rue Charabot | Q3059764 | Parfumeur des Alpes-Maritimes. Tu l'as retirée de la config en juin, mais le tag OSM est resté | Retirer le tag |
| Allée, Impasse, Chemin Arbelet | Q15078915 | La BAN dit « Allée d'Arbelet » et il existe un lieu-dit « Arbelet ». Paul Arbelet est né à Paris et mort dans la Nièvre | Retirer et renommer « d'Arbelet » |
| Place Ferdinand Marie | Q60438 | Prince-électeur de Bavière (1636-1679) | Retirer en attendant de savoir qui c'est |
| Jardins d'Héloïse | Q5656 | Nom de lotissement, lien avec l'abbesse non établi | Vérifier |
| Rue Curnier | Q16026684 | Curnier né et mort à Valence. Wikipédia cite un Curnier né à Crest (Q15967332) ; la BAN dit « Jean Claude » | Vérifier |
| Chemin de Saint-Ferréol | Q1408172 | Page d'homonymie ; c'est un lieu-dit | Retirer |

**Rues de personnes sans lien Wikidata alors que la fiche existe :** Daly, Roch Grivel, Joseph Grivel, Alcide Maurin, Justin Brun-Durand, Gustave Bermond, Joseph Richard (probable), Pont Frédéric Mistral, Impasse Montaigne. Les liens sont dans le CSV.

## 2. Tronçons oubliés

Liste complète : [`troncons-oublies.csv`](troncons-oublies.csv). Il y a deux cas.

- **Rue classée via la config** (15 rues, dont le Chemin Berthe Jouvet et les avenues Henri Grand, Agirond, Fayolle et Armorin) : le [patch](config.php.patch) ajoute les identifiants manquants.
- **Rue classée via Wikidata** (Avenue Félix Rozier, Allée André Lhote, Rue Saint-François) : il faut ajouter `name:etymology:wikidata` sur les tronçons dans OSM.

Le patch fait aussi le ménage :
- il retire 2 identifiants qui n'existent plus dans OSM ;
- il corrige un commentaire trompeur (la voie 8021752 est la Rue Général Berlier, pas la Rue Driss Chraïbi) ;
- il ajoute 3 voies de personnes non classées : Place Docteur Rozier, Rond-point des 3 Capitaines, Rue Henri Brunel ;
- il exclut 5 voies hors commune ou qui ne sont pas des noms de rue : Terrain Moto Cross, La Vélo Drôme, et les bouts de Route de Grâne, Chemin de Sylvestre et Chemin des Limites.

Le fichier [`config.php`](config.php) de ce dossier est la version corrigée, pour relecture seulement. Le diff par rapport à l'original (commit `1436ffa` de Crest) se lit dans le commit [`7790138`](https://github.com/thom4parisot/equalstreetnames/commit/7790138a5a1f9223cf7bc7eaf3125b087d4ed534).

Pour l'appliquer, depuis le dépôt `equalstreetnames-crest` à jour :

```bash
patch -p1 < chemin/vers/config.php.patch
```

## 3. Voies officielles absentes d'OSM

Méthode : pour chaque voie de la BAN dont le nom n'existe pas dans OSM, je cherche la voie OSM nommée la plus proche de ses adresses.
- À 35 m ou moins : probablement la même voie sous un autre nom.
- Au-delà : voie absente d'OSM, ou tracée sans nom.

Résultat dans [`voies-ban-absentes-osm.csv`](voies-ban-absentes-osm.csv), avec la position de chaque voie :

- **36 voies absentes ou sans nom.** Les plus grosses : Allée des Fleurs (28 adresses), Voie Les Coteaux d'Herbemont (26), Route de Valence (23), Chemin de Vaunaveys (22), Allée de Fontalis (20). Les noms de personnes : Place Alexandre Soljenitsyne, Impasse Driss Chraïbi, Impasse Jules Ladoumègue, Quai Paul Laurent.
- **21 voies sous un nom différent.** C'est à toi de voir, plaque à l'appui, si c'est OSM ou la BAN qui a raison.
- **3 coquilles probables de la BAN** (« Impasse Saint Fransois », « Montée de la Chavalerie », « Route de Peyrembert »), à signaler à la mairie, qui gère la BAL sur mes-adresses.data.gouv.fr.
- **5 cas à vérifier**, dont la Place André Petit, peut-être l'ancienne « Place des Tilleuls » d'OSM.

Attention : EqualStreetNames ne trace que des lignes (ways). Une place cartographiée comme simple point (`place=square` sur un nœud) n'est pas comptée. Les places manquantes (Champ de Mars, Soljenitsyne, André Petit…) sont à dessiner comme surfaces ou chemins piétons.

## 4. Variantes d'orthographe dans OSM

Elles cassent le regroupement par nom : une voie mal orthographiée devient une « autre » rue, souvent non classée. Les principales sont Grand-Saint-Jean / Grand Saint-Jean, Guilamont / Guillaumont, Rosier / Rozier, Chauffonde / Chaufonde, Sérérés / Sétérées, « Chemins » et « Routes » au pluriel, Rostagnon / des Rostagnon. Toutes sont listées en priorité 3 dans [`corrections-osm.csv`](corrections-osm.csv).

## 5. Choix de méthode à trancher

Ce sont tes décisions. Je ne les ai pas appliquées, sauf pour garder la config cohérente.

1. **Voies nommées d'après un lieu-dit qui porte un nom de saint ou de personne.** La BAN a des lieux-dits « Saint Vincent », « Saint Antoine », « Saint Jean », « Guillaumont », « Sainte Euphemie » et « Saint Ferreol ». Le Chemin Saint-Vincent, la Montée Saint-Antoine, les chemins du Grand et du Petit Saint-Jean et la Montée Guillaumont sont classés M dans ta config ; la Rue Sainte-Euphémie est F via Wikidata. À mon avis, ces voies honorent un lieu, pas une personne, et devraient compter « - ». C'est aussi ce que tu as fait pour Saint-Ferréol. Les tronçons ajoutés pour ces voies sont isolés dans un bloc « À TRANCHER » du patch.
2. **Noms de lotissements** (Jardins d'Héloïse) : sans délibération qui le dise, je ne les compterais pas.
3. **Groupes de personnes** (frères Montgolfier, frères Gamon, docteurs Thiers, 3 Capitaines) : le script compte M si tous sont des hommes, à condition de lier chaque personne. Un élément « groupe » est compté « - ».

## 6. Fiches à créer

Liste priorisée : [`fiches-a-creer.csv`](fiches-a-creer.csv). Les 92 personnes liées à Crest dans Wikidata sont dans [`personnes-liees-a-crest.csv`](personnes-liees-a-crest.csv).

**Wikidata d'abord, Wikipédia ensuite.** Wikipédia exige des sources secondaires centrées sur la personne, ce que la plupart des personnalités locales (maires, médecins, instituteurs) n'auront pas. Wikidata accepte une fiche dès qu'une source publique sérieuse existe : une délibération, une notice d'archives, le dictionnaire de Brun-Durand. Une fiche Wikidata suffit à EqualStreetNames et remplace avantageusement la config, qui dépend des identifiants OSM : chaque découpage d'une voie crée un tronçon « oublié ».

**Femmes :**
- **Berthe Jouvet** (Chemin Berthe Jouvet) : aucune trace dans Wikidata ni dans l'article de Crest. C'est la priorité : identifier la personne (délibération de dénomination), puis créer la fiche.
- **Camille de Tertulle, marquise de La Baume-Pluvinel** (1818-1888), autrice de *Catherine Bouliane* : citée dans l'article de Crest, sans fiche. Fiche Wikidata à créer ; un article Wikipédia est envisageable si l'on trouve des sources sur son œuvre.
- **Pour de futures dénominations**, des femmes liées à Crest qui ont déjà une fiche et un article : Nanny Adam (peintre, née à Crest), Anne Pierjean (écrivaine), Claude Pelletier-Pigot (peintre), Caroline Sagot Duvauroux (poète).

**Hommes, articles Wikipédia envisageables :** Justin Brun-Durand (historien, auteur du *Dictionnaire topographique de la Drôme*) et Gratien Almoric (écrivain occitan). Pour les anciens maires (Fayolle, Agirond, Armorin, Pons), une fiche Wikidata avec « fonction : maire de Crest » suffit.

## 7. Autres suggestions

- **Classer par nom plutôt que par identifiant.** Le module `process` ne sait attribuer un genre que par identifiant de voie, d'où les tronçons oubliés. Une petite contribution en amont (`gender.name` dans `config.php`) réglerait le problème pour toutes les villes. À discuter avec les mainteneurs avant de coder.
- **Remplacer la config par des tags OSM** dès qu'une fiche Wikidata existe. C'est plus durable, et ça profite aux autres projets qui réutilisent OSM.
- **Faire relire la liste par la mairie ou les archives municipales** : elles ont les délibérations de dénomination et peuvent corriger la BAL en même temps.
- **Relancer l'analyse avec Overpass**, depuis ta machine par exemple, pour vérifier les places cartographiées en points et les voies tracées sans nom (scripts ci-dessous).

## Refaire l'analyse

Scripts Node (≥ 22, sans dépendance) dans [`scripts/`](scripts/). Ils lisent le dossier de la ville et l'export BAL :

```bash
curl -L -o bal-26108.csv https://plateforme.adresse.data.gouv.fr/ban/communes/26108/download/csv-bal/adresses
```

```bash
curl -o lookup-26108.json https://plateforme.adresse.data.gouv.fr/lookup/26108
```

```bash
node scripts/analyse.mjs cities/france/crest > analyse.json
```

```bash
node scripts/geo-ban.mjs bal-26108.csv cities/france/crest > geo-ban.json
```

```bash
node scripts/compare-ban.mjs lookup-26108.json cities/france/crest > ban.json
```

```bash
NODE_USE_ENV_PROXY=1 node scripts/sparql.mjs scripts/crest-people.rq > crest-people.json
```

`gen-csv.mjs` régénère les CSV à partir de `analyse.json` et `geo-ban.json` (à lancer dans le dossier qui les contient). `wd.mjs` interroge l'API Wikidata ; `NODE_USE_ENV_PROXY` ne sert que derrière un proxy.
