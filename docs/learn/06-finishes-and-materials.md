# Finishes and materials

Color tokens and spacing define layout and contrast. Borders, frames, textures, glass translucency, and segmented tracks layer decorative styling on top. **Core** applies these layers in CSS without modifying component JSX.

## Finishes and frames

Adding inset frames, beveled corners, or colored edge rules in JSX forces modifying every `Card` and `Dialog` component and changes box-model dimensions.

**Finishes and frames** are optional CSS decorations painted by [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss) on `::before` and `::after` pseudo-elements of cards and dialogs without changing layout size or consuming shadow layers:

- **Edge rules and title rules:** `--tm-card-rule` and `--tm-dialog-rule` paint accent borders along panel edges. `--tm-title-rule-height` and `--tm-title-rule-image` draw trailing rules beside plain card and dialog titles.
- **Inset frames:** [`--tm-finish-frame`](../reference/tokens.md#--tm-finish-frame) (`block` or `none`, with per-component `--tm-card-frame` and `--tm-dialog-frame`) enables an inset border inside cards and dialogs.
- **Frame geometry:** [`--tm-frame-shape`](../reference/tokens.md#--tm-frame-shape) selects `auto`, `square`, `rounded`, or `cut`. When [`--tm-frame-shape`](../reference/tokens.md#--tm-frame-shape) is `cut`, [`--tm-finish-cut`](../reference/tokens.md#--tm-finish-cut) sets the chamfer length, as used in [`@themattic/core/themes/ecrin.css`](../reference/presets.md#thematticcorethemesecrincss).

```css
:root {
  --tm-finish-frame: block;
  --tm-frame-shape: cut;
  --tm-finish-cut: 13px;
  --tm-finish-color: var(--chart-2);
  --tm-card-rule: 0 0 0 3px;
}
```

## Segmented controls

Horizontal `ButtonGroup`, single-choice `ToggleGroup`, and `TabsList` all present exclusive choices, yet each component has separate radii, gaps, track fills, and active-item tokens. Restyling them separately causes segmented tracks on the same screen to diverge.

**Segmented controls** unify track styling and active fills across `ButtonGroup`, `ToggleGroup`, and `TabsList` through [`data-tm-segmented`](../reference/html-hooks.md#data-tm-segmented):

- Set [`data-tm-segmented`](../reference/html-hooks.md#data-tm-segmented) to `"true"` on a `ButtonGroup`, `ToggleGroup`, or `TabsList` to apply the shared segmented track.
- A `ButtonGroup` whose children carry `aria-pressed` opts in implicitly. Set [`data-tm-segmented`](../reference/html-hooks.md#data-tm-segmented) to `"false"` to opt out.
- Configure the track with [`--tm-segment-fill`](../reference/tokens.md#--tm-segment-fill), `--tm-segment-gap`, `--tm-segment-padding`, `--tm-segment-radius`, `--tm-segment-shadow`, and `--tm-segment-cut`.
- Style the selected option with [`--tm-segment-active-fill`](../reference/tokens.md#--tm-segment-active-fill) and `--tm-segment-active-foreground`, or specialize per component with `--tm-segment-button-active-fill`, `--tm-segment-toggle-active-fill`, and `--tm-segment-tab-active-fill`.

```tsx
// fold-start
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function PeriodPicker() {
  const [period, setPeriod] = useState<"7d" | "30d">("7d")
  return (
    <div className="flex flex-col gap-3">
      {/* fold-end */}
      <ButtonGroup aria-label="Range" data-tm-segmented="true">
        <Button
          size="sm"
          aria-pressed={period === "7d"}
          variant={period === "7d" ? "secondary" : "outline"}
          onClick={() => setPeriod("7d")}
        >
          7 days
        </Button>
        <Button
          size="sm"
          aria-pressed={period === "30d"}
          variant={period === "30d" ? "secondary" : "outline"}
          onClick={() => setPeriod("30d")}
        >
          30 days
        </Button>
      </ButtonGroup>

      <Tabs
        value={period}
        onValueChange={(next) => {
          if (next === "7d" || next === "30d") setPeriod(next)
        }}
      >
        <TabsList aria-label="Range tabs" data-tm-segmented="true">
          <TabsTrigger value="7d">7 days</TabsTrigger>
          <TabsTrigger value="30d">30 days</TabsTrigger>
        </TabsList>
      </Tabs>
      {/* fold-start */}
    </div>
  )
}
// fold-end
```

```css
:root {
  --tm-segment-fill: var(--card);
  --tm-segment-padding: 0.25rem;
  --tm-segment-gap: 0.125rem;
  --tm-segment-radius: var(--radius);
  --tm-segment-active-fill: var(--primary);
  --tm-segment-active-foreground: var(--primary-foreground);
}
```

## Materials and glass

Setting gradient overlays and frosted `backdrop-filter` rules component by component duplicates declarations across every panel, button, input, and menu, and leaves no fallback for accessibility settings.

**Materials and glass** organize background textures and translucent filters into cascading CSS layers in [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss).

Material `background-image` tokens inherit across three tiers:

1. Global: [`--tm-material-image`](../reference/tokens.md#--tm-material-image)
2. Family: [`--tm-surface-image`](../reference/tokens.md#--tm-surface-image) and the control-family tokens listed under [`--tm-material-image`](../reference/tokens.md#--tm-material-image)
3. Per-component: tokens such as `--tm-card-image` or `--tm-button-outline-hover-image`

Set a narrower token to `none` to block inheritance, or `initial` to restore the parent tier.

Frosted glass pairs a backdrop filter with an opacity percentage inside `@supports (backdrop-filter: blur(1px))` across three scopes:

- **Panels (cards and dialogs):** [`--tm-surface-filter`](../reference/tokens.md#--tm-surface-filter) and [`--tm-surface-opacity`](../reference/tokens.md#--tm-surface-opacity)
- **Menus and [segmented controls](#segmented-controls):** [`--tm-finish-filter`](../reference/tokens.md#--tm-finish-filter) and [`--tm-finish-opacity`](../reference/tokens.md#--tm-finish-opacity)
- **Controls (secondary buttons, outline buttons, fields, selects):** [`--tm-control-filter`](../reference/tokens.md#--tm-control-filter) and [`--tm-control-opacity`](../reference/tokens.md#--tm-control-opacity)

Each opacity mixes the nearest **Surface** color with `transparent` in sRGB. When no opacity token is set, the original opaque **Surface** color renders unchanged. Per-component tokens (such as `--tm-menu-filter` and `--tm-menu-opacity` in [`@themattic/core/themes/glass.css`](../reference/presets.md#thematticcorethemesglasscss)) override their scope tokens.

```css
:root {
  --tm-material-image: none;
  --tm-surface-image: linear-gradient(
    140deg,
    rgb(255 255 255 / 70%),
    transparent 65%
  );
  --tm-surface-filter: blur(20px) saturate(140%);
  --tm-surface-opacity: 68%;
  --tm-finish-filter: blur(16px) saturate(125%);
  --tm-finish-opacity: 82%;
  --tm-control-filter: blur(10px) saturate(120%);
  --tm-control-opacity: 76%;
}
```

<details>
<summary>Reduced transparency, high contrast, and forced colors</summary>

[`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss) disables glass translucency and decorative background layers automatically under system accessibility preferences:

- Under `@media (prefers-reduced-transparency: reduce)`, `(prefers-contrast: more)`, or `(forced-colors: active)`, **Core** sets `backdrop-filter: none`, resets frost opacity variables to `initial` so panels and controls fall back to opaque **Surface** colors, and clears `body` `background-image`.
- Under `@media (forced-colors: active)`, **Core** also clears decorative `background-image` gradients on panels and controls, sets menu backgrounds to the system `Canvas` color, and hides decorative frame, title-rule, action-backing, and segment-cut pseudo-elements.
- Under `@media (prefers-reduced-motion: reduce)`, **Core** sets control transition durations to `0ms`.

</details>

## Next

- Continue to [Studio workflows](07-studio-workflows.md) to manage active edits, import existing CSS, and save portable snapshots in **Studio**.
