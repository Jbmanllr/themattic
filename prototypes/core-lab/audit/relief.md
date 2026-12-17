# Relief · Neumorphism

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

[Le thème](../tools/relief.mjs) reprend les surfaces bleu poudré, les touches sculptées et le repère orange du tableau de bord fourni. La [maquette bancaire d’Oleksandr Plyuto](https://dribbble.com/shots/7994421-Skeuomorph-Mobile-Banking) emploie aussi des bleus très voisins et un accent rouge orangé. Ici, l’orange désigne l’action principale, une sélection ou la mesure mise en avant. Le rouge framboise reste disponible pour une suppression.

## Matière et interaction

- **Une seule source de lumière.** Sur les cartes et les touches, une arête éclairée en haut à gauche répond à une ombre diffuse en bas à droite. Les ombres internes des champs et des pistes inversent ce relief. En mode sombre, le reflet devient bleu et son opacité tombe de 88 % à 11 % pour éviter une auréole blanche.
- **Pression.** Le bouton s’enfonce par inversion des ombres, sans déplacement ni changement de taille. L’ordre des couches suit la [spécification CSS des ombres](https://www.w3.org/TR/css-backgrounds-3/#shadow-layers). Le fin biseau intérieur reste devant la surface et sous le texte.
- **Lisibilité.** La difficulté à reconnaître une commande en relief est documentée dans [l’entretien avec Michał Malewicz](https://builtin.com/articles/neumorphism-accessibility). Le champ a un contour propre et le focus un tracé bleu de 2 px. Le bouton clair emploie un orange brûlé pour préserver le texte crème, le bouton sombre un abricot lumineux avec une encre brune. Les deux survols de sélection suivent le survol principal.
- **Proportions.** Avec un pas de 4 px, les hauteurs XS, S, normale et L valent 28, 34, 40 et 48 px. Les rayons des cartes, des champs, des menus et des onglets dérivent du rayon global. Les interrupteurs restent sur la grille carrée.

## Vérifications isolées

Le moteur de couleurs du prototype a résolu les deux modes sur sept surfaces. Les seuils retenus sont ceux du W3C pour le [texte courant](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et les [repères visuels nécessaires aux commandes](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Le tableau donne le plus petit rapport de contraste mesuré pour chaque groupe.

| Mesure                                                             | Clair | Sombre | Seuil |
| ------------------------------------------------------------------ | ----: | -----: | ----: |
| Texte de la matrice                                                |  5,10 |   5,45 |   4,5 |
| Champs et focus de la matrice                                      |  3,46 |   3,89 |     3 |
| Texte aux trois arrêts du dégradé principal, au repos et au survol |  5,12 |   7,34 |   4,5 |
| Cinq couleurs de graphique sur la carte                            |  3,68 |   6,15 |     3 |
| Curseur sur les deux fonds de l’interrupteur                       |  4,54 |   6,68 |     3 |

Les 140 paires de la matrice passent. Les 11 recettes d’ombre de chaque mode conservent toutes leurs couches après lecture et réécriture par l’éditeur. Ces mesures concernent les couleurs résolues et les arrêts du dégradé. L’anticrénelage et les ombres au voisinage des caractères restent à apprécier sur le rendu du navigateur.
