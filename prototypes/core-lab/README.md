# Themattic Core Lab

Prototype isolé du 17 décembre 2026. Le dossier contient les sources de l’éditeur, un exemple autonome et le paquet local. Ce dossier a son propre verrouillage pnpm et son propre build. Le site à la racine ne charge pas le prototype.

## Lancer le prototype

Depuis ce dossier, avec Node 26 et pnpm 12.24.0 utilisés pour les essais, exécuter les commandes suivantes.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
python3 -m http.server 5200 --bind 127.0.0.1 --directory dist
```

Ouvrir [Primitives](http://127.0.0.1:5200/#Primitives). Choisir une taille sur la ligne Button pour cibler cette taille. Le réglage Family agit sur les composants qui héritent encore de cette valeur. Les contrôles plus précis ont priorité. Colors & hover permet d’appliquer une des 45 palettes aux deux modes. Les corrections de couleurs sont propres au mode affiché. Les autres paramètres sont communs sauf si le thème importé les définit aussi dans .dark. Les changements de thème conservent les essais par thème pendant la session. Seul le brouillon actif est mémorisé au rechargement.

[Overrides](http://127.0.0.1:5200/#Overrides) montre les appels locaux délibérés. Compare stock classes expose les classes conservées et substituées par site. [Overview](http://127.0.0.1:5200/) sert à vérifier les groupes, les cartes, l’édition de champs et une boîte de dialogue. Le menu **Examples** rassemble [vingt-cinq exemples en dix groupes](audit/examples.md). Depuis [Music](http://localhost:5200/#Music), utiliser les flèches pour changer d’écran ou Lab pour retrouver les composants. L’export produit les variables de :root et .dark. L’import accepte les deux blocs simples de cet export. Le champ de recherche permet aussi de définir les variables facultatives du paquet.

Dans Controls → Input, Padding règle le retrait horizontal de chaque bord. Lorsqu’une icône, un suffixe ou un bouton occupe ce bord, le retrait s’applique à cet élément. Addon gap règle l’espace qui le sépare du texte. Le retrait spécifique --tm-input-padding hérite de --tm-field-padding après réinitialisation. Voir [le test des champs](tools/padding.mjs) et [ses résultats](padding-results.log).

## Rove

[Explorer les locations](http://localhost:5200/#Rentals), puis tester la réservation, le blog, le compte et le forum dans [les dix écrans reliés](audit/rove.md).

## Taille de l’aperçu

Dans [Overview](http://localhost:5200/#Overview), choisir **Auto**, **base**, **sm**, **md**, **lg**, **xl** ou **2xl** dans la barre de navigation. Cliquer sur la largeur en pixels pour saisir une largeur et une hauteur précises ou désactiver **Fit to space**. Sur un écran étroit, ce menu propose aussi les préréglages. [Fonctionnement, captures et contrôles](audit/viewports.md).

## Collection de thèmes

Ouvrir [Themes](http://127.0.0.1:5200/#Themes). Les quatorze affiches présentent Clay, Relief, Studio, Glass, Liquid, Blockprint, Velocity, Folio, Raster, Relay, Mochi, Écrin, Prisme et Bitmap. Une sélection applique le thème à l’écran en cours. Les neuf thèmes précédents sont accessibles sous les affiches et dans le sélecteur. Essayer de renommer le projet et de sélectionner 14d dans Overview avant de changer de thème. Les deux valeurs restent en place.

[Motifs](http://localhost:5200/#Motifs) présente d’abord [les trois contrôles segmentés](audit/segments.md). Les cartes ButtonGroup, ToggleGroup et Tabs proposent chacune 7d, 14d et 30d. Shared finish compare la recette commune et les variantes du thème. Dans Finish, Selection scope permet de cibler une seule famille ou les trois.

La suite de la page superpose les mêmes commandes à quatre dessins. Choisir Prisme et la position centrale, puis faire varier Blur et Tint opacity dans Finish. La section Surfaces → Grouped choices donne accès aux reflets et aux ombres. Le menu de chaque illustration permet de la retourner ou de la réinitialiser. Voir [les trois thèmes et les contrôles effectués](audit/finish.md), [la galerie claire](audit/gallery-light.png) et [la galerie sombre](audit/gallery-dark.png).

Pour les six premiers thèmes, consulter [la recherche et les décisions](audit/themes.md), [les six rendus clairs](audit/collection-light.png) et [les six rendus sombres](audit/collection-dark.png). Les six thèmes utilisent les couleurs contextuelles dès la première sélection. Pour un projet consommateur, charger [les polices du thème](package/README.md#collection). Les affiches appartiennent uniquement à la galerie.

## Matières

Dans [Motifs](http://localhost:5200/#Motifs), ouvrir **Finish → Inset frame → On**. Essayer **Auto**, **Square**, **Rounded** ou **Cut**, puis **Frame gradient**. Voir [les six rendus, le fonctionnement des tokens et les tests sans thème](audit/frames.md).

[Comparer les six finitions en clair et en sombre](http://localhost:5202/finishes/) ou consulter [les réglages, les mesures et les limites](audit/finishes.md). Les vues d’ensemble, les primitives et les motifs proposent aussi une comparaison avant/après.

Ouvrir [Materials](http://localhost:5200/?panel=materials#Overview). Pour voir un exemple, choisir **Liquid → Panels & menus → Card**. La carte suit la famille jusqu’au premier changement. **Inherit** reprend le réglage du parent. **Off** bloque le dégradé. La flèche de réinitialisation rétablit la valeur du thème. Les changements sont propres au mode clair ou sombre.

Dans **Materials**, le sélecteur de cible, le composant et l’état restent visibles pendant le défilement. **Copy to…** copie toutes les couches du dégradé actif, y compris un dégradé hérité, vers les cibles cochées. Chaque cible reçoit une copie indépendante dans le mode courant. Les références aux couleurs de palette restent dynamiques. Un seul **Undo** restaure les réglages précédents. [Voir un exemple et les vérifications](audit/gradients.md#copier-un-dégradé).

Dans **Gradient layers**, la première couche est au-dessus des autres. Utiliser **+** pour en ajouter une, les flèches pour la déplacer et les boutons de copie et de suppression pour modifier la pile. Les dégradés linéaires, radiaux et coniques peuvent se répéter. Déplacer les points ou saisir leur position au clavier. La couleur accepte aussi une référence telle que `var(--primary)`. **CSS image** conserve les expressions complexes. Entrée valide, Maj + Entrée passe à la ligne et Échap annule.

**All materials** sert de valeur par défaut aux familles sans réglage propre. **Apply to** affine la cible. Pour les boutons, **State** sépare repos, survol et pression. Dans **Prisme**, sélectionner **Action art** pour déplacer le reflet derrière le sélecteur de période. **Page canvas** est le fond CSS de la page.

**Panel glass** et **Control glass** règlent le filtre commun. Réduire la teinte pour voir le fond. Sur une cible compatible, **Frosted** permet de régler son flou séparément. Le menu suit le verre des choix segmentés dans **Finish** jusqu’à personnalisation. Dans **Surfaces → Shadow layers**, essayer **Button press** puis maintenir un bouton de l’aperçu enfoncé.

Pour vérifier les couches et la cascade, exécuter `node tools/gradients-test.mjs`, `node tools/paint-scope-test.mjs chromium` puis, avec le prototype sur le port 5200, `node tools/paint-test.mjs chromium`. Les deux derniers parcours acceptent aussi `webkit`. Voir les [résultats des contrôles](audit/gradients.md).

Les [rendus comparés](audit/materials.png), les [recherches et mesures](audit/materials.md) et la [référence des variables CSS](package/README.md#materials) accompagnent les recettes.

## Atelier de couleurs intégré

Dans [Colors](http://127.0.0.1:5200/#Colors), essayer le thème Linear, mode sombre. Activer Hover et cliquer sur Options dans Dialog. Le panneau se place sur Control hover. Passer Apply to à Dialog only, puis Value à Relative et déplacer L. Comparer les lignes Page et Menu. Original restaure les échantillons de départ tant que le bouton est actif. Les cellules conservent les valeurs du projet. All 7 surfaces ajoute Card, Sidebar, Selection et Tooltip. Le réglage s’applique aussi aux primitives, aux exemples et aux portails du document.

- **Colors & hover** propose Base, Accent de marque et Contrast. La marque alimente le primaire. L’accent shadcn conserve son rôle de fond interactif. Les deux modes ont leurs propres valeurs. Copy to light ou Copy to dark permet de choisir des entrées, des écarts et des exceptions à transférer une fois. Le panneau montre les changements avant validation.
- **Derived surfaces** expose les écarts CIE LCH et alpha depuis la page. Pour un rôle, Auto suit le calcul, Inherit retrouve la valeur commune, Relative applique un écart, Reference suit une autre valeur et Fixed la fige. Les cycles sont refusés. Une exception locale reste prioritaire sur la correction commune. Les surcharges CSS directes gagnent sur la recette. Les classes locales fusionnables conservent la priorité pour leur état. Les réglages de statut et les séries de graphiques restent indépendants.
- **Compare & filter** recherche un rôle ou une couleur, filtre les exceptions, les problèmes de contraste ou les valeurs hors gamut. Light & dark juxtapose les deux modes pour la surface choisie. Pin current fige les valeurs courantes pendant la présence dans cette vue. Undo et Redo permettent de parcourir les modifications, y compris les corrections automatiques. Le brouillon actif est conservé localement. L’historique reste en mémoire.
- **Contrast checks** vérifie dix paires par surface après composition alpha. La comparaison au seuil est faite avant arrondi. Une sous-couche inconnue est signalée. Fix montre une correction locale avant application. Le contraste créatif de 50 à 150 % reste distinct de ces mesures. À 100 %, les neutres sont ajustés aux relevés Linear. Le réglage est une courbe du laboratoire, sans prétention de reproduire la formule privée. Les couleurs fidèles peuvent passer sous le seuil de lisibilité.
- **Primitives** permet de choisir un fond et un texte. Adapt controls to background peut être désactivé pour isoler le seul changement de fond. Les couleurs unies nommées servent de référence. Un dégradé ou une image demande un contrôle visuel. Le paquet utilise les emplacements shadcn et l’attribut facultatif data-tm-surface. Un thème local personnalisé ne traverse pas implicitement un portail monté hors de sa branche.
- **Export → CSS** fournit le rendu complet à utiliser avec Core. **Export → Files** propose le projet JSON versionné réimportable, le CSS shadcn / TweakCN aplati sur la surface choisie, et deux fichiers DTCG de 105 couleurs sRGB avec alpha pour Figma. On peut réduire la chroma en conservant L et H, avec un nouveau calcul du contraste. Les valeurs DTCG décrivent la palette générée, hors surcharges CSS directes. Un import CSS restitue les variables sans récupérer les relations de calcul. Utiliser le JSON du projet pour reprendre l’édition.
- Les autres préréglages et les palettes classiques conservent leurs couleurs jusqu’à activation explicite. Le mode Preview only permet d’examiner la transformation. Les corrections de chaque palette sont conservées séparément. Les 15 rôles sont partagés entre composants. Des détails spécifiques tels que les onglets, certains contours alpha et le survol Ghost utilisent toujours leurs jetons dédiés.

Le [moteur](src/chroma.ts), la [composition du thème](src/colorTheme.ts), le [générateur de contextes](tools/zones.mjs), la [démo](src/ColorDemo.tsx) et l’[inspecteur](src/ColorPanel.tsx) sont séparés. Le consommateur n’embarque ni le calcul des palettes ni le studio. Les tests [du moteur](tools/chroma-test.mjs), [du studio](tools/colors.mjs) et [du paquet](tools/scope-colors.mjs) complètent les parcours existants. La pipette native dépend du navigateur et l’import dans Figma reste à vérifier dans l’application.

## Menus de l’éditeur

Les sélecteurs de l’éditeur et du réglage des couleurs utilisent le [Select shadcn](src/Picker.tsx). Dans Primitives, ouvrir le réglage de fond de la page, d’une ligne ou d’un exemple. Les menus Background et Text présentent chacun les 30 couleurs du thème avec un échantillon. Échap ferme d’abord le menu ouvert. La ligne Native Select du catalogue conserve volontairement le contrôle natif pour la comparaison.

L’éditeur utilise les composants shadcn du prototype avec son propre thème sombre. Le thème sélectionné s’applique à l’aperçu et à ses menus. Le test [menus](tools/menus.mjs) vérifie les sélections et le clavier aux largeurs de 1 440, 390 et 320 px.

## Bordures de l’inspecteur

Le [thème de l’éditeur](src/studio.css) est limité au document principal. Les champs shadcn héritent de `--input`, sauf si `--tm-field-border` ou `--tm-field-bottom-border` précise une couleur. Les erreurs utilisent `--destructive` et le focus utilise `--ring`. Le sélecteur de thème et celui des exemples gardent leur bordure transparente au repos.

Les séparateurs suivent `--border` et `--studio-stroke` règle l’épaisseur des traits décoratifs de l’éditeur. Les composants shadcn gardent leur propre épaisseur. Les couleurs de sélection, de groupe et d’échantillon dérivent des tokens de l’éditeur. Le [test de l’inspecteur](tools/inspector.mjs) change ces valeurs pendant la vérification des champs et contrôle l’isolation de l’aperçu et du CSS exporté.

## Échelles et portée des réglages

**Global scale → Scale** règle la taille de police racine en pourcentage. Les longueurs en rem suivent, les valeurs en px restent fixes. **Spacing** conserve le pas Tailwind `--spacing`. Sans exception, une seule valeur pilote les deux axes. Saisir une longueur en rem ou px. Un nombre seul conserve l’unité affichée.

**Spacing overrides** permet de fixer X et Y séparément. Chaque axe de Padding et Gap hérite du même axe de Spacing, puis de `--spacing`. Les axes liés bougent ensemble en conservant leur écart. La flèche de retour libère un seul axe, y compris dans un CSS importé. Reset général restaure le thème chargé. Le lien est une préférence de l’éditeur, seules les valeurs définies sont nécessaires au CSS.

**Controls → Control scale** multiplie le pas Y pour les hauteurs des contrôles reliés. À 100 %, Nova sm vaut 7 × 4 px et Luma sm vaut 8 × 4 px. À 125 %, ils mesurent 35 et 40 px. Une hauteur explicite de famille pour sm l’emporte sur le calcul. Une hauteur de bouton sm l’emporte sur celle de famille et s’applique aussi au bouton icône sm. Une classe locale `h-11` suit toujours 11 × `--spacing`. Une classe `h-[44px]` reste à 44 px.

Les pas spécialisés s’appliquent aux utilitaires numériques de marge, padding, gap et space et aux recettes adaptées. Les tailles physiques des icônes et les pistes de switch gardent leurs propres proportions. La carte sépare le retrait horizontal, vertical et le gap vertical tant que son espacement propre reste hérité. Une valeur explicite de carte fixe les trois. Définir les échelles sur html. Une formule déjà calculée à la racine doit être redéfinie dans un sous-arbre pour y être recalculée.

Les préréglages conservent leurs formes initiales au chargement. Quand on modifie Radius dans Global scale, les coins fixes des préréglages se lient à la valeur globale. Les formules proportionnelles et les plafonds continuent de s’appliquer. À zéro, les cartes et les contrôles reliés ont des coins droits. Les surcharges explicites restent prioritaires. Reset rétablit les formes du préréglage. La flèche ↗ indique une formule ou une valeur héritée. Le champ affiche la formule au focus. Déplacer le curseur écrit des pixels. Reset rétablit le lien.

Le lien est écrit dans le CSS exporté après modification. Un CSS importé garde ses valeurs explicites. Une valeur fixe comme `--tm-control-radius: 9999px` reste fixe à l’import. Pour la relier directement en CSS, utiliser `--tm-control-radius: var(--radius)`.

Dans Controls, Button lg → Radius agit sur lg et icon-lg. Select sm possède deux retraits indépendants. La taille par défaut sert de repli aux tailles sans exception. Les hauteurs des tailles xs, sm et lg utilisent chacune le token de famille correspondant. Typography → Button only s’applique à toutes les tailles sauf si une valeur plus précise est définie.

Une classe locale fusionnable remplace la classe correspondante pour le même état. Les règles de jonction importantes et les sélecteurs conditionnels restants gardent la priorité CSS normale. Une variable CSS de composant passe devant une variable de famille dans une chaîne de repli, même quand cette dernière est définie plus près. Pour spécialiser une section, redéfinir la variable qui est effectivement lue. Un portail placé dans body utilise les variables de ses propres ancêtres. Pour les ombres, utiliser le panneau None ou `0 0 #0000` dans une feuille écrite à la main. Le studio convertit `none` à la saisie et à l’import.

La grille de Primitives remesure ses deux Slider lorsque la largeur de la poignée change. Les valeurs sont conservées. Ce traitement de la grille reste extérieur au paquet. Pour changer la taille de la poignée à chaud dans une application, vérifier la position de la plage de Base UI après le changement.

## Ombres multicouches

[Surfaces → Shadow layers](http://127.0.0.1:5200/?panel=surfaces#Overview) permet d’éditer jusqu’à cinq couches par cible et par mode. La première couche est au premier plan. Choisir la cible, puis une ligne pour modifier X, Y, le flou, l’étalement, la couleur ou l’opacité. Inset place la couche à l’intérieur du contour. Les flèches changent l’ordre des couches. Auto laisse la valeur héritée ou native s’appliquer. None retire l’ombre tout en conservant le contour. Le bouton de réinitialisation restitue le thème.

Le champ CSS reste accessible sous chaque pile. Le mode visuel reconnaît le format généré par cet éditeur avec quatre longueurs en px et une couleur rgb à opacité en pourcentage. Le préfixe inset est facultatif. Les autres écritures restent éditables en CSS. L’export utilise les tokens existants, sans code dans l’application consommatrice. [Parcours de vérification](tools/shadows.mjs) sur [Chromium](shadow-chromium.log) et [WebKit](shadow-webkit.log).

## Installer le paquet dans une application

L’[exemple autonome](http://127.0.0.1:5200/consumer.html?dark) utilise le preset Linear livré dans le paquet. Sans la query dark il s’ouvre en clair. Il n’embarque aucune interface d’édition. Voir [son entrée](src/consumer.tsx). Les composants de démonstration utilisent React, Tailwind 4, Base UI, cn et les dépendances shadcn du projet. Les fontes sont fournies par l’application.

Le paquet est [disponible localement](public/themattic-core-0.1.0-proto.1.tgz). Il requiert TypeScript à la compilation. Il ne contient aucun adaptateur React, plugin Vite ou code de thème à exécuter au rendu.

1. Ranger les fichiers TSX shadcn compatibles dans stock/ à plat, en conservant leurs imports habituels. Réserver src/components/ui aux copies générées. Cette étape de dépôt du stock reste manuelle. Le paquet ne modifie pas la commande shadcn add.
2. Installer le paquet puis générer les fichiers avant que Tailwind analyse les sources.

```sh
pnpm add -D ./themattic-core-0.1.0-proto.1.tgz
pnpm exec themattic sync --from stock --out src/components/ui
pnpm exec themattic sync --check
```

3. Inclure les sources générées dans le scan Tailwind. Dans une application configurée avec les mêmes alias, l’ordre des imports CSS est le suivant.

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "./theme.css";
```

Pour démarrer sans éditeur, remplacer le dernier import par celui de @themattic/core/themes/linear.css. Activer la classe dark sur html. Les fenêtres portées par Base UI héritent du thème du document. Un thème appliqué à un sous-arbre ne suit pas automatiquement un portail monté ailleurs.

## Décisions et limites

- Le [générateur des règles](tools/prepare.mjs) est réservé à la maintenance du paquet. Le consommateur installe les règles déjà construites. La [commande](package/sync.mjs) utilise l’AST TypeScript pour reconnaître le fichier, le propriétaire, le type d’appel ou la branche CVA et la liste littérale exacte. Elle ne s’appuie sur aucun nom de thème. La classe hover reste un utilitaire Tailwind dont la valeur provient de variables. Le moteur de fusion garde la dernière classe locale reconnue dans le même groupe et le même état.
- Une liste connue modifiée ou ambiguë arrête le lot avant écriture. Une classe ajoutée par un appelant distinct est préservée. Les fichiers inconnus sont copiés avec l’en-tête de génération. Le contrôle porte sur les emplacements reconnus, sans garantie sur les expressions dynamiques, les adaptateurs tiers ou les changements amont ailleurs dans le fichier. Les variantes plus spécifiques comme dark:hover, les règles importantes de jonction et les états data nécessitent des surcharges de même portée.
- La commande protège les fichiers sans en-tête de génération. Après inspection, --replace autorise la régénération des fichiers marqués, y compris les changements manuels dans ces copies. --check signale les sorties manquantes ou différentes. Les sorties qui n’ont plus de source ne sont pas supprimées automatiquement.
- 58 sources, dont les 38 du dépôt, alimentent 52 lignes de primitives. 46 fichiers contiennent 138 listes adaptées. Les autres conservent les classes d’origine. Les 23 thèmes sont des feuilles de valeurs. Les neuf premiers reproduisent les mesures ciblées des références précédentes. Les autres différences de présentation shadcn restent à examiner, notamment les variantes de composition, icônes et animations. Aucun objectif de parité pixel par pixel n’a été validé pour le catalogue complet.
- Les données historiques de [référence](tools/reference) servent uniquement à produire les presets et aux mesures. Le paquet et le moteur de rendu ne chargent aucune recette conditionnelle par nom. Le [thème Linear](tools/linear-theme.mjs) intègre les mesures effectuées dans Linear en clair et en sombre. Voir le [comparatif visuel et les limites](audit/index.html).
- L’interface d’essai utilise un iframe pour isoler le thème et ses portails. Les écrans copiés dans src/demos restent identiques aux originaux. Les surcharges de test sont dans [Overrides](src/Overrides.tsx).

## Contrôles

La commande pnpm check vérifie la synchronisation et TypeScript. Le script node tools/cli-test.mjs vérifie les protections et l’idempotence. Le script node tools/linear-pixels.mjs compare trois boutons à une reconstruction CSS des relevés dans Chromium à densité 2×. Les scripts tools/flagships.mjs, tools/linear.mjs, tools/scale.mjs, tools/inspector.mjs, tools/menus.mjs, tools/regressions.mjs, tools/shadows.mjs, tools/padding.mjs, tools/matrix.mjs et tools/journey.mjs acceptent chromium ou webkit en argument et utilisent le serveur 5200. Le script tools/utilities.mjs compile à part 21 combinaisons Tailwind et les mesure dans chaque navigateur. Le script tools/mix.mjs vérifie deux palettes et les filtres. Les navigateurs Playwright correspondants doivent être installés. sh tools/pack.sh régénère le paquet à partir des sources, réinstalle son archive dans fixture/ et synchronise les copies.

Deux navigateurs ont donné les mêmes mesures que les références du laboratoire, actualisées pour Linear sur 1 584 comparaisons chacun. Le contrôle porte sur neuf thèmes, deux modes, quatre tailles de bouton texte, quatre tailles de bouton icône, Input et deux tailles de Select. Les huit propriétés comparées sont la hauteur, le retrait gauche, le rayon, la taille et la graisse du texte, l’interligne, la casse et l’espacement des lettres. Tolérance numérique de 0,05. Les références du prototype précédent ont aussi servi à construire les valeurs. Il s’agit donc d’une vérification de leur restitution par le nouveau moteur. Voir [les parcours Chromium](verified-chromium.log) et [WebKit](verified-webkit.log).

La suite de production et le déploiement ne sont pas concernés. La prochaine étape proposée est de tester une mise à jour shadcn réelle sur un consommateur pilote avant de fixer un contrat de distribution.
