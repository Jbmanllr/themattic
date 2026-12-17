# Glass · verre dépoli

Cette étude décrit la version initiale. Voir [les finitions et les mesures actuelles](finishes.md).

Quatre pétales se croisent au bord de la page. Leurs plis passent du rose à l’abricot en clair, du fuchsia au prune en sombre. La tranche lumineuse de chaque pétale s’estompe sous les cartes. Les titres en Newsreader et les libellés en Source Sans 3 restent nets au premier plan. Le [préréglage Glass](../tools/glass.mjs) dessine les plis en CSS, sans fichier image.

## Comment le verre laisse passer la couleur

[Microsoft décrit les couches de son matériau Acrylic](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic) et déconseille de multiplier les surfaces translucides. Glass reprend le principe du flou teinté. Le fond décoratif reste sur la page. Les cartes et les dialogues combinent un flou de 22 px, une saturation de 145 % et 65 % de leur couleur de surface. Un filet lumineux intérieur et une ombre portée situent chaque bord. Les menus et les groupes de sélection montent à 87 % de couleur pour masquer davantage ce qui passe derrière.

Les champs et les boutons secondaires reçoivent 74 % de leur teinte sans ajouter un autre flou. Les actions principales conservent une base opaque sous un reflet fin. Le bouton enfoncé descend de 1 px et son ombre se creuse. Ces réglages appartiennent au thème.

[MDN explique pourquoi le filtre doit agir derrière une surface partiellement transparente](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter). Une opacité appliquée à tout le panneau atténuerait aussi ses textes. Quand le filtre est indisponible ou que le navigateur signale une [préférence de transparence réduite](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency), le fond opaque doit préserver la hiérarchie.

## Contrôles isolés

Le moteur du labo valide les 140 comparaisons sur sept zones dans les deux modes. Les quinze rôles de chaque zone restent opaques à l’export. Les seize piles d’ombres passent par le décodeur et l’encodeur de l’éditeur sans modification. Les seuils retenus sont ceux des WCAG 2.2 pour [le texte courant](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) et [les repères utiles aux contrôles](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

| Contraste minimal sur les aplats | Clair | Sombre | Seuil |
| -------------------------------- | ----: | -----: | ----: |
| Texte                            |  9,36 |   6,33 |   4,5 |
| Contour de champ ou focus        |  6,16 |   5,92 |     3 |

Pour tenir compte des [fonds variables décrits par le W3C](https://www.w3.org/WAI/WCAG22/Techniques/general/G18), un second contrôle a échantillonné les pixels du fond, de deux panneaux et de commandes sans texte dans Chromium à 900 × 580 px. Le premier essai en sombre a révélé un reflet trop vif à la jonction des pétales. Après atténuation, le contraste minimal du lien sur la page atteint 4,92 en clair et 6,00 en sombre. Le contour des champs atteint 4,23 et 5,69, le focus 6,27 et 8,00. Ces mesures concernent les échantillons du thème. Une photographie ou une autre palette demande une nouvelle mesure.
