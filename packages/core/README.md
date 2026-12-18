# @themattic/core · local preview

For the pinned shadcn Base Nova TSX with cn, Tailwind 4 and TypeScript. Keep the stock files in stock/ with their original @/components/ui imports. Run pnpm exec themattic sync --from stock --out src/components/ui before compiling. This directory must be dedicated to generated files. Use --check for drift. After reviewing the diff use --replace for previously generated files only. Remove obsolete outputs separately. Unknown files are copied as-is, a changed recognized class list stops the batch.

Keep the existing Tailwind, tw-animate-css and shadcn/tailwind.css imports. Then import "@themattic/core" and either "@themattic/core/themes/linear.css" or your exported theme.css. Ensure Tailwind scans the output directory. Set .dark on html for dark mode. Fonts are supplied by the app. No runtime or editor dependency. The eight shadcn presets capture selected measurements, not every upstream style difference.

## Sizing

Set theme variables on the document root. `--tm-scale` is a root font percentage, default 100%. The standard Tailwind `--spacing` works alone. Optional `--tm-spacing-x` and `--tm-spacing-y` split the grid. Numeric margin utilities use those axes. Padding uses `--tm-padding-x` and `--tm-padding-y`. Gap and space use `--tm-gap-x` and `--tm-gap-y`. Missing values inherit the corresponding axis, then the native step. Arbitrary lengths retain their own units.

`--tm-control-scale` is a multiplier, default 1. It multiplies the Y step used by control height formulas. Family size tokens like `--tm-control-height-sm` can replace those formulas. A component token like `--tm-button-height-sm` takes precedence for that size. Ordinary local height utilities still work. Global formulas resolve where declared, so set a component token for subtree overrides. Import the generated theme after the core stylesheet and use .dark on html.

## Linear

Linear uses the native 3.5px spacing unit at 100%. The default control, input and select derive 28, 32 and 30px from their base-height tokens. An explicit --tm-control-height unifies them. Component heights and local classes still have priority. --tm-control-ring-width and --tm-control-outline-width let controls use a solid offset outline while preserving the component shadow. --tm-button-focus-offset, --tm-select-focus-offset and --tm-input-focus-offset control the geometry. The compact switch uses its own edge thickness. See the accompanying Linear audit for sampled states and limitations.

## Contextual colors

Import the exported theme after core. The optional `--tm-zone-{surface}-{role}` values are CSS colors. The compiled classes use the nearest page, card, dialog, menu, sidebar, selected table row or tooltip. Portal contents start their own context at the shadcn slot. Set the theme on the document root so the portal sees the same palette. A custom wrapper can opt in with `data-tm-surface="selected"` or another surface name. For a custom palette use `data-tm-surface="custom"` with `--tm-zone-custom-*` on the wrapper.

A secondary button uses `--tm-button-secondary-fill`, then `--tm-action-secondary-fill`, then the context's `control` color and finally `--secondary`. Its hover follows an independent chain ending in the original shadcn hover. A local `bg-*` or `hover:bg-*` class replaces only the matching utility through cn. Set zone variables at the surface boundary or above it. For isolated controls use a component token or a local utility.

## Collection

Each file includes light mode, dark mode and all seven surface palettes. Use one theme import, e.g. `@import "@themattic/core/themes/folio.css";`. Load the corresponding fonts in the consumer before the theme. The lab's src/fonts.css contains the exact Fontsource imports.

| CSS name   | Body                    | Display                    |
| ---------- | ----------------------- | -------------------------- |
| clay       | Nunito Variable         | Same                       |
| relief     | Nunito Variable         | Same                       |
| studio     | Archivo Variable        | Same                       |
| glass      | Source Sans 3 Variable  | Newsreader Variable        |
| liquid     | system-ui               | Same                       |
| blockprint | Space Grotesk Variable  | Same                       |
| velocity   | Barlow (400–700)        | Barlow Condensed (600–800) |
| folio      | Source Sans 3 Variable  | Newsreader Variable        |
| raster     | Archivo Variable        | Same                       |
| relay      | IBM Plex Mono (400–700) | Same                       |
| mochi      | Nunito Variable         | Same                       |
| ecrin      | Source Sans 3 Variable  | Josefin Sans (400–700)     |
| prisme     | Inter Variable          | Same                       |
| bitmap     | Source Sans 3 Variable  | Jersey 10 (400)            |

Heading tokens target headings and titled slots. The region gap, chart radius and large figure size are hooks for the Overview example. Additional chart and figure hooks are shown in src/overview.css. A consumer's explicit font, size or transition utilities still take priority.

## Finishes

Import core and one theme, or export the lab's CSS. Use the same stock shadcn components and sync command. Each effect is independent of the theme name.

- Enable an inset frame with `--tm-finish-frame: block`. `--tm-card-frame` and `--tm-dialog-frame` accept `block`, `none` or `initial` to follow the shared setting. The default is off.
- Set `--tm-frame-shape` to `auto` (default), `square`, `rounded` or `cut`. Auto subtracts `--tm-finish-inset` (6px by default) from the card or dialog radius token, clamped at zero. Rounded uses `--tm-frame-radius`. Cut uses `--tm-finish-cut`. An existing CSS export declaring only a cut length still opts into cut corners. An explicit shape always takes precedence.
- Choose a `--tm-frame-style` of `solid`, `dashed`, `dotted` or `double`. Set `--tm-finish-width`, `--tm-frame-color` and `--tm-frame-opacity` independently. A gradient on `--tm-frame-image` paints a continuous stroke. Set the image to `none` to recover the stored style. Shape and gradient controls use CSS style queries. Browsers without them keep the automatic frame. Non-solid cut strokes require native `corner-shape` for bevels.
- `--tm-card-rule` and `--tm-dialog-rule` take CSS border widths in top, right, bottom, left order. `--tm-finish-color` colors these edges and supplies the fallback frame color. These layers preserve the geometry and shadow stack.
- `--tm-title-rule-height` enables a solid title line. Use `--tm-title-rule-image` for stripes or other gradients. `--tm-page-image` and `--tm-page-period` control the background pattern. A card action with a group of pressed choices uses `--tm-action-image`, `--tm-action-height` and `--tm-action-mask-image`. Its default height is 100% with no fade.
- `--tm-finish-filter` and `--tm-finish-opacity` control backdrop blur and tint opacity on menus and groups of buttons with aria-pressed. An explicit menu fill wins. Set the filter to `none` and opacity to `100%` for a solid tint. Reduced transparency and unsupported backdrop filters select the solid fallback. Use `--tm-segment-{fill,gap,padding,radius,shadow,cut}` to style grouped choices without changing ordinary joined buttons.

## Materials

Each material is a CSS `background-image` value. The first layer is on top. The editor and the package use the same ordered fallbacks. A setting on the element overrides its family. The family falls back to `--tm-material-image`. Set `none` to block inheritance and `initial` to restore the fallback even when the preset sets a value. Local utilities still win.

| Family                 | Per-component values                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `--tm-surface-image`   | `--tm-card-image`, `--tm-dialog-image`, `--tm-menu-image`                                                                               |
| `--tm-primary-image`   | `--tm-button-primary-hover-image`, `--tm-button-primary-pressed-image`                                                                  |
| `--tm-secondary-image` | `--tm-button-secondary-image`, `--tm-button-outline-image`, each with optional `-hover-image` and `-pressed-image` in place of `-image` |
| `--tm-field-image`     | `--tm-input-image`, `--tm-textarea-image`, `--tm-input-group-image`, `--tm-select-image`, `--tm-native-select-image`                    |
| `--tm-selected-image`  | `--tm-selected-button-image`, `--tm-selected-toggle-image`, `--tm-selected-tab-image`                                                   |
| `--tm-thumb-image`     | `--tm-switch-thumb-image`, `--tm-slider-thumb-image`                                                                                    |
| `--tm-range-image`     | `--tm-progress-image`, `--tm-slider-range-image`                                                                                        |
| `--tm-switch-image`    | Switch track                                                                                                                            |

Hover and pressed each fall back directly to rest. A persistent selection uses the selected family. The input group paints its container once. The viewport backdrop (`--tm-canvas-image`), repeating texture (`--tm-page-image`), card illustration (`--tm-action-image`) and example chart (`--tm-chart-image`) remain independent. These are CSS images. No canvas element or drawing library is needed.

```css
:root {
  --tm-surface-image: linear-gradient(155deg, #fff4, transparent 45%);
  --tm-card-image: radial-gradient(ellipse at 20% 0%, #98f5, transparent 60%);
  --tm-card-filter: blur(var(--tm-card-blur, 12px)) saturate(135%);
  --tm-card-opacity: 71%;
  --tm-button-outline-hover-image: linear-gradient(180deg, #fff2, transparent);
}
.dark {
  --tm-card-image: initial;
  --tm-button-outline-hover-image: none;
}
```

Panel and control tint percentages use `--tm-surface-opacity` and `--tm-control-opacity`. Each can use its own `--tm-surface-filter` or `--tm-control-filter` with a blur length in `--tm-surface-blur` or `--tm-control-blur`. Card, dialog, menu, secondary and outline buttons and the five field types also accept the same three suffixes on their component name. Menus inherit the `--tm-finish-*` backdrop shared with segmented choices. A blur length takes effect when the filter references it. An opaque tint can hide the filter. Reduced transparency, increased contrast and unsupported filters fall back to the underlying fills.

Set `--tm-pressed-shadow` for physical button presses, `--tm-switch-on-fill` and `--tm-switch-off-fill` for the two tracks, and `--tm-thumb-fill` for the moving switch. Use `--tm-tab-line-foreground` to keep text readable on a transparent active line tab when a filled tab uses inverted text. The liquid finish approximates a lens with gradients, blur and highlights.

## Segmented controls

Set `data-tm-segmented={true}` on a horizontal `ButtonGroup`, a single-choice `ToggleGroup` with default variant and spacing, or a default `TabsList`. Use size `sm` for the buttons and toggle group to match the compact tabs. The marker stays the same across themes. Keep the original selection semantics. The ButtonGroup example uses `aria-pressed` with secondary and outline variants. ToggleGroup uses its selected value. Tabs uses tabs and associated panels.

A ButtonGroup with pressed choices still picks up the group's background and finish automatically. An explicit `false` disables the shared finish for that group. Unmarked toggles and tabs retain their existing recipes. The demo switch only affects the three comparison cards.

Set `--tm-segment-active-fill` and `--tm-segment-active-foreground` on the theme or a local scope. For one branch use `--tm-segment-button-active-fill`, `--tm-segment-toggle-active-fill` or `--tm-segment-tab-active-fill`, with the same names ending in `foreground` for text. The branch value wins. Reset it to restore the shared selection. The selected hover uses `--tm-segment-active-hover` or a mix of the resolved background and text. The CSS exported by the lab includes the changes. The consumer needs the updated core CSS and synced adapters.
