# Themattic

Themattic is a visual theme system for shadcn/ui Base Nova applications, comprising **Studio** (the interactive web application and live preview workbench) and **Core** (`@themattic/core`, the standalone CSS token layer and component-sync CLI).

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
pnpm check          # Run format:check, lint, typecheck, gen:check, test:unit, ci-gate-integrity --check-only, and check:docs (pre-push hook)
pnpm check:budgets  # Verify .cloudflare/output/v1/ and public/screens/ asset ceilings
pnpm check:docs     # Verify docs examples, Reference coverage, cross-links, links, and URLs/redirects
pnpm docs:urls      # Regenerate committed docs/urls.json page and heading-anchor inventory
pnpm test           # Run unit and CLI test suites (alias for pnpm test:unit)
pnpm test:smoke     # Run Chromium @smoke tests against prebuilt workerd output
pnpm test:e2e       # Run Chromium + WebKit Core CSS and E2E suites against prebuilt workerd
pnpm test:audit     # Run Chromium + WebKit heavy visual/layout/contrast audits
pnpm test:pack      # Verify packed @themattic/core in an isolated consumer app
```

See [`docs/testing.md`](./docs/testing.md) for the full four-tier verification policy (T0–T4), CI gates, browser baselines, manual pre-launch QA checklist, and quality register.

## Workspace overview

- **Studio** (repository root) — React + Vite + Tailwind CSS v4 web application (`index.html`, `preview.html`, `consumer.html`, `src/`, `public/`, `worker/`) hosted on Cloudflare Workers Static Assets (`cloudflare.config.ts`).
- **Core** ([`packages/core/`](./packages/core/)) — standalone `@themattic/core` CSS token layer, 23 **Preset** CSS files, 58 canonical Base Nova **Stock components** (`packages/core/stock/`), generators (`packages/core/gen/`), and the `themattic sync` CLI.
- **Theme model** ([`packages/theme/`](./packages/theme/)) — private internal `@themattic/theme` package containing shared `Mode`/`Tokens`/`Theme` types, LCH color/contrast/surface solver, paint targets, finish definitions, and base foundation/palette data with zero DOM or Studio dependencies.
- **Tests** ([`tests/`](./tests/)) — Theme model unit (`packages/theme/tests/`), Studio unit (`tests/unit/`), end-to-end (`tests/e2e/`), visual/layout audit (`tests/audit/`), and Core CLI/CSS cascade tests (`packages/core/tests/`).

## Documentation

Browse the full documentation starting at [`docs/README.md`](./docs/README.md):

- **Quick starts** — [Core CLI and CSS](./docs/quick-starts/core.md) and [Studio to Core](./docs/quick-starts/studio.md)
- **Learn** — concepts in learning-graph order from [Why Themattic](./docs/learn/01-why-themattic.md) through [Studio workflows](./docs/learn/07-studio-workflows.md)
- **Guides** — task-focused recipes in [`docs/guides/`](./docs/README.md#guides)
- **Reference** — complete entries for [package exports](./docs/reference/package-exports.md), [CLI](./docs/reference/cli.md), [Presets](./docs/reference/presets.md), [HTML hooks](./docs/reference/html-hooks.md), [tokens](./docs/reference/tokens.md), and [environment variables](./docs/reference/environment.md)
- **Maintainer docs** — [`docs/testing.md`](./docs/testing.md), [`docs/upstream-maintenance.md`](./docs/upstream-maintenance.md), [`docs/adr/`](./docs/adr/0001-workspace-and-package-boundaries.md), and [`GLOSSARY.md`](./GLOSSARY.md)

## Using Core (`@themattic/core`)

Follow the [Core quick start](./docs/quick-starts/core.md) for setup steps and [`packages/core/README.md`](./packages/core/README.md) for the published npm package summary.

## License and notices

- Repository license: [MIT (`LICENSE`)](./LICENSE)
- Core package license: [MIT (`packages/core/LICENSE`)](./packages/core/LICENSE)
- Third-party attributions (tweakcn, shadcn/ui, Fontsource OFL fonts, and Rove Unsplash photography): [`NOTICE`](./NOTICE) and [`LICENSES/`](./LICENSES/)
- Core package notices: [`packages/core/NOTICE`](./packages/core/NOTICE) and [`packages/core/notices/`](./packages/core/notices/)
