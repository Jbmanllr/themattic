# Bitmap — le bureau monochrome 1 bit

Imaginons **Overview** après avoir choisi **14d** puis repris la saisie du nom au clavier. Le bouton **14d** reste en négatif. Trois filets horizontaux couronnent la carte où l’on écrit. Une bande de points carrés permet de repérer les réglages d’un coup d’œil.

## Pourquoi ces motifs

Dans ses [directives de 1992](https://vintageapple.org/inside_r/pdf/Human_Interface_Guidelines_1992.pdf#page=287), Apple recommande de commencer en noir et blanc. L’entreprise réserve une [trame à 25 % aux fenêtres utilitaires](https://vintageapple.org/inside_r/pdf/Human_Interface_Guidelines_1992.pdf#page=162). Les [stries du titre disparaissent quand le document devient inactif](https://vintageapple.org/inside_r/pdf/Human_Interface_Guidelines_1992.pdf#page=164). Cette distinction entre fonction et état donne au thème son identité. [Relay](themes-tactile.md#relay) utilise déjà l’inversion pour la sélection, avec des touches biseautées. [Blockprint](themes-print-sport.md#blockprint) décale ses aplats pour suggérer des feuilles superposées. Ici, tout reste à plat et immobile.

[MacPaint](https://computerhistory.org/blog/macpaint-and-quickdraw-source-code/) rendait les motifs disponibles dans une palette permanente. Le [carnet de Susan Kare au MoMA](https://www.moma.org/collection/works/188396) montre comment dessiner à raison d’un pixel par carreau. Pour l’affiche de la galerie, composer une gravure originale d’un curseur qui soulève un coin de la trame. Garder les textes du produit lissés.

## Essai proposé sur les composants existants

- **Couleur et finition.** Encre `#181818` sur fond `#FAFAFA`, rôles inversés la nuit. Répéter un carré d’encre de 2 × 2 px tous les 4 px sur les deux axes. Limiter la trame à une bande de 8 px, hors du texte.
- **Cadre, forme et profondeur.** Un filet de 1 px pour les cartes et champs rectangulaires, un double cadre pour le dialogue. Boutons légèrement arrondis, sans ombre. Réserver la place des stries pour éviter tout saut.
- **Typographie, espace et mouvement.** [Source Sans 3](../src/fonts.css) proportionnelle, libellés de 15 px, titres de 20 px, commandes de 36 px. Changement d’état instantané.

Les ADR locales 0003 et 0006 de Systheme séparent le cadre de sa finition et adaptent chaque traitement aux parties disponibles. Le [labo](themes.md#delivery-and-limits) expose déjà l’inversion du bouton sélectionné. Les bandes nécessitent une prise en charge distincte dans le thème.

**Épreuve décisive.** À 320 px et au zoom de 125 %, vérifier le moiré. En [couleurs forcées](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors), les dégradés CSS disparaissent. Garder le choix souligné et le focus entouré d’un trait extérieur, même sans les motifs. La [planche](directions.md) met en œuvre ces deux repères. Pour rendre l’essai plus distinct, elle utilise Jersey 10 pour le titre et le chiffre, puis Source Sans 3 pour les libellés. Les stries restent fixes sur cette carte isolée. L’essai utilise un cadre de points sur le bureau, avec une seule fenêtre. À 320 px et une densité simulée de 1,25, la lecture est préservée. La finesse de certaines colonnes varie avec la grille du rendu.
