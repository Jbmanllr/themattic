# Surfaces and colors

A flat global color set assumes every control sits on the same background tone. **Themattic** scopes colors to named container layers so controls keep contrast across pages, cards, dialogs, menus, sidebars, selections, and tooltips.

## Surface

Standard shadcn/ui exposes one global set of foreground, control, hover, border, and field variables (`--foreground`, `--secondary`, `--border`, `--input`). When a button or text input moves from a light page into a dark sidebar (as in [`@themattic/core/themes/folio.css`](../reference/presets.md#thematticcorethemesfoliocss)) or onto an elevated card, those global variables no longer match the background behind them and contrast breaks.

A **Surface** is a named visual container layer within a **Theme** that provides its own background tone and contextually derived foreground, control, hover, border, field, and focus colors. **Core** defines seven built-in **Surfaces** (`page`, `dialog`, `menu`, `card`, `sidebar`, `selected`, and `tooltip`) plus an eighth opt-in `"custom"` **Surface** for custom containers.

**Synced adapters** attach the seven built-in **Surfaces** automatically through their shadcn/ui `data-slot` attributes (such as `card`, `dialog-content`, `sidebar`, `tooltip-content`, and selected `table-row`). Portaled popups start a clean **Surface** context at their own `data-slot` while inheriting root **Theme** variables. Any container element can also opt into a **Surface** explicitly with [`data-tm-surface`](../reference/html-hooks.md#data-tm-surface).

In CSS custom properties, a **Surface** uses the `zone` prefix ([`--tm-zone-*`](../reference/tokens.md#--tm-zone-)) to keep container color tokens separate from panel styling tokens. [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss) and all 14 curated collection **Presets** declare [`--tm-zone-*`](../reference/tokens.md#--tm-zone-) tokens. The other eight measured shadcn/ui **Presets** (such as [`@themattic/core/themes/nova.css`](../reference/presets.md#thematticcorethemesnovacss)) leave controls on standard shadcn/ui variables.

```tsx
// fold-start
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function ContextualContainers() {
  return (
    <div className="grid gap-4">
      {/* fold-end */}
      <aside data-tm-surface="sidebar" className="rounded-lg p-4">
        <Input placeholder="Filter navigation" />
        <Button variant="outline" size="sm" className="mt-2">
          New folder
        </Button>
      </aside>
      <section
        data-tm-surface="custom"
        className="brand-callout rounded-lg p-4"
      >
        <Button size="sm">Upgrade</Button>
      </section>
      {/* fold-start */}
    </div>
  )
}
// fold-end
```

```css
.brand-callout {
  --tm-zone-custom-surface: oklch(0.24 0.04 265);
  --tm-zone-custom-text: oklch(0.98 0.005 265);
  --tm-zone-custom-control: oklch(0.32 0.05 265);
  --tm-zone-custom-ink: oklch(0.96 0.005 265);
  --tm-zone-custom-border: oklch(0.42 0.05 265);
}
```

## Role

Changing a container's background color alone is not enough. Moving onto a darker or tinted **Surface** changes the required values for body text, muted labels, control fills, hover states, borders, form fields, and focus rings.

A **Role** is one of 15 named semantic color slots computed for every **Surface** (such as `surface`, `text`, `control`, `hover`, `border`, `primary`, `field`, and `ring`). See [`--tm-zone-*`](../reference/tokens.md#--tm-zone-) for all 15 computed slots and CSS-only overrides.

Controls read each **Role** from their nearest ancestor **Surface** via [`--tm-zone-*`](../reference/tokens.md#--tm-zone-) tokens (`--tm-zone-<surface>-<role>`). Whenever a **Role** token is unset, controls fall back to standard shadcn/ui variables.

```css
:root {
  --tm-zone-card-surface: oklch(0.99 0.003 260);
  --tm-zone-card-text: oklch(0.15 0.008 260);
  --tm-zone-card-control: oklch(0.95 0.006 260);
  --tm-zone-card-hover: oklch(0.91 0.008 260);
  --tm-zone-card-border: oklch(0.87 0.008 260);
}
```

## Surface plan

Hand-maintaining 7 **Surfaces** × 15 **Roles** = 105 colors for light mode and another 105 colors for dark mode makes brand or contrast adjustments slow and error-prone.

A **Surface plan** is a per-mode set of base color, accent color, contrast gain (`50` to `150`, default `100`), six relative **Surface** offsets (`dialog`, `menu`, `card`, `sidebar`, `selected`, and `tooltip` relative to the `page` base), and optional per-**Role** override rules (`fixed`, `relative`, or `token` alias). **Studio** evaluates each **Surface plan** in CIE LCH across all seven **Surfaces** to compile all 105 **Role** colors per mode. It rejects cyclic **Role** dependencies before saving.

When a **Surface** is inverted relative to the page (for example, a dark sidebar or tooltip inside a light **Theme**), neutral **Roles** adapt to the local **Surface** lightness automatically.

```css
:root {
  --background: lch(94.61498% 5.973491 86.713027);
  --sidebar: lch(17.824292% 20.823318 338.810614);
  --tm-zone-page-surface: lch(94.61498% 5.973491 86.713027);
  --tm-zone-page-text: lch(6.390292% 9.094162 332.96935);
  --tm-zone-sidebar-surface: lch(17.824292% 20.823318 338.810614);
  --tm-zone-sidebar-text: lch(97.57851% 7.821618 82.429806);
}
```

## Palette

Testing a new brand color set on an existing **Preset** without losing its typography, radii, border widths, or spacing requires separating color tokens from geometry tokens.

A **Palette** is a standalone light-and-dark color set that **Studio** layers onto any **Preset** to swap its colors while preserving its typography, spacing, and radii. Applying a **Palette** clears the **Preset**'s literal color overrides and previous [`--tm-zone-*`](../reference/tokens.md#--tm-zone-) tokens before applying the **Palette**'s colors in both modes. **Studio** ships 45 built-in **Palettes** (such as `Default`, `Neutral`, `Amber Minimal`, and `Amethyst Haze`).

```css
:root {
  --background: oklch(0.99 0.005 90);
  --foreground: oklch(0.18 0.015 80);
  --primary: oklch(0.58 0.16 65);
  --primary-foreground: oklch(0.99 0.005 90);
}

.dark {
  --background: oklch(0.15 0.012 75);
  --foreground: oklch(0.96 0.008 85);
  --primary: oklch(0.75 0.15 70);
  --primary-foreground: oklch(0.15 0.012 75);
}
```

## Generated mode

Editing individual CSS color variables across seven **Surfaces** provides no automatic link between a container background and its dependent hover, border, or ink slots.

**Generated mode** is the **Studio** color-editing mode that derives every **Surface** and **Role** from per-mode **Surface plans**. In **Generated mode**, **Studio** compiles both modes into [`--tm-zone-*`](../reference/tokens.md#--tm-zone-) and standard shadcn/ui tokens. It audits WCAG contrast across all seven **Surfaces** and allows per-mode direct CSS overrides on top. It also exports 105-token W3C DTCG files (`Light.tokens.json` and `Dark.tokens.json`) for Figma Variables (excluding direct CSS overrides).

```json
{
  "page": {
    "surface": {
      "$type": "color",
      "$value": {
        "colorSpace": "srgb",
        "components": [0.9765, 0.9765, 0.9804],
        "alpha": 1,
        "hex": "#f9f9fa"
      }
    },
    "text": {
      "$type": "color",
      "$value": {
        "colorSpace": "srgb",
        "components": [0.098, 0.098, 0.102],
        "alpha": 1,
        "hex": "#19191a"
      }
    }
  }
}
```

## Tokens mode

Some teams maintain a fixed 32-token shadcn/ui variable sheet directly, or import an existing CSS file whose exact color values must remain unchanged.

**Tokens mode** is the **Studio** color-editing mode that edits raw CSS color tokens directly without evaluating a **Surface plan**. Switching between **Generated mode** and **Tokens mode** keeps your direct token edits and **Surface plan** settings independent so toggling modes never discards work. CSS **Theme** exports work in both modes. Figma DTCG export requires the seven-**Surface** matrix from **Generated mode**.

```css
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --border: oklch(0.922 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --border: oklch(0.275 0 0);
}
```

<details>
<summary>Painted sRGB clamping vs exported OKLCH gamut mapping</summary>

**Surface plans** compute colors in CIE LCH. **Studio**'s default CSS export format is `oklch`, which preserves wide-gamut colors without gamut reduction.

When an sRGB display paints a wide-gamut CSS color, or when **Studio** renders live sRGB previews, RGB channels outside `[0, 1]` are clamped per channel. Channel clamping matches what browsers paint on sRGB screens, though clipping an out-of-gamut channel shifts perceived hue.

When **Studio** exports sRGB-bounded formats (`hex`, `hsl`, `rgb` CSS exports, or Figma DTCG `Light.tokens.json` and `Dark.tokens.json`), it checks whether each color lies outside the sRGB gamut and applies OKLCH chroma-reduction gamut mapping instead of channel clamping. Chroma reduction pulls the color into sRGB while preserving lightness and hue. **Studio** reports the count of gamut-mapped tokens in the export dialog. DTCG contrast audits evaluate the exact gamut-mapped sRGB colors written to the file.

</details>

## Next

- Continue to [Finishes and materials](06-finishes-and-materials.md) to layer inset frames, textures, translucent glass, and segmented controls onto **Surfaces**.
- For hands-on custom container examples, see [Customize card spacing and Surfaces](../guides/customize-card-spacing-and-surfaces.md).
