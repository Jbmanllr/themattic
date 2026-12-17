# Dégradés et matériaux dans Core Lab

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Vérification locale du 17 décembre 2026. [Ouvrir Materials](http://localhost:5200/?panel=materials#Overview) · [Variables du moteur](../package/README.md#materials) · [Archive du prototype](http://localhost:5202/themattic-core-lab.zip).

## Trois essais reproductibles

1. Choisir **Liquid → Primary buttons**. Les deux reflets radiaux et la couche linéaire sont éditables séparément. Dupliquer une couche, déplacer un point et annuler le déplacement. Passer à **Hover** puis **Pressed** pour composer des piles distinctes. [Aperçu sombre](gradients-liquid.png)
2. Choisir **Clay → Panels & menus → Card**. Le champ CSS indique l’héritage. Modifier le centre du dégradé, ouvrir la boîte de dialogue avec Invite et comparer. **Inherit** suit de nouveau le parent. **Off** bloque le dégradé, même si le parent change. La flèche rétablit la valeur du thème. [Aperçu clair](gradients-clay.png) · [Vue mobile](gradients-mobile.png)
3. Choisir **Prisme → Action art**. Déplacer le centre X du motif derrière les choix 7d, 14d et 30d. Les références aux couleurs de la palette restent intactes. [Motif de Prisme](gradients-prisme.png)

## Décisions

Les trois travaux ont porté sur le modèle des dégradés, la cascade CSS et les contrôles visuels. Une liste commune alimente l’inspecteur et la génération des règles de Core. Elle expose 36 cibles, dont 13 entrées de premier niveau, 17 sous-cibles et 6 états interactifs. Les boutons survolés et enfoncés héritent chacun du repos. Les choix persistants ont leur propre famille. Les champs groupés appliquent le dégradé une fois sur le conteneur.

Le filtre et la teinte du verre peuvent être réglés séparément sur 10 cibles. Le flou local est disponible avec Frosted. Une sélection seule laisse la valeur héritée en place. La première modification crée une valeur pour le mode courant. Les utilitaires locaux du consommateur restent prioritaires.

Les thèmes et le consommateur utilisent des variables CSS. Les règles communes ont changé dans le moteur empaqueté. Le JSX ajouté concerne l’éditeur. Aucun changement dans les 58 fichiers stock, les 70 fichiers de démonstration, les 23 feuilles de thème ou le site principal. Le consommateur doit utiliser la version de Core livrée avec ce prototype pour connaître les nouvelles variables.

## Contrôles

| Périmètre | Résultat |
| --- | --- |
| [Modèle](../tools/gradients-test.mjs) | 67 déclarations réencodées à l’identique, 98 couches et deux alias. Points implicites, doubles positions, unités, fonctions imbriquées et CSS brut vérifiés. |
| [Éditeur](../tools/paint-test.mjs) | Chromium et WebKit. Couches, points, changement de type, expression de couleur, motif Prisme, états du bouton, héritage, modes, réinitialisation, export, réimport, rechargement, défilement et largeurs de 390 et 320 px validés. |
| [Cascade](../tools/paint-scope-test.mjs) | Chromium et WebKit. Priorité des utilitaires, contrôles imbriqués, champs, sélection persistante, états, filtres et valeurs de repli validés. Couleurs forcées vérifiées dans Chromium. |
| [Matériaux](../tools/materials-test.mjs) | Les cinq thèmes de matière en clair et sombre, la pression, le flou et la teinte passent dans Chromium et WebKit. Réduction de la transparence vérifiée dans Chromium. |
| Comparaison avant et après | 23 thèmes × 2 modes × 2 vues, Overview et Primitives, dans Chromium. Sur 6 854 observations, aucun écart des propriétés comparées à transitions neutralisées. Mesures de l’image et de la couleur de fond, du filtre d’arrière-plan, de l’ombre, du rayon et de la hauteur. |
| Régressions et compilation | Contrôles, inspecteur, finitions, choix segmentés, régressions et CLI validés. Vérifications TypeScript, LSP, shadcn, Prettier et compilation réussies. 46 adaptateurs synchronisés, 138 listes de classes sans modification. Le bundler signale un fichier JavaScript de plus de 500 ko. |

Le premier relevé capturait 65 transitions en cours sur les curseurs et la progression. La comparaison a donc été effectuée avec les animations désactivées des deux côtés. Les tests interactifs ont aussi permis de corriger la sélection d’une mauvaise recette après changement de cible, les coordonnées invalides acceptées quand une couleur utilisait une variable et le défilement de toute la fenêtre causé par les libellés accessibles des curseurs. Les parcours concernés ont été rejoués après correction. Les résultats des suites inchangées ont été conservés.

## Limites

- La comparaison automatisée porte sur des styles calculés. Les captures illustrent les parcours vérifiés. La comparaison exhaustive des pixels et Firefox restent hors de cette vérification.
- Les syntaxes CSS non reconnues restent éditables en texte. Une couche voisine peut être modifiée sans supprimer l’expression. Les positions en unités incompatibles restent accessibles au clavier. La conversion conique est alors indisponible.
- Les couleurs calculées ou liées à la palette conservent leur expression. Le curseur d’opacité apparaît pour les couleurs directement interprétables. Les miniatures utilisent un fond représentatif. Le contexte réel se vérifie dans l’aperçu.
- Le verre liquide est une simulation CSS. Page canvas désigne le fond de page. Le moteur et l’éditeur de dégradés ne dessinent sur aucun élément HTML canvas. Certains outils de mesure de contraste et de pixels utilisent un canvas hors écran.

## Copier un dégradé

Dans [Materials](http://localhost:5200/?panel=materials#Overview), choisir **Title rule** et **Lighting → Gloss**. Donner au filet une hauteur de 6 px pour le rendre visible. Descendre jusqu’au champ CSS. La barre de cible reste en haut du panneau. Cliquer sur **Copy to…**, cocher **Card** et **Primary buttons**, puis valider avec **Copy to 2 targets**.

![Sélecteur après défilement et fenêtre de copie vers deux cibles](copy-gradient.png)

Le filtre recherche une cible par nom, famille ou variable CSS. Il conserve les cases cochées. Les échantillons montrent le dégradé courant de chaque destination, puis le dégradé proposé lorsqu’elle est cochée. La source est exclue. Les cibles marquées **Family** modifient la valeur de leur famille et respectent les surcharges locales. **All materials** définit la valeur commune. La copie remplace la pile dans le mode actif. Les réglages de taille et de visibilité sont conservés. Une cible sans dégradé ne peut pas servir de source.

Le 17 décembre 2026, [les tests de peinture](../tools/paint-test.mjs) et [de matériaux](../tools/materials-test.mjs) ont réussi sur Chromium et WebKit. Vérifications sur ordinateur et mobile jusqu’à 320 px, y compris le défilement, le filtrage, l’annulation de la boîte de dialogue, la copie multicouche vers trois cibles, les états, l’héritage, les modes et l’annulation groupée. La copie de la capture a aussi été vérifiée sur le port 5200 après rechargement. Diagnostics TypeScript, contrôle shadcn, formatage et build validés. Firefox reste hors de cette passe. Les composants stock, les démos, les thèmes, le paquet consommateur et le site principal restent inchangés.
