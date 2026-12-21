# Tokens

Public CSS custom properties defined or read by [`@themattic/core`](./package-exports.md#thematticcore) and **Synced adapters**.

All **Core**-owned public tokens use the `--tm-*` namespace except [`--card-inline`](#--card-inline) and [`--card-gap`](#--card-gap), which sit beside upstream shadcn/ui's `--card-spacing`. Custom properties starting with `--_tm-*` are **Core** internals and are not part of the public contract.

## `--card-inline`

```css
.tm-card {
  --card-inline: 1rem;
}
```

Per-card horizontal padding length set on the `Card` root and read by `CardHeader`, `CardContent`, `CardFooter`, and the `CardAction` decorative backdrop.

Defaults on `Card` to `var(--tm-card-space, calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * var(--tm-card-steps, 4)))`, and on `<Card size="sm">` to `var(--tm-card-space-sm, calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * var(--tm-card-steps-sm, 3)))`.

Override per instance alongside `--card-spacing` and [`--card-gap`](#--card-gap) (for example, `[--card-inline:0px]`) when zeroing or tightening a single card. To change card spacing across a whole **Theme**, set [`--tm-card-space`](#--tm-card-space) or [`--tm-card-steps`](#--tm-card-steps).

Concept: [Per-card spacing](../learn/04-sizing-and-spacing.md#per-card-spacing).

## `--card-gap`

```css
.tm-card {
  --card-gap: 0.75rem;
}
```

Per-card vertical flex gap between direct sections inside `Card`.

Defaults on `Card` to `var(--tm-card-space, calc(var(--tm-gap-y, var(--tm-spacing-y, var(--spacing))) * var(--tm-card-steps, 4)))`, and on `<Card size="sm">` to `var(--tm-card-space-sm, calc(var(--tm-gap-y, var(--tm-spacing-y, var(--spacing))) * var(--tm-card-steps-sm, 3)))`.

Override per instance alongside `--card-spacing` and [`--card-inline`](#--card-inline) (for example, `[--card-gap:0px]`).

Concept: [Per-card spacing](../learn/04-sizing-and-spacing.md#per-card-spacing).

## `--tm-scale`

```css
:root {
  --tm-scale: 100%;
}
```

Root `html` `font-size` percentage applied inside `@layer base`.

- Default: `100%`
- Accepted values: CSS percentage (`80%`–`125%` in **Studio** validation).

Scales all `rem`-based typography, radii, and spacing across the document uniformly.

Concept: [Control scale](../learn/04-sizing-and-spacing.md#control-scale).

## `--tm-spacing-x`

```css
:root {
  --tm-spacing-x: 0.25rem;
}
```

Horizontal base spacing step used by Tailwind horizontal margin utilities (`mx-*`, `ml-*`, `mr-*`, `ms-*`, `me-*`, and their negative forms) and as the fallback for [`--tm-padding-x`](#--tm-padding-x) and [`--tm-gap-x`](#--tm-gap-x).

- Default: falls back to `--spacing`.
- Accepted values: CSS length (or `initial` to restore `--spacing`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-spacing-y`

```css
:root {
  --tm-spacing-y: 0.25rem;
}
```

Vertical base spacing step used by Tailwind vertical margin utilities (`my-*`, `mt-*`, `mb-*`, `mbs-*`, `mbe-*`, and their negative forms), control height formulas via [`--tm-control-scale`](#--tm-control-scale), and as the fallback for [`--tm-padding-y`](#--tm-padding-y) and [`--tm-gap-y`](#--tm-gap-y).

- Default: falls back to `--spacing`.
- Accepted values: CSS length (or `initial` to restore `--spacing`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-padding-x`

```css
:root {
  --tm-padding-x: 0.25rem;
}
```

Horizontal padding step used by Tailwind horizontal padding utilities (`p-*` inline axis, `px-*`, `pl-*`, `pr-*`, `ps-*`, `pe-*`), default `--tm-field-padding` and `--tm-action-padding` formulas, and [`--card-inline`](#--card-inline).

- Default: falls back to [`--tm-spacing-x`](#--tm-spacing-x), then `--spacing`.
- Accepted values: CSS length (or `initial` to inherit `--tm-spacing-x`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-padding-y`

```css
:root {
  --tm-padding-y: 0.25rem;
}
```

Vertical padding step used by Tailwind vertical padding utilities (`p-*` block axis, `py-*`, `pt-*`, `pb-*`, `pbs-*`, `pbe-*`), select vertical insets, and `Card`'s `--card-spacing`.

- Default: falls back to [`--tm-spacing-y`](#--tm-spacing-y), then `--spacing`.
- Accepted values: CSS length (or `initial` to inherit `--tm-spacing-y`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-gap-x`

```css
:root {
  --tm-gap-x: 0.25rem;
}
```

Horizontal gap step used by Tailwind horizontal gap and space utilities (`gap-*` column axis, `gap-x-*`, `space-x-*`, `-space-x-*`) and control internal horizontal gaps (such as `--tm-button-gap` and `--tm-input-gap`).

- Default: falls back to [`--tm-spacing-x`](#--tm-spacing-x), then `--spacing`.
- Accepted values: CSS length (or `initial` to inherit `--tm-spacing-x`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-gap-y`

```css
:root {
  --tm-gap-y: 0.25rem;
}
```

Vertical gap step used by Tailwind vertical gap and space utilities (`gap-*` row axis, `gap-y-*`, `space-y-*`, `-space-y-*`), `CardHeader` gap, and [`--card-gap`](#--card-gap).

- Default: falls back to [`--tm-spacing-y`](#--tm-spacing-y), then `--spacing`.
- Accepted values: CSS length (or `initial` to inherit `--tm-spacing-y`).

Concept: [Axis spacing](../learn/04-sizing-and-spacing.md#axis-spacing).

## `--tm-control-scale`

```css
:root {
  --tm-control-scale: 1;
}
```

Unitless multiplier applied to [`--tm-spacing-y`](#--tm-spacing-y) (or `--spacing`) to compute **Core**'s control unit (`--_tm-control-unit`).

- Default: `1`
- Accepted values: positive unitless number (`0.5`–`1.5` in **Studio** validation).

All four control height steps scale proportionally from `--_tm-control-unit`: `--tm-control-height-xs` (`× 6`), `--tm-control-height-sm` (`× 7`), [`--tm-control-base-height`](#--tm-control-base-height) (`× 8`), and `--tm-control-height-lg` (`× 9`).

Concept: [Control scale](../learn/04-sizing-and-spacing.md#control-scale).

## `--tm-control-base-height`

```css
:root {
  --tm-control-base-height: 2.25rem;
}
```

Default height for standard-size controls (`Button`, `Input`, `SelectTrigger`, `NativeSelect`, `Toggle`, and horizontal `TabsList`) when neither `--tm-control-height` nor a component-specific height token (such as `--tm-button-height`) is set.

- Default: `calc(var(--_tm-control-unit) * 8)` (equals `2rem` when `--spacing` is `0.25rem` and `--tm-control-scale` is `1`).
- Accepted values: CSS length.

Concept: [Control scale](../learn/04-sizing-and-spacing.md#control-scale).

## `--tm-card-space`

```css
:root {
  --tm-card-space: 1.5rem;
}
```

Theme-wide explicit length override for all three `Card` spacing axes (`--card-spacing`, [`--card-inline`](#--card-inline), and [`--card-gap`](#--card-gap)) on default-size cards.

- Default: unset (falls back to axis spacing multiplied by [`--tm-card-steps`](#--tm-card-steps)).
- Accepted values: CSS length.

Set `--tm-card-space-sm` to override `<Card size="sm">` with an explicit length.

Concept: [Per-card spacing](../learn/04-sizing-and-spacing.md#per-card-spacing).

## `--tm-card-steps`

```css
:root {
  --tm-card-steps: 4;
}
```

Theme-wide unitless multiplier applied to each axis spacing token (`--tm-padding-y`, `--tm-padding-x`, `--tm-gap-y`) to derive `--card-spacing`, [`--card-inline`](#--card-inline), and [`--card-gap`](#--card-gap) on default-size cards when [`--tm-card-space`](#--tm-card-space) is unset.

- Default: `4`
- Accepted values: non-negative unitless number.

Set `--tm-card-steps-sm` (default `3`) to control the step multiplier for `<Card size="sm">`.

Concept: [Per-card spacing](../learn/04-sizing-and-spacing.md#per-card-spacing).

## `--tm-zone-*`

```css
:root {
  --tm-zone-card-surface: oklch(0.99 0 0);
  --tm-zone-card-text: oklch(0.15 0 0);
  --tm-zone-card-border: oklch(0.88 0 0);
  --tm-zone-accent-foreground: oklch(0.15 0 0);
}
```

Contextual **Surface** color token family. Tokens use the `zone` prefix because `--tm-surface-*` already names shared panel material and chrome tokens.

Per-**Surface** tokens follow the pattern `--tm-zone-<surface>-<role>` across 8 **Surfaces** and 16 **Roles** (128 tokens), plus 2 direct accent-foreground tokens (130 tokens total).

Eight **Surfaces** (seven bound automatically on their host selectors and all eight available explicitly via [`data-tm-surface`](./html-hooks.md#data-tm-surface)):

- `page`
- `dialog`
- `menu`
- `card`
- `sidebar`
- `selected`
- `tooltip`
- `custom` (opt-in only via `data-tm-surface="custom"`)

Fifteen computed **Surface plan** **Roles**:

| CSS Role suffix | Meaning                                            |
| --------------- | -------------------------------------------------- |
| `surface`       | **Surface** background fill                        |
| `control`       | Secondary and resting control fill                 |
| `hover`         | Secondary, outline, and neutral control hover fill |
| `ink`           | Control foreground text                            |
| `muted`         | Muted foreground text                              |
| `border`        | Container and control border                       |
| `primary`       | Primary action fill                                |
| `action-hover`  | Primary action hover fill                          |
| `on-primary`    | Primary action foreground text                     |
| `text`          | Primary foreground text                            |
| `field`         | Form field fill                                    |
| `field-edge`    | Form field border and `--color-input`              |
| `field-hover`   | Form field border on hover                         |
| `ring`          | Focus ring base color                              |
| `active`        | Accent and active-selection fill                   |

Additional `--tm-zone-*` tokens:

- `outline-edge` (CSS-only **Role**, outside computed **Surface plan** rows): overrides outline button borders inside a **Surface** before falling back to that **Surface**'s `border` **Role**.
- `--tm-zone-accent-foreground`: overrides Tailwind's `--color-accent-foreground` before falling back to the active **Surface** `text` **Role** and `--accent-foreground`.
- `--tm-zone-sidebar-accent-foreground`: overrides Tailwind's `--color-sidebar-accent-foreground` before falling back to the active **Surface** `text` **Role** and `--sidebar-accent-foreground`.

Unset `--tm-zone-*` tokens invalidate only the private `--_tm-zone-*` binding, allowing utilities to fall back to standard shadcn/ui variables.

Concept: [Surface](../learn/05-surfaces-and-colors.md#surface), [Role](../learn/05-surfaces-and-colors.md#role), and [Surface plan](../learn/05-surfaces-and-colors.md#surface-plan).

## `--tm-finish-frame`

```css
:root {
  --tm-finish-frame: block;
}
```

Enables or disables decorative inset frames (`::after` pseudo-element) on `Card`, `DialogContent`, and `AlertDialogContent`.

- Default: `none`
- Accepted values: `none`, `block`, or `initial`.

Override per panel type with `--tm-card-frame` or `--tm-dialog-frame`. Inset frames are hidden automatically under `@media (forced-colors: active)`.

Concept: [Finishes and frames](../learn/06-finishes-and-materials.md#finishes-and-frames).

## `--tm-frame-shape`

```css
:root {
  --tm-frame-shape: cut;
}
```

Selects the corner geometry of decorative inset frames enabled by [`--tm-finish-frame`](#--tm-finish-frame). Evaluated via CSS `@container style(...)` queries.

- Default: `auto` (derives radius as `max(0px, panel-radius - --tm-finish-inset)`).
- Accepted values: `auto`, `square` (`border-radius: 0`), `rounded` (`var(--tm-frame-radius, var(--radius, 0px))`), `cut` (beveled corners sized by [`--tm-finish-cut`](#--tm-finish-cut)), or `initial`.

Concept: [Finishes and frames](../learn/06-finishes-and-materials.md#finishes-and-frames).

## `--tm-finish-cut`

```css
:root {
  --tm-finish-cut: 13px;
}
```

Sets the corner bevel length for decorative inset frames when [`--tm-frame-shape`](#--tm-frame-shape) is `cut`.

- Default: falls back to `--tm-finish-inset` (default `6px`), clamped to `45%` of the frame box.
- Accepted values: CSS length or percentage.

Has no effect unless `--tm-frame-shape: cut` and the inset frame is visible.

Concept: [Finishes and frames](../learn/06-finishes-and-materials.md#finishes-and-frames).

## `--tm-material-image`

```css
:root {
  --tm-material-image: linear-gradient(
    180deg,
    rgb(255 255 255 / 12%),
    transparent
  );
}
```

Root CSS `background-image` fallback layer shared across all material-enabled panels, buttons, form fields, active selections, switches, thumbs, and range indicators.

- Default: `none`
- Accepted values: any valid CSS `<image>` (such as gradients), `none` to block inheritance, or `initial`.

Family tokens (such as [`--tm-surface-image`](#--tm-surface-image), `--tm-primary-image`, `--tm-secondary-image`, `--tm-field-image`, `--tm-selected-image`, `--tm-thumb-image`, `--tm-range-image`, and `--tm-switch-image`) override `--tm-material-image`. Component tokens (such as `--tm-card-image`) override family tokens. Material `background-image` layers are cleared under `@media (forced-colors: active)`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-surface-image`

```css
:root {
  --tm-surface-image: linear-gradient(
    137deg,
    rgb(255 255 255 / 20%),
    transparent 52%
  );
}
```

Panel family CSS `background-image` layer applied to `.tm-card`, `.tm-dialog`, and `.tm-menu`.

- Default: falls back to [`--tm-material-image`](#--tm-material-image), then `none`.
- Accepted values: any valid CSS `<image>`, `none` to suppress inheritance on panels, or `initial`.

Overridden individually by `--tm-card-image`, `--tm-dialog-image`, and `--tm-menu-image`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-surface-filter`

```css
:root {
  --tm-surface-filter: blur(var(--tm-surface-blur, 13px)) saturate(145%);
}
```

`backdrop-filter` value applied to `.tm-card` and `.tm-dialog` panels when the browser supports `backdrop-filter`.

- Default: `none`
- Accepted values: valid CSS `backdrop-filter` function list or `none`.

Overridden individually by `--tm-card-filter` and `--tm-dialog-filter`. Reset to `none` automatically under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-surface-opacity`

```css
:root {
  --tm-surface-opacity: 58%;
}
```

Background fill opacity percentage mixed with `transparent` in sRGB for translucent `.tm-card` and `.tm-dialog` panels when `backdrop-filter` is supported.

- Default: unset (panels keep their original opaque fill without color-space conversion).
- Accepted values: CSS percentage (`0%`–`100%`).

Overridden individually by `--tm-card-opacity` and `--tm-dialog-opacity`. Cleared automatically under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-finish-filter`

```css
:root {
  --tm-finish-filter: blur(var(--tm-finish-blur, 13px)) saturate(125%);
}
```

`backdrop-filter` value applied to `.tm-menu` popups and segmented controls (implicit `ButtonGroup` with `[aria-pressed]` children or any [`data-tm-segmented="true"`](./html-hooks.md#data-tm-segmented) container) when `backdrop-filter` is supported.

- Default: `none`
- Accepted values: valid CSS `backdrop-filter` function list or `none`.

Overridden on menus by `--tm-menu-filter`. Reset to `none` automatically under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-finish-opacity`

```css
:root {
  --tm-finish-opacity: 79%;
}
```

Background fill opacity percentage mixed with `transparent` in sRGB for `.tm-menu` popups and segmented control containers when `backdrop-filter` is supported.

- Default: unset (menus and segmented containers keep their opaque fill).
- Accepted values: CSS percentage.

Overridden on menus by `--tm-menu-opacity`. Cleared automatically under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-control-filter`

```css
:root {
  --tm-control-filter: blur(var(--tm-control-blur, 13px)) saturate(1.35);
}
```

`backdrop-filter` value applied to resting `.tm-secondary` and `.tm-outline` buttons (excluding `[aria-pressed]` buttons) and to `.tm-field` and `.tm-select` controls (excluding `input-group-control`) when `backdrop-filter` is supported.

- Default: `none`
- Accepted values: valid CSS `backdrop-filter` function list or `none`.

Overridden individually by `--tm-button-secondary-filter`, `--tm-button-outline-filter`, `--tm-input-filter`, `--tm-textarea-filter`, `--tm-input-group-filter`, `--tm-select-filter`, and `--tm-native-select-filter`. Reset to `none` under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-control-opacity`

```css
:root {
  --tm-control-opacity: 74%;
}
```

Background fill opacity percentage mixed with `transparent` in sRGB for resting `.tm-secondary`, `.tm-outline`, `.tm-field`, and `.tm-select` controls when `backdrop-filter` is supported.

- Default: unset (controls keep their opaque fill).
- Accepted values: CSS percentage.

Overridden individually by `--tm-button-secondary-opacity`, `--tm-button-outline-opacity`, `--tm-input-opacity`, `--tm-textarea-opacity`, `--tm-input-group-opacity`, `--tm-select-opacity`, and `--tm-native-select-opacity`. Cleared under `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `forced-colors: active`.

Concept: [Materials and glass](../learn/06-finishes-and-materials.md#materials-and-glass).

## `--tm-segment-fill`

```css
:root {
  --tm-segment-fill: var(--muted);
}
```

Track background color for segmented-control containers (implicit `ButtonGroup` with `[aria-pressed]` children or any [`data-tm-segmented="true"`](./html-hooks.md#data-tm-segmented) container).

- Default: `transparent`
- Accepted values: CSS color.

When [`--tm-finish-opacity`](#--tm-finish-opacity) is set and `backdrop-filter` is supported, `--tm-segment-fill` is mixed with `transparent` in sRGB at that opacity.

Concept: [Segmented controls](../learn/06-finishes-and-materials.md#segmented-controls).

## `--tm-segment-active-fill`

```css
:root {
  --tm-segment-active-fill: var(--primary);
}
```

Fill color for the selected item inside any segmented-control container (`ButtonGroup`, `ToggleGroup`, or `TabsList`).

- Default: falls back to `--tm-button-secondary-pressed-fill`, then `--primary`.
- Accepted values: CSS color.

Overridden per control type by `--tm-segment-button-active-fill`, `--tm-segment-toggle-active-fill`, and `--tm-segment-tab-active-fill`. Pair with `--tm-segment-active-foreground` (and its per-control overrides) for foreground contrast.

Concept: [Segmented controls](../learn/06-finishes-and-materials.md#segmented-controls).

## `--tm-*` component token families

```css
:root {
  --tm-button-radius: 0.5rem;
  --tm-input-height: 2.25rem;
  --tm-card-shadow: 0 1px 2px rgb(0 0 0 / 8%);
  --tm-duration: 150ms;
}
```

Every public custom property across `packages/core/core.css`, `packages/core/rules.json`, and `packages/core/themes/*.css` belongs to one of the 70 hyphenated `--tm-<family>-*` prefixes or the two standalone single-segment tokens listed below.

| Token prefix         | Scope                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--tm-accordion-*`   | `Accordion` trigger hover foreground                                                                                               |
| `--tm-action-*`      | Shared action button sizing, padding, typography, hover fills, and `CardAction` banner decoration                                  |
| `--tm-addon-*`       | `InputGroup` addon gap, inset, and vertical padding                                                                                |
| `--tm-alert-*`       | `Alert` title typography and `Alert` / `AlertDialog` hover foreground                                                              |
| `--tm-attachment-*`  | `Attachment` hover fill and focus ring width and color                                                                             |
| `--tm-badge-*`       | `Badge` geometry, typography, and variant colors                                                                                   |
| `--tm-breadcrumb-*`  | `Breadcrumb` link hover foreground                                                                                                 |
| `--tm-button-*`      | `Button` and `ButtonGroup` sizing, radii, padding, shadows, materials, glass, and variant colors                                   |
| `--tm-calendar-*`    | `Calendar` day hover foreground                                                                                                    |
| `--tm-canvas-*`      | Full-viewport `body` canvas background layer (`--tm-canvas-image`)                                                                 |
| `--tm-card-*`        | `Card` border, fill, radius, shadow, footer chrome, frame, rule, glass, material, and spacing tokens                               |
| `--tm-checkbox-*`    | `Checkbox` size, radius, fill, and border                                                                                          |
| `--tm-command-*`     | `Command` dialog radius, input height, field fill, placeholder color, and item metrics                                             |
| `--tm-compact-*`     | Focus ring width and color for compact interactive slots (`Badge`, `Calendar`, `Item`, `ScrollArea`, `Tabs`)                       |
| `--tm-control-*`     | Shared interactive control scale, heights, radius, edge width, outline width, shadow, easing, and glass                            |
| `--tm-description-*` | `CardDescription`, `DialogDescription`, and `AlertDialogDescription` typography                                                    |
| `--tm-dialog-*`      | `Dialog`, `AlertDialog`, `Drawer`, and `Sheet` chrome, padding, radius, shadow, glass, material, frame, rule, and title typography |
| `--tm-dropdown-*`    | `DropdownMenuContent` border override (`--tm-dropdown-border`)                                                                     |
| `--tm-field-*`       | Shared form field fill, disabled fill, borders, focus edge, invalid border, padding, shadow, and typography                        |
| `--tm-finish-*`      | Shared panel finish frame toggle, inset, stroke width, bevel cut, color, blur, glass filter, and opacity                           |
| `--tm-focus-*`       | Shared focus ring width (`--tm-focus-width`) and opacity (`--tm-focus-opacity`)                                                    |
| `--tm-frame-*`       | Inset frame shape, style, color, opacity, radius, and gradient image                                                               |
| `--tm-gap-*`         | Horizontal and vertical axis gap steps (`--tm-gap-x`, `--tm-gap-y`)                                                                |
| `--tm-glint-*`       | Specular highlight color referenced by **Preset** material gradients (`--tm-glint-color`)                                          |
| `--tm-group-*`       | `InputGroup` and grouped `Button` radii and textarea inset                                                                         |
| `--tm-handle-*`      | `ResizableHandle` focus ring width (`--tm-handle-focus-width`)                                                                     |
| `--tm-heading-*`     | Heading (`h1`–`h4` and panel titles) font family, size, weight, tracking, and case                                                 |
| `--tm-hover-*`       | `HoverCardContent` border radius (`--tm-hover-card-radius`)                                                                        |
| `--tm-icon-*`        | Icon-only `Button` SVG sizes (`default`, `xs`, `sm`, `lg`)                                                                         |
| `--tm-input-*`       | `Input` and `InputGroup` height, padding, radius, gap, typography, focus offset, material, and glass                               |
| `--tm-item-*`        | `Item` hover fill (`--tm-item-hover`)                                                                                              |
| `--tm-label-*`       | `Label` font size and weight                                                                                                       |
| `--tm-layer-*`       | Raised-control pseudo-element contour content, base border, and base shadow                                                        |
| `--tm-link-*`        | `Button` link variant text decoration (`--tm-link-decoration`)                                                                     |
| `--tm-marker-*`      | `Marker` hover foreground (`--tm-marker-hover-foreground`)                                                                         |
| `--tm-material-*`    | Root material `background-image` fallback layer (`--tm-material-image`)                                                            |
| `--tm-menu-*`        | Popup menu panel chrome, padding, radius, shadow, glass, material, and menu-item metrics                                           |
| `--tm-menubar-*`     | `Menubar` trigger hover fill (`--tm-menubar-hover`)                                                                                |
| `--tm-message-*`     | `MessageScroller` hover background and hover foreground                                                                            |
| `--tm-native-*`      | `NativeSelect` padding, inset, hover fill, small text size, material, and glass                                                    |
| `--tm-navigation-*`  | `NavigationMenu` popup radius, shadow, and trigger hover fill                                                                      |
| `--tm-outline-*`     | Outline `Button` base fill, edge color, focus border, hover tint, and active tint                                                  |
| `--tm-overlay-*`     | `Dialog` and `AlertDialog` backdrop overlay fill and blur                                                                          |
| `--tm-padding-*`     | Horizontal and vertical axis padding steps (`--tm-padding-x`, `--tm-padding-y`)                                                    |
| `--tm-page-*`        | Repeating `body` background pattern image and tile period (`--tm-page-image`, `--tm-page-period`)                                  |
| `--tm-popover-*`     | `PopoverContent` padding and border radius                                                                                         |
| `--tm-pressed-*`     | Active-press box shadow on `.tm-action` controls (`--tm-pressed-shadow`)                                                           |
| `--tm-primary-*`     | Material `background-image` layer for `.tm-primary` buttons (`--tm-primary-image`)                                                 |
| `--tm-progress-*`    | Material `background-image` layer for `ProgressIndicator` (`--tm-progress-image`)                                                  |
| `--tm-radio-*`       | `RadioGroupItem` focus ring width and color                                                                                        |
| `--tm-range-*`       | Shared material `background-image` layer for `ProgressIndicator` and `SliderRange` (`--tm-range-image`)                            |
| `--tm-secondary-*`   | Shared material `background-image` layer for secondary and outline buttons (`--tm-secondary-image`)                                |
| `--tm-segment-*`     | Segmented control track fill, gap, padding, radius, seam, shadow, cut, resting state, and active branch tokens                     |
| `--tm-select-*`      | `SelectTrigger` height, padding, radius, borders, fills, focus offset, icon size, material, and glass                              |
| `--tm-selected-*`    | Active-selection material layers for pressed buttons, toggles, tabs, and the shared `--tm-selected-image` fallback                 |
| `--tm-sidebar-*`     | `Sidebar` menu button padding, gap, radius, weight, hover colors, and focus ring width                                             |
| `--tm-slider-*`      | `Slider` track, range, thumb geometry, material, borders, shadow, and focus/interaction ring                                       |
| `--tm-spacing-*`     | Horizontal and vertical axis spacing steps (`--tm-spacing-x`, `--tm-spacing-y`)                                                    |
| `--tm-submenu-*`     | Submenu popup shadow in `ContextMenu`, `DropdownMenu`, and `Menubar` (`--tm-submenu-shadow`)                                       |
| `--tm-surface-*`     | Shared panel typography, border, width, shadow, material image, blur, glass filter, and opacity                                    |
| `--tm-switch-*`      | `Switch` track dimensions, inset, radius, edge widths, on/off fills and borders, shadow, and material layers                       |
| `--tm-tab-*`         | `TabsTrigger` height, padding, gap, radii, typography, resting/hover/active colors, and vertical layout metrics                    |
| `--tm-table-*`       | `TableRow` hover and selected row fill colors                                                                                      |
| `--tm-tabs-*`        | `TabsList` fill, height, padding, hover foreground, and vertical padding and radius                                                |
| `--tm-textarea-*`    | `Textarea` vertical padding, radius, material image, glass filter, and opacity                                                     |
| `--tm-thumb-*`       | `--tm-thumb` and `--tm-thumb-sm` sizes plus shared `Switch` and `Slider` thumb fill, width, clip, shadow, and material image       |
| `--tm-title-*`       | `CardTitle` and `DialogTitle` typography and decorative title rule height and image                                                |
| `--tm-toggle-*`      | `Toggle` and `ToggleGroup` sizes, radii, padding, borders, shadows, focus ring, and resting/hover/active colors                    |
| `--tm-tooltip-*`     | `TooltipContent` fill, foreground, border, width, radius, shadow, font size, and arrow opacity                                     |
| `--tm-zone-*`        | Contextual **Surface** and **Role** color tokens documented in [`--tm-zone-*`](#--tm-zone-)                                        |

Standalone single-segment tokens without a trailing hyphen:

- `--tm-duration`: transition duration applied to interactive **Core** controls (`core.css`, defaults to `--default-transition-duration`; forced to `0ms` under `prefers-reduced-motion: reduce`).
- `--tm-scale`: root font-size scale percentage documented in [`--tm-scale`](#--tm-scale).

Concept: [Theme](../learn/03-themes-and-presets.md#theme) and [Core](../learn/01-why-themattic.md#core).
