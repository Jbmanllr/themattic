# Trois pistes pour Themattic

Étude initiale. Voir [les trois thèmes intégrés et les vérifications](finish.md) pour le résultat dans Core Lab.

[Comparer les trois directions en direct](http://127.0.0.1:5200/directions.html) · [Voir la capture, en clair et en sombre](directions.png)

La carte **Activity** de Core Lab sert de témoin. Changer la période sur une des six cartes met à jour ses cinq voisines. Elles chargent le même composant React depuis `preview.html?Overview`. Le jeu de données et les actions sont identiques. Les variations ajoutent des valeurs de thème à Nova et quelques règles CSS temporaires, uniquement dans les documents de l’étude. Les quinze thèmes du catalogue restent inchangés.

## Ordre conseillé

| Direction                                     | Ce qu’on apprend                                              | Ce qu’on peut déjà régler                                               | Ce que l’étude ajoute en CSS                                            |
| --------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [Écrin · Art déco](direction-art-deco.md)     | Garder un motif de cadrage reconnaissable à deux échelles     | Typographie, palette, sélection, focus, espacements et ombres multiples | Filet intérieur à pans coupés et silhouette du bouton sélectionné       |
| [Prisme · verre optique](direction-prisme.md) | Conserver une commande lisible devant un dessin qui varie     | Couleur alpha, rayon, ombres, flou du voile de dialogue                 | Filtre local sur le groupe de boutons, reflet et fond opaque de secours |
| [Bitmap · bureau 1 bit](direction-bitmap.md)  | Séparer la sélection, la structure et le focus avec deux tons | Inversion de la sélection, contours, durée, police et hauteurs          | Trame, stries du titre et découpe graphique des barres                  |

Je commencerais par Écrin. Folio évoque la page d’un livre par sa marge et sa reliure. Écrin évoque un objet laqué par la correspondance entre le grand contour et la petite touche. C’est aussi l’occasion de résoudre une faiblesse déjà visible sur Folio et Velocity. Supprimer leurs ombres fait disparaître respectivement la tranche latérale et le filet supérieur. Une bordure ornementale doit pouvoir survivre à la suppression de l’ombre portée.

Prisme suit si l’enjeu est de pousser les surfaces contextuelles. Le flou d’un voile et celui d’un menu sont deux décisions distinctes. Bitmap constitue un bon test de résistance pour les états. Il garde une différence entre période choisie et focus du clavier quand la couleur disparaît.

## Lecture des travaux de Systheme

L’[étude des fondements](https://github.com/Jbmanllr/systheme/blob/1278137f4bf1c59146c6a55f4e77803ef2a5ec7b/docs/research/design-foundations.md) propose de distinguer finition et profondeur. L’[étude de composition](https://github.com/Jbmanllr/systheme/blob/cd5b6dd6a6adfa23e5f6c8ea69fd3f5e9ef8f8f5/docs/research/composing-themes.md) pose la question de ce qu’une variation continue à hériter. Les décisions locales 0003 et 0006 de Systheme précisent le rôle des familles de composants sur un écran stable.

Un premier essai utile pour l’éditeur serait de conserver le rayon, l’espacement et les couleurs d’un thème existant puis d’emprunter uniquement le filet d’Écrin. Limiter l’application aux cartes et dialogues. Supprimer ensuite l’ombre, ouvrir un menu et vérifier que le filet reste visible, que le menu conserve son propre traitement et que les classes locales priment toujours. Il sera alors possible de décider si l’éditeur mérite un réglage de finition indépendant.

## Ce qui a été vérifié

- Les six cartes changent ensemble avec 7, 14 et 30 jours. Chromium et WebKit ont été contrôlés à 320, 375, 900 et 1 380 px, sans débordement horizontal ou vertical des cartes. Le focus clavier et la sélection par Entrée ont été vérifiés. Le dernier bouton du groupe avait un rayon différent du premier, corrigé sur la planche avec le rayon du groupe.
- Chromium a aussi été testé à densité 1,25. Quand la réduction de transparence est émulée, le filtre du sélecteur disparaît. En mode de couleurs forcées, le choix actif reste souligné. Ces mesures concernent cette carte. Elles ne couvrent pas encore les composants du catalogue, les différentes langues ou le contraste sur tout fond photographique.
- La recherche et les essais sont isolés du site et du code produit. Les articles de chaque piste indiquent leurs références et distinguent les intentions de la réalisation. Les tests de production, la distribution et l’export de thèmes complets sont hors périmètre.

La [source de la planche](directions.html) est archivée ici. Si une reconstruction efface le fichier servi, recopier `audit/directions.html` dans `dist/` à côté de `preview.html`. Les polices de démonstration [Josefin Sans](https://github.com/google/fonts/tree/main/ofl/josefinsans) et [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10) proviennent de Fontsource, avec leurs licences dans le fichier HTML.
