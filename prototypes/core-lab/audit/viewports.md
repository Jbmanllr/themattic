# Aperçu responsive dans Core Lab

[Ouvrir Overview](http://localhost:5200/#Overview) · [Implémentation](../src/PreviewStage.tsx) · [Test navigateur](../tools/viewport-test.mjs)

Le sélecteur se trouve au-dessus de l’aperçu, près du plein écran. Quand la barre est étroite, cliquer sur la largeur en pixels pour retrouver les mêmes choix.

| Choix | Largeur CSS                                              |
| ----- | -------------------------------------------------------- |
| Auto  | Espace disponible dans l’éditeur                         |
| base  | 390 px, format de téléphone choisi pour la plage sous sm |
| sm    | 640 px                                                   |
| md    | 768 px                                                   |
| lg    | 1 024 px                                                 |
| xl    | 1 280 px                                                 |
| 2xl   | 1 536 px                                                 |

Les seuils de sm à 2xl correspondent aux valeurs du thème Tailwind installé pour une taille initiale de 16 px. Les démos peuvent aussi avoir leurs propres seuils. Overview passe par exemple d’une à deux colonnes entre 735 et 736 px.

## Essayer un format précis

Cliquer sur la largeur à côté des préréglages, saisir les dimensions en pixels CSS puis choisir **Apply**. Une dimension vide suit l’espace disponible. **Fit to space** affiche tout le cadre en le réduisant au besoin. Le pourcentage indique la réduction d’affichage. Désactiver cette option permet de parcourir un grand cadre à 100 % avec les barres de défilement. Les tailles personnalisées acceptent des entiers de 1 à 16 384 px par axe.

Les dimensions s’appliquent à l’iframe avant la réduction visuelle. Les media queries, les unités de viewport et les requêtes de conteneur utilisent donc les dimensions choisies. L’observation de la zone disponible utilise ResizeObserver, avec les composants shadcn du laboratoire pour les commandes. Aucune nouvelle dépendance.

Le format reste actif pendant la navigation entre les démos, les changements de thème, le plein écran et le passage par la galerie. La galerie fait partie de l’éditeur et conserve sa largeur. Un rechargement revient à **Auto**. La taille d’aperçu reste en dehors des tokens, du brouillon de thème et des exports.

## Vérification du 17 décembre 2026

- Dans Chromium et WebKit, mesures des six largeurs et du mode automatique, des seuils CSS réels, du mode ajusté et du rapport 1:1, des dimensions personnalisées et du changement de format avec un dialogue ouvert. La période sélectionnée, les champs saisis et l’état du dialogue sont conservés.
- Conservation de la largeur sur les [trente pages de l’aperçu](examples.md). Vérification du panneau de tokens, de la galerie, du plein écran et du sélecteur compact jusqu’à 320 px. Aucun débordement horizontal constaté pour la barre de navigation dans les largeurs examinées. Le premier test compact tentait de cliquer pendant la fermeture du menu. Il attend désormais la fin de la fermeture.
- [Tests de couleurs](../tools/colors.mjs) passés dans les deux moteurs, y compris les interactions de la démo Colors, les imports et exports, la navigation et les petits écrans. Diagnostics TypeScript, synchronisation, règles shadcn, formatage et compilation validés. Contrôle du serveur sur le port 5200 avec base, lg et Auto.
- Le test couvre la taille d’affichage. La densité de pixels, le mode tactile et les particularités d’un appareil physique restent ceux du navigateur hôte. Firefox et les appareils physiques ne font pas partie de cette vérification.

## Captures

[Format téléphone](viewport-phone.png) · [Format tablette](viewport-tablet.png) · [Grand écran ajusté](viewport-wide.png) · [Sélecteur compact](viewport-menu.png)
