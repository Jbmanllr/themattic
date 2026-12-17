# Écrin · Art déco géométrique

Dans **Overview**, choisir **14d** puis déplacer le focus au clavier. Le bouton choisi garde un aplat de laque aux quatre coins coupés. Le contour bleu suit le clavier. La carte reprend ces quatre pans dans un filet en retrait. C’est le détail à reconnaître quand on remplace la palette par celle de [Folio ou Raster](themes-editorial.md), avec leur dos de livre et leur cadre carré respectifs.

## Trois références pour la même interface

- Le [V&A](https://www.vam.ac.uk/articles/an-introduction-to-art-deco) montre comment la géométrie Art déco passe jusque sur un étui de poche de Gérard Sandoz, vers 1929. Ici, le motif doit tenir à l’échelle d’une touche.
- Sur la [table de Jean Dunand, vers 1925, Met, p. 86](https://resources.metmuseum.org/resources/metpublications/pdf/Recent_Acquisitions_A_Selection_1986_1987.pdf#page=87), la laque rouge borde un plateau à pans coupés incrusté de coquille d’œuf. D’où le contraste entre une bordure travaillée et une plage de lecture unie. Réserver l’or solaire de son [paravent, vers 1930](https://www.metmuseum.org/art/collection/search/495204), à l’affiche de la galerie.
- Dans [_Normandie_ de Cassandre, 1935](https://www.moma.org/collection/works/6091), [Poster House](https://posterhouse.org/blog/what-is-art-deco/) souligne l’effet d’échelle du navire. Donner cette présence au seul total d’activité. Essayer Space Grotesk 500 à 40 px, puis Source Sans 3 à 16 px pour les champs et 15 px pour les actions, en casse naturelle. [Ces polices figurent déjà dans le labo](../src/fonts.css).

## Palette proposée et contrastes calculés

| Mode   | Fond      | Texte sur fond      | Sélection avec libellé couleur du fond | Focus sur fond      |
| ------ | --------- | ------------------- | -------------------------------------- | ------------------- |
| Clair  | `#FFF8E8` | `#231C1B` · 15,83∶1 | `#812D20` · 8,52∶1                     | `#005F74` · 6,87∶1  |
| Sombre | `#171C20` | `#FFF3DA` · 15,60∶1 | `#FFA88F` · 9,20∶1                     | `#6CD8F1` · 10,41∶1 |

**Laisser 2 px de fond entre le bouton et le contour de focus de 2 px.** Au contact direct de la sélection, son contraste tombe à 1,24∶1 en clair et 1,13∶1 en sombre. Les calculs sur aplats opaques suivent les seuils WCAG de [4,5∶1 pour le texte courant](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et [3∶1 pour les repères d’état indispensables](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

## Du dessin à la carte

Sur la structure existante, tester un filet à 6 px du bord des cartes et dialogues, 20 px de marge intérieure et des champs à contour simple. Couper 8 px aux angles du filet et 4 px aux angles de l’aplat sélectionné, en gardant la cible rectangulaire. Surfaces planes, transition de couleur de 140 ms, immédiate en mouvement réduit. Ces choix suivent les ADR locales 0003 et 0006 de Systheme sur les axes et le cadrage par famille.

Le [labo](themes.md) expose les couleurs du bouton secondaire sélectionné. La [planche](directions.md) emploie finalement Josefin Sans pour le titre et le total, Source Sans 3 pour le texte. Le filet a des pans de 13 px. Le bouton a des pans de 5 px sur une couche dessinée derrière le texte. Sa cible rectangulaire et son contour de focus restent intacts. Le contrôle a été vérifié à 320 px. Les libellés longs restent à tester. Le calcul des contrastes ne couvre ni le survol ni les surfaces personnalisées.
