# Studio · Skeuomorphisme

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Studio reprend les gestes d’une console hi-fi. Une source de lumière commune vient du haut à gauche. La façade porte un grain horizontal discret. Les touches se soulèvent, les champs s’enfoncent et la poignée rouge du commutateur se déplace dans sa gorge.

## Étude des appareils

- Le [Design Museum sur les systèmes Braun de Dieter Rams](https://designmuseum.org/designers/dieter-rams) décrit des boîtiers clairs ou anthracite, des commandes grises et une couleur spécifique pour l’interrupteur. Studio reprend cette hiérarchie. Le rouge laqué du commutateur vient de la cinquième image de référence.
- Le [Yamaha A-S3200](https://europe.yamaha.com/en/business/audio/products/custom-installation/a-s3200/) associe des commandes tactiles à des vumètres éclairés derrière une vitre ajustée. Le [schéma de façade](https://data.yamaha.com/en/download/files/2119069#page=6) précise les graduations et le placement des cadrans. Le thème traduit la lumière chaude par les champs ivoire en clair et les graduations ambre en sombre.
- Sur le [TX–6 de teenage engineering](https://teenage.engineering/products/tx-6), le boîtier en aluminium usiné reçoit des potentiomètres et des curseurs dédiés. Les [voyants de niveau](https://teenage.engineering/_img/6346db43ea5f4d74cad84372_original.pdf#page=19) séparent la lecture du signal de la position de la commande. Studio place un repère de crête détaché en haut des barres du graphique.
- Le [Revox B77 MK III](https://revox.com/en-eu/products/b77-mk-iii-plus-stereo-tape-recorder) met en avant la précision de ses deux vumètres. Dans Studio, la ligne d’axe reste fixe et les effets de matière se limitent aux fonds et aux contours. Aucun dessin ne change la valeur de la donnée affichée.

## Traduction dans le thème

La [recette Studio](../tools/studio.mjs) décline l’aluminium clair sur du gris chaud et l’anthracite sur du graphite. Le vermillon des touches actives devient corail lumineux en mode sombre. Le bleu identifie le focus. Archivo Variable compose les titres et le texte, IBM Plex Mono les valeurs monospaces.

Les quatre tailles de contrôle mesurent 26, 32, 38 et 44 px au pas initial de 4 px. La largeur et la hauteur du commutateur suivent la grille physique. La gorge réserve 2 px de chaque côté aux deux tailles. Les images de matériau utilisent des dégradés transparents qui laissent passer les couleurs de fond et de survol. Le bord supérieur éclairé et l’ombre de contact sous les touches s’inversent à l’appui. Les réglages réutilisent les ombres du contrôle et du champ pour les éléments qui partagent leur relief.

## Vérification de la recette isolée

Le contrôle a chargé la recette dans le moteur de couleurs du prototype, puis évalué dix paires pour chacune des sept surfaces, dans les deux modes. Les seuils de travail sont 4,5 pour le [texte courant](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et 3 pour les [repères visuels nécessaires](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

| Mode   | Paires satisfaites | Minimum texte | Minimum bordure ou focus |
| ------ | ------------------ | ------------- | ------------------------ |
| Clair  | 70 sur 70          | 6,596         | 4,375                    |
| Sombre | 70 sur 70          | 5,181         | 4,100                    |

Dans chaque mode, les sept piles d’ombres explicites sont reconnues par l’éditeur de couches. Chrome accepte la syntaxe CSS des images et des ombres. Les ratios ci-dessus portent sur les couleurs calculées avant superposition des textures. Le contrôle visuel de la compilation finale complète cette vérification.
