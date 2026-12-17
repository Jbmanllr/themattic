# Core Lab · Les cinq matières

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Le prototype propose 23 thèmes, dont 14 avec une affiche dans [la galerie](http://localhost:5200/#Themes). Les cinq premiers se comparent sur [la même page en clair et en sombre](materials.png). Les captures proviennent du navigateur. Chaque lien de recherche ci-dessous mène aux références consultées et aux choix de réalisation.

| Thème et étude | Parti pris | Interaction à essayer |
| --- | --- | --- |
| [Clay](clay.md) | Argile lavande, touches violettes, accents corail et menthe | Maintenir Invite et observer le creux sous le doigt |
| [Relief](relief.md) | Porcelaine bleu poudre et graphite, lumière rasante, repère orange | Comparer le relief de la carte à celui du champ en creux |
| [Studio](studio.md) | Façade hi-fi en aluminium satiné, indicateur ambre, bascule rouge | Activer Auto deploy, puis changer la couleur du rail sans modifier le bouton primaire |
| [Glass](glass.md) | Verre dépoli rose, pétales diffus, titres en Newsreader | Réduire Panel tint et modifier Panel blur pour voir les plis derrière la carte |
| [Liquid](liquid.md) | Reflets directionnels turquoise sur des vagues bleues et dorées | Comparer Panel blur à Control blur sur un champ devant une vague |

## Ce que le thème contrôle

Dans **Materials**, choisir un des neuf groupes de **Paint target**, essayer **Lighting** et modifier **CSS image**. Le bouton de réinitialisation ramène le dégradé propre au thème. Les peintures utilisent des couches CSS au-dessus d’un fond sémantique. La teinte et le filtre sont indépendants. **Finish** conserve le réglage des menus et des sélecteurs segmentés. **Surfaces → Shadow layers** expose aussi la pression, le commutateur, les poignées et les onglets. Un rendu local peut toujours remplacer les utilitaires adaptés.

Les [variables publiées](../package/README.md#materials) sont livrées par le paquet Core et ses adaptateurs. Les thèmes exportés restent des fichiers CSS. Le rendu de Liquid simule la réfraction avec des reflets et des filtres. Il ne déforme pas optiquement le contenu sous le verre. La préférence de transparence réduite rend le fond opaque. Les couleurs forcées retirent les décors du thème.

## Corrections de l’audit du 17 décembre

| Défaut | Vérification après correction |
| --- | --- |
| La piste changeait de repère au premier mouvement | L’espace de Reset et celui du marqueur d’héritage restent réservés. 70 pistes sur chacun des trois moteurs, même abscisse et même largeur aux trois relevés. Aucun changement de sens. |
| La correction de contraste pouvait valider un bouton noir sur noir | La surcharge directe donne 1,00 pour 1. Le panneau signale les valeurs prioritaires et suspend la correction automatique masquée. Reset réactive la correction. Une valeur non résolue reste inconnue. |
| Un axe lié pouvait passer sous sa borne | La plage commune préserve l’écart. Avec X à 0,50 rem et Y à 0,25 rem, Début sur X donne 0,40 et 0,15 rem. |
| Le retrait vertical gonflait Select | Les 46 couples thème et taille conservent la hauteur prévue au retrait maximal. Une hauteur explicite de 30 px donne 30 px. |
| Undo fragmentait le geste | Une seule annulation rétablit le point de départ et Redo restitue la fin, y compris après une pause de 820 ms. |
| Le passage de em à px introduisait un saut | Les longueurs dépendant du contexte restent saisissables en CSS. Le curseur en pixels reste disponible pour les unités mesurables. |

L’inspecteur regroupe aussi les variantes d’une même famille de caractères, décrit l’héritage des ombres communes et précise pourquoi une teinte opaque peut masquer un flou. Les palettes fournies conservent leurs valeurs. Une alerte signale les couples primaires opaques sous 4,5 pour 1 lors d’un changement de palette classique.

## Mesures et limites

- [Mesures enregistrées](materials.json) et [test des réglages](../tools/controls-test.mjs). Chrome, WebKit et Firefox ont exécuté les six scénarios. Les mesures de pistes couvrent Nova avec les options conditionnelles activées.
- Sur Chrome, les 529 lectures dans l’inspecteur correspondent aux propriétés calculées. Les 1 380 hauteurs mesurées sur 23 thèmes, 15 exemples et quatre échelles sont à moins de 0,05 px de la cible. À 50 %, le contenu dépasse la hauteur de sa boîte dans 76 mesures. Le réglage agit sur la hauteur, les polices et icônes gardent leur taille. Trois zones de texte à hauteur automatique s’agrandissent de 64 à 70 px au retrait maximal sur Luma, Maia et Sera.
- [Test des matières](../tools/materials-test.mjs) sous Chrome et WebKit. Les neuf cibles, pression, filtres, opacité, changements de mode, reset, export CSS, réimport et rechargement sont testés. Les modes de transparence réduite et de couleurs forcées ont aussi été vérifiés dans Chrome.
- [Test des composants](../tools/directions-test.mjs) sous Chrome et WebKit. Chaque combinaison des cinq thèmes et des deux modes couvre 58 composants, 17 ouvertures de portails et 355 échantillons de contraste. Les vues de 320, 390 et 1 500 px donnent 320, 390 et 1 184 px à l’aperçu. Le premier passage a détecté un contraste trop faible sur les liens et le commutateur de Studio et sur les onglets soulignés de Glass. Ces deux thèmes ont été rejoués après correction. Aucun dépassement horizontal ni échantillon sous son seuil dans les relevés consolidés.
- Les 700 paires sémantiques des cinq thèmes passent sur les sept surfaces. Les contrôles automatisés composent les couleurs de fond et leurs alphas. Les dégradés, reflets, états intermédiaires et arrière-plans personnalisés demandent encore une appréciation visuelle. Les captures montrent les dix rendus de référence.
- Le contrôle TypeScript, la compilation Vite, les tests de synchronisation, l’installation du paquet dans l’exemple autonome et les contrôles de format passent. Les 58 fichiers stock et 70 fichiers de démonstration existants restent identiques. Le site principal conserve ses changements antérieurs. Aucun déploiement.

Pour reproduire les vérifications sur le serveur décrit dans le [guide](../README.md), exécuter les commandes suivantes. Remplacer chromium par webkit pour le second moteur. Le test des contrôles accepte aussi firefox.

```sh
node tools/chroma-test.mjs
node tools/controls-test.mjs chromium
node tools/materials-test.mjs chromium
node tools/directions-test.mjs chromium Clay Relief Studio Glass Liquid
```
