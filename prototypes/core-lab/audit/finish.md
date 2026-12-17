# Core Lab · Écrin, Prisme et Bitmap

Cette étude précède la [généralisation des cadres et des effets](frames.md).

Les trois [études de départ](directions.md) sont intégrées au [sélecteur de 18 thèmes](http://127.0.0.1:5200/#Themes). Les affiches sont propres à la galerie. Les [préréglages](../tools/directions.mjs) fournissent les couleurs, la typographie, les tailles, les interactions et les finitions aux composants réellement affichés.

| Thème  | Choix graphiques                                                                                                       | Boutons XS / S / standard / L à 100 % |
| ------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Écrin  | Josefin Sans et Source Sans 3, laque et laiton, double cadre à pans coupés, sélection facettée                         | 28 / 34 / 38 / 44 px                  |
| Prisme | Inter, verre teinté sur les choix groupés et les menus, arc coloré, deux reflets intérieurs et deux ombres extérieures | 28 / 34 / 40 / 48 px                  |
| Bitmap | Jersey 10 et Source Sans 3, trame discrète, titres rayés, touches carrées et graphique segmenté                        | 28 / 34 / 36 / 42 px                  |

[Comparer les cartes Activity dans les deux modes](finish.png). Les tons intermédiaires de Bitmap facilitent la lecture et les transitions. La trame reste à l’écart des légendes du catalogue. Les couleurs claires du métal et des reflets sont dissociées des séries de données qui nécessitent davantage de contraste.

## Essayer le verre

1. Dans [Motifs](http://127.0.0.1:5200/#Motifs), sélectionner Prisme. Les quatre compositions partagent le thème actif. Le contrôle de position déplace tous les sélecteurs en haut à gauche, au centre ou en bas à droite.
2. Changer la densité d’une illustration avec les trois boutons. Le menu de la carte permet de retourner le dessin ou de le rétablir. Changer de thème et de mode sans quitter cette page conserve ces choix.
3. Dans Finish, comparer Blur et Tint opacity. Le flou diffuse le détail situé derrière les boutons. L’opacité dose la teinte du verre. À 100 %, le fond est opaque. Le mode de transparence réduite revient également à un fond opaque pour Prisme.
4. Dans Surfaces → Shadow layers → Grouped choices, désactiver Inset sur la première couche ou changer l’ordre des quatre couches. [Voir l’éditeur](shadow-example.png).
5. Dans [Overview](http://127.0.0.1:5200/#Overview), comparer la sélection 7d avec la carte de référence, puis essayer 14d et 30d. Action art règle l’illustration derrière le groupe de périodes. Chart bars change la texture des barres.

[Rendu de Prisme en clair](motifs-light.png) · [Rendu en sombre](motifs-dark.png)

## Portée des tokens

- Le [CSS commun](../tools/finish.css) cible les emplacements shadcn et les groupes avec des boutons à état persistant. Aucun sélecteur de thème. Les composants de base et les six exemples existants restent intacts. Les [dessins SVG](../src/Motifs.tsx) sont le contenu du nouvel écran de démonstration.
- Les [valeurs de peinture](../src/finishes.ts) sont partagées par le générateur et l’inspecteur. Elles sont exportées telles quelles en CSS. Les cartes et dialogues peuvent redéfinir le cadre. Les filets de Folio et de Velocity sont maintenant indépendants des ombres. Le panneau Finish donne accès aux réglages courants. La recherche de tokens permet les valeurs CSS plus précises.
- Les utilitaires Tailwind locaux gardent leur priorité sur la même propriété au même état. Une couleur de fond ne supprime pas une image de fond indépendante. Les filtres sont réservés aux groupes de choix et aux menus. Le consommateur n’a besoin ni des illustrations ni du studio. Voir [l’installation et les noms des tokens](../package/README.md#finishes).
- Le rayon global à zéro retire aussi les arrondis des boutons Bitmap. Les valeurs des ombres et les couleurs restent éditables par mode. Les dimensions sont partagées, sauf valeur propre au mode.

## Vérifications

| Parcours                                            | Résultat                                                                                                                                                                                                                                                  |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Catalogue](../tools/directions-test.mjs)           | 58 modules, 52 lignes, 7 familles, 47 mesures de géométrie par largeur. Aperçus de 320, 390 et 1 184 px. 204 ouvertures de portails et 4 260 tests de contraste sur les aplats composés. Aucun débordement détecté.                                       |
| [Finitions](../tools/finish-test.mjs)               | Trois thèmes en clair et sombre, quatre motifs, positions, densité, menus, miroir, remise à zéro, annulation et rétablissement. Vérification de la transparence réduite et des couleurs forcées sous Chromium.                                            |
| [Lecture des chiffres](../tools/motif-contrast.mjs) | 432 mesures sous les libellés des sélecteurs, au repos, après composition du dessin, du flou et de la teinte. Minimum de 7,26 pour 1. Le test masque la peinture des chiffres, conserve leur géométrie et échantillonne chaque pixel sous leur rectangle. |
| [Thèmes et couleurs](../tools/chroma-test.mjs)      | 1 260 paires de couleurs mesurées sur les neuf thèmes de collection, les deux modes et sept surfaces. Export CSS, réimport et rendu contrôlés pour les 18 thèmes.                                                                                         |
| [Compatibilité](../tools/regressions.mjs)           | Rayon global, réinitialisation, surcharges et import. Les neuf thèmes de référence restent couverts par 1 584 mesures par moteur. Les six exemples et le catalogue chargent dans les 18 combinaisons de collection.                                       |
| Distribution                                        | TypeScript, build Vite, paquet local réinstallé et synchronisation sans écart. 58 sources shadcn et 70 fichiers de démonstration inchangés. État du dépôt principal inchangé.                                                                             |

Les [résultats Chromium](verified-chromium.log) et [WebKit](verified-webkit.log) couvrent les parcours détaillés. [Firefox](verified-firefox.log) couvre la galerie et l’atelier de couleurs. Les contrôles de contraste ne garantissent pas les combinaisons arbitraires de palettes ou les photographies ajoutées ultérieurement. La suite de production et le déploiement restent hors du prototype.

Deux avertissements du contrôle shadcn ont été examinés. Les boutons à état persistant reproduisent le groupe de périodes de la carte Activity pour tester exactement les mêmes composants. Les infobulles de position utilisent Tooltip et TooltipContent de shadcn avec un rôle explicite. La navigation clavier et le placement des quatre groupes ont été vérifiés. Le build Vite signale toujours des bundles de plus de 500 ko.
