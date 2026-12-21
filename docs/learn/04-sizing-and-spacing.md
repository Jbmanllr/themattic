# Sizing and spacing

Base Nova **Stock components** bind heights, padding, and card gaps to fixed Tailwind utility classes and a single `--spacing` step. **Core** separates horizontal and vertical spacing axes, global scale, control heights, and per-card spacing so a **Theme** can tune density without breaking layout proportions.

## Axis spacing

Tailwind CSS v4 derives every `p-*`, `m-*`, `gap-*`, and `space-*` utility from a single `--spacing` variable. Tightening vertical density in a form or table shrinks horizontal padding by the same factor, cramping buttons and side-by-side controls.

**Axis spacing** splits Tailwind's spacing step into horizontal and vertical tokens through `@utility` rules in [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss):

- [`--tm-spacing-x`](../reference/tokens.md#--tm-spacing-x) and [`--tm-spacing-y`](../reference/tokens.md#--tm-spacing-y) divide margins, padding, and gaps along the inline and block axes.
- [`--tm-padding-x`](../reference/tokens.md#--tm-padding-x) and [`--tm-padding-y`](../reference/tokens.md#--tm-padding-y) override Tailwind padding utilities without changing margins or gaps.
- [`--tm-gap-x`](../reference/tokens.md#--tm-gap-x) and [`--tm-gap-y`](../reference/tokens.md#--tm-gap-y) override `gap-*` and `space-*` utilities without changing padding or margins.

Each narrower token falls back to its axis token. Each axis token falls back to `--spacing`.

```css
:root {
  --spacing: 0.25rem;
  --tm-spacing-x: 0.25rem;
  --tm-spacing-y: 0.21875rem;
  --tm-padding-x: 0.28125rem;
  --tm-padding-y: 0.21875rem;
  --tm-gap-x: 0.25rem;
  --tm-gap-y: 0.21875rem;
}
```

## Control scale

A compact application tool and a spacious marketing page need different control heights. In unmodified Base Nova **Stock components**, buttons, inputs, selects, and tabs hard-code `h-6`, `h-7`, `h-8`, and `h-9`. Changing `--spacing` scales every page margin and gap at the same rate. Overriding each component height separately causes buttons and inputs on the same row to misalign.

**Control scale** decouples interactive control heights from general spacing. **Core** multiplies [`--tm-spacing-y`](../reference/tokens.md#--tm-spacing-y) (falling back to `--spacing`) by [`--tm-control-scale`](../reference/tokens.md#--tm-control-scale) (default `1`) to compute one vertical control unit. It then derives four shared height tiers:

- `--tm-control-height-xs` (`6` units)
- `--tm-control-height-sm` (`7` units)
- [`--tm-control-base-height`](../reference/tokens.md#--tm-control-base-height) (`8` units)
- `--tm-control-height-lg` (`9` units)

Separately, [`--tm-scale`](../reference/tokens.md#--tm-scale) sets the root `html` font-size percentage (default `100%`) to scale all `rem`-based typography and layout together. Component tokens (such as `--tm-button-height-sm`) override shared control tiers. Local `className` utilities still win through `cn`.

```css
:root {
  --tm-scale: 95%;
  --tm-control-scale: 0.9;
  --tm-control-base-height: 2rem;
}
```

## Per-card spacing

Upstream Base Nova's `Card` **Stock component** derives block padding, inline padding, and section gaps from one custom property: `--card-spacing`. Because **Core** splits horizontal padding, vertical padding, and vertical gaps onto separate axes, setting `[--card-spacing:0px]` on a `Card` zeroes only its vertical padding while leaving horizontal padding and section gaps intact.

**Per-card spacing** defines three sibling custom properties on the card root:

- `--card-spacing` controls block padding (`py-(--card-spacing)`).
- [`--card-inline`](../reference/tokens.md#--card-inline) controls inline padding (`px-(--card-inline)`).
- [`--card-gap`](../reference/tokens.md#--card-gap) controls the vertical gap between card sections (`gap-(--card-gap)`).

[`--card-inline`](../reference/tokens.md#--card-inline) and [`--card-gap`](../reference/tokens.md#--card-gap) are the only public custom properties **Core** defines outside the `--tm-*` namespace. They stay unprefixed because callers override them per instance next to `--card-spacing`.

```tsx
// fold-start
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function FlushCard() {
  return (
    // fold-end
    <Card className="[--card-gap:0px] [--card-inline:0px] [--card-spacing:0px]">
      <CardHeader className="p-4">
        <CardTitle>Usage</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">Zero outer card inset.</CardContent>
    </Card>
    // fold-start
  )
}
// fold-end
```

To change card spacing across an entire **Theme**, set [`--tm-card-steps`](../reference/tokens.md#--tm-card-steps) (and `--tm-card-steps-sm`) to multiply the axis spacing steps. To override all three card axes with one fixed length instead, set [`--tm-card-space`](../reference/tokens.md#--tm-card-space) (and `--tm-card-space-sm`).

```css
:root {
  --tm-card-steps: 5;
  --tm-card-steps-sm: 3.5;
}

.compact-region {
  --tm-card-space: 0.75rem;
}
```

## Next

- Continue to [Surfaces and colors](05-surfaces-and-colors.md) to give every container layer its own contrast-safe color context.
- For practical per-card recipes, see [Customize card spacing and Surfaces](../guides/customize-card-spacing-and-surfaces.md).
