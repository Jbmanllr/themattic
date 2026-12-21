# Quick start: Studio to Core

Customize a [Preset](../learn/03-themes-and-presets.md#preset) in [Studio](../learn/01-why-themattic.md#studio), export `theme.css`, and load that [Theme](../learn/03-themes-and-presets.md#theme) in an application with [Core](../learn/01-why-themattic.md#core).

## What it assumes

This quick start assumes no Learn section.

- Node.js `>=20.18.0`.
- A React application using Tailwind CSS v4 and shadcn/ui Base Nova.
- Unmodified [Stock components](../learn/02-stock-and-sync.md#stock-component) in `stock/`, with `@/components/ui` mapped to `src/components/ui`.
- Access to [Studio](../learn/01-why-themattic.md#studio) (either the hosted web app or locally from this repository with `pnpm install && pnpm dev` at `http://localhost:5173`).

## Steps

### 1. Edit a Draft in Studio

1. Open [Studio](../learn/01-why-themattic.md#studio) in your browser (or run `pnpm install && pnpm dev` from a local clone and open `http://localhost:5173`).
2. Select a starting [Preset](../learn/03-themes-and-presets.md#preset) from the **Theme** picker or click **Themes** to browse.
3. Adjust colors, [Palettes](../learn/05-surfaces-and-colors.md#palette), typography, spacing, or materials in the inspector. Edits accumulate in your active [Draft](../learn/07-studio-workflows.md#draft).
4. Switch between **Light preview** and **Dark preview** in the top bar to verify both modes.

### 2. Export `theme.css` and check font packages

1. Click **Export** in the top bar to open **Export & tools**.
2. In the **CSS** tab, select a color format (`oklch`, `hex`, `hsl`, or `rgb`).
3. Download `theme.css` into `src/theme.css`.
4. Open the **Install** tab and read **3. Active theme fonts** to see which `@fontsource*` packages your [Theme](../learn/03-themes-and-presets.md#theme) needs ([consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts)).
5. Optional: open the **Files** tab and download `themattic.json` to keep a lossless [Project](../learn/07-studio-workflows.md#project) file for later edits.

### 3. Install Core and sync Stock components

Install [`@themattic/core`](../reference/package-exports.md#thematticcore) and any font packages shown in the **Install** tab. Run [`themattic sync`](../reference/cli.md#themattic-sync) with [`--from`](../reference/cli.md#--from) and [`--out`](../reference/cli.md#--out) to produce [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter) ([token-level sync](../learn/02-stock-and-sync.md#token-level-sync)).

```bash
pnpm add -D @themattic/core
pnpm add @fontsource-variable/inter
pnpm exec themattic sync --from stock --out src/components/ui
```

### 4. Import Core CSS and `theme.css`

Add your font imports, Tailwind CSS v4 (excluding `stock/`), shadcn/ui CSS, [`@themattic/core`](../reference/package-exports.md#thematticcore), and `./theme.css` in [stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade) order in `src/index.css`.

```css
@import "@fontsource-variable/inter";
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "./theme.css";
```

## Complete result

Global CSS entry (`src/index.css`):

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

Application component (`src/App.tsx`):

```tsx
// fold-start
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
// fold-end

export function App() {
  function toggleDarkMode() {
    document.documentElement.classList.toggle("dark")
  }

  return (
    <main className="p-6">
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Custom Studio Theme</CardTitle>
          <CardDescription>Loaded from src/theme.css.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            Both light and dark modes come from one CSS file.
          </p>
        </CardContent>
        <CardFooter>
          <Button type="button" onClick={toggleDarkMode}>
            Toggle dark mode
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
```

## Next

- Export `themattic.json`, flat `shadcn.css`, and Figma DTCG files with [Export a Studio Draft to Core and Figma](../guides/export-studio-theme-to-core.md).
- Read [Why Themattic](../learn/01-why-themattic.md#themattic) to learn how [Studio](../learn/01-why-themattic.md#studio) and [Core](../learn/01-why-themattic.md#core) fit together.
