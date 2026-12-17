# Cadres et effets indépendants du thème

17 décembre 2026 · [Ouvrir Motifs](http://localhost:5200/#Motifs) · [Variables CSS](../package/README.md#finishes) · [Capture WebKit](frames-webkit.png)

Dans **Finish**, passer **Inset frame** sur **On**. **Frame shape** apparaît dès qu’une carte ou un dialogue a un cadre actif. Dans cet exemple, les six variantes utilisent la même carte Prisme en mode sombre. Les seules différences viennent de l’inspecteur.

![En haut, rayon automatique et coins coupés. Au milieu, angles droits et rayon manuel. En bas, pointillés et dégradé.](frames.png)

## Choix de forme

| Forme   | Effet                                                                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Auto    | Suit le rayon de la carte ou du dialogue moins le retrait, avec un minimum de zéro. Un rayon de 24 px et un retrait de 6 px donnent 18 px. |
| Square  | Produit des angles droits.                                                                                                                 |
| Rounded | Applique le rayon du cadre indépendamment de celui du composant.                                                                           |
| Cut     | Coupe les angles à la distance choisie. Écrin demande explicitement une coupe de 13 px.                                                    |

**Card frame** et **Dialog frame** peuvent hériter du choix commun, forcer l’activation ou la désactivation. Les dialogues d’alerte suivent les dialogues. Chaque mode conserve ses réglages. Le dessin se fait en CSS, sans élément supplémentaire. Il ne capte aucun clic et garde intactes les dimensions et les ombres du composant.

Le cadre est désactivé par défaut. Le CSS suivant suffit pour activer un cadre automatique sur les cartes avec un trait discontinu et laisser les dialogues sans cadre.

```css
:root {
  --tm-finish-frame: block;
  --tm-dialog-frame: none;
  --tm-frame-shape: auto;
  --tm-finish-inset: 6px;
  --tm-finish-width: 1px;
  --tm-frame-style: dashed;
  --tm-frame-color: var(--primary);
  --tm-frame-opacity: 65%;
}
```

## Ce qui appartient à la recette

- Le [rendu CSS](../tools/finish.css) fournit le cadre, le filet de titre, la hauteur d’un décor et son masque. Le filet est uni par défaut. Les rayures de Bitmap, les angles d’Écrin et le fondu des six thèmes qui s’en servent sont déclarés dans les recettes. Le choix Dots de l’inspecteur propose une répétition de 4 px quand aucune période n’est définie.
- Les [valeurs communes](../src/foundation.json) des thèmes de la collection sont indépendantes de Nova. Si le registre de thèmes est vide, l’éditeur utilise cette base et la palette Neutral sous le nom Untitled.
- Les [profils de couleur](../src/profiles.json) sont des données. La [recette Linear](../tools/linear-theme.mjs) fournit sa courbe. Le [moteur de surfaces](../src/chroma.ts) emploie une progression neutre de luminosité sans profil. Cela change les couleurs calculées lors de l’activation manuelle du mode contextuel sur une palette sans profil. Le rendu initial des 23 préréglages reste visuellement stable.
- La collection et l’exemple autonome continuent de présenter des thèmes identifiés. Les affiches de galerie restent des illustrations. Les styles qui s’appliquent aux composants ne dépendent pas du nom affiché.

## Vérification

| Contrôle local                                                                                                                        | Résultat                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [CSS sans thème](../tools/paint-scope-test.mjs) dans Chromium et WebKit                                                               | Cadre automatique de 18 px sur carte et 9 px sur les deux types de dialogue. Retrait de 20 px ramenant les rayons à 4, 0 et 0 px. Portée locale et filet uni validés.                                                                                                                                          |
| Éditeur sans thèmes ni profils, dans une instance de test Chromium                                                                    | Démarrage sur Untitled, passage Auto → Cut → Auto, motif Dots, désactivation par composant et héritage validés.                                                                                                                                                                                                |
| [Finitions](../tools/finish-test.mjs), [matières](../tools/paint-test.mjs) et [couleurs](../tools/colors.mjs) dans Chromium et WebKit | Modes, formes, tracés, dégradés, transparence, états interactifs et priorités locales validés. L’export CSS avec cadre, la réimportation et le rechargement conservent le rendu. Aucun débordement de l’inspecteur observé à 320 ou 390 px.                                                                    |
| [Régressions](../tools/regressions.mjs) et [contrôles segmentés](../tools/segments-test.mjs) dans Chromium                            | 23 thèmes exportés puis réimportés dans les deux modes, 2 880 valeurs de palettes, rayon global sur 12 exemples par thème et 3 largeurs pour les contrôles segmentés. Le premier lancement isolé manquait du lien vers le paquet. Après correction de ce chemin dans le dossier temporaire, les tests passent. |
| [Calcul des couleurs](../tools/chroma-test.mjs) et [dégradés](../tools/gradients-test.mjs)                                            | 23 thèmes × 2 modes × 7 surfaces × 15 rôles, 1 960 paires de contraste et contrôles de dégradés validés.                                                                                                                                                                                                       |
| Comparaison avant et après sur Overview                                                                                               | 46 captures à 1 050 × 822 px. Avec le rendu standard, 70 pixels sur 39 702 600 diffèrent. En rendu logiciel, 44 captures sont identiques et 26 pixels diffèrent d’un niveau de canal sur les deux autres, Clay clair et Relay clair.                                                                           |
| Paquet et périmètre                                                                                                                   | Diagnostics TypeScript, format du code modifié, compilation Vite, CLI et synchronisation validés. Le serveur local distribue le paquet recompilé. Le dépôt principal, les 58 fichiers stock et les 70 fichiers des démos contrôlées restent inchangés.                                                         |

Les tests de couleurs, de matériaux, des dimensions et des exports ont été conservés pour la dernière retouche ciblée sur le cadre coupé en dégradé. Les tests de cadre et de portée ont été relancés sur les deux moteurs après cette retouche.

## Limites

Auto suit le **token** de rayon du composant. Un rayon imposé uniquement par une classe locale ne modifie pas ce token. Les dégradés dessinent un trait continu. Désactiver le dégradé rétablit le style de trait enregistré. Les anciens exports contenant uniquement une longueur de coupe conservent leurs pans coupés. Une forme explicite est prioritaire.

Les formes avancées emploient les requêtes CSS de style. Sans ce support, le cadre garde le rayon automatique. Pour un trait discontinu ou double en mode Cut, le biseau dépend du support natif de `corner-shape`. Les essais couvrent Chromium et WebKit. Firefox et l’ensemble des combinaisons possibles de CSS local restent hors de cette passe.
