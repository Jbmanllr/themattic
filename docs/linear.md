# Linear dans Themattic

Dans **Theme preset**, chercher **Linear**. Ouvrir **Dashboard → Inset** pour voir la navigation, puis **Customize Columns** pour le menu et **Settings** pour l’interrupteur. Le bouton soleil/lune change de mode. **Code** exporte ensemble `:root` et `.dark`.

Le [préréglage Linear](../src/theme/presets.ts) utilise les 32 rôles de couleur de Themattic pour chaque mode. Le CSS exporté conserve les couleurs et les rayons des contrôles sur les composants Base Nova.

## Périmètre du relevé

Mesures dans Chrome le 13 décembre 2026 à 1 360 × 717 px, taille de texte par défaut, modes **Light** et **Dark** de Linear. Le préréglage enregistre toutes les couleurs en OKLCH, le format par défaut de Themattic. Les valeurs hexadécimales ci-dessous correspondent au rendu sRGB sur 8 bits.

- **Inbox et navigation** — boîte vide, volet de détail vide, navigation au repos, survolée et active, actions des notifications, filtres, affichage, recherche et info-bulle.
- **Menus** — espace de travail, raccourcis supplémentaires, équipe, aide, vues Issues et Projects, préférences et apparence.
- **Création** — formulaire vide, sélecteurs de statut, priorité, responsable, étiquettes, actions supplémentaires et échéance. Ouverture puis fermeture sans enregistrer.
- **Clavier** — palette de commandes, recherche de `theme`, sélection du thème Dark, retours par Échap et observation du focus.
- **Limites** — aucun envoi, aucune suppression, aucun changement de données métier. Les notifications remplies, les erreurs réseau, les actions irréversibles, les écrans réservés à d’autres droits et le rendu mobile de Linear restent hors du relevé. Les tests mobiles portent sur Themattic.

## Correspondances retenues

| Rôle de Themattic                              | Clair                 | Sombre                | Référence dans Linear                                            |
| ---------------------------------------------- | --------------------- | --------------------- | ---------------------------------------------------------------- |
| `background` / `foreground`                    | `#f9f9fa` / `#1b1b1b` | `#121213` / `#ffffff` | Panneau principal                                                |
| `card`                                         | `#ffffff`             | `#212123`             | Carte des préférences                                            |
| `popover` / `popover-foreground`               | `#ffffff` / `#303032` | `#212122` / `#e5e6e8` | Menu de filtre                                                   |
| `primary` / `primary-foreground`               | `#6d78d5` / `#fffeff` | `#5e6ad2` / `#fffeff` | Bouton de création au repos                                      |
| `secondary`                                    | `#ececed`             | `#29292b`             | Onglet sélectionné dans la liste d’équipe                        |
| `muted` / `muted-foreground`                   | `#efeff0` / `#5c5c5e` | `#1a1a1b` / `#959597` | En-tête de groupe et texte atténué                               |
| `accent`                                       | `#f1f1f1`             | `#313234`             | Ligne survolée du filtre                                         |
| `border` / `input`                             | `#e2e2e2` / `#e2e2e2` | `#212224` / `#393a3c` | Cadre de la vue et contour du champ de recherche des préférences |
| `ring`                                         | `#6d78d5`             | `#5e69d1`             | Couleur de focus globale                                         |
| `sidebar` / `sidebar-foreground`               | `#efeff0` / `#59595b` | `#09090a` / `#919294` | Fond et lien inactif                                             |
| `sidebar-accent` / `sidebar-accent-foreground` | `#e1e1e2` / `#1a1a1a` | `#232325` / `#ffffff` | Lien actif                                                       |

**Choix de transposition.** Le bouton principal de la barre latérale hérite de l’indigo de création. Le rouge de texte de la palette alimente `destructive`. Les cinq séries utilisent, dans l’ordre, l’indigo, le cyan, le vert, le jaune et le rouge de la palette relevée. L’ordre des séries et la paire de couleurs destructives sont des choix pour les démos. Aucun graphique de référence ni dialogue de suppression n’a servi à les valider.

**Densité.** Avec une racine à 16 px, `--spacing: 0.21875rem` donne un pas de 3,5 px. Les lignes `h-8` et les icônes `size-4` du Dashboard atteignent ainsi les 28 et 14 px mesurés. `--radius: 0.5rem` donne 8 px pour `rounded-lg` et 12 px pour `rounded-xl`. L’éditeur utilise Inter Variable embarqué. Le CSS exporté référence les familles, le site qui l’importe doit fournir leurs fichiers. Berkeley Mono et Linear Thai dépendent des polices installées. La famille serif reste celle de Themattic.

## Rayons du préréglage

Dans **Cards → Share this document**, ouvrir **Radius**. Les deux modes utilisent une base de 8 px et quatre réglages indépendants de cette base.

| Réglage         | Token              | Rendu                                                                                      |
| --------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| Buttons         | `--radius-button`  | Boutons en pilule, y compris les actions compactes.                                        |
| Inputs          | `--radius-input`   | La pilule de la recherche s’applique à tous les champs et groupes de saisie sur une ligne. |
| Tabs            | `--radius-tab`     | Barre et onglets standard en pilule. Les onglets soulignés conservent leur style.          |
| Menus & selects | `--radius-trigger` | Rayon fixe de 8 px sur les sélecteurs et les boutons qui ouvrent un menu ou un popover.    |

**More shapes** donne accès aux deux derniers réglages. Les badges, avatars et interrupteurs conservent leur forme native. Pour retrouver ces réglages dans un ancien brouillon, sauvegarder les variantes à conserver puis sélectionner à nouveau **Linear** dans **Theme preset**.

## Détails qui demandent du CSS par composant

Les états ci-dessous existent déjà sur les composants Base Nova. Des classes au point d’utilisation ou une feuille de styles ciblée suffiraient pour ces écarts. Changer les valeurs des seuls tokens actuels modifierait simultanément d’autres états.

| Détail                       | Rendu de Linear                                                                                                                                                       | Limite actuelle et ajustement précis                                                                                                                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bouton principal survolé     | `#5e6ac1` en clair, `#6975e2` en sombre                                                                                                                               | [Button](../src/components/ui/button.tsx) applique `primary/80`. Définir un fond de survol opaque par mode. En clair le bouton doit foncer, en sombre il doit s’éclaircir.                                          |
| Lien survolé et sélectionné  | Au survol `#e7e7e8` et `#18181a`. Sélection `#e1e1e2` et `#232325`.                                                                                                   | [SidebarMenuButton](../src/components/ui/sidebar.tsx) partage `sidebar-accent` entre survol, pression et sélection. Le préréglage privilégie la sélection. Cibler séparément le survol des liens inactifs.          |
| Niveaux de surface           | En sombre, formulaire `#1a1a1b`, carte `#212123`, menu `#212122`, sélecteur sur une carte `#2a2b2d`.                                                                  | Les dialogues et les menus partagent `popover`. Distinguer les surfaces selon leur profondeur, y compris les menus imbriqués.                                                                                       |
| Texte et icônes              | Texte secondaire `#2f2f31` / `#e3e4e6`, texte tertiaire `#5c5c5e` / `#959597`, quatrième niveau `#9c9d9f` / `#565759`.                                                | Un seul `muted-foreground` général ne couvre pas les icônes, indications, raccourcis, placeholders et états désactivés. Chaque rôle demande sa propre règle.                                                        |
| Typographie                  | Inter Variable. Raccourcis 11 px, boutons 12/500, navigation 13/500, menus 13/450, description 15/450, titre de création 18/600.                                      | Les tokens règlent la famille et l’espacement des lettres. Tailles, graisses, hauteurs de ligne et troncature sont définies dans chaque composant. Le bouton et le lien actif du Dashboard restent à 14/500.        |
| Rayons des surfaces          | Rayon de 4 px sur les raccourcis, 8 px sur la navigation, 10 px sur une carte des préférences, 12 px sur le panneau d’un menu et 21 px sur le formulaire de création. | Dans la démo, la navigation reste à 6 px, le panneau du menu à 8 px et la carte à 12 px. Le réglage Menus & selects agit uniquement sur le déclencheur.                                                             |
| Dimensions et retraits       | Lien 186 × 28 px dans une barre de 210 px. Menu de filtre avec lignes de 32 px et recherche de 36 px. En-tête de 44 px, marge extérieure de 8 px.                     | Dans le Dashboard, le lien mesure 196 × 28 px, l’option environ 27 px de haut et l’en-tête 39,5 px. Le pas global ne peut pas régler indépendamment retraits, hauteurs et espaces.                                  |
| Bordures et séparateurs      | Traits de 0,5 px. En sombre, cadre `#212224`, carte `#303135`, menu `#3c3d40`.                                                                                        | `border` fixe une couleur. Les cartes et menus de Base Nova utilisent aussi un anneau de 1 px à 10 % du texte. Régler trait, opacité et séparateurs par surface.                                                    |
| Focus et pression            | Contour global de 1 px. Les boutons changent de fond, de bordure, de texte et d’opacité en 150 ms.                                                                    | Le bouton stock utilise un anneau de 3 px à 50 % et une translation de 1 px à la pression. Définir les styles de focus clavier et de pression localement.                                                           |
| Interrupteurs                | 22 × 14 px dans Display, 30 × 20 px dans Preferences. Piste inactive `#cdcdcd` / `#727374` dans Display.                                                              | [Switch](../src/components/ui/switch.tsx) utilise `input` pour la piste inactive et une taille par variante. Distinguer la piste, la poignée et sa course de la bordure des champs.                                 |
| Champs et onglets            | Recherche de 28 px de haut, sélecteur de 30 px. Onglet sélectionné dans Display `#f2f2f2` / `#38393b`.                                                                | Les hauteurs et le fond de l’onglet actif dépendent du composant. Le fond d’un champ sombre utilise `input/30`. Pour distinguer la saisie de la recherche, redéfinir `--radius-input` localement.                   |
| Ombres                       | Superpositions différentes pour le panneau, le menu et le dialogue.                                                                                                   | [Themattic](../src/theme/model.ts) dérive une échelle d’une seule géométrie par mode avec au plus deux couches. Les ombres du préréglage privilégient le panneau. Ajouter des recettes propres aux autres surfaces. |
| Mouvement                    | Transition de fond de la barre en 150 ms, redimensionnement de la fiche en 220 ms avec `cubic-bezier(0.43, 0.07, 0.59, 0.94)`.                                        | Durée, délai, origine, courbe, mouvement de sortie et réduction des animations appartiennent au CSS ou à l’animation du composant.                                                                                  |
| Graphiques et cartes de démo | Les cinq couleurs sont disponibles dans la palette.                                                                                                                   | [Les indicateurs](../src/demos/dashboard/section-cards.tsx) ajoutent un dégradé depuis `primary/5`. Les tracés, dégradés, grilles et infobulles des graphiques dépendent aussi de leur configuration.               |

### Ombres mesurées

Chaque groupe donne le décalage horizontal, le décalage vertical, le flou, l’étalement en px et l’opacité du noir. L’ordre des couches est celui de `box-shadow`.

| Surface  | Clair                                             | Sombre                                                                                         |
| -------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Panneau  | `0 3 6 -2 / 2%`, `0 1 1 0 / 4%`                   | `0 0.5 1 1 / 30%`                                                                              |
| Menu     | `0 6 18 0 / 2%`, `0 3 9 0 / 4%`, `0 1 1 0 / 4%`   | `0 3 8 0 / 12.5%`, `0 2 5 0 / 12.5%`, `0 1 1 0 / 12.5%`                                        |
| Dialogue | `0 9 48 0 / 8%`, `0 6 24 0 / 10%`, `0 1 1 0 / 4%` | `0 4 40 0 / 10%`, `0 3 20 0 / 12.5%`, `0 3 12 0 / 12.5%`, `0 2 8 0 / 12.5%`, `0 1 1 0 / 12.5%` |

## Détails qui demandent du JSX, des interactions ou des ressources

| Zone                      | Composition à prévoir                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structure de l’Inbox      | Barre de navigation, cadre central, colonne de notifications de 400 px à la largeur observée, volet de détail, séparateur, en-têtes et défilements indépendants. La largeur et la variante Inset appartiennent au [Dashboard](../src/demos/dashboard/index.tsx). |
| Navigation                | Regroupements repliables, actions contextuelles au survol ou au focus, icônes, compteurs, raccourcis, cible active et placement des actions en bas.                                                                                                              |
| Menus imbriqués           | Composer les déclencheurs, la recherche, les sections, coches, icônes, touches de raccourcis et sous-menus. Gérer l’ancrage, les collisions, le focus et le retour par Échap.                                                                                    |
| Filtres et affichage      | Combiner recherche, choix, interrupteurs et vues segmentées. Gérer les valeurs, le tri, le regroupement et les filtres actifs.                                                                                                                                   |
| Palette de commandes      | Champ de recherche, lignes de 46 px, indicateurs clavier, vignettes de thèmes et navigation entre niveaux. Ajouter le raccourci, le filtrage, la sélection et la restitution du focus.                                                                           |
| Création                  | Fiche mesurée à 750 × 262 px à vide, titre éditable, description enrichie, pastilles de propriétés, barre d’actions et interrupteur de création en série. L’expansion et les états de saisie demandent une logique dédiée.                                       |
| Sélecteurs métier         | Statuts à progression circulaire, niveaux de priorité, avatars, étiquettes et échéances. Les glyphes, couleurs par statut et suggestions de dates ont besoin de données et de composants.                                                                        |
| États vides et ressources | Illustrations, pictogrammes, alignement des messages, fichiers de polices et éventuelle coloration syntaxique. Un nom de police ne livre aucun fichier.                                                                                                          |
| Comportements adaptatifs  | Définir à quel moment fermer, réduire ou déplacer les panneaux et comment restaurer la sélection. Le tiroir mobile actuel est celui de Themattic.                                                                                                                |

## Fidélité et lisibilité

Dans Chromium et WebKit, les 32 couleurs de chaque mode ont conservé les mêmes triplets sRGB sur 8 bits après conversion en OKLCH et après export en OKLCH, HEX, HSL et RGB. Les superpositions et les dimensions restent celles de chaque démo.

L’audit du Dashboard a relevé trois cas sous le seuil de 4,5 pour du petit texte. **Quick Create** atteint 3,93 en clair. **Documents**, titre du groupe latéral à 70 % d’opacité, atteint 3,16 en clair et 3,62 en sombre. Le préréglage conserve les teintes relevées. Pour améliorer la lisibilité d’une interface finale, utiliser un indigo plus sombre sur les petits boutons clairs et afficher le titre du groupe à pleine opacité.

Pour obtenir les changements visuels les plus perceptibles, commencer par séparer le survol de la sélection, puis régler les rayons des surfaces, les graisses et les espacements. Les interactions métier peuvent ensuite être composées à partir de Base Nova, sans modifier les fichiers générés.
