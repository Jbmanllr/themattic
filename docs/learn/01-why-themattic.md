# Why Themattic

Upstream shadcn/ui Base Nova components look identical across applications until you edit their JSX by hand. **Themattic** moves visual design back into CSS custom properties without breaking Tailwind CSS v4 utilities or upstream component upgrades.

## Themattic

Standard shadcn/ui CSS variables cover flat colors, a single border radius, and a single spacing step. Everything else in Base Nova—button heights, input padding, card gaps, border widths, shadows, focus rings, and container contrast—is hard-coded as literal Tailwind utility classes inside each component file.

```tsx
// fold-start
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function StaticCard({ children }: { children: ReactNode }) {
  return (
    // fold-end
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between">
        {children}
        <Button size="sm">Update plan</Button>
      </CardContent>
    </Card>
    // fold-start
  )
}
// fold-end
```

When you want denser controls, thicker card borders, chamfered frames, or distinct colors inside a dark sidebar, you have to fork dozens of JSX files. Every upstream shadcn/ui update then becomes a manual merge across your UI directory.

**Themattic** solves this problem as a complete system. It splits authoring from runtime delivery into two parts: an interactive web application for designing tokens and a standalone npm package that hooks upstream Base Nova components into CSS custom properties. Your application keeps ordinary shadcn/ui JSX and swaps its entire visual identity by changing CSS.

## Studio

Editing dozens of interrelated CSS custom properties by hand in a code editor is slow. Changing one background value affects hover states, borders, text legibility, and dark-mode balance across cards, dialogs, menus, and sidebars. You only see regressions after rebuilding the app and clicking through every screen.

**Studio** is **Themattic**'s interactive web application. It renders live Base Nova component demos and full-page layouts while you adjust colors, typography, spacing, borders, shadows, and visual finishes in light and dark modes. **Studio** validates every CSS value, checks color contrast live, and exports plain CSS files that run with zero JavaScript overhead. Your production app never imports or ships **Studio**.

```css
:root {
  --background: oklch(0.985 0.004 260);
  --foreground: oklch(0.16 0.01 260);
  --primary: oklch(0.53 0.18 265);
  --radius: 0.5rem;
}

.dark {
  --background: oklch(0.14 0.01 260);
  --foreground: oklch(0.98 0.004 260);
  --primary: oklch(0.68 0.16 265);
}
```

## Core

Plain CSS custom properties cannot restyle upstream shadcn/ui Base Nova components by themselves. Upstream files emit fixed utilities such as `h-8`, `rounded-xl`, and `ring-1`. External CSS rules in `@layer components` lose to Tailwind's `@layer utilities`. Unlayered overrides or `!important` break local `className` props merged through `cn`.

**Core** is the standalone npm package [`@themattic/core`](../reference/package-exports.md#thematticcore). It has zero runtime dependencies, zero `peerDependencies`, and works with any TypeScript version or without TypeScript installed. **Core** ships two pieces:

- A CSS token layer ([`@themattic/core`](../reference/package-exports.md#thematticcore) / [`@themattic/core/core.css`](../reference/package-exports.md#thematticcorecorecss)) that bridges standard shadcn/ui variables and `--tm-*` custom properties into Tailwind CSS v4.
- The [`themattic sync`](../reference/cli.md#themattic-sync) CLI, which transforms unmodified upstream Base Nova `.tsx` files into token-aware component files while keeping caller `className` overrides working through `cn`.

```bash
pnpm add -D @themattic/core
pnpm exec themattic sync --from stock --out src/components/ui
```

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
```

## Next

- Read [Stock components and sync](02-stock-and-sync.md) to learn how **Core** keeps upstream shadcn/ui files separate from generated component code.
- Continue to [Themes and Presets](03-themes-and-presets.md) once your components are synced to apply a full light-and-dark design.
