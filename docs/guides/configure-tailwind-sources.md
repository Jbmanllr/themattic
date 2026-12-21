# Exclude Stock components from Tailwind CSS v4

Configure Tailwind CSS v4 so it generates utilities from your [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter) and skips your unmodified [Stock components](../learn/02-stock-and-sync.md#stock-component) directory.

## What it assumes

- [Stock component](../learn/02-stock-and-sync.md#stock-component)
- [Synced adapter](../learn/02-stock-and-sync.md#synced-adapter)
- [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade)
- A Tailwind CSS v4 application importing [`@themattic/core`](../reference/package-exports.md#thematticcore).

## Steps

### 1. Exclude the Stock components directory with `@source not`

Add `@source not` immediately after `@import "tailwindcss";` in your global CSS entry (`src/index.css`). Write the path relative to that CSS file.

```css
@import "tailwindcss";
@source not "../stock";
```

### 2. Use explicit `@source` roots when automatic scanning is off

When your CSS entry disables automatic scanning with `source(none)`, register your [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter) folder and application source paths explicitly. Omit `stock/`.

```css
@import "tailwindcss" source(none);
@source "./components/ui";
@source "./pages";
@source "./App.tsx";
```

### 3. Keep Core CSS and Theme imports in cascade order

Place `tw-animate-css`, `shadcn/tailwind.css`, [`@themattic/core`](../reference/package-exports.md#thematticcore), and your [Preset](../learn/03-themes-and-presets.md#preset) or exported `./theme.css` after Tailwind CSS v4.

```css
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
```

### 4. Verify source and output directories stay separate

Confirm [`themattic sync`](../reference/cli.md#themattic-sync) reads from the excluded [`--from`](../reference/cli.md#--from) directory and writes to the scanned [`--out`](../reference/cli.md#--out) directory.

```bash
pnpm exec themattic sync --from stock --out src/components/ui --check
```

## Complete result

Global CSS entry using automatic scanning (`src/index.css`):

```css
/* fold-start */
@import "@fontsource-variable/inter";
/* fold-end */
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
```

Global CSS entry using explicit `@source` roots (`src/index.css`):

```css
/* fold-start */
@import "@fontsource-variable/inter";
/* fold-end */
@import "tailwindcss" source(none);
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
@source "./components/ui";
@source "./pages";
@source "./App.tsx";
```
