# Testing and QA Policy

This document defines **Themattic**'s four-tier automated verification pyramid (T0–T4), browser baseline matrix, `@smoke` ownership, T3 red-`main` and flake/quarantine rules, the manual pre-launch QA checklist, and the authoritative `## Quality register`.

## Verification tiers (T0–T4)

| Tier                            | Command / Workflow                                 | Scope                                                                                                                                                                                                                                                                                                                        | Budget            | When it runs                                                                 |
| ------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------- |
| **T0** Inner loop               | Touched test file + `pnpm typecheck`               | Fast feedback on the unit, script, or spec being edited                                                                                                                                                                                                                                                                      | Seconds           | Continuously while editing                                                   |
| **T1** Quick local & CI floor   | `pnpm check` (`.githooks/pre-push`, `ci.yml` `t1`) | `format:check`, `lint`, `typecheck`, read-only `gen:check`, `test:unit` (`@themattic/theme`, unified `node --test tests/unit/*.test.ts` including architecture invariants, `@themattic/core`), local `.only` guard (`ci-gate-integrity.mjs --check-only`), plus CI diff secret scan and a blocking gate-integrity diff check | `<= 2 min` local  | Every `git push` via `.githooks/pre-push`, and first in every ready PR       |
| **T2** Blocking PR gate         | `.github/workflows/ci.yml` → required `gate`       | `t1` → `pnpm build` + `pnpm check:budgets` (uploading `.cloudflare/output/v1/`) → fresh Linux Chromium `pnpm test:smoke` against prebuilt `workerd` + JSON/JUnit report verification → single aggregate `gate` check                                                                                                         | `<= 8 min` target | Every ready pull request into `main` (required check `gate`, `strict: true`) |
| **T3** Post-merge full backstop | `.github/workflows/full.yml`                       | `pnpm build` + `pnpm check:budgets`, fresh Linux **Chromium + WebKit** `pnpm test:e2e` (Core CSS + 19 migrated E2E + 3 QA sign-off suites), `pnpm test:audit` (4 heavy visual/layout/contrast audits), non-blocking `pnpm test:quarantine`, and `pnpm audit`                                                                 | As needed         | Every push to `main` and manual `workflow_dispatch`                          |
| **T4** Release verification     | `.github/workflows/publish-core.yml`               | Clean-cache `pnpm test:pack` (isolated temp-dir Vite + Tailwind v4 consumer, zero `typescript`, Chromium + WebKit) + Node `20.18+` CLI smoke test inside protected `npm-release`                                                                                                                                             | As needed         | `core-v*` tags and manual `workflow_dispatch` before npm OIDC publish        |

### Local hook setup

Repository root `package.json` configures `"prepare": "git config core.hooksPath .githooks || true"`, wiring the native executable `.githooks/pre-push` hook that runs `pnpm check`. There is intentionally **no `pre-commit` hook** and **no `husky`** dependency.

### Honest scopes (what runs, what skips, and what green proves)

| PR / Event kind                                                                                           | Runs                                                                            | Skipped (and why)                                                                              | What green proves                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Draft PR**                                                                                              | `plan`, `gate`                                                                  | `prose`, `t1`, `build`, `smoke` (work in progress)                                             | **Never green** — `gate` exits `1` with `"draft — not checked"` so a newly readied PR cannot inherit a stale pass                                              |
| **Prose-only PR** (`docs/**`, root `*.md`, `GLOSSARY.md`; explicitly excluding `packages/core/README.md`) | `plan`, `prose` (`format:check`, diff secret scan, gate-integrity diff), `gate` | `t1` code checks, `build`, `smoke` (no built/packaged/runtime files changed)                   | Formatting, secret hygiene, and policy-edit acknowledgement; `packages/core/README.md` is excluded because it ships in the npm tarball                         |
| **Ready code PR**                                                                                         | `plan`, `t1`, `build` + `check:budgets`, Linux Chromium `smoke`, `gate`         | Full WebKit matrix, heavy multi-preset sweeps/audits, and `pnpm audit` (left to T3 post-merge) | Static hygiene, zero codegen drift, unit/CLI contracts, asset ceilings, and every blocking Chromium `@smoke` contract on the exact prebuilt `workerd` artifact |
| **Mainline merge (`main`)**                                                                               | Full T3 (`full.yml`)                                                            | T4 tarball release checks (`publish-core.yml`)                                                 | Full Chromium + WebKit E2E parity, 216-label motif contrast, Linear pixel parity, 20-screen × 23-Preset layout matrix, and dependency advisories               |

## Browser matrix and canonical raster baseline

- **Canonical deterministic baseline:** Linux CI Playwright bundled **Chromium** and **WebKit** (`pnpm exec playwright install --with-deps`, installed fresh per CI job — only the `pnpm` store is cached across runs, keyed on `pnpm-lock.yaml`). Never treat macOS system Chrome as the baseline.
- **Project scope (`playwright.config.ts`):**
  - `chromium`: runs all specs (`packages/core/tests/*.spec.mjs`, `tests/e2e/*.spec.ts`, `tests/audit/*.spec.ts`).
  - `webkit`: runs all Core CSS specs, all E2E specs (including native `<video>`/`<audio>` `206` playback), and `directions`, `motif-contrast`, and `linear-pixels` audits. `examples-layout.spec.ts` is scoped to `chromium` only.
  - **Firefox** is excluded from CI and Playwright projects.
- **Managed `workerd` runtime:** `playwright.config.ts` starts `pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort` against prebuilt `.cloudflare/output/v1/` (`baseURL: "http://127.0.0.1:4173"`), eliminating manual server startup and testing the real Cloudflare Workers Static Assets router, `_headers`, and RFC 7233 byte-range Worker.
- **Structured reporting:** Every Playwright run writes `test-results/results.json`, `test-results/junit.xml`, and `playwright-report/` (`open: "never"`). Diagnostic screenshots write exclusively into `test-results/` — zero CWD screenshot dumps.

## `@smoke` blocking journeys and owners

Every T2 blocking journey is tagged `@smoke` and runs on Linux Chromium against prebuilt `workerd` via `pnpm test:smoke`.

| Area                                                     | Spec file(s)                                                                                                    | Coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Owner             |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1. Core CSS & Tailwind cascade                           | `packages/core/tests/paint-scope.spec.mjs`, `packages/core/tests/utilities.spec.mjs`                            | Paint scopes, interactive states, nested glass, forced-colors, unthemed frames, Tailwind spacing/height utility overrides                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Core maintainer   |
| 2. `workerd` hosting, routes, headers & Range media      | `tests/e2e/hosting-and-media.spec.ts`                                                                           | Clean lowercase paths, `/overview` → `/`, URL hash never selects the route, `htmlHandling: "none"`, `_headers` (`DENY`/`SAMEORIGIN`/`noindex`/`immutable`/`text/plain`), RFC 7233 `206` & `416` on `.mp4`/`.mp3`, `/NOTICE` + `/LICENSES/*` + `/dependencies.md`, `/favicon.svg` + `/og-image.png`, zero first-paint dark flash                                                                                                                                                                                                                                                                                                                                                                    | Studio maintainer |
| 3. Studio chrome a11y, contrast & viewports              | `tests/e2e/studio-a11y-and-ux.spec.ts`, `tests/e2e/inspector.spec.ts`, `tests/e2e/viewport.spec.ts`             | Computed Light/Dark/Match chrome text (`>= 4.5:1`) and focus ring + active control border (`>= 3:1`) contrast, skip links, `Export` ARIA tabs, 5-level layered `Escape`, global shortcuts (`⌘/Ctrl+Z`, `⇧⌘/Ctrl+Z`, `Ctrl+Y`, `⌘/Ctrl+K`), live regions, 5-viewport zero-overflow matrix (`1440×900` down to `320×568`), mobile drawer, `/colors` bottom-sheet, coarse-pointer targets, `prefers-reduced-motion` / `prefers-reduced-transparency` / `prefers-contrast: more` / `forced-colors`                                                                                                                                                                                                     | Studio maintainer |
| 4. Editing, Import/Export, Recovery & Contrast workbench | `tests/e2e/journey.spec.ts`, `tests/e2e/studio-workflows.spec.ts`, `tests/e2e/regressions.spec.ts` (core guard) | Live token editing, file+paste CSS import dry-run/Replace/Merge/undo, shared `OKLCH`/`HEX`/`HSL`/`RGB` format selector + `"Gamut-mapped to sRGB"`, `theme.css`/`shadcn.css`/105-token DTCG/`themattic.json` round-trips + atomic rejection, corrupt `themattic.studio.draft` backup to `themattic.studio.draft.recovery` + reload persistence & ARIA notice focus return, unified `Tokens`+`Generated` `Contrast checks` + `Fix`/`Fix all` + undo, Preset switch notice focus return & Base UI `Imported` option lifecycle, and real pointer-held drag focus-split gesture + unchanged Project re-import wiring (exhaustive Draft state-machine, coalescing, and quota-recovery proofs live in T1) | Studio maintainer |
| 5. Standalone Core consumer invariants                   | `tests/e2e/scope-colors.spec.ts`                                                                                | `/consumer.html?light` & `?dark` contextual **Surfaces**, portals, fields, and `cn` local precedence at `1440×960` and `390×844`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Core maintainer   |

## T3 red-`main` policy

- **Owner action:** A red T3 run on `main` (`full.yml`) is owned by the author of the most recent merged PR in the failing commit range (default fallback: repository maintainer). The owner triages immediately: bisect the commit range since the last green T3 run, open a fix PR or revert the culprit commit before further unrelated merges accumulate.
- **Cap-1-skipped-merge concurrency policy:** `full.yml` cancels superseded in-progress runs on `main` (`cancel-in-progress: true`) so fast consecutive merges do not queue an unbounded backlog. Maintainers must not let more than **1** merge be skipped between completed T3 runs; if consecutive merges skip more than one commit, pause further merges until the active T3 run completes green (or trigger `workflow_dispatch` on the skipped commit).
- **Release & launch gate:** A green T3 run on `main` is mandatory before production launch cutover and before tagging any `@themattic/core` release (`core-v*`).

## Retry, flake, and quarantine policy

- **Retries:** `retries: 0` locally, `retries: 1` in CI (`playwright.config.ts`). Every test that passes only on retry is recorded as `flaky` in `test-results/results.json` and must be investigated — never hide flakes by increasing retries or blindly re-running green.
- **Quarantine rules:**
  - **Cap:** At most **`<= 5`** quarantined tests repository-wide at any time.
  - **Expiry:** Maximum **30 calendar days** from quarantine date.
  - **Required metadata:** Each quarantined entry must list the test ID, GitHub tracking issue, named owner, quarantine date, and 30-day expiry date in the table below.
  - **Execution:** Quarantined tests are tagged `@quarantine` and excluded (`--grep-invert @quarantine`) from blocking T2 (`test:smoke`) and T3 (`test:e2e`, `test:audit`), while continuing to run **non-blocking** in T3 via `pnpm test:quarantine` (`continue-on-error: true`) so every failure stays visible. A test exits quarantine after a clean streak or must be fixed/deleted (with a `Quality-change:` reason) by its expiry date.

### Active quarantine list (0 / 5)

| Test ID | Issue | Owner | Added | Expires (max 30d) |
| ------- | ----- | ----- | ----- | ----------------- |
| _None_  | —     | —     | —     | —                 |

## Manual pre-launch QA checklist (4 items)

Run once before production launch cutover (re-run item 2 on custom-domain handoff):

1. **macOS Safari + VoiceOver:** Keyboard and screen-reader announcement pass across the header, skip links, `Export` ARIA tabs, `Import` dialog, and `Contrast checks`, plus native Safari scrubbing on `/video` and `/music`.
2. **Cold private-window production check:** Load live Cloudflare `*.workers.dev` (and later custom domain) in a cold private window and verify zero first-paint dark flash on `/`, live HTTP security/caching/`noindex` headers, plain-text `/NOTICE` + `/LICENSES/*` + `/dependencies.md`, favicons, and social card unfurl metadata.
3. **Physical mobile touch check:** Verify physical iOS Safari and Android Chrome across `/`, `/themes`, and `/colors` (collapsed boot inspector, overlay drawer + scrim, coarse-pointer target comfort, `/colors` bottom-sheet, zero horizontal bounce).
4. **Figma Variables ingestion spot-check:** Import exported `Light.tokens.json` and `Dark.tokens.json` in Figma (`Variables → Import variables`) and confirm all 105 color tokens per mode ingest cleanly into one collection.

## Quality register

All quantitative floors and gate invariants enforced automatically across T1–T3:

### 1. Asset and bundle budgets (`pnpm check:budgets` → `scripts/check-budgets.mjs`)

| Metric                                                                                | Ceiling        | Exact byte limit | Enforced in                            |
| ------------------------------------------------------------------------------------- | -------------- | ---------------- | -------------------------------------- |
| `index.html` initial JS (gzipped, `<script>` + `modulepreload`)                       | `<= 250 KB` gz | `256,000 B`      | T2 (`ci.yml` `build`), T3 (`full.yml`) |
| `index.html` CSS (gzipped)                                                            | `<= 65 KB` gz  | `66,560 B`       | T2, T3                                 |
| `preview.html` CSS (gzipped)                                                          | `<= 65 KB` gz  | `66,560 B`       | T2, T3                                 |
| `consumer.html` CSS (gzipped)                                                         | `<= 65 KB` gz  | `66,560 B`       | T2, T3                                 |
| Emitted fonts total (`.cloudflare/output/v1/`)                                        | `<= 1.4 MB`    | `1,468,006 B`    | T2, T3                                 |
| Emitted legacy `.woff` / non-`.woff2` fonts                                           | `0` files      | `0`              | T2, T3                                 |
| Emitted non-Latin font subsets (`latin-ext`, `cyrillic`, `greek`, `vietnamese`, etc.) | `0` files      | `0`              | T2, T3                                 |
| `public/screens/` total demo media                                                    | `<= 14 MB`     | `14,680,064 B`   | T2, T3                                 |
| `public/screens/` max single file                                                     | `<= 2 MiB`     | `2,097,152 B`    | T2, T3                                 |

### 2. Generated output zero-drift floor (`pnpm gen:check`)

| Artifact group                                                            | Source of truth                                                                              | Drift tolerance             | Enforced in                        |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------- | ---------------------------------- |
| Core CSS, token-level `rules.json`, 23 theme sheets                       | `packages/core/gen/`, `packages/core/stock/`, `packages/core/reference/`, `@themattic/theme` | `0` diffs (read-only check) | T1 (`pre-push`, `ci.yml` `t1`), T4 |
| Studio manifests (`src/generated/{themes,collection,profiles,keys}.json`) | `themes.mjs --meta-out`, `scripts/gen-keys.mjs`                                              | `0` diffs (read-only check) | T1                                 |
| 58 Synced adapters (`src/components/ui/*.tsx`)                            | `packages/core/stock/*.tsx` via `themattic sync --check`                                     | `0` diffs / `0` orphans     | T1                                 |

### 3. Visual, contrast, and runtime baselines

| Suite                                                         | Floor / Invariant                                                                                                                                                               | Engine baseline      | Enforced in       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------- |
| All Playwright specs                                          | `0` `pageerror`, `0` `console.error`, `0` `Base UI` warnings, `0` unexpected HTTP `>= 400` responses                                                                            | Chromium + WebKit    | T2, T3            |
| Studio chrome WCAG 2.2 AA (`studio-a11y-and-ux`)              | Text `>= 4.5:1`, focus ring (`>= 2px`) & active control borders `>= 3:1` in Light, Dark, and Match modes                                                                        | Chromium + WebKit    | T2 (`@smoke`), T3 |
| `motif-contrast`                                              | All 216 pixel-sampled motif label backgrounds `>= 4.5:1` (`Prisme` light `--tm-finish-opacity: 82%`, peak glint `50%`)                                                          | Chromium + WebKit    | T3 (`test:audit`) |
| `flagships`                                                   | Computed colors within `<= 1/255` per RGB channel across all 14 gallery Presets × light/dark                                                                                    | Chromium + WebKit    | T3 (`test:e2e`)   |
| `linear-pixels`                                               | Paired shadcn vs reference CSS button width `< 0.01px` and `<= 1/255` max per-RGB-channel deviation                                                                             | Chromium + WebKit    | T3 (`test:audit`) |
| `examples-layout`                                             | All 20 screens × 23 Presets × light/dark × 7 widths (`320`–`1536`): `<= 1px` overflow, `0` overlapping Rove map pins                                                            | Chromium             | T3 (`test:audit`) |
| `directions`                                                  | All 8 direction Presets × light/dark: `52` specimens, `17` portals, WCAG AA contrast, `0` missing slots, `<= 1px` overflow                                                      | Chromium + WebKit    | T3 (`test:audit`) |
| Fix all solver work (`packages/theme/tests/contrast.test.ts`) | `Math.pow` calls (colour math) per solve on the multi-failing fixtures: Tokens exactly `122,638`, Generated exactly `152,154` (wall time target `< 50 ms`, reported, not gated) | Node (`node --test`) | T1 (`test:unit`)  |

### 4. Gate-floor integrity rules

The gate holds still: a change may not quietly weaken its own checks.

- **Hard failures (`scripts/ci-gate-integrity.mjs`):**
  - Any `.only(` annotation in `tests/`, `packages/core/tests/`, or `packages/theme/tests/` fails T1 immediately (locally in `pnpm check` / `.githooks/pre-push` and in CI).
  - Missing, empty, or failing `test-results/results.json` or `test-results/junit.xml` fails `smoke` / `full` immediately.
  - Potential secrets in the PR diff fail `prose` and `t1` immediately.
  - A gate or test-floor change that no `Quality-change:` trailer acknowledges fails `prose` and `t1` on every pull request and every manual `workflow_dispatch` run (`--check-diff`).
- **Explicit `Quality-change:` trailer required:** Any PR that weakens a budget or contrast/layout ceiling, deletes or skips (`test.skip` / `test.fixme`) an existing test, updates quarantine entries, or modifies gate/harness files (`package.json`, `packages/core/package.json`, `packages/theme/package.json`, `eslint.config.js`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.playwright.json`, `tsconfig.ui.json`, `tsconfig.worker.json`, `packages/theme/tsconfig.json`, `packages/core/tsconfig.json`, `playwright.config.ts`, `scripts/check-budgets.mjs`, `scripts/ci-gate-integrity.mjs`, `.githooks/pre-push`, `.github/workflows/ci.yml`, `.github/workflows/full.yml`, `.github/workflows/publish-core.yml`, `docs/testing.md`) must carry the trailer:

  ```text
  Quality-change: <concise reason and owner approval context>
  ```

  - **What CI detects:** a changed gate/harness file, a removed or edited `test(` / `it(` declaration line, or an added `.skip` / `.fixme`. Each is listed in the CI job summary. A renamed gate/harness file counts as changed. A test file renamed to a path a runner still picks up is not a removal; renamed to a path that no runner glob matches (the `node --test` globs of the `package.json` `test` scripts, `testMatch` in `playwright.config.ts`), every declaration in it counts as removed.
  - **PR-level acknowledgement:** one trailer with a reason on the same line, at the start of a line, satisfies the whole PR. It may sit in any commit message of the PR's range or in the PR description; it is not required on each commit. In the PR description, a trailer line inside an HTML comment, a fenced code block or a blockquote is hidden or quoted text and does not count.
  - **Range checked:** on a pull request, exactly its own commits and changes: CI checks out the PR merge commit and takes that commit's first parent, the tip of the base branch, as the base. A manual `workflow_dispatch` run takes the branch's own commits and changes, from its merge base with `origin/main`, for the prose-only classification, the secret scan and the trailer check alike; it has no PR description to read, so only a commit message can carry the trailer there. Run on `main` itself, that range is empty and the full `t1` → `build` → `smoke` path runs.
  - **Clearing a failure:** add the trailer to the PR description and re-run the failed job (CI reads the description live), or push a commit that carries it.
