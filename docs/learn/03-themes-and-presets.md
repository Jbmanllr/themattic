# Themes and Presets

**Synced adapters** read CSS custom properties from [`@themattic/core`](../reference/package-exports.md#thematticcore), which supplies neutral structural fallbacks. A **Theme** fills those custom properties with concrete light-and-dark visual design values.

## Theme

Without a **Theme**, every **Synced adapter** falls back to minimal defaults in [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss). Restyling colors, typography, radii, borders, and shadows across an application requires one coordinated light-and-dark set of CSS variables.

A **Theme** is a complete light-and-dark visual design for **Themattic** declared as CSS custom properties inside `:root` (light mode) and `.dark` (dark mode). A **Theme** sets standard shadcn/ui variables (`--background`, `--foreground`, `--primary`, `--radius`, `--spacing`, `--font-sans`) alongside public `--tm-*` custom properties read by **Core** and **Synced adapters**. Switching between light and dark modes adds or removes the `.dark` class on `<html>`.

```css
:root {
  --background: oklch(0.985 0.002 260);
  --foreground: oklch(0.145 0.005 260);
  --primary: oklch(0.51 0.19 265);
  --primary-foreground: oklch(0.99 0 0);
  --radius: 0.5rem;
  --tm-card-radius: calc(var(--radius) * 1.25);
  --tm-focus-width: 2px;
}

.dark {
  --background: oklch(0.14 0.006 260);
  --foreground: oklch(0.98 0.002 260);
  --primary: oklch(0.66 0.17 265);
  --primary-foreground: oklch(0.14 0.006 260);
}
```

Public tokens live under `--tm-*` (see [component token families](../reference/tokens.md#--tm--component-token-families)). Any `--_tm-*` custom property is private to **Core** and is not part of the public contract.

## Preset

Authoring a full light-and-dark **Theme** from scratch requires setting dozens of coordinated typography, radius, border, shadow, and color variables.

A **Preset** is a curated **Theme** shipped with **Themattic** that works immediately in **Core** or serves as a starting point in **Studio**. [`@themattic/core`](../reference/package-exports.md#thematticcore) distributes 23 **Presets** as standalone CSS files under [`@themattic/core/themes/*.css`](../reference/package-exports.md#thematticcorethemescss):

- Nine measured shadcn/ui baselines, including [`@themattic/core/themes/nova.css`](../reference/presets.md#thematticcorethemesnovacss) and [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss).
- Fourteen curated collection **Presets**, including [`@themattic/core/themes/folio.css`](../reference/presets.md#thematticcorethemesfoliocss), [`@themattic/core/themes/glass.css`](../reference/presets.md#thematticcorethemesglasscss), and [`@themattic/core/themes/ecrin.css`](../reference/presets.md#thematticcorethemesecrincss).

Import one **Preset** file after [`@themattic/core`](../reference/package-exports.md#thematticcore) to apply it across your app:

```css
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
```

See the [Presets reference](../reference/presets.md) for all 23 import paths.

## Stylesheet cascade

Importing CSS files in the wrong order breaks Tailwind utility generation and variable precedence. Loading [`@themattic/core`](../reference/package-exports.md#thematticcore) before `tailwindcss` prevents its `@theme inline`, `@layer base`, `@layer components`, and `@utility` rules from binding to Tailwind CSS v4. Loading a **Preset** before `shadcn/tailwind.css` or [`@themattic/core`](../reference/package-exports.md#thematticcore) lets later defaults overwrite its custom properties.

**Stylesheet cascade** defines the canonical import order for your global CSS entry:

1. `tailwindcss` (followed by `@source not` for your **Stock component** directory)
2. `tw-animate-css`
3. `shadcn/tailwind.css`
4. [`@themattic/core`](../reference/package-exports.md#thematticcore)
5. One **Preset** from [`@themattic/core/themes/*.css`](../reference/package-exports.md#thematticcorethemescss) or your own **Theme** CSS file

```css
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
```

Bundlers requiring an explicit CSS subpath use [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss).

## Consumer-owned fonts

Packaging `.woff2` font files inside [`@themattic/core`](../reference/package-exports.md#thematticcore) would inflate installs with typefaces for **Presets** an application never uses.

**Consumer-owned fonts** means [`@themattic/core`](../reference/package-exports.md#thematticcore) ships zero font binaries and zero `@fontsource/*` dependencies. Each **Preset** sets `--font-sans`, `--font-serif`, `--font-mono`, and `--tm-heading-font` font stacks in CSS. Your application installs and imports only the font packages required by the **Preset** you choose.

Some **Presets** use system fonts only, while others pair with `@fontsource*` packages (for example, [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss) pairs with `@fontsource-variable/inter`):

```bash
pnpm add @fontsource-variable/inter
```

```css
@import "@fontsource-variable/inter";
/* fold-start */
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
/* fold-end */
@import "@themattic/core/themes/linear.css";
```

Check the [Presets reference](../reference/presets.md) for the exact font packages of every **Preset**, or follow [Load Preset fonts](../guides/load-preset-fonts.md).

## Next

- Continue to [Sizing and spacing](04-sizing-and-spacing.md) to adjust global scale, control heights, split spacing axes, and card spacing.
