# Presets

All 23 **Preset** CSS files exported under [`@themattic/core/themes/*.css`](./package-exports.md#thematticcorethemescss), listed alphabetically by filename.

Every file defines both light (`:root`) and dark (`.dark`) custom properties. **Core** ships zero font binaries. Install and import the listed `@fontsource*` packages before importing the **Preset** file.

## `@themattic/core/themes/bitmap.css`

```css
@import "@themattic/core/themes/bitmap.css";
```

Applies the **Bitmap** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/source-sans-3` and `@fontsource/jersey-10`. Import `@fontsource-variable/source-sans-3` and `@fontsource/jersey-10/400.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/blockprint.css`

```css
@import "@themattic/core/themes/blockprint.css";
```

Applies the **Blockprint** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/space-grotesk`. Import `@fontsource-variable/space-grotesk`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/clay.css`

```css
@import "@themattic/core/themes/clay.css";
```

Applies the **Clay** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/nunito`. Import `@fontsource-variable/nunito`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/ecrin.css`

```css
@import "@themattic/core/themes/ecrin.css";
```

Applies the **Écrin** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/source-sans-3` and `@fontsource/josefin-sans`. Import `@fontsource-variable/source-sans-3`, `@fontsource/josefin-sans/400.css`, `@fontsource/josefin-sans/500.css`, `@fontsource/josefin-sans/600.css`, and `@fontsource/josefin-sans/700.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/folio.css`

```css
@import "@themattic/core/themes/folio.css";
```

Applies the **Folio** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/source-sans-3` and `@fontsource-variable/newsreader`. Import `@fontsource-variable/source-sans-3` and `@fontsource-variable/newsreader`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/glass.css`

```css
@import "@themattic/core/themes/glass.css";
```

Applies the **Glass** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/source-sans-3` and `@fontsource-variable/newsreader`. Import `@fontsource-variable/source-sans-3` and `@fontsource-variable/newsreader`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/linear.css`

```css
@import "@themattic/core/themes/linear.css";
```

Applies the **Linear** measured **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/inter`. Import `@fontsource-variable/inter`. `--font-mono` prefers the commercial `Berkeley Mono` font family and falls back to system monospace (`SFMono Regular`, `Consolas`, `Liberation Mono`, `Menlo`, `Courier`, `monospace`) when `Berkeley Mono` is not loaded.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/liquid.css`

```css
@import "@themattic/core/themes/liquid.css";
```

Applies the **Liquid** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** System fonts only (`system-ui` sans-serif stack, system serif, and system monospace; no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/luma.css`

```css
@import "@themattic/core/themes/luma.css";
```

Applies the **Luma** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/lyra.css`

```css
@import "@themattic/core/themes/lyra.css";
```

Applies the **Lyra** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/maia.css`

```css
@import "@themattic/core/themes/maia.css";
```

Applies the **Maia** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/mira.css`

```css
@import "@themattic/core/themes/mira.css";
```

Applies the **Mira** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/mochi.css`

```css
@import "@themattic/core/themes/mochi.css";
```

Applies the **Mochi** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/nunito`. Import `@fontsource-variable/nunito`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/nova.css`

```css
@import "@themattic/core/themes/nova.css";
```

Applies the **Nova** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/prisme.css`

```css
@import "@themattic/core/themes/prisme.css";
```

Applies the **Prisme** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/inter`. Import `@fontsource-variable/inter`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/raster.css`

```css
@import "@themattic/core/themes/raster.css";
```

Applies the **Raster** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/archivo`. Import `@fontsource-variable/archivo`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/relay.css`

```css
@import "@themattic/core/themes/relay.css";
```

Applies the **Relay** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource/ibm-plex-mono`. Import `@fontsource/ibm-plex-mono/400.css`, `@fontsource/ibm-plex-mono/500.css`, `@fontsource/ibm-plex-mono/600.css`, and `@fontsource/ibm-plex-mono/700.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/relief.css`

```css
@import "@themattic/core/themes/relief.css";
```

Applies the **Relief** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/nunito` and `@fontsource/ibm-plex-mono`. Import `@fontsource-variable/nunito`, `@fontsource/ibm-plex-mono/400.css`, `@fontsource/ibm-plex-mono/500.css`, `@fontsource/ibm-plex-mono/600.css`, and `@fontsource/ibm-plex-mono/700.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/rhea.css`

```css
@import "@themattic/core/themes/rhea.css";
```

Applies the **Rhea** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/sera.css`

```css
@import "@themattic/core/themes/sera.css";
```

Applies the **Sera** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/studio.css`

```css
@import "@themattic/core/themes/studio.css";
```

Applies the **Studio** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource-variable/archivo` and `@fontsource/ibm-plex-mono`. Import `@fontsource-variable/archivo`, `@fontsource/ibm-plex-mono/400.css`, `@fontsource/ibm-plex-mono/500.css`, `@fontsource/ibm-plex-mono/600.css`, and `@fontsource/ibm-plex-mono/700.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/vega.css`

```css
@import "@themattic/core/themes/vega.css";
```

Applies the **Vega** measured shadcn/ui **Preset** in light and dark modes.

- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens. Controls use standard shadcn/ui color variables.
- **Fonts:** System fonts only (no `@fontsource*` package required).

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/themes/velocity.css`

```css
@import "@themattic/core/themes/velocity.css";
```

Applies the **Velocity** curated collection **Preset** in light and dark modes.

- **Surfaces:** Declares contextual [`--tm-zone-*`](./tokens.md#--tm-zone-) tokens.
- **Fonts:** Install `@fontsource/barlow` and `@fontsource/barlow-condensed`. Import `@fontsource/barlow/400.css`, `@fontsource/barlow/500.css`, `@fontsource/barlow/600.css`, `@fontsource/barlow/700.css`, `@fontsource/barlow-condensed/600.css`, `@fontsource/barlow-condensed/700.css`, and `@fontsource/barlow-condensed/800.css`.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).
