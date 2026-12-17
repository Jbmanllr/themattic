# Trois façons de choisir une période

Dans [Motifs](http://localhost:5200/#Motifs), choisir Prisme et comparer les trois premières cartes. Chacune a sa propre période et son propre graphique. Essayer 7d, 14d et 30d, puis désactiver **Shared finish**. Les périodes restent sélectionnées. Les quatre compositions en dessous conservent leur apparence.

| Carte       | Interaction                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| ButtonGroup | Trois boutons dont l’état enfoncé indique la période choisie.                                        |
| ToggleGroup | Un sélecteur à choix unique qui applique un filtre au graphique.                                     |
| Tabs        | Trois onglets, chacun associé à son panneau. Les flèches permettent de passer d’un onglet à l’autre. |

[Prisme en clair](segments-light.png) · [Prisme en sombre](segments-dark.png). Chaque image montre la finition commune en haut et le style propre à chaque composant en bas.

## Essai des couleurs

1. Activer **Shared finish**. Dans **Finish → Selection scope**, choisir **All three**. Modifier **Selected fill** ou **Selected text**.
2. Choisir **Tabs** et modifier la couleur de fond. Seul l’onglet actif de la troisième carte reçoit cette valeur.
3. Utiliser **Reset** sur cette valeur pour retrouver la couleur commune. Les réglages du mode clair et du mode sombre restent indépendants.

Les variables communes sont `--tm-segment-active-fill` et `--tm-segment-active-foreground`. Une valeur plus précise comme `--tm-segment-tab-active-fill` est prioritaire. Le [guide d’intégration](../package/README.md#segmented-controls) décrit les trois variantes. Le marqueur `data-tm-segmented` active le rendu commun sans changer la logique du composant. Les groupes de boutons à état enfoncé héritent déjà du fond et de la finition. Les autres onglets et sélecteurs sans ce marqueur conservent leur style.

## Vérification

Le [test des trois cartes](../tools/segments-test.mjs) couvre les interactions, le clavier, les panneaux, les dimensions, la sélection et les priorités des couleurs. Les contrôles visuels et fonctionnels ciblent Prisme, Écrin et Bitmap en clair et sombre. Le contrôle de mise en page couvre les 18 préréglages à 320, 768 et 1440 px. Les [résultats Chromium et WebKit](segments.log) incluent aussi les quatre compositions, les surfaces et le catalogue de 58 composants. Firefox n’a pas été relancé pour cet ajout.

Le contrôle shadcn signale trois avertissements. Deux concernent les boutons à état enfoncé conservés pour montrer ButtonGroup, le troisième concerne le rôle explicite d’une infobulle existante. Vite signale des fichiers de plus de 500 ko. Le prototype utilise ses propres adaptateurs générés. Le site et les sources shadcn d’origine restent inchangés.
