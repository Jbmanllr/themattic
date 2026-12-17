# Applications dans Core Lab

[Ouvrir Music](http://localhost:5200/#Music) · [Planche ordinateur](applications.jpg) · [Planche mobile](applications-mobile.jpg)

Le menu **Examples** regroupe vingt-cinq exemples. Les flèches parcourent les écrans en gardant le thème actif, le mode et les dimensions de l’aperçu. **Lab** ramène à Overview. Les onglets Primitives, Motifs, Colors et Overrides restent accessibles depuis le labo. Le format se règle avec [le sélecteur de dimensions](viewports.md).

## Dix écrans Rove

[Locations, journal, compte et discussions](rove.md). Les réservations et conversations sont des simulations locales à l’onglet.

## Neuf écrans indépendants

| Groupe        | Écran                                             | Essai                                                                                          |
| ------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Workspaces    | [Issue tracker](http://localhost:5200/#Issues)    | Créer un ticket, passer de la liste au tableau et filtrer par priorité.                        |
| Workspaces    | [AI agent](http://localhost:5200/#Agent)          | Interroger les ventes, afficher le détail mensuel et exporter le CSV.                          |
| Dashboards    | [Dispatch map](http://localhost:5200/#Operations) | Sélectionner une tournée, ajuster le zoom, valider une étape.                                  |
| Dashboards    | [Studio finances](http://localhost:5200/#Reports) | Sélectionner un mois, créer une facture, la marquer payée et vérifier le graphique.            |
| Media         | [Music](http://localhost:5200/#Music)             | Chercher un morceau, lancer la lecture, ouvrir la file, gérer ses favoris.                     |
| Media         | [Video](http://localhost:5200/#Video)             | Choisir un film, utiliser le lecteur du navigateur, enregistrer et commenter.                  |
| Commerce      | [Shop catalog](http://localhost:5200/#Catalog)    | Trier les luminaires, filtrer par catégorie, choisir une finition, ouvrir la fiche.            |
| Commerce      | [Product detail](http://localhost:5200/#Product)  | Comparer les vues et finitions, ajouter au panier, ouvrir l’aide.                              |
| Web & support | [Help & FAQ](http://localhost:5200/#FAQ)          | Explorer les quatre sujets, chercher dans les quatorze réponses, voter et revenir en boutique. |

Mail, Dashboard et Marketing gardent leurs liens. Le groupe Building blocks réunit Cards, Typography et Application. Le modèle retenu pour Linear est le gestionnaire de tickets. L’ancienne page Marketing reste disponible.

## Données et limites

Atlas exploite trois séries locales de 2024 et 2025 avec des requêtes prédéfinies. La carte, les commandes, les factures et les échanges sont simulés. Les modifications des écrans durent le temps de leur ouverture. Dans la boutique, le panier et la sélection persistent entre pages dans le stockage de session de l’onglet lorsqu’il est disponible. La démo ne déclenche aucun achat.

Les douze extraits audio, six courts clips avec affiches et soixante-douze vues de luminaires sont fournis localement dans [public/screens](../public/screens). Les images et les médias conservent leurs couleurs. Les composants de l’interface utilisent le thème actif. Les commandes vidéo natives dépendent du navigateur.

## Vérification du 17 décembre 2026

- Diagnostics TypeScript, synchronisation des 46 adaptateurs, compilation, formatage des fichiers modifiés et contrôle shadcn réussis. L’avertissement de Vite sur la taille du module principal reste présent. Les écrans sont chargés à la demande.
- [Navigation et interactions](../tools/examples-test.mjs) réussies sur Chromium et WebKit. Les équipes ont également contrôlé la création de tickets, les données et le CSV, les lecteurs et le panier dans ces deux moteurs.
- [Dimensions](../tools/viewport-test.mjs) et [menus](../tools/menus.mjs) contrôlés sur Chromium et WebKit. Les trente pages conservent la largeur de 640 px lors du parcours. Les six préréglages et les dimensions libres ont été exercés dans Overview.
- [Mesures horizontales](../tools/examples-layout.mjs) dans Chromium sur les neuf écrans, 23 thèmes, deux modes et sept largeurs de 320 à 1 536 px. Les dépassements observés avec Sera dans le catalogue, la fiche et les filtres de livraison ont été corrigés puis remesurés. Aucun débordement de la page supérieur à un pixel CSS sur les 2 898 combinaisons. Ce test contrôle les dimensions des conteneurs. Les planches montrent la revue visuelle en Linear sombre et Prisme clair.
- Les autres suites du moteur de tokens, Firefox et les appareils physiques restent hors de cette vérification.

Depuis le dossier du prototype, avec le serveur sur le port 5200 et les navigateurs Playwright installés, exécuter `node tools/examples-test.mjs chromium`, `node tools/examples-test.mjs webkit` et `node tools/examples-layout.mjs`.
