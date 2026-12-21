# Repository Guide

Release status: `pre-release`

Read `GLOSSARY.md` and `docs/adr/0001`–`0005` before changing package boundaries, domain seams, routing, hosting, or CLI contracts. Use canonical glossary terms (**Themattic**, **Studio**, **Core**, **Stock component**, **Synced adapter**, **Theme**, **Preset**, **Palette**, **Surface**, **Surface plan**, **Role**, **Generated mode**, **Tokens mode**, **Draft**, **Project**) consistently in code, docs, and tests.

## Workspace layout and dependency DAG

The repository is a `pnpm` workspace (`packages: ["packages/*"]`) with a strict one-way dependency DAG:

- **Studio** (repository root, `themattic`, private) — interactive web application (`index.html`, `preview.html`, `consumer.html`, `src/`, `public/`, `worker/`). Consumes `@themattic/theme` and `@themattic/core` (`workspace:*` in `dependencies`).
- **Core** (`packages/core`, `@themattic/core`) — standalone CSS token layer, theme sheets, and `themattic sync` CLI. Owns `packages/core/stock/` (58 canonical shadcn/ui Base Nova **Stock components**), `packages/core/gen/` (CSS parts and generators), `packages/core/reference/` (9 measured **Preset** baselines across 11 reference files), and `packages/core/tests/`. Consumes `@themattic/theme` **only in `devDependencies`** for build-time codegen and keeps zero runtime `dependencies`.
- **Theme model** (`packages/theme`, `@themattic/theme`, `"private": true`, `"sideEffects": false`) — pure, non-UI color/surface/finish/paint-target/`draft`/`project` modules, extracted `Mode`/`Tokens`/`Theme` types, subpath exports (`./palettes`, `./palettes.json`, `./contrast`, `./export`), and shared data (`foundation.json`, `palettes.json`, `zone-defaults.json`). Declares `culori` and `zod` directly in its own `dependencies`, runs under Node with zero DOM globals, and has zero upward imports into **Studio**.

## Root commands

Run workspace commands from the repository root (`Node >= 24`, pinned in `.node-version`, `pnpm@12.24.0`):

- `pnpm dev` — start local `workerd`-backed Vite dev server (`@cloudflare/vite-plugin` 2.x)
- `pnpm build` — build Worker and client assets to `.cloudflare/output/v1/` (ambient types in `.cloudflare/types/`)
- `pnpm preview` — preview the built `.cloudflare/output/v1/` output in local `workerd`
- `pnpm gen` — regenerate Core (`core.css`, `rules.json`, `themes/*.css`), Studio manifests (`src/generated/*.json`), and Synced adapters (`src/components/ui/*.tsx`) via `scripts/gen.ts`
- `pnpm gen:check` — read-only drift check across Core outputs, Studio manifests, and Synced adapters via `scripts/gen.ts --check` (never dirties the working tree)
- `pnpm sync` — sync `packages/core/stock/` into `src/components/ui/` via `scripts/gen.ts --sync-only` (in-process `syncDirectory` with replace and prune)
- `pnpm format` / `pnpm format:check` — run or verify Prettier formatting
- `pnpm lint` — run workspace ESLint checks
- `pnpm typecheck` — run TypeScript project-reference checks (`tsc -b`)
- `pnpm check` — run `format:check`, `lint`, `typecheck`, `gen:check`, `test:unit`, `ci-gate-integrity.ts --check-only`, and `check:docs` (also run on push via `.githooks/pre-push`)
- `pnpm check:budgets` — verify `.cloudflare/output/v1/` and `public/screens/` against asset ceilings (see `docs/testing.md`)
- `pnpm check:docs` — verify all 5 Perfect Docs gates (`scripts/check-docs.ts`: TS/CSS/JSON/CLI examples, 2-way Reference coverage, cross-links, links/anchors, `docs/urls.json` & `docs/redirects.json`)
- `pnpm docs:urls` — regenerate committed `docs/urls.json` URL and heading-anchor inventory after adding or renaming docs pages/headings
- `pnpm test` / `pnpm test:unit` — run unit and CLI test suites
- `pnpm test:smoke` — run Chromium `@smoke` blocking Playwright tests against prebuilt `workerd`
- `pnpm test:e2e` — run Chromium + WebKit Playwright Core CSS and E2E test suites against prebuilt `workerd`
- `pnpm test:audit` — run Chromium + WebKit heavy visual/layout/contrast audits (`examples-layout` on Chromium only)
- `pnpm test:quarantine` — run quarantined `@quarantine` Playwright tests (passes when none are quarantined; non-blocking in T3)
- `pnpm test:pack` — pack `@themattic/core` into `os.tmpdir()` and verify an isolated external Vite + Tailwind v4 consumer (zero `typescript`, Chromium + WebKit)
- `pnpm --filter @themattic/core stock:update` — refresh tracked Base Nova **Stock components** from upstream (see `docs/upstream-maintenance.md`)

See `docs/testing.md` for the full four-tier verification pyramid (T0–T4), CI gate policy, quarantine rules, manual pre-launch QA checklist, and `## Quality register`.

## Generated-file rules

Never hand-edit generated files. Edit their sources and run `pnpm gen` (or `pnpm --filter @themattic/core run build` for Core-only outputs):

- Core outputs: `packages/core/core.css`, `packages/core/rules.json`, `packages/core/themes/*.css` (sources: `packages/core/gen/`, `packages/core/stock/`, `packages/core/reference/`, `@themattic/theme`). Running `@themattic/core`'s standalone build writes strictly inside `packages/core/` and never reads or writes Studio's `src/`.
- Studio manifests: `src/generated/{themes,collection,profiles,keys}.json` (produced via `themes.mjs --meta-out src/generated` and `scripts/gen-keys.ts`, which inspects exported `@themattic/theme` runtime values alongside serialized `rules.json` and `core.css`—never raw cross-package source scraping).
- Synced adapters: `src/components/ui/*.tsx` (generated from `packages/core/stock/*.tsx` via `themattic sync`).
- Docs URL inventory: `docs/urls.json` (regenerated via `pnpm docs:urls`; any removed page or anchor must be mapped in `docs/redirects.json`).
- Adapter counts are derived directly from `@themattic/core/rules.json` (no separate coverage manifest).
- Build artifacts and scratch directories (`.cloudflare/`, `dist/`, `*.tgz`, `fixture/`, `.tmp/`, `test-results/`, `playwright-report/`) must remain gitignored.

## Cloudflare and Range Worker invariants

- **Hosting & output:** Cloudflare Workers Static Assets (`cf` 1.x, `@cloudflare/vite-plugin` 2.x, typed `cloudflare.config.ts`, Worker name `themattic`, `base: "/"`). Local dev and preview run in `workerd` (`pnpm dev` / `pnpm preview`); do not use a static `dist/` HTTP server.
- **HTML & SPA routing:** `htmlHandling: "none"` prevents `307` redirects on `/preview.html?...` and `/consumer.html?...`; `notFoundHandling: "single-page-application"` serves `/index.html` for unmatched paths.
- **Caching & narrow Range Worker:** Top-level Workers Caching (`cache.enabled`) stays `false` so non-media static assets remain free and unlimited. `worker/index.ts` is wired via `runWorkerFirst` **only** for `/screens/video/*.mp4` and `/screens/music/*.mp3`, makes a single `env.ASSETS.fetch()` call per request (no per-request config reads), parses/clamps byte ranges with `BigInt`, and streams ranges or cancels `GET` bodies without buffering when `Content-Length` is known. It emits `Accept-Ranges: bytes`, `Cache-Control: public, max-age=604800`, and `X-Content-Type-Options: nosniff` directly on `200`/`206 Partial Content` responses, and `Accept-Ranges: bytes`, `Content-Range: bytes */<total>`, and `X-Content-Type-Options: nosniff` without caching on `416` responses (`_headers` does not apply to `runWorkerFirst` responses).
- **Headers:** `public/_headers` uses UTF-8 byte-order `! Header-Name` detachment. `/*` enforces `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`; `/preview.html` detaches and sets `SAMEORIGIN`, `frame-ancestors 'self'`, and `X-Robots-Tag: noindex`; `/consumer.html` adds `X-Robots-Tag: noindex` while keeping `DENY`; `/NOTICE`, `/LICENSES/*`, and `/dependencies.md` emit `Content-Type: text/plain; charset=utf-8`. Never add a `/*.tgz` rule.
- **Media prefix & notices:** Route all `/screens/` references through `src/lib/media.ts` (`VITE_MEDIA_BASE`) as the R2 offload escape hatch. Keep canonical notices only at root `NOTICE` and `LICENSES/*`; Vite dev middleware and client build emission expose them at `/NOTICE` and `/LICENSES/*` alongside `/dependencies.md` without duplicating files into `public/`.

## Authorship

Preserve existing human authorship and required third-party license notices. Never add AI author, co-author, or contributor credit, credit trailers, generated-by lines, or session links in commits, code, or documentation. The `Quality-change:` trailer that `docs/testing.md` requires is not credit: add it where that rule applies.

## Agent skills

### Issue tracker

Track issues and specs in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

This repo has a single domain context. See `docs/agents/domain.md`.
