# Tnul.Songes

Un site simple pour survivre aux Songes Infinis sans relire tout le wiki.
En ligne : https://tnulsonges.netlify.app

## Ce que fait le site

- liste les boss des songes (et les 24 avis de recherche qu'on y croise) et résume leurs mécaniques
- donne des conseils pour ne pas mourir bêtement
- simule un combat sur la grille (portée, ligne de vue, sorts du boss)
- montre les positions de départ des salles de boss et le classement Domi Reversi (`salles.html`)
- aide à gagner les combats tactiques de quête (`tactiques.html` + une page par outil)
- regroupe les fiches de classes (`classes.html`) et le générateur de palettes Skinoskope (`palette/`)

## Pages

```
index.html          boss des songes : carrousel, recherche, fiche, simulateur
salles.html         positions de départ des salles + Domi Reversi
tactiques.html      vue d'ensemble des combats tactiques (outils + fiches DPLN)
ambre.html          Ocre d'ambre : aide au marquage des paires
minogolem.html      Dofus Pourpre : solveur du Minogolem
bolgrot.html        Dofus Turquoise : « Extinction des feux »
rainikrone.html     Dofus Ivoire : « Le bonheur est dans le spray »
arakne.html         L'arakne de Leng : les 2 combats en petite arakne, tour par tour
souffles.html       Dorigami : solveur des Souffles du Reflet
machines.html       « Ce qui est » : où se placer pour attirer les petites machines
boules.html         « Dans la gueule du dragon » : solveur des boules élémentaires (carte d'exemple)
furye.html          Dofus Turquoise, Furye : planificateur de défense (façon Plantes contre Zombies)
baleine.html        Ventre de la Baleine : conditions des Krobes et du Protozorreur (data/baleine.json, saisi à la main d'après DofusDB)
vortex.html         Œil de Vortex : planning des 12 heures, vagues, monstres et boss (data/vortex.json, saisi à la main d'après DofusDB)
                    style et cartes communs aux deux donjons : assets/css/donjon.css et assets/js/lib/donjon.js
classes.html        fiches des 20 classes : la fiche s'affiche dans une card pleine hauteur (classes.html#cra)
palette/            build de Skinoskope (PaletteDofus)
```

## Arborescence

```
assets/
  css/
    theme.css                  thème commun (menu, en-tête)
    fiches.css                 thème du site appliqué aux fiches de classes (classes/*.html)
    simulator.css              simulateur
    ambre, minogolem, bolgrot, rainikrone, arakne, souffles, machines, boules, furye, tactiques, classes .css
  images/
    monsters/                  {Id}_{Nom}.png
    spells/                    icônes de sorts (sort_{id}.png)
    allies/                    pions alliés
    ui/                        logo du site (logo.svg, aussi icône d'onglet)
  js/
    tailwind-config.js         config Tailwind partagée par toutes les pages
    main.js                    point d'entrée de la page d'accueil
    config.js                  chemins et constantes
    data/loaders.js            chargement monstres / sorts / événements
    components/                carrousel, recherche, fiche détail
    lib/nav.js                 menu de toutes les pages (liste GROUPS : ajouter une page ici)
    lib/setup.js               bandeau « Mise en place » des combats tactiques (étapes dans data/tactiques.json)
    lib/capture-grid.js        lecture de capture des Souffles, machines et boules: calage par cases repères
    lib/                       autres utilitaires (fond, icônes, texte, images, stats en songe)
    simulator/                 grille isométrique + simulateur
    salles.js, tactiques.js, classes.js, ambre.js, arakne.js, furye.js
    minogolem/                 solveur + worker
    bolgrot/                   moteur, recherche, import de capture, worker
    rainikrone/                moteur, recherche, import de capture, worker
    souffles/                  solveur + worker des Souffles du Reflet
    machines/                  solveur des petites machines
    boules/                    solveur des boules élémentaires
classes/                       fiches de classes autonomes (copiées de dofusclasse/out)
palette/                       build Vite de PaletteDofus
data/
  monsters.yaml                fiches des boss (avec BOM)
  spells.json                  sorts et stats des boss (généré)
  events.yaml                  dates des événements saisonniers (estimations)
  maps.json                    salles de boss
  domireversi.json             classement Domi Reversi (généré)
  tactiques.json               liste des combats tactiques
  ambre, minogolem, bolgrot, rainikrone, arakne, souffles, machines, boules, furye .json   cartes et règles des combats tactiques
tools/                         scripts : spells.json, domireversi.json, fiches de classes, coiffes de la palette
tests/                         tests de la grille et des moteurs de combats tactiques
```

## Stack

- UI: Tailwind CSS (CDN)
- Parsing YAML: `js-yaml` (CDN)
- JavaScript vanilla en modules ES, sans étape de build (sauf `palette/`, construit à part)

## Lancer en local

Les modules ES demandent un serveur HTTP (pas d'ouverture directe du fichier) :

```powershell
npx http-server -p 5500
```

Puis ouvre `http://localhost:5500`.
Pour voir les boss d'événement hors saison : `http://localhost:5500/?events=halloween,nowel,chocolat`.

## Tests et données

```powershell
node --test tests/*.test.js       # environ 1 min (les solveurs tournent sur des grilles aléatoires)
node tools/build-spells.js        # régénère data/spells.json depuis DofusDB
node tools/build-domireversi.js   # régénère data/domireversi.json
```

## Fiches de classes et palette

- `classes/` : `node tools/patch-classes.js --from ../../dofusclasse` recopie les fiches HTML de dofusclasse (jamais les PDF ni les PNG), puis les adapte au site : lien « ← Classes », police Inter, thème `assets/css/fiches.css` et bulle des sorts `assets/js/fiches.js` (un clic sur le nom d'un sort ouvre sa carte du grimoire). Sans `--from`, le script repasse juste sur les fiches déjà copiées ; on peut le lancer autant de fois qu'on veut.
- `alignement.html` : quêtes d'alignement de Bonta et de Brâkmar comparées. `node tools/build-alignement.js` régénère `data/alignement.json` depuis DofusDB (niveau, rang, étapes, objets et métier qui les fabrique ou les récolte, combats, donjons). Les quêtes à dalles (étapes à plusieurs, classes, métiers et Ordres à amener) ne sont pas dans ces données : elles sont relevées à la main dans `data/alignement-dalles.json` (rang de la quête, nombre de joueurs, besoins, placement), d'après les guides JeuxOnline. Le résumé de l'histoire et les Ordres sont écrits directement dans la page.
- `classes/bellaphone.html` : le Bellaphone est arrivé après l'export de dofusclasse. `node tools/build-bellaphone.js` génère sa fiche dans le même format : style, filtres et script du grimoire repris de `classes/forgelance.html`, sorts au niveau max depuis DofusDB (icônes intégrées), sections du haut (Bellaura, taille, sorts par élément, soutien) écrites dans le script. À relancer après une mise à jour des sorts ; les liens précédent/suivant de la Forgelance et du Féca pointent vers lui.
- `data/combos.json` : 3 combos de sorts par classe (clé = nom de la fiche), affichés par `assets/js/fiches.js` dans une section « Combos » après la première section. Le total de PA est recalculé depuis les cartes du grimoire ; un sort absent de la fiche est ignoré. À vérifier en cas de nouveau sort : pas deux sorts jumeaux (base et variante) dans un même combo, pas plus de lancers que la limite par tour, et un seul sort à effet exclusif (Encouragements et Moqueries Eniripsa, Masques Zobal : le nouveau remplace l'ancien).
- `palette/` : construire PaletteDofus avec `vite build --base ./` en gardant `public/d3` (les fichiers 3D, environ 700 Mo) : l'aperçu 3D doit marcher sur le site. Vérifier en local que la 3D s'affiche avant de pousser.
- Retouches faites directement dans le build de `palette/` (à refaire après un nouveau build, ou à reporter dans les sources de PaletteDofus) :
  - fonds et bordures en gris neutres du site (`#090a0c`, `#111315`, `#16181b`, `#282a2e` au lieu des bruns), halo de l'aperçu neutre ;
  - logo : icône du site + « Skino.skope » en Inter, précédés du retour au site (« [icône] Tnul.Songes / Skino.skope », icône seule sur mobile) ; `favicon.svg` = logo du site ;
  - rendu (fonction `Ku`) : les coiffes qui couvrent le crâne cachent les cheveux (`const HairHats`, liste recalculée par `python3 tools/palette-coiffes.py`), et une cape cache le sac du corps (Enutrof, carquois du Crâ) sauf si un équipement fournit le sien.
