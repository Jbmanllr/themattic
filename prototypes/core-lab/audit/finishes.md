# Finitions de six thèmes dans Core Lab

Cette étude précède la [généralisation des cadres et des effets](frames.md).

17 décembre 2026 · [Comparer les captures](http://localhost:5202/finishes/) · [Voir les douze rendus](materials.png) · [Ouvrir Materials](http://localhost:5200/?panel=materials#Overview) · [Détail des mesures et des tokens modifiés](finishes.json)

La comparaison avant/après utilise les mêmes écrans et les mêmes composants. La version précédente des variables sert de référence sur **Vue d’ensemble**, **Primitives** et **Motifs**. Les autres vues juxtaposent les deux modes actuels. Chaque image s’ouvre à sa taille réelle.

## Choix visuels

| Thème | Élément à comparer | Couches de dégradés | Couches d’ombres | Contraste minimal sur les motifs, clair / sombre |
| --- | --- | ---: | ---: | ---: |
| [Clay](../tools/clay.mjs) | Argile lavande, choix ambré, interrupteur menthe. Maintenir « Invite » pour voir la lumière s’inverser. | 68 | 54 | 5,14 / 6,43 |
| [Relief](../tools/relief.mjs) | Porcelaine sculptée, champs en creux, doubles ombres, action orange et interrupteur cobalt. | 62 | 110 | 4,91 / 7,63 |
| [Studio](../tools/studio.mjs) | Aluminium satiné, bascule rouge avec témoin ambré, poignées usinées et vumètre gradué. | 59 | 56 | 6,90 / 6,94 |
| [Glass](../tools/glass.mjs) | Pétales diffus, carte à 22 px de flou, dialogue à 32 px et menu à 26 px. | 86 | 56 | 6,54 / 8,89 |
| [Liquid](../tools/liquid.mjs) | Reflets nets de lentille. Flou de 9 px sur la saisie, 12 sur le sélecteur, 16 sur le menu et 28 sur le dialogue. | 124 | 102 | 6,64 / 6,97 |
| [Prisme](../tools/directions.mjs) | Arc cyan et cobalt derrière le choix de période, flou de 13 px et liserés sur les commandes. | 30 | 42 | 4,58 / 8,01 |

Les décomptes portent sur les valeurs explicites des deux modes réunis. Une couche héritée compte une fois à sa source. Les six thèmes contiennent 237 déclarations de dégradés éditables, soit 429 couches, et six références à d’autres variables. Les 420 couches d’ombres proviennent des valeurs explicites des tokens de composant et de famille. Les références restent liées. Les matériaux opaques gardent leurs surfaces opaques. Le verre repose sur les filtres d’arrière-plan, la transparence et les reflets CSS. La réfraction optique dynamique reste hors du moteur.

## Cascade et contrôles

1. Dans Liquid, ouvrir **Panels & menus → Dialog**. Le dialogue a son dégradé et un flou de 28 px. Passer les deux réglages sur **Inherit** pour retrouver le traitement commun, dont le flou de 22 px. Réinitialiser pour retrouver la finition du dialogue. La carte suit la famille.
2. Dans les boutons, sélectionner la variante et comparer repos, survol et pression. Le reflet change sans redimensionner la commande. **Off** retire le dégradé de la cible. **Inherit** suit le parent, même si celui-ci évolue.
3. Dans Prisme, **Action art** pilote le dessin derrière la période. **Finish** pilote la barre segmentée. Les trois contrôles de la page Motifs gardent leur comportement propre.

La passe modifie les valeurs des six recettes et leurs sorties générées. Les dix-sept autres thèmes, les composants shadcn, les démos, le moteur, le JSX et la feuille de style partagée restent identiques. Les tests de Materials et des dégradés vérifient aussi le retour aux valeurs locales du thème après une réinitialisation.

## Vérifications

- **Chromium et WebKit** ont chacun parcouru les six thèmes dans les deux modes. À chaque passage, le catalogue expose 58 modules, 52 lignes et 47 exemples de tailles nommées. Les largeurs de fenêtre de 320, 390 et 1 500 px donnent 320, 390 et 1 184 px dans l’aperçu. Aucune différence de géométrie entre les modes et aucun débordement détecté sur ce parcours.
- **Interactions.** Les contrôles couvrent notamment les variantes de boutons au survol, la pression, les commandes désactivées, le focus clavier et 17 ouvertures de menus, aides et dialogues par couple thème/mode. Les mesures sur les aplats comptent 355 échantillons par passage et par navigateur. Les 8 520 mesures passent leurs seuils.
- **Rendu réel dans Chromium.** Les captures avec les glyphes temporairement masqués permettent d’échantillonner le fond composé sous les libellés. Chaque couple thème/mode comporte 49 mesures dans Overview, 141 dans Primitives et 36 sur les quatre illustrations et les trois positions de Motifs. Les 2 712 mesures passent les seuils de 4,5 pour le texte courant et 3 pour le grand texte. Le canvas hors écran sert uniquement à la mesure.
- **Corrections.** Le reflet de sélection de Clay clair passe de 21 % à 12 %. Le minimum mesuré sur les motifs monte de 4,496 à 5,14. Le texte de la barre latérale et les chiffres de Relief, les chiffres de Prisme sombre, le compteur de Prisme clair et les reflets de Glass sombre derrière les messages ont été ajustés après mesure.
- **Autres écrans.** Les contrôles complémentaires portent sur les textes visibles de sept exemples dans une fenêtre de 1 090 × 900 px. Les lignes masquées par la troncature de Mail sont écartées. Sur 4 410 mesures, neuf restent sous le seuil dans le seul exemple [Local background](../src/Overrides.tsx). Sa classe locale `bg-green-600` impose le fond du bouton Preview sans imposer la couleur du texte. Une application qui impose ce fond doit également choisir une couleur de texte compatible. La démo de priorité locale est conservée.
- **Galerie.** Les 360 images décodées comprennent 36 captures de référence, 120 vues actuelles et 204 captures de composants ouverts. La comparaison a été contrôlée à 320, 390, 815 et 1 430 px. Elle présente les captures Chromium. Les pages longues sont dépliées pour l’examen visuel. Les zones de défilement internes gardent leur comportement.
- **Périmètre.** Les mesures sur échantillons ne constituent pas une certification de toutes les combinaisons possibles de contenu, de fonds, de navigateurs ou de surcharges. Firefox et les appareils physiques restent hors de cette passe.

## Rejouer les parcours principaux

Depuis Core Lab, avec le prototype sur le port 5200 et les navigateurs Playwright installés, lancer les commandes suivantes.

```sh
pnpm check
pnpm build
node tools/gradients-test.mjs
node tools/chroma-test.mjs
node tools/cli-test.mjs
for engine in chromium webkit
do
  node tools/directions-test.mjs "$engine" Clay Relief Studio Glass Liquid Prisme
  node tools/paint-scope-test.mjs "$engine"
  node tools/paint-test.mjs "$engine"
  node tools/materials-test.mjs "$engine"
done
node tools/finish-test.mjs chromium
node tools/segments-test.mjs chromium
node tools/regressions.mjs chromium
```

L’[inventaire JSON](finishes.json) recense les valeurs modifiées par mode, les empreintes CSS du paquet, la couverture des deux navigateurs et les résultats de l’échantillonnage complémentaire de cette passe.
