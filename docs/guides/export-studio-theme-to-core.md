# Export a Studio Draft to Core and Figma

Export an active [Studio](../learn/01-why-themattic.md#studio) [Draft](../learn/07-studio-workflows.md#draft) to `theme.css` for [Core](../learn/01-why-themattic.md#core), a lossless `themattic.json` [Project](../learn/07-studio-workflows.md#project), flat `shadcn.css`, and W3C DTCG files for Figma.

## What it assumes

- [Draft](../learn/07-studio-workflows.md#draft)
- [Project](../learn/07-studio-workflows.md#project)
- [Generated mode](../learn/05-surfaces-and-colors.md#generated-mode)
- [Tokens mode](../learn/05-surfaces-and-colors.md#tokens-mode)
- [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade)
- [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts)
- An active [Draft](../learn/07-studio-workflows.md#draft) open in [Studio](../learn/01-why-themattic.md#studio).

## Steps

### 1. Export `theme.css` for Core

1. Click **Export** in the [Studio](../learn/01-why-themattic.md#studio) top bar to open **Export & tools**.
2. Select the **CSS** tab and pick a **CSS color format** (`oklch`, `hex`, `hsl`, or `rgb`).
3. Click **Copy CSS** or download `theme.css` into your application (`src/theme.css`). The file contains both `:root` and `.dark` blocks and omits Studio-only overview tokens.
4. Open the **Install** tab and record the `@fontsource*` packages listed under **3. Active theme fonts**.

### 2. Wire `theme.css` into Core

Follow [Quick start: Studio to Core](../quick-starts/studio.md) to install [`@themattic/core`](../reference/package-exports.md#thematticcore), install the listed `@fontsource*` packages, and run [`themattic sync`](../reference/cli.md#themattic-sync) if your application is not wired to [Core](../learn/01-why-themattic.md#core) yet.

Place `src/theme.css` at the end of the [stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade), replacing any [Preset](../learn/03-themes-and-presets.md#preset) import:

```css
@import "@themattic/core";
@import "./theme.css";
```

### 3. Save a lossless Project file

1. Open **Export → Files**.
2. Under **Editable project**, download `themattic.json`.
3. Commit `themattic.json` beside `src/theme.css` to keep a lossless [Project](../learn/07-studio-workflows.md#project) snapshot of both modes, any [Palette](../learn/05-surfaces-and-colors.md#palette), [Surface plans](../learn/05-surfaces-and-colors.md#surface-plan), and overrides.
4. Click the **Import** button in the [Studio](../learn/01-why-themattic.md#studio) top bar and load `themattic.json` whenever you resume editing.

### 4. Export flattened `shadcn.css` without Core

1. Open **Export → Files → shadcn / tweakcn CSS**.
2. Select a **shadcn CSS color format** (`oklch`, `hex`, `hsl`, or `rgb`).
3. When the [Draft](../learn/07-studio-workflows.md#draft) uses [Generated mode](../learn/05-surfaces-and-colors.md#generated-mode), choose an **Export surface** (`Page`, `Dialog`, `Menu`, `Card`, `Sidebar`, `Selection`, or `Tooltip`) to flatten into `--background` and base variables.
4. Download `shadcn.css`. It outputs standard shadcn/ui variables for light and dark modes with zero `--tm-*` tokens.

### 5. Export Figma DTCG color files

1. Confirm your [Draft](../learn/07-studio-workflows.md#draft) is in [Generated mode](../learn/05-surfaces-and-colors.md#generated-mode) under **Foundations → Colors**. [Tokens mode](../learn/05-surfaces-and-colors.md#tokens-mode) does not generate DTCG files.
2. Open **Export → Files → Figma · DTCG colors**.
3. Download `Light.tokens.json` and `Dark.tokens.json`. Each file holds 105 sRGB tokens across all seven [Surfaces](../learn/05-surfaces-and-colors.md#surface) and 15 [Roles](../learn/05-surfaces-and-colors.md#role). Direct CSS overrides are excluded.
4. In Figma, open **Variables → Import variables** and import both files into one variable collection.

## Complete result

Consumer CSS entry loading exported `src/theme.css` (`src/index.css`):

```css
/* fold-start */
@import "@fontsource-variable/inter";
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
/* fold-end */
@import "@themattic/core";
@import "./theme.css";
```

Sync verification command after updating components:

```bash
pnpm exec themattic sync --from stock --out src/components/ui --check
```

Structure of one [Surface](../learn/05-surfaces-and-colors.md#surface) [Role](../learn/05-surfaces-and-colors.md#role) entry inside exported `Light.tokens.json`:

```json
{
  "page": {
    "surface": {
      "$type": "color",
      "$value": {
        "colorSpace": "srgb",
        "components": [0.979, 0.98, 0.986],
        "alpha": 1,
        "hex": "#fafafb"
      }
    }
  }
}
```
