# Core (`@themattic/core`) Distribution, npm Packaging, and `shadcn/ui` Sync Resilience

> **Research date:** 2026-12-18
> **Issue:** [#8](https://github.com/Jbmanllr/themattic/issues/8)
> **Current baseline inspected:** `prototypes/core-lab/package/` (`package.json`, `sync.mjs`, `sites.mjs`, `core.css`, `rules.json`, `README.md`, `NOTICE`), `prototypes/core-lab/tools/pack.sh`, `prototypes/core-lab/tools/prepare.mjs`, `prototypes/core-lab/tools/cli-test.mjs`, and `prototypes/core-lab/src/inspector/ExportDialog.tsx`.

---

## Executive Summary

| Area | Key Verified Finding | Direct Implication for **Core** Contract |
| --- | --- | --- |
| **1. npm & Tailwind CSS v4** | `themattic` and `@themattic/core` are currently unregistered on `registry.npmjs.org` (`404`), while `thematic` (single `t`) is taken (`200`). npm is ending direct publishing with bypass-2FA Granular Access Tokens (GATs) on **February 28, 2027**; **Trusted Publishing (OIDC)** is the only viable automated direct-publish path after a one-time manual 2FA bootstrap. In Tailwind CSS v4, CSS `exports` must include `"default"` alongside `"style"` (or use string shorthand) to avoid breaking Next.js Turbopack, plus an explicit `./core.css` subpath escape hatch. | Publish scoped `@themattic/core` under a free npm organization (`themattic`), bootstrap v0.1.0 manually with 2FA, then switch CI to OIDC Trusted Publishing with tokens disallowed. Export `"."` with `style` + `default`, `"./core.css"`, `"./themes/*.css"`, and legacy top-level `"style"`. Document Tailwind v4 `@source` / `@source not` rules for `.gitignore`d output or committed `stock/`. |
| **2. Distribution & `shadcn` v4 fit** | `shadcn` CLI v4 (`4.24.1`) now ships `registry:base`, `registry:font`, `registry:theme`, `registry:ui`, zero-server GitHub registries (`owner/repo/item`), `package.json`-declared registries, `--dry-run`/`--diff`/`--view`, and `shadcn apply`. However, **Core** cannot be reduced to a CSS-only `registry:theme` without breaking `cn` (`tailwind-merge`) local utility overrides or losing semver updates for the 1,445-line `core.css`. | Make **npm (`@themattic/core`)** the canonical distribution channel for `core.css`, `themes/*.css`, and the CLI; pair it with a complementary **`shadcn` v4 custom/GitHub registry** (`registry:base` + `registry:font` + `registry:theme`, and optionally pre-adapted `registry:ui` components) rather than shipping static `.tgz` downloads from **Studio**. |
| **3. CLI AST runtime dependency** | **Critical breakage:** `typescript@7.1.2` (currently `latest` on npm, native Go port) replaced its root export with `./lib/version.cjs` (`{ version, versionMajorMinor }`). Current `peerDependencies: { "typescript": ">=5.5" }` accepts TS 7.x and immediately crashes `sites.mjs` (`ts.createSourceFile is not a function`). Meanwhile, `shadcn@4.21.4` itself dropped `ts-morph` in favor of Babel (`@babel/parser`), and `@babel/parser`'s JS runtime has **zero runtime dependencies** (~512–516 KB single pure-JS file). | Remove the `typescript` peer dependency. Bundle pure-JS `@babel/parser` directly into the `themattic` CLI entry (zero runtime `dependencies`, zero `peerDependencies`, zero native bindings) so `pnpm exec`, `npx @themattic/core`, `pnpm dlx`, monorepos, Yarn PnP, and TypeScript 5/6/7 consumers all work identically. |
| **4. Base Nova update resilience** | Upstream `shadcn-ui/ui` compiles `base-nova` from `cn-*` markers + `style-nova.css` via `transform-style-map.ts`, then mutates files again at install time via per-project CLI transformers (`rtl`, `menu`, `font`, `tw-prefix`, `icons`). `style-nova.css` averaged ~2 commits/month in May–Dec 2026 (15 commits), including single-class edits to `Button`, `Card`, and `InputGroup`. Exact whole-string equality in `rules.json` breaks on both upstream churn and same-day consumer `components.json` differences. | Replace whole-string equality matching with **token-level semantic transforms** (order-independent, tolerant of unrelated utility additions/RTL classes, fail-closed on missing target utilities), pin and monitor upstream Base Nova in weekly CI via `shadcn/registry`, and consider offering pre-adapted `registry:ui` snapshots as a drift-free opt-in path. |

---

## 1. npm Registry, Scope Availability, Publishing, and Tailwind CSS v4 Packaging

### 1.1 Scope & package availability on npm (checked 2026-12-18 UTC)

Read-only queries against `https://registry.npmjs.org` show no published package, scope, or maintainer under `themattic`:

| Endpoint / Check | Result (2026-12-18 UTC) | Interpretation |
| --- | --- | --- |
| `GET https://registry.npmjs.org/themattic` (`npm view themattic`) | `404 {"error":"Not found"}` | Unscoped `themattic` has no published package. |
| `GET https://registry.npmjs.org/@themattic%2Fcore` (`npm view @themattic/core`) | `404 {"error":"Not found"}` | `@themattic/core` is unpublished. |
| `GET https://registry.npmjs.org/-/org/themattic/package` | `404 {"error":"Scope not found"}` | No public packages under scope `@themattic`. Control checks against known org `tailwindcss` and known user `isaacs` both returned `200`. |
| `GET https://registry.npmjs.org/-/v1/search?text=themattic` (also `scope:themattic`, `maintainer:themattic`) | `200 {"objects":[],"total":0}` | Zero indexed packages or maintainers. |
| `GET https://registry.npmjs.org/thematic` / `the-mattic` / `themattic-core` | `thematic`: `200` (242 search hits); `the-mattic`: `404`; `themattic-core`: `404` | Single-`t` `thematic` is taken on npm. |

**Verification caveat:** `https://www.npmjs.com/~themattic` and `https://www.npmjs.com/org/themattic` return HTTP `403` to automated HTTP clients due to Cloudflare protection, and `GET https://registry.npmjs.org/-/user/org.couchdb.user:themattic` returns `401` unauthenticated. Consequently, an **empty user account or private-only organization** named `themattic` with zero public packages cannot be 100% ruled out until interactive reservation on npmjs.com.

**Why scoped `@themattic/core` beats unscoped `themattic`:**
- npm's [Package name guidelines](https://docs.npmjs.com/package-name-guidelines/) specifically restrict unscoped names that are spelled similarly to existing packages or risk authorship confusion (and npm's registry moniker check rejects punctuation variants of existing unscoped names; see also [`thekevinscott/putitoutthere#617`](https://github.com/thekevinscott/putitoutthere/issues/617)). With `thematic` already registered, publishing under an organization scope (`@themattic/core`) avoids global namespace collisions and establishes a clean namespace for future packages ([About organization scopes and packages](https://docs.npmjs.com/about-organization-scopes-and-packages/)).
- npm organizations are **free for unlimited public packages** ([Organizations](https://docs.npmjs.com/organizations/), [Creating an organization](https://docs.npmjs.com/creating-an-organization/)).

### 1.2 Publishing a scoped public ESM package in 2026–2027

**Public visibility & manifest requirements:**
- Scoped packages default to **private** visibility ([About scopes](https://docs.npmjs.com/about-scopes/), [Creating and publishing scoped public packages](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/)). Publishing `@themattic/core` publicly requires:
  1. Removing `"private": true` from `prototypes/core-lab/package/package.json`.
  2. Passing `--access public` on the first publish and/or declaring `"publishConfig": { "access": "public" }` in `package.json` ([`package.json` — `publishConfig`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/)).
- **`files` allowlist:** Currently `["*.mjs", "core.css", "rules.json", "themes", "NOTICE", "notices"]` (~812 KB unpacked: 56 KB `core.css`, 140 KB `rules.json`, 540 KB across 23 themes). npm always includes `package.json`, `README*`, `LICENSE*`, `main`, and `bin` entries regardless of `files` ([`package.json` — `files`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/)).
- **Missing metadata in the current prototype `package.json`:** Add a `LICENSE` file in the published package directory along with `"license"`, `"repository"` (required for provenance repository linking), `"homepage"`, `"description"`, and `"engines": { "node": "..." }` (currently `sync.mjs` uses `node:util` `parseArgs`, available since Node 18.3; final floor depends on parser choice in Section 3).
- **`bin` (`themattic`):** `sync.mjs` already has `#!/usr/bin/env node` and executable mode, which npm requires for `bin` scripts ([`package.json` — `bin`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/)). Because the `bin` command name (`themattic`) differs from the unscoped package name (`core`), invocation semantics matter (detailed in Section 3.2).

**Authentication: npm Trusted Publishing (OIDC) vs Granular Access Tokens (GATs):**
- Legacy classic npm tokens were removed in November 2025 ([Using private packages in a CI/CD workflow](https://docs.npmjs.com/using-private-packages-in-a-ci-cd-workflow/)).
- Since August 2026, bypass-2FA Granular Access Tokens can no longer perform account, organization, maintainer, or trusted-publisher management actions ([GitHub Changelog, 2026-07-31](https://blog.github.com/changelog/2026-07-31-restricting-npm-bypass-2fa-granular-access-tokens/)).
- On **December 14, 2026**, npm announced it is targeting **February 28, 2027** to **end direct publishing with bypass-2FA GATs** and automatically expire all bypass-2FA GATs with direct-publish access ([GitHub Changelog, 2026-12-14](https://blog.github.com/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/); corroborated live by the `npm-notice` header returned by `registry.npmjs.org`).
- Therefore, **npm Trusted Publishing (OIDC)** ([Trusted publishing for npm packages](https://docs.npmjs.com/trusted-publishers/)) is the only viable automated CI direct-publishing path going forward:
  - **Requirements:** npm CLI `>= 11.5.1`, Node.js `>= 22.14.0`, GitHub-hosted runners (self-hosted runners are not supported), and `permissions: { id-token: write, contents: read }` in the GitHub Actions workflow. Provenance attestations are generated automatically on GitHub Actions.
  - **Allowed actions (post-Sep 3, 2026):** Newly created trusted publisher configs default to `npm stage publish`; direct `npm publish` and `npm dist-tag` are independent checkboxes that must be explicitly enabled if unattended releases are desired. Alternatively, stage-only trusted publishing requires human 2FA approval (`npm stage approve <stage-id> --otp <code>`) for every release ([About access tokens — stage-only](https://docs.npmjs.com/about-access-tokens/)).
  - **First-publish bootstrap limitation:** npm does **not** support pre-registering a Trusted Publisher before a package exists on the registry ([`npm/cli#8544`](https://github.com/npm/cli/issues/8544); [Trusted publishing docs](https://docs.npmjs.com/trusted-publishers/)). Initial launch of `@themattic/core` requires:
    1. Create the `themattic` npm organization (free plan).
    2. Publish the initial version interactively with maintainer 2FA (`npm publish --access public`).
    3. Configure GitHub Actions as Trusted Publisher in npmjs.com package settings (`Jbmanllr/themattic`, workflow filename e.g. `publish-core.yml`).
    4. Trigger the first OIDC publish **within 2 days** (unvalidated Trusted Publisher configurations expire after 2 days and must be recreated).
    5. Lock package **Settings -> Publishing access** to **"Require two-factor authentication and disallow tokens"** (OIDC Trusted Publishing continues to work with tokens disallowed).

### 1.3 Tailwind CSS v4 `@import` resolution across Vite, Next.js, and PostCSS

**Core constraint:** `prototypes/core-lab/package/core.css` contains Tailwind CSS v4 directives (`@theme static inline`, `@theme inline`, `@custom-variant dark`, `@layer base/components`, and `@utility p-*` / `px-*` / `m-*` ...). It **must** be imported inside the consumer's Tailwind CSS stylesheet (`@import "@themattic/core";` after `@import "tailwindcss";`) so Tailwind compiles those directives in the same CSS graph — not as an independent JS side-effect `import "@themattic/core"`.

How each build stack resolves `@import "@themattic/core"` and `@import "@themattic/core/themes/linear.css"` (verified from primary source code and live package manifests):

| Build Stack | Resolver Implementation | Active Conditions / Fields | Known Pitfalls & Primary Source |
| --- | --- | --- | --- |
| **PostCSS (`@tailwindcss/postcss`) & Tailwind CLI** | `@tailwindcss/node` (`packages/@tailwindcss-node/src/compile.ts`) runs `enhanced-resolve` directly inside Tailwind core ([`tailwindlabs/tailwindcss#14446`](https://github.com/tailwindlabs/tailwindcss/pull/14446)) | `extensions: ['.css']`, `mainFields: ['style']`, `conditionNames: ['style']` | Matches `exports` (`"style"`, `"default"`, or string shorthand) and legacy `"style"` field ([compile.ts](https://github.com/tailwindlabs/tailwindcss/blob/97a5b3ab/packages/@tailwindcss-node/src/compile.ts)). |
| **Next.js (Turbopack & webpack)** | Official Next.js + Tailwind v4 setup uses `@tailwindcss/postcss` ([Tailwind Next.js guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs)), so `@import` inside a Tailwind entry resolves via `@tailwindcss/node`. Outside that path, webpack's `css-import` uses `conditionNames: ['webpack', <mode>, 'style']`, `mainFields: ['style', '...']`, `mainFiles: []` ([webpack resolve docs](https://webpack.js.org/configuration/resolve/)). | `@tailwindcss/node` uses `['style']`; Turbopack CSS resolution **fails** if an `exports` object has `"style"` without `"default"`. | **[`shadcn-ui/ui#10931`](https://github.com/shadcn-ui/ui/issues/10931) (June 2026):** `exports["./tailwind.css"]` having only `"style"` without `"default"` broke Next.js Turbopack with `CssSyntaxError: Can't resolve`. Fixed in `shadcn@4.24.1` via string shorthand `"./tailwind.css": "./dist/tailwind.css"`; `tw-animate-css@1.5.0` uses `{ "style": ..., "default": ... }`. |
| **Vite (`@tailwindcss/vite`)** | `packages/@tailwindcss-vite/src/index.ts` passes Vite's `createIdResolver` as `customCssResolver` ([`tailwindlabs/tailwindcss#15173`](https://github.com/tailwindlabs/tailwindcss/pull/15173)). | `extensions: [".css"]`, `mainFields: ["style"]`, `conditions: ["style", "development|production"]`, `tryIndex: false`. | 1. [`tailwindlabs/tailwindcss#20426`](https://github.com/tailwindlabs/tailwindcss/issues/20426): `@tailwindcss/vite` overwrites user `resolve.conditions` for CSS, so never rely on custom monorepo conditions (like `"source"`) for CSS exports. 2. [`vitejs/vite#23096`](https://github.com/vitejs/vite/issues/23096): Vite 8.1–8.3 SSR builds (`vite build --ssr`) failed with `ENOENT` on bare conditional root exports lacking `"default"` (`tailwindcss`), while explicit CSS subpaths (`tailwindcss/index.css`) succeeded. |
| **Legacy `postcss-import` / older IDE tools** | Legacy `resolve` ignores `package.json` `exports` ([`tailwindlabs/tailwindcss-intellisense#933`](https://github.com/tailwindlabs/tailwindcss-intellisense/issues/933)). | Top-level `"style"` field. | Keeping `"style": "./core.css"` preserves compatibility with tools that ignore `exports`. |

**Recommended `package.json` CSS export configuration:**

```json
{
  "style": "./core.css",
  "exports": {
    ".": {
      "style": "./core.css",
      "default": "./core.css"
    },
    "./core.css": "./core.css",
    "./themes/*.css": "./themes/*.css",
    "./package.json": "./package.json"
  }
}
```

- Including both `"style"` and `"default"` (in that order, per [Node.js conditional exports](https://nodejs.org/api/packages.html)) matches `tw-animate-css@1.5.0`, satisfies `@tailwindcss/node`, `@tailwindcss/vite`, webpack, and Next.js Turbopack (avoiding `shadcn-ui/ui#10931`), while keeping `"default"` last as required by Node.
- Adding `"./core.css": "./core.css"` provides an explicit subpath escape hatch for SSR bundlers (e.g., `vitejs/vite#23096`).
- `"./themes/*.css": "./themes/*.css"` is a standard Node.js [subpath pattern](https://nodejs.org/api/packages.html) whose plain string target matches every condition (`style`, `default`, `import`) across all four stacks. Note that in TypeScript 6.0 / 7.0 (`noUncheckedSideEffectImports: true` by default per [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)), CSS imports should be documented as CSS `@import` statements inside the stylesheet rather than JS/TS side-effect imports.

**Tailwind CSS v4 `@source` & `.gitignore` trap for `themattic sync`:**
- Tailwind CSS v4 automatically **ignores files listed in `.gitignore`** and `node_modules` ([Detecting classes in source files](https://tailwindcss.com/docs/detecting-classes-in-source-files)).
- If a consumer treats `themattic sync`'s generated output (`src/components/ui`) as a build artifact and adds it to `.gitignore`, Tailwind v4 will silently drop every `--tm-*` utility class from those components unless the consumer adds `@source "../components/ui";` (relative to their CSS file).
- Conversely, if `stock/` is committed and not ignored, Tailwind v4 will scan `stock/` too and emit unused stock utility CSS unless excluded with `@source not "../../stock";`. Both behaviors should be explicitly documented in **Core**'s consumer setup guide.

---

## 2. Distribution Channels & `shadcn/ui` Ecosystem Fit

### 2.1 Why **Core** cannot be CSS-only today

In the current implementation (`prototypes/core-lab/package/rules.json`), **Core** rewrites **138 class-list sites across 46 of 58** stock Base Nova `.tsx` files (`77` `cn(...)` calls, `12` `cva` bases, `10` `className` attributes, and `39` `cva` variant/size entries).

Those rewrites exist for a specific CSS cascade reason documented in `package/README.md` and verified in `tools/cli-test.mjs`:
- Stock Base Nova components hardcode Tailwind utilities (`bg-primary`, `hover:bg-primary/80`, `h-8`, `px-2.5`, `rounded-lg`, `ring-3`) in `cva`/`cn`.
- Overriding those properties from `@layer components` via `[data-slot="button"]` loses to Tailwind's `@layer utilities`. Overriding them in unlayered CSS or with `!important` breaks consumer local overrides (`<Button className="h-11 bg-rose-500" />`).
- Rewriting stock literals into Tailwind arbitrary-value utilities backed by `--tm-*` CSS custom properties (`h-[var(--tm-button-height,...)]`, `bg-[color:var(--tm-button-primary,...)]`) keeps **Core**'s defaults inside `@layer utilities` so `cn` (`tailwind-merge`) cleanly lets a consumer's local utility replace only the conflicting slot.
- Additionally, `core.css` is 1,445 lines (56 KB) containing `@theme static inline`, `@theme inline`, `@utility p-*`… overrides, and `@container style(...)` queries — far heavier and more coupled to versioned updates than a flat `:root`/`.dark` token block.

### 2.2 What `shadcn` CLI v4 (`4.24.1`) natively supports

Between March and December 2026, `shadcn` CLI v4 introduced major custom-registry capabilities ([CLI v4 changelog](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4), [`shadcn apply`](https://ui.shadcn.com/docs/changelog/2026-04-shadcn-apply), [`registry.json`](https://ui.shadcn.com/docs/registry/registry-json), [`registry-item.json`](https://ui.shadcn.com/docs/registry/registry-item-json), [schema](https://ui.shadcn.com/schema/registry-item.json)):

1. **Zero-server GitHub registries (`shadcn@4.10.0+`):** Any public GitHub repo with a root `registry.json` (which can compose sub-registries via `include`) works out of the box via `pnpm dlx shadcn@latest add Jbmanllr/themattic/<item>` with tag/SHA pinning (`#v1.0.0`) ([GitHub Registries](https://ui.shadcn.com/docs/registry/github)).
2. **Namespaces & `package.json`-declared registries (`shadcn@4.18.0+`):** Registries can be referenced as `@themattic/<item>` via `components.json`, the official registry index, or declared directly in `package.json` (`#11501`/`#11502`, [`packages/shadcn/src/utils/registries.ts`](https://github.com/shadcn-ui/ui/blob/main/packages/shadcn/src/utils/registries.ts)).
3. **Full design-system payloads (`registry:base` & `registry:style`):** `registry:base` distributes `config` (`style`, `iconLibrary`, `registries`, `tailwind`, `aliases`), `dependencies`/`devDependencies` (e.g., `@themattic/core`), `registryDependencies`, `cssVars`, `css` (including `@import "@themattic/core"`), and `files` in a single `shadcn init` or `shadcn add` invocation ([Registry Examples](https://ui.shadcn.com/docs/registry/examples)).
4. **First-class fonts (`registry:font`):** Supports both `next/font/google` and non-Next.js Fontsource packages (`"dependency": "@fontsource-variable/..."` in [`registry-item.json` schema](https://ui.shadcn.com/schema/registry-item.json)) — directly addressing the manual Fontsource wiring currently required by **Core**'s 14 Collection themes (`package/README.md`).
5. **Safe inspection & updates:** `shadcn add --dry-run`, `--diff`, and `--view` let consumers review diffs before writing files; `shadcn apply --preset <id> --only theme|font` updates theme/font layers without reinstalling components; and `shadcn/registry` provides a stable programmatic API (`getRegistryItems`, `addRegistryItems`, `loadRegistry`) ([API Reference](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/registry/api-reference.mdx)).

### 2.3 Distribution channel comparison

| Channel | Strengths | Limitations / Risks | Fit for **Themattic** |
| --- | --- | --- | --- |
| **npm package (`@themattic/core`) + `themattic sync` CLI** | Semver upgrades (`pnpm update`), lockfile integrity, npm provenance, zero bloat in consumer `globals.css` (`core.css` stays in `node_modules`), preserves consumer `stock/` separation + CI drift gating (`--check`) + custom JSX outside matched sites. | Requires consumer to maintain separate `stock/` and generated `src/components/ui/` directories and run `themattic sync` pre-build; sensitive to upstream Base Nova class drift (Section 4). | **Essential foundation** for CSS (`core.css`, `themes/*.css`) and for teams wanting reproducible stock-to-adapted builds. |
| **`shadcn` v4 Custom / GitHub Registry (`registry:base`, `registry:theme`, `registry:font`, optionally `registry:ui`)** | Idiomatic `shadcn` DX (`shadcn add`, `--dry-run`, `--diff`, `--view`); zero-server hosting via GitHub `registry.json` or **Studio** URL; automates `@themattic/core` install + CSS `@import` + Fontsource/Next font setup; if `registry:ui` is offered, eliminates `stock/` + `themattic sync` entirely for greenfield users. | Inlining `core.css` via `css` JSON would bloat user `globals.css` and lose semver upgrades; serving `registry:ui` requires **Themattic** to publish/maintain adapted component snapshots and consumers take component updates from `@themattic` rather than `@shadcn`. | **High-value complement** to npm — best used to install `@themattic/core` + theme tokens + fonts (`registry:base`/`registry:theme`/`registry:font`), and optionally pre-adapted `registry:ui`. |
| **Downloadable `.tgz` from Studio (`ExportDialog.tsx` today)** | Works offline / air-gapped for prototypes. | No semver upgrades, no Dependabot/Renovate, manual re-download on every bugfix, hardcodes version filename in `ExportDialog.tsx`, awkward to commit or share across teams. | **Retire as primary channel** once `@themattic/core` is on npm (keep only as optional offline fallback if needed). |
| **GitHub Releases (`.tgz` asset or git tag)** | Better auditability and release notes than static Studio `.tgz`; works without npm account. | URL tarball deps (`pnpm add -D https://github.com/...tgz`) lack semver ranges, registry caching, and npm provenance; breaks `npx @themattic/core`. | **Secondary mirror / changelog only**, not a replacement for npm. |

**Bottom line:** npm (`@themattic/core`) and a `shadcn` v4 registry are **complementary, not competing**. `@themattic/core` on npm should own the versioned CSS layer (`core.css`, `themes/*.css`) and CLI; a lightweight `shadcn` v4 registry (`registry:base`, `registry:theme`, `registry:font`, plus optional `registry:ui` snapshots) can layer directly on top by declaring `"dependencies": ["@themattic/core"]` and injecting `@import "@themattic/core";`.

---

## 3. CLI Runtime Dependency Trade-offs (`themattic sync`)

### 3.1 Critical finding: `peerDependencies: { "typescript": ">=5.5" }` is already broken on TypeScript 7

`prototypes/core-lab/package/sites.mjs` (53 lines) imports `ts` from `"typescript"` and calls `ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)` strictly for **syntactic TSX AST parsing** — it performs zero type-checking, module resolution, or `tsconfig.json` loading.

Live verification on `registry.npmjs.org` (2026-12-18) reveals an immediate breaking incompatibility:
- **TypeScript 7.0** (shipped July 8, 2026, native Go port) shipped with **no JavaScript programmatic API** ([Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)).
- **TypeScript 7.1** (shipped December 17, 2026, live on npm as **`typescript@7.1.2` (`latest`)**) introduced a brand-new, incompatible multi-entrypoint IPC API (`typescript/sync`, `typescript/async`, `typescript/ast`) using explicit `Disposable` `API` instances ([Announcing TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/)).
- Inspected live via `https://cdn.jsdelivr.net/npm/typescript@7.1.2/lib/version.cjs`, the root export `"."` of `typescript@7.1.2` contains **only**:
  ```js
  const { version } = require("../package.json");
  exports.version = version;
  exports.versionMajorMinor = "7.1";
  ```
- Because `prototypes/core-lab/package/package.json` declares `"peerDependencies": { "typescript": ">=5.5" }`, any consumer running current `typescript@latest` (`7.1.2`) satisfies the peer range without warning and **crashes at runtime** with `TypeError: ts.createSourceFile is not a function`.
- Capping the peer range to `">=5.5 <7"` only shifts the pain: TS 7 consumers hit `ERESOLVE` / `strictPeerDependencies` errors unless they adopt Microsoft's npm-alias workaround (`"typescript": "npm:@typescript/typescript6@^6.0.2"`).

### 3.2 Package manager, monorepo, and `npx` / `pnpm exec` / `pnx` ergonomics

Beyond TypeScript 7 breakage, relying on a `peerDependency` for a CLI binary introduces multiple resolution traps:
- **`pnpm` isolated linker & monorepos:** pnpm defaults to `nodeLinker: isolated` ([pnpm Node-Modules Settings](https://pnpm.io/settings/node-modules)), `autoInstallPeers: true`, and `resolvePeersFromWorkspaceRoot: true` ([pnpm Peer Dependency Settings](https://pnpm.io/settings/peer-dependencies)). However, projects with `autoInstallPeers: false`, `resolvePeersFromWorkspaceRoot: false`, `strictPeerDependencies: true`, or Yarn PnP fail with `ERR_MODULE_NOT_FOUND` or peer conflicts unless every workspace package explicitly declares a matching `typescript` version.
- **One-off `npx` / `pnpm dlx` (`pnx`) execution:** Both `npx` and `pnpm dlx` install the package into an isolated cache directory outside the project's `node_modules`. With `peerDependencies: { "typescript": ">=5.5" }`, npm/pnpm auto-installs the **highest matching version** (`typescript@7.1.2` — 4.3 MB + ~30 MB Go binary — and broken!). Even capped to `<7`, every cold `npx`/`pnx` invocation downloads **24.3 MB** (`typescript@6.0.2`).
- **Scoped `bin` naming subtlety:** Per [`npm-exec` docs](https://docs.npmjs.com/cli/v11/commands/npm-exec/), because `@themattic/core` has a single `bin` entry (`"themattic": "./sync.mjs"`):
  - When installed locally (`pnpm add -D @themattic/core`): `pnpm exec themattic sync` and `npx themattic sync` both resolve `./node_modules/.bin/themattic`.
  - When **not** installed locally: `npx themattic sync` attempts to fetch the **unscoped** package `themattic` (404 today, or a typosquatting hazard if someone registers `themattic`), whereas `npx @themattic/core sync` and `pnpm dlx @themattic/core sync` automatically run the package's single `bin` entry. Documentation should be explicit about this distinction.

### 3.3 Live-verified AST parser comparison (2026-12-18)

All versions, unpacked sizes, dependency lists, and Node engine floors were queried live from `https://registry.npmjs.org`:

| Option | Version (2026-12-18) | Install Footprint (unpacked) | Native Binaries / `optionalDeps`? | Node Engine | TSX Support & UTF-16 Slice Spans | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **`typescript` (`peerDep >=5.5 <7`)** | `6.0.2` (TS 7.1.2 breaks API) | 0 B in pkg; 24.3 MB in consumer / `npx` cache | No (TS 6); Yes (TS 7, ~30 MB) | `>=14.17` (TS 6) | Full TSX; UTF-16 (`getStart`/`end`) | **Avoid.** Broken on TS 7 (`latest`); forces TS 7 consumers into `@typescript/typescript6` alias workarounds. |
| **`typescript@6` (direct `dep`)** | `6.0.2` | **24.3 MB** | No | `>=14.17` | Full TSX; UTF-16 | **Poor.** Ships a 24 MB deprecated JS compiler solely to extract string literals. |
| **`ts-morph` (direct `dep`)** | `28.0.0` | **14.3 MB** (`ts-morph` + `@ts-morph/common`) + TS | No | Node 20+ | Full TSX | **Avoid.** Heavy wrapper; `shadcn@4.21.4` itself just removed `ts-morph` from `@shadcn/registry` in Oct 2026 ([`#12183`](https://github.com/shadcn-ui/ui/pull/12183), [`#12189`](https://github.com/shadcn-ui/ui/blob/main/packages/registry/CHANGELOG.md)). |
| **`oxc-parser` (direct `dep`)** | `0.163.0` | **~5.6–6.1 MB** (3.22 MB JS + `@oxc-project/types` 45 KB + ~2.4–2.9 MB native binding) | **Yes** (19 platform `optionalDependencies`; WASI fallback needs extra runtime pkgs) | `^20.19.0 \|\| >=22.12.0` | Full TSX; Node N-API bindings convert UTF-8 -> UTF-16 spans (`parseSync`) ([`oxc#10307`](https://github.com/oxc-project/oxc/issues/10307)) | **Overkill & riskier install.** Fast, but pre-1.0 (`0.163.0`) and inherits native `optionalDependencies` hazards (npm `<11.3.0` bug, `--no-optional`, exotic/sandboxed environments — [Oxc troubleshooting](https://oxc.rs/docs/guide/troubleshooting)). |
| **`@babel/parser` v8 (direct `dep`)** | `8.1.8` | **1.44 MB** (`615 KB` parser + `823 KB` `@babel/types`) | **No** (100% pure JS) | `^22.18.0 \|\| >=24.11.0` | Full TSX (`plugins: ["typescript", "jsx"]`); native UTF-16 `start`/`end` ([Babel Parser docs](https://babeljs.io/docs/babel-parser)) | **Strong** if Node 22.18+ floor is acceptable. |
| **`@babel/parser` v7 (direct `dep`)** | `7.29.0` | **4.75 MB** (`2.0 MB` parser + `2.75 MB` `@babel/types`) | **No** (100% pure JS) | `>=6.0.0` | Full TSX; native UTF-16 `start`/`end` | **Strong** if Node 20 LTS support is required. |
| **Bundled `@babel/parser` (v7 or v8) inside `themattic` CLI** | `7.29.0` or `8.1.8` | **~512–516 KB** single JS file (`lib/index.js`); **0 runtime deps**, **0 peerDeps** | **No** (100% pure JS) | `>=20` (v7) or `^22.18 \|\| >=24.11` (v8) | Full TSX; native UTF-16 `start`/`end` | **Recommended.** Best ergonomics across every package manager, TS version, and runtime. |
| `acorn` + `acorn-jsx` + `acorn-typescript` | `8.19.2` / `5.3.2` / `1.4.13` | ~1.13 MB across 3 pkgs | No | `>=0.4.0` | Partial TS (lags modern TS syntax vs Babel) | **Inferior to bundled `@babel/parser`** (larger + weaker TS parity). |
| `meriyah` / `sucrase` / `esbuild` | `7.4.7` / `3.35.1` / `0.28.2` | 1.42 MB / 1.14 MB / native | `esbuild`: Yes | — | `meriyah` lacks TS; `sucrase` & `esbuild` expose no public AST | **Disqualified.** |

**Why bundling `@babel/parser` stands out:**
- Inspected directly in `@babel/parser@8.1.8/package.json` and `7.29.0/package.json`, Babel explicitly notes:
  `"# dependencies": "This package doesn't actually have runtime dependencies. @babel/types is only needed for type definitions."`
- Its entire runtime (`lib/index.js`) is a single **512 KB** (v7.29.0) or **516 KB** (v8.1.8) pure-JavaScript file under the MIT license (easily attributed in `package/notices/`).
- Bundling `@babel/parser` into the published CLI (via Rolldown/Vite/esbuild at pack time) makes `@themattic/core` a **zero-dependency, zero-peerDependency** package (~1.3 MB total unpacked including all 23 themes), eliminating TS 7 breakage, pnpm strict-isolation issues, native binary failures, and slow `npx`/`pnx` cold installs — while matching `shadcn`'s own October 2026 move to Babel for TSX codemods (`shadcn-ui/ui#12183`–`#12189`).
- Note on Babel v7 vs v8: pick `@babel/parser@7.29.0` if **Core** supports Node 20 LTS (matching `shadcn@4.24.1`'s `"engines": { "node": ">=20.18.1" }`), or `@babel/parser@8.1.8` if **Core** sets `"engines": { "node": "^22.18.0 || >=24.11.0" }`.

---

## 4. Upstream `shadcn/ui` Base Nova Update Resilience

### 4.1 How upstream `shadcn/ui` v4 builds and mutates Base Nova

Inspecting `shadcn-ui/ui` directly reveals a **two-stage transformation pipeline** before a Base Nova file lands in a consumer's project:

1. **Registry build time (`apps/v4/scripts/build-registry.mts` + `packages/shadcn/src/styles/transform-style-map.ts`):**
   - Components are authored once in [`apps/v4/registry/bases/base/ui/*.tsx`](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/button.tsx) using intermediate semantic marker classes (`cn-button`, `cn-button-variant-default`, `cn-button-size-sm`, etc.).
   - Style definitions live in `apps/v4/registry/styles/style-nova.css`.
   - [`build-registry.mts`](https://github.com/shadcn-ui/ui/blob/main/apps/v4/scripts/build-registry.mts) runs [`transformStyleMap`](https://github.com/shadcn-ui/ui/blob/5a6702845d014dd5c58fcaf4c77f2ff3864ca6ad/packages/shadcn/src/styles/transform-style-map.ts), which looks up every `cn-*` marker in `style-nova.css`, merges the expanded Tailwind utility classes into `cva(...)`, `className=...`, and `mergeProps(...)`, **strips** non-allowlisted `cn-*` markers, formats the output with Prettier, and publishes `public/r/styles/base-nova/*.json`.
   - Only five markers (`cn-menu-target`, `cn-menu-translucent`, `cn-logical-sides`, `cn-rtl-flip`, `cn-font-heading`) survive registry build so the CLI can process them at install time.
2. **Consumer install time (`shadcn add`):**
   - The `shadcn` CLI runs install-time Babel transformers (`rsc`, `import`, `css-vars`, `cleanup`, `font`, `menu`, `icons`, `asChild`, `tw-prefix`, `rtl` — see [`packages/shadcn/CHANGELOG.md`](https://github.com/shadcn-ui/ui/blob/main/packages/shadcn/CHANGELOG.md), `4.21.4`) tailored to the consumer's `components.json` (`menuColor`, `menuAccent`, `rtl`, `iconLibrary`, `tailwind.prefix`, aliases).

### 4.2 Measured upstream churn & exact-literal drift modes

Querying the live GitHub commit history of `shadcn-ui/ui` (May–December 2026) shows steady, incremental class-string churn in Base Nova:
- **`apps/v4/registry/styles/style-nova.css`:** **15 commits in 7 months** (~2 commits/month), including exact single-token edits to heavily used primitives:
  - `2026-05-29` [`#10807`](https://github.com/shadcn-ui/ui/commit/efdec3ca4523e5edd8a714f633002a7addc203a1): changed `[a]:hover` -> `hover:` on primary button in Nova.
  - `2026-05-29` `#10808`: changed secondary button hover to `hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]` (**Core**'s current `rules.json` already pins this post-May-29 literal).
  - `2026-06-05` `#10872`: reworked `Card` spacing onto `--card-spacing` (also pinned in current `rules.json`).
  - `2026-07-02` `#10430`: migrated `drawer` to `@base-ui/react/drawer`.
  - `2026-09-04` `#11758`: migrated `cn` imports across the registry from `@/lib/utils` to `"cn"` (57 of 58 files in `prototypes/core-lab/stock/` use `from "cn"`).
  - `2026-10-14` `#12307` & `2026-12-07` `#13052`: added new components (`trace`, `code-block`, AI elements) and tweaked `InputGroup` addon popup styling.

**Why current `sync.mjs` + `rules.json` is fragile:**
In `prototypes/core-lab/package/sync.mjs`, every rule checks `locations.filter((l) => l.key === key && l.value === before)` and aborts the entire batch (`process.exit(1)`) on any single mismatch. That creates **two distinct failure modes**:
1. **Upstream temporal drift:** Any single-utility tweak, new `data-*`/`aria-*` modifier, or `prettier-plugin-tailwindcss` sort-order change anywhere inside a 300–500 character `cva`/`cn` literal breaks the whole file and halts `themattic sync`.
2. **Same-day consumer config drift:** Even on the *exact* pinned upstream commit, a consumer whose `components.json` sets `rtl: true`, `menuColor: "inverted"` or `"default-translucent"`, `menuAccent: "bold"`, `tailwind.prefix`, or formats `stock/` with a different Prettier config will produce class literals that fail whole-string equality.
3. **Minor AST edge cases in `sites.mjs`:** `sites.mjs` only matches `StringLiteral` (missing `NoSubstitutionTemplateLiteral`, which `shadcn`'s own `transform-style-map.ts` handles) and carries a positional special case (`filename === "tabs.tsx" && owner === "TabsTrigger"` -> `n.arguments[2]`).

### 4.3 Concrete resilience patterns

| Pattern | How It Works | Drift Eliminated | Trade-offs |
| --- | --- | --- | --- |
| **1. Token-level semantic rules (reuse `prepare.mjs` logic in Core)** | Instead of matching an entire 400-char `before` string verbatim, tokenize each matched AST site's class list on whitespace and apply declarative **token-level match/replace/append rules** (the same targeted replacements `prototypes/core-lab/tools/prepare.mjs` already computes at build time: e.g., replace `bg-primary` -> `bg-[color:var(--tm-button-primary,...)]`, replace `h-8` -> `h-[var(--tm-button-height,...)]`, append `tm-action`). Assert **fail-closed** that every required target token was found once (and fail with a token-level diff if a target utility actually changed upstream). | Class-order drift (Prettier), unrelated upstream class additions (`cursor-pointer`, `aria-*`, `data-*`), and consumer `rtl` / `menu` extra classes. | Slightly more runtime logic in `sync.mjs` than string replacement, and must avoid double-applying if run against already-adapted files (preserved by the generated-file banner + separate `stock/` invariant). Also handles `NoSubstitutionTemplateLiteral`. |
| **2. Pinned upstream baseline + automated upstream watch CI** | Embed the tested `shadcn` / Base Nova commit SHA and per-component digests in **Core** metadata. Run a scheduled weekly GitHub Action using `shadcn/registry`'s `getRegistryItems` against `https://ui.shadcn.com/r/styles/base-nova/<name>.json` to execute `themattic sync --check` against live upstream and auto-open a drift issue/PR *before* consumers hit failures. | Eliminates surprise breakage; turns upstream drift into proactive minor/patch releases of `@themattic/core`. | Requires CI maintenance; consumers still need to update `@themattic/core` when pulling newer Base Nova components. |
| **3. Multi-pattern / versioned fallback rules** | Allow a token rule to declare an ordered list of known upstream patterns for a slot (e.g., pre- and post-`#10808` secondary hover) during transition windows, logging a deprecation note if an older pattern matches. | Prevents hard failures when a consumer mixes older and newly added Base Nova files in `stock/`. | Must be pruned across major versions so rule complexity stays bounded. |
| **4. Optional pre-adapted `registry:ui` channel** | Publish **Core**-adapted Base Nova components via **Themattic**'s `shadcn` v4 registry (`registry.json` / GitHub registry). Consumers install via `shadcn add @themattic/button` and review upgrades via `shadcn add --diff`. | Eliminates consumer-side AST drift entirely for users who choose this channel; **Themattic** reconciles upstream Base Nova updates centrally. | Consumers depend on **Themattic**'s registry cadence rather than running `shadcn add @shadcn/<x>` directly into `stock/`. |

**Explicit anti-patterns to avoid:**
- **Do not depend on upstream's raw `cn-*` base files (`apps/v4/registry/bases/base/ui`):** As confirmed in [`shadcn-ui/ui` Discussions #9590](https://github.com/shadcn-ui/ui/discussions/9590) and [#10236](https://github.com/shadcn-ui/ui/discussions/10236), `cn-*` classes are an internal build intermediate stripped by `build-registry.mts` — not a supported CLI output mode.
- **Do not replace utility rewrites with unlayered `[data-slot="..."]` CSS overrides:** While 57 of 58 stock Base Nova files carry `data-slot` attributes (useful for surface scoping like `data-tm-surface` and structural hooks in `core.css`), overriding Tailwind utilities with unlayered CSS or `!important` breaks consumer local utility overrides via `cn` (`tailwind-merge`).

---

## Decision Inputs for the Downstream **Core** Contract

1. **Package identity & release security:** Reserve the free `themattic` npm organization interactively, publish `@themattic/core` publicly via one-time manual 2FA (`npm publish --access public`), immediately bind GitHub Actions **Trusted Publishing (OIDC)** (validated within 2 days), and disallow token publishing. Add `LICENSE`, `license`, `repository`, `engines`, and `publishConfig.access: "public"`.
2. **CSS export surface:** Export `"."` as `{ "style": "./core.css", "default": "./core.css" }`, `"./core.css": "./core.css"`, `"./themes/*.css": "./themes/*.css"`, `"./package.json": "./package.json"`, plus legacy top-level `"style": "./core.css"`. Document Tailwind v4 `@source` / `@source not` guidance alongside the CSS `@import` snippet.
3. **Channel strategy:** Retire static `.tgz` downloads from **Studio**'s `ExportDialog.tsx` in favor of `pnpm add -D @themattic/core` on npm, and decide whether v1 also ships a companion `shadcn` v4 registry (`registry:base` + `registry:theme` + `registry:font`, and optionally pre-adapted `registry:ui` components).
4. **CLI parser architecture:** Replace `peerDependencies: { "typescript": ">=5.5" }` (broken on `typescript@7.x`) with bundled pure-JS `@babel/parser` (`7.29.0` for Node >=20.18 parity with `shadcn`, or `8.1.8` for Node >=22.18), giving `@themattic/core` zero runtime dependencies and zero peer dependencies.
5. **Sync resilience:** Decide whether to evolve `rules.json` from whole-string equality to token-level semantic transforms (fail-closed on missing target tokens) + weekly upstream Base Nova drift CI, and/or pair it with pre-adapted `registry:ui` distribution.
