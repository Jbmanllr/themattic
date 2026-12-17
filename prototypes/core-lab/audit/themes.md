# Six directions for one workspace

Try [Themes](http://127.0.0.1:5200/#Themes), pick **Blockprint**, enter a workspace name, and choose **14d**. Return to Themes and apply **Folio**. The frame, weight, text rhythm and depth all change. The same workspace name and selected interval stay in place. Switch to **Velocity** and use the light and dark controls. In **Colors**, choose the Options button in the Dialog row and try a local edit. The page and menu should stay unchanged.

[Gallery](collection.png) · [Light comparison](collection-light.png) · [Dark comparison](collection-dark.png)

The comparisons show Blockprint and Velocity on the first row, Folio and Raster on the second, Relay and Mochi on the third. The heading and selected interval in the screenshots come from the same live input. The gallery artwork uses each theme's own colors and type. It stays in the picker.

## What changes in the product

| Theme and research                                             | A detail to compare on the shared screen                                                                                     | Heading / action face      | XS · S · default · L | Transition     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------- | -------------- |
| [Blockprint](themes-print-sport.md#blockprint) · neo-brutalism | Crisp 2 px keylines, a 5 px card offset, diagonal button travel. Flat ink changes role at night.                             | Space Grotesk              | 28 · 32 · 40 · 44    | 90 ms, stepped |
| [Velocity](themes-print-sport.md#velocity) · performance sport | A top rule starts each result. Compressed titles and numbers sit above wide, rounded actions.                                | Barlow Condensed / Barlow  | 26 · 32 · 38 · 48    | 120 ms         |
| [Folio](themes-editorial.md#folio) · literary editorial        | A narrow spine ties each title to its content. A wider margin gives the serif room.                                          | Newsreader / Source Sans 3 | 28 · 32 · 38 · 44    | 175 ms         |
| [Raster](themes-editorial.md#raster) · Swiss typography        | Align the square outlines of a card, its controls and the selected interval. Weight and a single blue accent mark hierarchy. | Archivo                    | 24 · 28 · 32 · 40    | 80 ms, linear  |
| [Relay](themes-tactile.md#relay) · industrial instruments      | Dense mono labels, a mint readout and amber interval keys. The field bevel reverses the raised key's edge.                   | IBM Plex Mono              | 24 · 28 · 30 · 36    | 85 ms          |
| [Mochi](themes-tactile.md#mochi) · soft UI                     | Rounded letter ends echo nested corners. A short solid edge defines key travel and a diffuse layer separates the panel.      | Nunito                     | 28 · 34 · 40 · 46    | 190 ms         |

Numbers are CSS pixels at the default 16 px root, 4 px spacing and 100% control scale. Text and icon buttons use the same height steps. Changes to scale, spacing and the individual sizes remain available. Reduced motion removes the control transition. The two sets of screenshots and the linked studies explain how each decision translates to type, color, framing, spacing, shape, depth and motion.

## How Systheme shaped the work

The [design foundations study](https://github.com/Jbmanllr/systheme/blob/1278137f4bf1c59146c6a55f4e77803ef2a5ec7b/docs/research/design-foundations.md) explores nine choices. Its most useful test here is to borrow a palette and see which relationships remain legible. Try applying the same palette to Folio and Raster. Their margins, stroke positions, numerals and control heights should still identify each one. The local Systheme decisions 0003 and 0006 narrow this exercise to seven axes on fixed markup and interpret framing by component family. For example, a Folio card gets a spine, a field gets a simple outline, and a menu uses a floating shadow.

The [composition study](https://github.com/Jbmanllr/systheme/blob/cd5b6dd6a6adfa23e5f6c8ea69fd3f5e9ef8f8f5/docs/research/composing-themes.md) asks what a saved variation continues to follow. The six presets have independent authored values. They share the unclaimed Nova defaults and the control scale formulas. Internal references stay live until a user sets a local value. A color plan records the authored reference separately from user edits. A reset returns to the selected preset without creating user overrides. Palette changes keep a separate plan, and switching back restores the original plan. Cross-theme inheritance and layout rearrangement are outside this prototype.

A stable identity can adapt to its container. The [Whitney identity](https://whitney.org/about/new-identity) uses an adaptable line, and the [MIT Media Lab identity](https://www.pentagram.com/work/mit-media-lab) varies a family of marks on a shared grid. Here, the repeated element is a treatment of edges, alignment or letterforms at different scales. Each design keeps one or two dominant signals. More detail is reserved for the gallery cover.

## What the first pass missed

- **Typesetting.** [USWDS](https://designsystem.digital.gov/design-tokens/typesetting/overview/) treats perceived size as dependent on the face. [Carbon](https://www.carbondesignsystem.com/building-blocks/foundations/typography/overview) separates compact task text from expressive typography. We tested the actual loaded fonts on the same strings. Velocity reserves condensed letters for headings. Folio pairs a serif title with a sans control. The color samples now use the same action font as the workspace.
- **Surface polarity.** [Carbon's layer examples](https://www.carbondesignsystem.com/building-blocks/foundations/color/overview) illustrate how elevation changes neighboring fills across modes. In the first render, Folio's light sidebar pulled its selected fill from the page and Raster's field edges nearly disappeared over black. Local reference colors now anchor selected fills. An inverted panel borrows neutral roles from its theme's other mode. The normal palette stays in control of brand actions unless the panel has its own action.
- **Selection and hover.** In Relay and Mochi, reversing every secondary button made the active interval clear but masked the local control color. With Relay dark, Options showed #ffdfa0 over a #4b391e control token. Only a secondary button with aria-pressed set to true now borrows the reversed pair. An ordinary Options button renders #4b391e and uses the matching surface hover. Explicit utilities retain priority.

## Delivery and limits

Use [the consumer instructions](../package/README.md#collection) and [font imports](../src/fonts.css) with the matching CSS file in package/themes. The editor loads fonts locally. The consumer provides its own font assets. Use the editable project export to preserve color dependencies. A plain CSS export contains the resolved surface variables. The six designs use the same preview components. The selector artwork and the Overview chart, figure and region-gap hooks are specific to the lab.

Clearing the card shadow removes Velocity's top rule or Folio's spine, since each is painted by a zero-blur layer. Disabled controls, custom foregrounds, arbitrary backdrop choices and user overrides can fall below accessible contrast. The design review covers the default pairs and specific interactions. A full accessibility audit would also need to cover other states and user combinations.

For a secondary button that acts as a persistent selection, the generated adapter accepts `--tm-button-secondary-pressed-fill`, `--tm-button-secondary-pressed-foreground` and `--tm-button-secondary-pressed-hover`. These apply while `aria-pressed="true"`. The six themes require no changes to the demo calls. The generated button copy changed in the prototype. All 58 stock sources, all 70 files under src/demos and the production repository's diff and status were unchanged.

## Verification

- [Color checks](chroma.log) cover 840 comparisons across six themes, two modes, seven surfaces and ten pairs. Targets follow [4.5 to 1 for normal text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [3 to 1 for control boundaries and focus](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). The tests also check the source colors, scoped dependencies and all 15 presets' exported color values.
- [Chromium](verified-chromium.log), [WebKit](verified-webkit.log) and [Firefox](verified-firefox.log) exercised the six new gallery entries, both modes, loaded fonts, selected ranges, draft input, hover bounds, dialogs, reduced motion, Colors samples and narrow layouts at 320, 390 and 768 px. Chromium used the installed Chrome channel. Firefox used the locally matched Playwright driver.
- [Screen checks](screens.log) covered the six existing example screens and Primitives at desktop width in Chromium. The check measures document overflow, with additional visual review of Cards, Application, Primitives and Overview. The six new directions have no external pixel reference. The existing Linear comparison uses the recorded CSS sample.
- The [gallery journey](../tools/flagships.mjs), [color tests](../tools/chroma-test.mjs), [scale tests](../tools/scale.mjs) and [CSS round trip](../tools/regressions.mjs) are included. The latter two cover all 15 presets in Chromium and WebKit. The [historical matrix](../tools/matrix.mjs) retains its nine original references.

The local checks also covered TypeScript, the package sync, the build, the installed tarball, CLI protections, shadcn guardrails, formatting and archived source integrity. Unaffected size, menu, padding, inspector, utility, layer and historical matrix checks were reused after the pressed-state fix. The production suite and deployment are outside the prototype scope. No prototype code or verification work remains open.
