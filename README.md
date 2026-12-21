# Themattic

Themattic is a visual theme system for shadcn/ui Base Nova applications, comprising **Studio** (the interactive theme editor and live preview workbench) and **Core** (`@themattic/core`, the standalone CSS token layer and component-sync CLI).

## Quickstart

Requires **Node.js 24+** (see [`.node-version`](./.node-version)) and **pnpm 12** (`pnpm@12.24.0`).

```bash
pnpm install
pnpm dev
```

Common workspace commands:

```bash
pnpm dev            # Start local workerd-backed Vite dev server
pnpm build          # Build Studio client assets and Cloudflare Worker to .cloudflare/output/v1/
pnpm preview        # Preview the production build locally in workerd
pnpm gen            # Regenerate Core CSS/rules/themes, Studio manifests, and Synced adapters
pnpm gen:check      # Verify generated outputs and Synced adapters without modifying files
pnpm sync           # Sync Stock components into src/components/ui/
pnpm format         # Format workspace files with Prettier (pnpm format:check to verify)
pnpm lint           # Run workspace ESLint checks
pnpm typecheck      # Run TypeScript project-reference checks (tsc -b)
pnpm check          # Run format:check, lint, typecheck, gen:check, test:unit, and ci-gate-integrity --check-only (pre-push hook)
pnpm check:budgets  # Verify .cloudflare/output/v1/ and public/screens/ asset ceilings
pnpm test           # Run unit and CLI test suites (alias for pnpm test:unit)
pnpm test:smoke     # Run Chromium @smoke tests against prebuilt workerd output
pnpm test:e2e       # Run Chromium + WebKit Core CSS and E2E suites against prebuilt workerd
pnpm test:audit     # Run Chromium + WebKit heavy visual/layout/contrast audits
pnpm test:pack      # Verify packed @themattic/core in an isolated consumer app
```

See [`docs/testing.md`](./docs/testing.md) for the full four-tier verification policy (T0–T4), CI gates, browser baselines, manual pre-launch QA checklist, and quality register.

## Workspace overview

- **Studio** (repository root) — React + Vite + Tailwind CSS v4 web application (`index.html`, `preview.html`, `consumer.html`, `src/`, `public/`, `worker/`) hosted on Cloudflare Workers Static Assets (`cloudflare.config.ts`).
- **Core** ([`packages/core/`](./packages/core/)) — standalone `@themattic/core` CSS token layer, 23 built-in **Preset** stylesheets, 58 canonical Base Nova **Stock components** (`packages/core/stock/`), generators (`packages/core/gen/`), and the `themattic sync` CLI.
- **Theme model** ([`packages/theme/`](./packages/theme/)) — private internal `@themattic/theme` package containing shared `Mode`/`Tokens`/`Theme` types, LCH color/contrast/surface solver, paint targets, finish definitions, and base foundation/palette data with zero DOM or Studio dependencies.
- **Tests** ([`tests/`](./tests/)) — Theme model unit (`packages/theme/tests/`), Studio unit (`tests/unit/`), end-to-end (`tests/e2e/`), visual/layout audit (`tests/audit/`), and Core CLI/CSS cascade tests (`packages/core/tests/`).

## Using Core (`@themattic/core`)

Install Core alongside your shadcn/ui Base Nova project, keep unmodified **Stock components** in a source directory (such as `stock/`), and generate **Synced adapters** into `src/components/ui`:

```bash
pnpm add -D @themattic/core
pnpm exec themattic sync --from stock --out src/components/ui
pnpm exec themattic sync --check
```

Import the stylesheet layers in order:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "./theme.css";
```

See [`packages/core/README.md`](./packages/core/README.md) for the full Core usage guide, token cascade rules, and `themattic sync` options, and [`docs/upstream-maintenance.md`](./docs/upstream-maintenance.md) for the upstream shadcn/ui Base Nova refresh runbook and release cadence.

## License and notices

- Repository license: [MIT (`LICENSE`)](./LICENSE)
- Core package license: [MIT (`packages/core/LICENSE`)](./packages/core/LICENSE)
- Third-party attributions (tweakcn, shadcn/ui, Fontsource OFL fonts, and Rove Unsplash photography): [`NOTICE`](./NOTICE) and [`LICENSES/`](./LICENSES/)
- Core package notices: [`packages/core/NOTICE`](./packages/core/NOTICE) and [`packages/core/notices/`](./packages/core/notices/)
