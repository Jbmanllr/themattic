# Quick start: Core CLI and CSS

Install [Core](../learn/01-why-themattic.md#core), sync shadcn/ui Base Nova [Stock components](../learn/02-stock-and-sync.md#stock-component) into [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter), and render a component styled by the Linear [Preset](../learn/03-themes-and-presets.md#preset).

## What it assumes

This quick start assumes no Learn section.

- Node.js `>=20.18.0`.
- A React application using Tailwind CSS v4 and shadcn/ui Base Nova.
- Unmodified [Stock components](../learn/02-stock-and-sync.md#stock-component) stored in `stock/` (such as `stock/card.tsx` and `stock/button.tsx`).
- Path alias `@/components/ui` mapped to `src/components/ui`.

## Steps

### 1. Install Core and the Preset font

Install [`@themattic/core`](../reference/package-exports.md#thematticcore) as a dev dependency. Install `@fontsource-variable/inter` for [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss) ([consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts)).

```bash
pnpm add -D @themattic/core
pnpm add @fontsource-variable/inter
```

### 2. Sync Stock components into Synced adapters

Run [`themattic sync`](../reference/cli.md#themattic-sync) with [`--from`](../reference/cli.md#--from) pointing to `stock` and [`--out`](../reference/cli.md#--out) pointing to `src/components/ui` ([token-level sync](../learn/02-stock-and-sync.md#token-level-sync)).

```bash
pnpm exec themattic sync --from stock --out src/components/ui
```

Verify `src/components/ui` matches `stock/` with [`--check`](../reference/cli.md#--check).

```bash
pnpm exec themattic sync --from stock --out src/components/ui --check
```

### 3. Import Core CSS and the Preset

Import the font package, Tailwind CSS v4 (excluding `stock/`), shadcn/ui CSS, [`@themattic/core`](../reference/package-exports.md#thematticcore), and [`@themattic/core/themes/linear.css`](../reference/presets.md#thematticcorethemeslinearcss) in [stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade) order in `src/index.css`.

```css
@import "@fontsource-variable/inter";
@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
```

### 4. Render a Synced adapter and toggle dark mode

Import [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter) from `@/components/ui/*`. Add or remove the `.dark` class on `<html>` to switch modes.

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

export function WelcomeCard() {
  function toggleDarkMode() {
    document.documentElement.classList.toggle("dark")
  }

  return (
    <Card className="max-w-sm">
      <CardHeader>
        <CardTitle>Linear Preset</CardTitle>
        <CardDescription>Styled through Core token hooks.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm">Synced adapters preserve the shadcn/ui API.</p>
      </CardContent>
      <CardFooter>
        <Button type="button" onClick={toggleDarkMode}>
          Toggle dark mode
        </Button>
      </CardFooter>
    </Card>
  )
}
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
@import "@themattic/core/themes/linear.css";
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
          <CardTitle>Linear Preset</CardTitle>
          <CardDescription>Styled through Core token hooks.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm">Synced adapters read active Theme tokens.</p>
        </CardContent>
        <CardFooter className="gap-2">
          <Button type="button" onClick={toggleDarkMode}>
            Toggle dark mode
          </Button>
          <Button type="button" variant="outline">
            Secondary action
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
```

## Next

- Read [Why Themattic](../learn/01-why-themattic.md#themattic) to start the Learn track.
- Automate drift verification with [Check synced components in CI](../guides/sync-components-in-ci.md).
- Browse all 23 [Presets](../learn/03-themes-and-presets.md#preset) in the [Presets reference](../reference/presets.md).
