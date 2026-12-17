# Liquid · Liquid Glass

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Deux vagues turquoise se croisent sous une lumière dorée. Leurs couleurs passent à travers les panneaux. Sur les boutons, un reflet blanc en haut à gauche et un trait cyan sur le bord opposé donnent une épaisseur au verre. La touche active passe du bleu électrique en mode clair au bleu ciel sur fond marin en mode sombre. Son libellé passe du blanc à l’encre marine.

## Où placer les reflets

Les [Human Interface Guidelines sur les matériaux](https://developer.apple.com/design/human-interface-guidelines/materials) réservent le verre aux commandes et à la navigation. Les surfaces de lecture emploient un matériau diffus. Dans [Meet Liquid Glass, à partir de 10 min 31](https://developer.apple.com/videos/play/wwdc2025/219/?time=631), Apple distingue le verre ordinaire, qui préserve la lisibilité sur des fonds variés, du verre clair destiné à certains contenus visuels. Le premier convient mieux à un tableau de bord avec de petits libellés.

Dans [les réglages de Liquid](../tools/liquid.mjs), les reflets les plus nets suivent les boutons, la sélection et les poignées. Un appui raccourcit l’ombre et décale le bouton de 1 px. Une carte conserve 65 % de sa couleur avec un flou de 22 px. Un menu peut recouvrir du texte ou une image. Sa teinte monte à 81 % en clair et à 88 % en sombre. Ces valeurs viennent des essais du labo. Les dégradés imitent la concentration de la lumière sur les bords. Ils ne calculent ni la réfraction du décor ni l’adaptation dynamique de la teinte présentées par Apple.

Le [projet de spécification des filtres CSS](https://drafts.csswg.org/filter-effects-2/) précise que l’arrière-plan filtré reste visible à travers les zones translucides. Le thème dose la teinte des fonds et garde les libellés opaques. Les couleurs unies restent disponibles pour le rendu sans flou et pour la [préférence de transparence réduite](https://www.w3.org/TR/mediaqueries-5/#prefers-reduced-transparency).

## Contraste et édition

Sur les sept surfaces de chaque mode, les 140 comparaisons du moteur de couleurs passent les seuils de [4,5 pour le texte courant](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et de [3 pour les repères visuels nécessaires](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). L’export DTCG contient 15 rôles opaques par surface. L’éditeur relit et réencode les 20 piles d’ombres des deux modes à l’identique.

Sur une planche isolée de 1 024 × 710 px dans Chrome, le croisement des vagues sombres réduisait le contraste des liens à 3,11. Après atténuation, voici les rapports minimaux mesurés sur chaque pixel du décor nu et sous les deux libellés des commandes bleues. Les valeurs affichées sont tronquées à deux décimales.

| Élément                                           | Clair | Sombre |
| ------------------------------------------------- | ----: | -----: |
| Texte courant sur le décor                        |  9,96 |   8,14 |
| Texte secondaire sur le décor                     |  5,33 |   6,03 |
| Lien sur le décor                                 |  4,75 |   4,76 |
| Bord du champ sur le décor                        |  3,94 |   4,13 |
| Focus sur le décor                                |  5,59 |   6,80 |
| Texte sur le bouton principal et le segment actif |  7,28 |   8,35 |

Ces mesures concernent les couleurs et les dimensions testées. Une photo derrière le verre ou une autre palette demande une nouvelle vérification du rendu.
