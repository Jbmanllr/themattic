# Install fonts for a Preset

Install and import the `@fontsource*` packages required by a [Preset](../learn/03-themes-and-presets.md#preset) before importing its CSS file.

## What it assumes

- [Preset](../learn/03-themes-and-presets.md#preset)
- [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade)
- [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts)
- [`@themattic/core`](../reference/package-exports.md#thematticcore) is installed.

## Steps

### 1. Look up the font packages for your Preset

Check the [Presets reference](../reference/presets.md) for the exact packages required by each of the 23 [Presets](../learn/03-themes-and-presets.md#preset).

- [Presets](../learn/03-themes-and-presets.md#preset) marked as system fonts only in the [Presets reference](../reference/presets.md) require zero font packages.
- For a custom [Theme](../learn/03-themes-and-presets.md#theme) edited in [Studio](../learn/01-why-themattic.md#studio), open **Export → Install → 3. Active theme fonts** to copy the exact install command and CSS imports.

### 2. Install the `@fontsource*` packages

For [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss), install `@fontsource-variable/inter` (see its [Presets reference](../reference/presets.md#thematticcorethemeslinearcss) entry for its monospace stack).

```bash
pnpm add @fontsource-variable/inter
```

For [`@themattic/core/themes/relief.css`](../reference/presets.md#thematticcorethemesreliefcss), install both the variable sans font and the static monospace font.

```bash
pnpm add @fontsource-variable/nunito @fontsource/ibm-plex-mono
```

### 3. Import font CSS before Tailwind and Core

Variable `@fontsource-variable/*` packages take a single root `@import`. Static `@fontsource/*` packages import each required weight file (`400.css` through `700.css` for `@fontsource/ibm-plex-mono`).

Place all font imports at the top of your global CSS file, ahead of Tailwind CSS v4, [`@themattic/core`](../reference/package-exports.md#thematticcore), and the [Preset](../learn/03-themes-and-presets.md#preset).

```css
@import "@fontsource-variable/nunito";
@import "@fontsource/ibm-plex-mono/400.css";
@import "@fontsource/ibm-plex-mono/500.css";
@import "@fontsource/ibm-plex-mono/600.css";
@import "@fontsource/ibm-plex-mono/700.css";
```

### 4. Override font stacks (optional)

Set `--font-sans`, `--font-serif`, or `--font-mono` on `:root` after the [Preset](../learn/03-themes-and-presets.md#preset) import to substitute your own hosted or licensed font family.

```css
:root {
  --font-sans: "Inter Variable", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;
}
```

## Complete result

Global CSS entry loading [`@themattic/core/themes/relief.css`](../reference/presets.md#thematticcorethemesreliefcss) (`src/index.css`):

```css
@import "@fontsource-variable/nunito";
@import "@fontsource/ibm-plex-mono/400.css";
@import "@fontsource/ibm-plex-mono/500.css";
@import "@fontsource/ibm-plex-mono/600.css";
@import "@fontsource/ibm-plex-mono/700.css";
/* fold-start */
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
/* fold-end */
@import "@themattic/core/themes/relief.css";
```
