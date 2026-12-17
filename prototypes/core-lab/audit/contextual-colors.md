# Contextual colors : origines Linear, sources primaires et écarts dans Core Lab

*Synthèse documentée le 17 décembre 2026 à partir des archives locales (13–17 décembre 2026), du code de Core Lab (`prototypes/core-lab/`) et des sources primaires publiées par Linear, Radix Colors, Material Design 3 et shadcn/ui.*

---

## 1. Inventaire des recherches antérieures retrouvées

### Dans le dépôt
- `docs/linear.md` — Audit Chrome (13 déc. 2026) de Linear clair/sombre projeté sur les 32 tokens OKLCH du site racine (ombres, bordures 0,5 px, inversions de survol, limites CSS/JSX).
- `prototypes/core-lab/README.md` (section *Atelier de couleurs intégré*, L60–72) — Mode d’emploi de la matrice 7 surfaces × 15 rôles, vérifications WCAG et export DTCG.
- `prototypes/core-lab/package/README.md` (L13–22) — Contrat consommateur `@themattic/core` (`--tm-zone-{surface}-{role}`, `data-tm-surface`, portails).
- `prototypes/core-lab/audit/index.html` — Comparatif pixel Linear (16 déc. 2026) ; le point nº 1 (*« Le niveau de la surface »*, LCH `10.149 / 13.861 / 17.574`) est le déclencheur direct de `Contextual colors`.
- `prototypes/core-lab/audit/themes.md` — Étude des 6 premiers thèmes de la collection (16 déc. 2026) introduisant le profil `"palette"` (`calibrated()`) et les contrôles de contraste (`audit/chroma.log`).
- `prototypes/core-lab/audit/frames.md` (L39) — Note sur `src/profiles.json` (`linearCurve` vs `"palette"` vs repli `neutralCurve`).

### Dans le wiki partagé (`~/.agents/wiki/themattic/`)
- `index.md`, `linear-2026-12-13.md`, `laboratoires-2026-12-14.md`, `architecture-2026-12-14.md`, `styles-2026-12-14.md`, `style-lab-2026-12-14.md`, `primitives-2026-12-14.md`, `themes-2026-12-15.md`, `survol-2026-12-15.md`, `core-lab-2026-12-15.md`.

### Dans les archives de sessions précédentes (`~/.codex/visualizations/`)
- `2026/12/14/01a274b4-5f80-7f61-8a73-ba12734d2754/core-verified/atelier/proposition.html` (+ `README.md`, `sources/model.mjs`) — **Blueprint d’origine (16 déc., *« Une palette par surface »*)** : analyse des articles Linear + mesures LCH en direct, puis prototype 3 surfaces × 9 rôles (27 tokens) élargi ensuite à 7 × 15 = 105 tokens.
- `2026/12/14/01a274b4-5f80-7f61-8a73-ba12734d2754/core-verified/qa-17/colors/report.md` — Audit QA (17 déc.) sur 10 thèmes contextuels × 7 surfaces × 2 modes (mettait déjà en évidence le masquage des surcharges directes et 44 écarts WCAG sur Linear).
- `2026/12/13/01a27094-87e4-7ee0-8e93-e6502cb50ea9/checks/surface-lab/rapport.md` — Mesures DevTools (14 déc.) des bordures Linear : filets 0,5 px translucides en `::after` sur les contrôles neutres (`rgb(255 255 255 / 13.7%)` en sombre, `rgb(0 0 0 / 9%)` en clair) vs bordures opaques 0,5 px sur panneaux, menus, dialogs et champ Search (`L 34.545`, soit `+29.025 L` au-dessus de la page).
- `2026/12/14/01a274b4-5f80-7f61-8a73-ba12734d2754/architecture/{proposition,arbitrages,preuves,couverture}.md` — Étude de séparation des couches (qui notait que les gris/filets exacts de Linear sont des exceptions de thème et ne doivent pas fuiter dans les styles génériques).

---

## 2. Comment fonctionne réellement le système de Linear (sources primaires)

1. **Passage de 98 variables manuelles à 3 entrées en LCH (mars 2024)**
   - Source : [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui) (Andreas Eldh, Yann-Edern Gillet, Karri Saarinen) ; [Changelog 2024-03-20](https://linear.app/changelog/2024-03-20-new-linear-ui).
   - Au lieu d’éditer 98 variables par thème, Linear génère tout à partir de **3 paramètres : `Base`, `Accent`, `Contrast`** en espace perceptuellement uniforme **CIE LCH**.
   - Les surfaces d’élévation (page, panneaux, dialogs, modals), les textes, les icônes et les contrôles sont calculés par opérations relatives sur ces 3 entrées ; la chroma des neutres est volontairement bridée pour rester sobre ; le curseur `Contrast` (ex. `30` à `100` dans les légendes) produit aussi automatiquement les thèmes *High Contrast*.
2. **Bordures adoucies et outil interne séparé (mars 2026)**
   - Source : [Behind the latest design refresh](https://linear.app/now/behind-the-latest-design-refresh) (Charlie Aufmann, Maxime Heckel) ; [Changelog 2026-03-12](https://linear.app/changelog/2026-03-12-ui-refresh).
   - Principe explicite sur les bordures — **« Structure should be felt not seen »** : Linear a **réduit et adouci** ses bordures et séparateurs pour éviter l’encombrement visuel, et assombri la sidebar pour qu’elle ne rivalise pas avec le contenu principal.
   - **Séparation nette entre UI utilisateur et outil interne :** l’utilisateur final ne voit **que** `Base`, `Accent`, `Contrast` (et presets / High Contrast). L’éditeur L/C/H par token individuel avec export JSON Figma vit uniquement dans la **dev toolbar interne** de l’équipe Linear.
3. **Couleurs contextuelles par sous-arbre via `ThemeProvider` imbriqué (août 2026)**
   - Source : [Styling Linear for the future with StyleX](https://linear.app/now/styling-linear-for-the-future-stylex) (Kenneth Skovhus).
   - *« When a row is selected, we regenerate the entire theme with the selected background as the new base, so labels, borders, and controls all re-derive against it. We do the same for focus, menus, and elevated surfaces, each scoped to its subtree through a nested ThemeProvider. »*
   - Point décisif : chez Linear, les composants consomment **toujours leurs mêmes slots sémantiques** (un contrôle sans bordure reste sans bordure ; un contrôle avec `thinBorder` recalcule sa bordure). Le contexte ne change jamais la *présence* d’une bordure, seulement sa *couleur*.
4. **Ce que Linear n’a jamais publié (propriétaire)**
   - Les équations exactes LCH `(Base, Accent, Contrast) → 100+ tokens`, les pas ΔL exacts, la loi d’échelle du paramètre `Contrast` (30→100) entre texte/surfaces/bordures, et la formule exacte de contraste (WCAG 2.1 vs APCA).

---

## 3. Comparatif des systèmes de couleurs contextuelles (sources primaires)

| Système (source primaire) | Modèle de surfaces | Modèle de bordures / filets | Contraste & contexte |
| --- | --- | --- | --- |
| **Linear** (`linear.app/now/*`) | Générateur LCH depuis 3 entrées (`Base`, `Accent`, `Contrast`) + `ThemeProvider` imbriqué qui re-dérive tout le thème dans un sous-arbre | *« Structure should be felt not seen »* : bordures fines basse opacité/contraste ; même slot sémantique par composant (jamais de bordure qui apparaît par surprise) | Un scalaire `Contrast` unique ; >100 variables cachées aux utilisateurs |
| **Radix Colors v3** (`radix-ui.com/colors/docs/palette-composition/understanding-the-scale`) | Échelle fonctionnelle à **12 pas** (+ échelles Alpha & P3) : `1–2` fonds, `3–5` fonds interactifs (repos / survol / actif) | **Pas dédiés `6–8` séparés du texte (`11–12`) :** `6` bordures subtiles non interactives (cartes, séparateurs), `7` bordures interactives & focus, `8` bordures au survol | `11`/`12` garantis APCA Lc 60 / Lc 90 sur pas `2` ; pas de confusion entre bordure de carte et bordure de champ |
| **Material Design 3** (`m3.material.io/styles/color/roles`, `material-color-utilities`) | Espace HCT ; échelle de **5 Surface Containers** (`lowest → low → default → high → highest`) | Séparation stricte **`outline`** (contrôles interactifs, contraste `1.5→7`) vs **`outlineVariant`** (séparateurs/cartes décoratifs, contraste `1→4.5`, volontairement `< 3:1` en normal) | `contrastLevel` continu (`-1` à `+1`) via `ContrastCurve` |
| **shadcn/ui** (`ui.shadcn.com/docs/theming`) | Feuille plate de **32 tokens** (`:root` / `.dark`), statique | Un seul `--border` (`oklch(0.922 0 0)` clair ; **`oklch(1 0 0 / 10%)`** translucide en sombre) + `--input` (`15 %` en sombre) ; cartes avec `ring-foreground/10` ; boutons `secondary` sans bordure | Manuel, sans dérivation par sous-arbre ni courbe de contraste |

---

## 4. Ce qui vient de Linear vs ce qui a été inventé dans Core Lab

| Vient de Linear | Inventé dans Core Lab |
| --- | --- |
| Espace CIE LCH + 3 entrées (`Base`, `Accent`, `Contrast`) | Courbe `Contrast 50–150 %` linéaire (`gain = contrast / 100`) — approximation du labo |
| Décalages neutres par élévation (`Page / Dialog / Menu / Card`) + inversion du sens de survol clair/sombre | **7 zones fixes × 15 rôles = 105 variables CSS `--tm-zone-*`** précompilées + sélecteurs `[data-slot]` (`tools/zones.mjs`) pour éviter un runtime StyleX |
| Idée du sous-arbre local (ligne sélectionnée qui recalcule ses enfants) | Exposition complète de la matrice 7×15 + éditeur de graphe `Auto / Inherit / Relative / Reference / Fixed` dans l’inspecteur utilisateur (`ColorPanel.tsx`) |
| Mesures des bordures Linear (filets 0,5 px translucides sur contrôles, opaques sur panneaux/Search) | Application de `neutralCurve` (`dark.fieldEdge +29 L`, `--_tm-zone-border` opaque) aux thèmes shadcn, suppression des 27 `zoneDefaults` et branchement de `.tm-secondary` sur `--_tm-zone-border` |
| Copie JSON vers plugin Figma interne | Profil `"palette"` (`calibrated()`) pour les 14 thèmes de collection, solveur WCAG `fixAA()`, export DTCG 105 couleurs |

---

## 5. Pourquoi « Contextual colors » dans Core Lab déroute (et modifie/ajoute des bordures)

### A. Les 4 mécanismes exacts qui ajoutent ou changent des bordures au clic du toggle
1. **Les boutons `secondary` gagnent une bordure opaque 1 px :** `package/core.css:337-341` écrit `--_tm-stroke: var(--_tm-button-secondary-border, var(--tm-button-secondary-border, var(--_tm-zone-border, transparent)))`. Quand `Contextual colors` est OFF, `--_tm-zone-border` n’est pas défini → `transparent` (pas de bordure, conforme à shadcn). Dès qu’il passe à ON, `--_tm-zone-border` existe → tous les boutons `secondary` des 8 styles shadcn (Nova, Mira, Lyra, Vega, Rhea, Luma, Maia, Sera) affichent subitement un cadre 1 px opaque.
2. **`resolveTheme()` supprime 27 tokens du thème (`src/colorTheme.ts:59-61`, `tools/zone-defaults.json`) :** activer `Contextual colors` efface `tm-card-border`, `tm-menu-border`, `tm-dialog-border`, `tm-tooltip-border`, `tm-field-border`, `tm-field-hover-border`, `tm-field-fill`, `tm-outline-base`, etc. Résultat : `Sera` perd ses champs soulignés (`tm-field-border: transparent`) au profit de boîtes carrées opaques ; `Luma` et `Rhea` perdent leurs champs pilules sans bordure et leurs anneaux de carte à 5–10 % d’alpha.
3. **Un seul `--_tm-zone-border` opaque intercepte 3 sémantiques différentes :** dans shadcn/Core Lab, un composant peut vouloir *aucune* bordure (`transparent`), un filet *subtil* (`foreground/10` sur les cartes, `card.tsx:15`) ou une bordure *explicite* (`--border` / `--input`). Définir `--_tm-zone-border` écrase les trois d’un coup — et inversement, couper `Contextual colors` sur un thème comme **Bitmap** (qui s’appuie sur `--_tm-zone-border` pour ses bordures blanches `#fafafa`) fait retomber les cartes sur le repli `foreground/10` gris foncé.
4. **`neutralCurve` applique des deltas Linear aux thèmes shadcn (`src/chroma.ts:416-441`) :** tous les styles sans profil explicite dans `profiles.json` héritent de `dark.fieldEdge: [+29, 0]` (issu du champ Search de Linear `+29.025 L` !) et `light.control: [+2, 0]` (qui pousse `secondary` au blanc pur `L=100%` sur fond blanc, ne tenant plus que grâce à la bordure ajoutée au point 1).

### B. Le conflit avec les 32 tokens shadcn de base
- `compile()` (`src/chroma.ts:573-596`) écrase **16** tokens sur `:root` et laisse les **~16** autres (`muted`, `destructive*`, `chart-1..5`, `card-foreground`, `popover-foreground`, `sidebar-*`) intacts — mais `@theme inline` (`package/core.css:13-55`) redirige **18** utilitaires Tailwind via `--_tm-zone-*`, rendant silencieusement inactifs certains tokens `:root` édités à la main.
- `seed()` (`src/chroma.ts:271-309`) ne lit que 7–8 tokens du thème de départ et écarte `secondary`, `muted-foreground`, `border`, `input` et `ring` (forcé sur `primary`, transformant l’anneau de focus gris de Nova en noir/blanc).
- En UI, trois systèmes se chevauchent sans hiérarchie claire : le menu `Palette` (45 palettes plates de 32 tokens), `Contextual colors` (`Base/Accent/Contrast` + matrice 7×15) et `Advanced · Direct overrides` (10 tokens qui écrasent toutes les zones via `directTokens()`), tandis qu’aucun éditeur complet des 32 tokens shadcn n’apparaît quand `Contextual colors` est désactivé.

---

## 6. Pistes d’assainissement recommandées

1. **Ne jamais faire apparaître de bordure par effet de bord du mode couleur :**
   - Retirer `--_tm-zone-border` de la chaîne de repli de `.tm-secondary` (un bouton secondaire sans bordure doit rester sans bordure sauf si le thème règle explicitement `--tm-button-secondary-border`).
   - Distinguer **2 rôles de bordure** (comme Radix `6` vs `7` et Material 3 `outlineVariant` vs `outline`) : une bordure *subtile de surface* (cartes/panneaux/séparateurs, translucide ou très bas contraste) et une bordure *de contrôle/champ* (`--input` / `outline`), et ne jamais supprimer `tm-field-border: transparent` sur les styles sans bordure (`Sera`, `Luma`, `Rhea`).
   - Sur les cartes, si le mode contextuel est coupé, respecter `--border` / `--tm-card-border` de façon prévisible plutôt que de basculer entre opaque et `10 %` selon le switch.
2. **Un choix de mode exclusif et lisible dans `Foundations → Colors` :**
   - **Mode `Tokens` (shadcn standard)** : accès direct aux 32 tokens regroupés proprement (`Base`, `Brand & States`, `Borders & Inputs`, `Charts 1–5`, `Sidebar`), plus `font-serif`, `font-mono` et `tracking-normal` dans `Typography`.
   - **Mode `Generated` (style Linear)** : interface épurée centrée sur **`Base` · `Accent` · `Contrast`** (+ Contrast checks), qui pilote la palette de façon transparente, et la matrice 7 surfaces × 15 rôles rangée dans un tiroir avancé **`Surface overrides`** (à l’image de la dev toolbar interne de Linear).
