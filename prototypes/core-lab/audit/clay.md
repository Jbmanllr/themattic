# Clay · argile souple

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Les deux références de départ associent des volumes lavande à des touches de menthe et de corail. Clay réserve le violet raisin aux actions principales pour conserver un contraste franc avec le libellé. Les actions secondaires reprennent le corail et les sélections la menthe. En sombre, le fond devient prune, les touches principales passent au lilas et le focus prend la couleur menthe.

## Lumière et interaction

[Michał Malewicz](https://hype4.academy/articles/design/claymorphism-in-user-interfaces) décrit le bombé caractéristique de cette famille. [Adrian Bece](https://github.com/codeAdrian/clay.css/) en décompose les ombres en CSS. Clay place la lumière en haut à gauche. Deux ombres internes opposées sculptent le bord, une ombre portée teintée détache la pièce du fond. Les cartes ont un rayon égal à deux fois le rayon global, soit 32 px au réglage initial. Les gros titres en Nunito reprennent cet arrondi.

Les champs, rails et logements de segments inversent la lumière pour creuser le fond. Un bouton pressé suit la même logique et descend de 1 px. Les dégradés translucides laissent voir les changements de couleur au survol. [La spécification CSS](https://www.w3.org/TR/css-backgrounds-3/#shadow-layers) précise comment se superposent les ombres sans modifier la géométrie.

## Vérification isolée

Le moteur de contraste vérifie sept surfaces dans les deux modes. Les seuils sont de [4,5 pour les textes courants](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et de [3 pour les repères nécessaires aux contrôles](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Les 140 comparaisons des couleurs de base passent. Les 16 piles d’ombres des deux modes sont relues puis réencodées à l’identique par l’éditeur. Le test des couleurs de base ne mesure pas le rendu pixel par pixel des dégradés et des ombres.
