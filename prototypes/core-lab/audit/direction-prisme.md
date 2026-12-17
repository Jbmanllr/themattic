# Prisme · Verre optique

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Le sélecteur de période flotte au-dessus d’une courbe. On devine sa couleur à travers la commande, tout en pouvant lire le bouton actif sur un fond uni. Les valeurs et l’histogramme reposent sur une surface opaque. Dans la [planche interactive](http://127.0.0.1:5200/directions.html), comparer l’intersection entre la courbe bleue et le bord droit des commandes en clair et en sombre.

## D’où vient ce choix

- Dans [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), Apple réserve ce matériau à la couche fonctionnelle et distingue deux variantes. Celle qui reste transparente suppose un fond approprié et une protection du contraste. La courbe de la planche sert de témoin visuel. Le fond des données, lui, reste calme. Les effets optiques de réfraction et l’adaptation au contenu d’Apple dépassent cette étude CSS.
- [Microsoft, Acrylic](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic) explique pourquoi un menu transitoire peut conserver un lien visuel avec ce qui l’a ouvert. Plusieurs couches superposées ou jointives peuvent en revanche brouiller la séparation. Dans Themattic, un menu ouvert sur un autre panneau translucide devrait pouvoir revenir à un fond opaque.
- [MDN, backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter) documente la condition essentielle du flou d’arrière-plan. Le plan situé devant laisse passer de la lumière. Une couleur opaque masque le résultat. La préférence [prefers-reduced-transparency](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency) est utile, mais sa disponibilité varie selon le navigateur. Prévoir un mode opaque explicite pour une intégration complète.

## Réglages de la planche

| Rôle           | Clair     | Sombre    |
| -------------- | --------- | --------- |
| Carte          | #F7FBFF   | #0D1D3B   |
| Texte          | #122345   | #F4FAFF   |
| Sélection      | #1548C7   | #8DDDFC   |
| Verre au repos | #F4F9FFC9 | #0E2048C9 |
| Reflet         | #FFFFFF   | #D3FBFF96 |

Une commande de 34 px dans un groupe avec 4 px de marge, Inter pour les chiffres et les libellés, un reflet interne puis deux ombres extérieures. Le flou de 13 px et la saturation à 135 % sont des choix d’étude. La variation de couleur dure 160 ms en mouvement standard. Le repli par défaut est opaque si le filtre est indisponible.

## Ce que le labo peut exprimer

Les tokens de couleur, de rayon, d’ombre et de bouton sélectionné sont déjà présents. Le flou de `--tm-overlay-blur` porte sur le voile d’une modale. Le sélecteur du comparatif utilise une règle CSS expérimentale pour filtrer son propre arrière-plan. Sur le même principe, il faudrait cibler les menus et les barres flottantes séparément du voile. Les libellés d’un menu doivent rester lisibles sur des fonds réels clairs, sombres, photographiques et fortement contrastés. Le rapport de contraste calculé sur un fond uni ne suffit pas à valider un matériau transparent.
