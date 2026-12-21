# Workspace and package boundaries for Studio and Core

Promote **Studio** directly to the repository root and organize reusable code as a `pnpm` workspace (`packages: ["packages/*"]`) with two workspace packages: the publishable `@themattic/core` (`packages/core`) and a private internal `@themattic/theme` (`packages/theme`, `"private": true`). **Core** owns its CSS/rule/theme generators, `reference/` baselines, and the canonical **Stock components** (`packages/core/stock/`, excluded from npm `files`); generated **Core** outputs, **Studio** manifests (`src/generated/`), and **Studio**'s **Synced adapters** (`src/components/ui/`) remain committed in git and verified by CI drift checks, while `.tgz` archives and test `fixture/` stay gitignored.

## Considered Options

- **Monorepo split (`apps/studio` + `packages/core`):** Keeps root `package.json` purely orchestration, but adds directory nesting and extra Vite/hosting/shadcn root configuration without a second web app to justify it.
- **Flat single-package repo (`link:package`):** Mirrors the `prototypes/core-lab/` prototype, but mixes **Studio**'s React/Vite/Fontsource/Playwright dependencies with **Core**'s build and CLI dependencies.
- **Folding shared theme/color modules into `packages/core`:** Avoids a second workspace package, but either leaks `culori`, `zod`, and internal editor solver modules into `@themattic/core`'s public npm contract or forces relative cross-package imports.
- **Root `stock/` directory:** Lets **Studio** invoke `themattic sync` with zero `--from` flag, but forces `packages/core`'s rule generator and CLI tests to read outside their own package directory (`../../stock/`).
- **Gitignoring generated CSS, JSON, and Synced adapters:** Reduces diff noise in PRs, but breaks `pnpm dev` and `tsc -b` on a fresh checkout until codegen runs and hides generated CSS/rule diffs during code review.

## Consequences

- **Strict one-way dependency DAG:** Root **Studio** depends on `@themattic/theme` (`dependencies`) and `@themattic/core` (`workspace:*`). `packages/core` depends on `@themattic/theme` only in `devDependencies` (build-time codegen), keeping the published `@themattic/core` package free of runtime dependencies.
- **Standalone Core builds:** Running `@themattic/core`'s build writes only inside `packages/core/` (`core.css`, `rules.json`, `themes/*.css`, and gitignored `dist/cli.mjs`) and never reads or writes **Studio**'s `src/`. Root `pnpm gen` (`scripts/gen.ts`) passes `metaOut: "src/generated"` in-process to `runThemes` (matching `--meta-out src/generated` on standalone `themes.mjs`) for **Studio**'s catalog manifests (`themes.json`, `collection.json`, `profiles.json`), runs `scripts/gen-keys.ts` for `src/generated/keys.json` (combining **Core**'s serialized `rules.json`/`core.css` with exported `@themattic/theme` runtime tokens and **Studio** font token keys), and syncs `packages/core/stock/` into `src/components/ui/`.
- **No redundant coverage manifest:** **Studio** derives adapter counts directly from `@themattic/core`'s `rules.json` instead of generating a separate `coverage.json`.
- **Workspace-wide root entry point:** Developers and CI run `dev`, `build`, `gen`, `sync`, `typecheck`, `lint`, `format`, `check`, and `test` from repository root `package.json` with shared TypeScript project references and ESLint/Prettier config.
