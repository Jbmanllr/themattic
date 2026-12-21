import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import * as prettier from "prettier"
import {
  buildUrlInventory,
  checkCrossLinks,
  checkDocExamples,
  checkGitRedirects,
  checkInternalLinks,
  checkReferenceCoverage,
  checkUrlsAndRedirects,
  extractCliSpec,
  formatUrlInventory,
  runAllDocChecks,
  slugifyHeading,
  writeUrlInventory,
} from "../../scripts/check-docs.ts"
import { gitEnvForCwd } from "../../scripts/ci-gate-integrity.ts"

const ROOT = resolve(import.meta.dirname, "../..")

function writeFile(rootDir: string, relPath: string, content: string): void {
  const fullPath = join(rootDir, relPath)
  mkdirSync(dirname(fullPath), { recursive: true })
  writeFileSync(fullPath, content, "utf8")
}

function git(cwd: string, args: string[]): string {
  return execFileSync("git", ["-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
    stdio: "pipe",
    env: {
      ...gitEnvForCwd(),
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  })
}

function createTempDocsRepo(options: { withNodeModules?: boolean } = {}): {
  dir: string
  cleanup: () => void
} {
  const { withNodeModules = false } = options
  const dir = mkdtempSync(join(tmpdir(), "themattic-check-docs-"))

  if (withNodeModules) {
    symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"))
  }

  writeFile(
    dir,
    "src/vite-env.d.ts",
    `/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_MEDIA_BASE?: string
  readonly VITE_DECLARATION_ONLY?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
`
  )
  writeFile(
    dir,
    "src/lib/media.ts",
    `// VITE_COMMENT_ONLY should never be treated as a live env var
export const mediaBase = import.meta.env.VITE_MEDIA_BASE ?? ""
`
  )
  writeFile(
    dir,
    "src/components/ui/button.tsx",
    `import type { ComponentProps } from "react"
export function Button(props: ComponentProps<"button">) {
  return <button {...props} />
}
`
  )
  writeFile(
    dir,
    "vite.config.ts",
    `/* VITE_BLOCK_COMMENT_ONLY */
export function readSiteUrl(env: Record<string, string | undefined>) {
  return env.VITE_SITE_URL ?? ""
}
`
  )

  writeFile(
    dir,
    "packages/core/package.json",
    JSON.stringify(
      {
        name: "@themattic/core",
        version: "0.1.0",
        type: "module",
        bin: { themattic: "dist/cli.mjs" },
        style: "./core.css",
        exports: {
          ".": { style: "./core.css", default: "./core.css" },
          "./core.css": "./core.css",
          "./themes/*.css": "./themes/*.css",
          "./rules.json": "./rules.json",
          "./package.json": "./package.json",
        },
      },
      null,
      2
    ) + "\n"
  )

  writeFile(
    dir,
    "packages/core/src/cli.mjs",
    `import { parseArgs } from "node:util"
export function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    strict: true,
    options: {
      from: { type: "string", default: "stock" },
      out: { type: "string", default: "src/components/ui" },
      check: { type: "boolean", default: false },
      replace: { type: "boolean", default: false },
      prune: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  })
  if (positionals.length !== 1 || positionals[0] !== "sync") {
    throw new Error("usage")
  }
  return values
}
`
  )

  writeFile(
    dir,
    "packages/core/stock/card.tsx",
    `export const cls = "[--card-spacing:--spacing(4)]"\n`
  )

  writeFile(
    dir,
    "packages/core/core.css",
    `:root {
  --tm-scale: 100%;
  --tm-spacing-x: 0.25rem;
  --tm-button-clip: border-box;
  --tm-duration: 150ms;
  --tm-zone-accent-foreground: oklch(0.2 0 0);
  --tm-zone-sidebar-accent-foreground: oklch(0.2 0 0);
  --_tm-internal: 1px;
}
[data-tm-surface="card"] {
  padding-inline: var(--card-inline);
}
[data-tm-segmented="true"] {
  gap: var(--card-gap);
}
`
  )

  writeFile(
    dir,
    "packages/core/rules.json",
    JSON.stringify(
      {
        schemaVersion: 1,
        files: {
          "card.tsx": {
            replace: {
              "[--card-spacing:--spacing(4)]": [
                "[--card-spacing:var(--tm-card-space,1rem)]",
                "[--card-inline:var(--tm-card-space,1rem)]",
                "[--card-gap:var(--tm-card-space,1rem)]",
              ],
            },
          },
        },
      },
      null,
      2
    ) + "\n"
  )

  writeFile(
    dir,
    "packages/core/themes/ecrin.css",
    `:root { --tm-badge-edge: 1px; }\n`
  )
  writeFile(
    dir,
    "packages/core/themes/linear.css",
    `:root { --tm-zone-card-surface: oklch(0.98 0 0); }\n`
  )
  writeFile(
    dir,
    "packages/core/themes/nova.css",
    `:root { --tm-scale: 100%; }\n`
  )

  writeFile(
    dir,
    "src/generated/themes.json",
    JSON.stringify(
      {
        Linear: {
          light: {
            "font-sans": '"Inter Variable", sans-serif',
            "font-mono": '"Berkeley Mono", ui-monospace, monospace',
          },
          dark: {},
        },
        Nova: {
          light: {
            "font-sans": "ui-sans-serif, system-ui, sans-serif",
            "font-mono": "ui-monospace, monospace",
          },
          dark: {},
        },
        Écrin: {
          light: {
            "font-sans": '"Source Sans 3 Variable", sans-serif',
            "tm-heading-font": '"Josefin Sans", sans-serif',
          },
          dark: {},
        },
      },
      null,
      2
    ) + "\n"
  )

  writeFile(
    dir,
    "docs/README.md",
    `# Themattic Docs

- [Core quick start](quick-starts/core.md)
- [Why Themattic](learn/01-why-themattic.md)
- [Stock and sync](learn/02-stock-and-sync.md)
- [Sync in CI](guides/sync-components-in-ci.md)
- [Package exports](reference/package-exports.md)
`
  )

  writeFile(
    dir,
    "docs/quick-starts/core.md",
    `# Core quick start

Start with [Why Themattic](../learn/01-why-themattic.md#core) and run [\`themattic sync\`](../reference/cli.md#themattic-sync).

\`\`\`bash
pnpm exec themattic sync --from stock --out src/components/ui --replace
\`\`\`

\`\`\`css
@import "@themattic/core/core.css";
@import "@themattic/core/themes/linear.css";
:root {
  --tm-scale: 105%;
  --tm-zone-card-surface: oklch(0.98 0 0);
}
\`\`\`

\`\`\`tsx
// fold-start
import { Button } from "@/components/ui/button"
// fold-end
export function QuickStartCard() {
  return <Button data-tm-surface="card">Save</Button>
}
\`\`\`
`
  )

  writeFile(
    dir,
    "docs/learn/01-why-themattic.md",
    `# Why Themattic

## Core

Core ships [\`@themattic/core/core.css\`](../reference/package-exports.md#thematticcorecorecss) and [\`@themattic/core/themes/linear.css\`](../reference/presets.md#thematticcorethemeslinearcss).

## What this unlocks

Continue to [Stock and sync](./02-stock-and-sync.md#stock-component).
`
  )

  writeFile(
    dir,
    "docs/learn/02-stock-and-sync.md",
    `# Stock and sync

## Stock component

Builds on [Core](./01-why-themattic.md#core). Run [\`themattic sync\`](../reference/cli.md#themattic-sync) with [\`--check\`](../reference/cli.md#--check).
`
  )

  writeFile(
    dir,
    "docs/guides/sync-components-in-ci.md",
    `# Sync Stock components in CI

See [Stock component](../learn/02-stock-and-sync.md#stock-component). Pass [\`--check\`](../reference/cli.md#--check) to [\`themattic sync\`](../reference/cli.md#themattic-sync).

\`\`\`json
{
  "scripts": {
    "sync:check": "themattic sync --check"
  }
}
\`\`\`
`
  )

  writeFile(
    dir,
    "docs/reference/package-exports.md",
    `# Package exports

## \`@themattic/core\`

\`\`\`css
@import "@themattic/core";
\`\`\`

Default stylesheet entry. See [Core](../learn/01-why-themattic.md#core).

## \`@themattic/core/core.css\`

\`\`\`css
@import "@themattic/core/core.css";
\`\`\`

Explicit stylesheet entry. See [Core](../learn/01-why-themattic.md#core).

## \`@themattic/core/themes/*.css\`

\`\`\`css
@import "@themattic/core/themes/linear.css";
\`\`\`

Preset sheets. See [Core](../learn/01-why-themattic.md#core).

## \`@themattic/core/rules.json\`

\`\`\`json
{
  "schemaVersion": 1
}
\`\`\`

Rules manifest. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`@themattic/core/package.json\`

\`\`\`json
{
  "name": "@themattic/core"
}
\`\`\`

Package metadata. See [Core](../learn/01-why-themattic.md#core).
`
  )

  writeFile(
    dir,
    "docs/reference/cli.md",
    `# CLI

## \`themattic sync\`

\`\`\`bash
themattic sync
\`\`\`

Syncs components. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--from\`

\`\`\`bash
themattic sync --from stock
\`\`\`

Source folder. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--out\`

\`\`\`bash
themattic sync --out src/components/ui
\`\`\`

Output folder. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--check\`

\`\`\`bash
themattic sync --check
\`\`\`

Checks drift. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--replace\`

\`\`\`bash
themattic sync --replace
\`\`\`

Replaces synced files. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--prune\`

\`\`\`bash
themattic sync --prune
\`\`\`

Prunes orphans. See [Stock component](../learn/02-stock-and-sync.md#stock-component).

## \`--help\`

\`\`\`bash
themattic -h
\`\`\`

Shows help via \`-h\` or \`--help\`. See [Core](../learn/01-why-themattic.md#core).

## \`--version\`

\`\`\`bash
themattic -v
\`\`\`

Shows version via \`-v\` or \`--version\`. See [Core](../learn/01-why-themattic.md#core).
`
  )

  writeFile(
    dir,
    "docs/reference/presets.md",
    `# Presets

## \`@themattic/core/themes/ecrin.css\`

\`\`\`css
@import "@themattic/core/themes/ecrin.css";
\`\`\`

- **Surfaces:** Does not declare contextual \`--tm-zone-*\` tokens.
- **Fonts:** Requires \`@fontsource-variable/source-sans-3\` and \`@fontsource/josefin-sans\` (\`@fontsource/josefin-sans/400.css\`, \`@fontsource/josefin-sans/500.css\`, \`@fontsource/josefin-sans/600.css\`, \`@fontsource/josefin-sans/700.css\`). See [Core](../learn/01-why-themattic.md#core).

## \`@themattic/core/themes/linear.css\`

\`\`\`css
@import "@themattic/core/themes/linear.css";
\`\`\`

- **Surfaces:** Declares contextual \`--tm-zone-*\` tokens.
- **Fonts:** Requires \`@fontsource-variable/inter\` (plus optional Berkeley Mono). See [Core](../learn/01-why-themattic.md#core).

## \`@themattic/core/themes/nova.css\`

\`\`\`css
@import "@themattic/core/themes/nova.css";
\`\`\`

- **Surfaces:** Does not declare contextual \`--tm-zone-*\` tokens.
- **Fonts:** System fonts only. See [Core](../learn/01-why-themattic.md#core).
`
  )

  writeFile(
    dir,
    "docs/reference/html-hooks.md",
    `# HTML hooks

## \`data-tm-surface\`

\`\`\`tsx
export function Panel() {
  return <div data-tm-surface="card" />
}
\`\`\`

Supported values: \`page\`, \`dialog\`, \`menu\`, \`card\`, \`sidebar\`, \`selected\`, \`tooltip\`, \`custom\`. See [Core](../learn/01-why-themattic.md#core).

## \`data-tm-segmented\`

\`\`\`tsx
export function Group() {
  return <div data-tm-segmented="true" />
}
\`\`\`

Values \`true\` or \`false\`. See [Core](../learn/01-why-themattic.md#core).
`
  )

  writeFile(
    dir,
    "docs/reference/tokens.md",
    `# Tokens

## \`--card-inline\`

\`\`\`css
:root { --card-inline: 1rem; }
\`\`\`

Card inline padding. See [Core](../learn/01-why-themattic.md#core).

## \`--card-gap\`

\`\`\`css
:root { --card-gap: 1rem; }
\`\`\`

Card inner gap. See [Core](../learn/01-why-themattic.md#core).

## \`--tm-scale\`

\`\`\`css
:root { --tm-scale: 100%; }
\`\`\`

Root scale. See [Core](../learn/01-why-themattic.md#core).

## \`--tm-spacing-x\`

\`\`\`css
:root { --tm-spacing-x: 0.25rem; }
\`\`\`

Horizontal spacing unit. See [Core](../learn/01-why-themattic.md#core).

## \`--tm-card-space\`

\`\`\`css
:root { --tm-card-space: 1rem; }
\`\`\`

Card spacing override. See [Core](../learn/01-why-themattic.md#core).

## \`--tm-zone-*\`

\`\`\`css
:root { --tm-zone-card-surface: oklch(0.98 0 0); }
\`\`\`

Surfaces: \`page\`, \`dialog\`, \`menu\`, \`card\`, \`sidebar\`, \`selected\`, \`tooltip\`, \`custom\`.
Roles: \`surface\`, \`control\`, \`hover\`, \`ink\`, \`muted\`, \`border\`, \`primary\`, \`action-hover\`, \`on-primary\`, \`text\`, \`field\`, \`field-edge\`, \`field-hover\`, \`ring\`, \`active\`, plus \`outline-edge\`.
Direct tokens: \`--tm-zone-accent-foreground\`, \`--tm-zone-sidebar-accent-foreground\`.
See [Core](../learn/01-why-themattic.md#core).

## \`--tm-*\` component token families

\`\`\`css
:root { --tm-button-clip: border-box; }
\`\`\`

Families: \`--tm-badge-*\`, \`--tm-button-*\`, \`--tm-card-*\`, \`--tm-duration\`, \`--tm-scale\`, \`--tm-spacing-*\`. Private \`--_tm-*\` tokens are internal.
See [Core](../learn/01-why-themattic.md#core).
`
  )

  writeFile(
    dir,
    "docs/reference/environment.md",
    `# Environment

## \`VITE_SITE_URL\`

\`\`\`bash
VITE_SITE_URL=https://example.com
\`\`\`

Site origin. See [Core](../learn/01-why-themattic.md#core).

## \`VITE_MEDIA_BASE\`

\`\`\`bash
VITE_MEDIA_BASE=https://media.example.com
\`\`\`

Media prefix. See [Core](../learn/01-why-themattic.md#core).
`
  )

  const inventory = buildUrlInventory(dir)
  writeFile(dir, "docs/urls.json", JSON.stringify(inventory, null, 2) + "\n")
  writeFile(
    dir,
    "docs/redirects.json",
    JSON.stringify({ pages: {}, anchors: {} }, null, 2) + "\n"
  )

  return {
    dir,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}

describe("slugifyHeading", () => {
  it("matches canonical GitHub heading anchors from the docs contract", () => {
    assert.equal(slugifyHeading("`@themattic/core`"), "thematticcore")
    assert.equal(
      slugifyHeading("`@themattic/core/core.css`"),
      "thematticcorecorecss"
    )
    assert.equal(
      slugifyHeading("`@themattic/core/themes/*.css`"),
      "thematticcorethemescss"
    )
    assert.equal(slugifyHeading("`themattic sync`"), "themattic-sync")
    assert.equal(slugifyHeading("`--from`"), "--from")
    assert.equal(slugifyHeading("`data-tm-surface`"), "data-tm-surface")
    assert.equal(slugifyHeading("`--tm-zone-*`"), "--tm-zone-")
    assert.equal(
      slugifyHeading("`--tm-*` component token families"),
      "--tm--component-token-families"
    )
    assert.equal(slugifyHeading("`VITE_SITE_URL`"), "vite_site_url")
    assert.equal(
      slugifyHeading("Using [Core](../learn/01-why-themattic.md) **fast**"),
      "using-core-fast"
    )
  })
})

describe("checkDocExamples", () => {
  it("passes valid TSX with fold markers, CSS, JSON, bash CLI flags, and not-code blocks", () => {
    const repo = createTempDocsRepo({ withNodeModules: true })
    try {
      writeFile(
        repo.dir,
        "docs/guides/not-code-sample.md",
        `# Sample

See [Core](../learn/01-why-themattic.md#core).

\`\`\`tsx not-code
const deliberatelyInvalid: number = "ignored"
\`\`\`

\`\`\`text
Plain text output ...
\`\`\`
`
      )
      const res = checkDocExamples(repo.dir)
      assert.equal(
        res.ok,
        true,
        `Expected pass, got:\n${res.violations.map((v) => `${v.file}:${v.line}: ${v.message}`).join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches TSX type errors, broken PostCSS, invalid theme imports, unknown --tm-* tokens, literal ellipsis in CSS, invalid JSON, unmarked fences, and invalid bash CLI flags", () => {
    const repo = createTempDocsRepo({ withNodeModules: true })
    try {
      writeFile(
        repo.dir,
        "docs/guides/broken-examples.md",
        `# Broken examples

\`\`\`
unmarked fence
\`\`\`

\`\`\`tsx
// fold-start
import { Button } from "@/components/ui/button"
// fold-end
const count: number = "not a number"
export function Bad() {
  return <Button>{count}</Button>
}
\`\`\`

\`\`\`tsx
import "@themattic/core/themes/nonexistent.css"
export const ok = 1
\`\`\`

\`\`\`css
:root { color: red;
\`\`\`

\`\`\`css
@import "@themattic/core/themes/nonexistent.css";
:root {
  --tm-fake-token: 1px;
  color: var(--tm-also-fake);
}
\`\`\`

\`\`\`css
:root {
  ...
}
\`\`\`

\`\`\`json
{ "broken": true, }
\`\`\`

\`\`\`bash
pnpm exec themattic sync --unknown-flag
themattic -z
\`\`\`
`
      )

      const res = checkDocExamples(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map(
        (v) => `${v.file}:${v.line ?? 0}: ${v.message}`
      )
      assert.ok(
        messages.some((m) => /language|info string/i.test(m)),
        `Expected unmarked fence error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) => m.includes("broken-examples.md:11:") && /TS2322/.test(m)
        ),
        `Expected TS2322 at exact doc line 11 in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("broken-examples.md:18:") && /nonexistent\.css/.test(m)
        ),
        `Expected nonexistent theme import error in TSX at line 18 in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => /Unclosed block|CSS syntax/i.test(m)),
        `Expected PostCSS syntax error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("broken-examples.md:27:") && /nonexistent\.css/.test(m)
        ),
        `Expected invalid CSS @import error at line 27 in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--tm-fake-token")),
        `Expected unknown --tm-fake-token error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--tm-also-fake")),
        `Expected unknown var(--tm-also-fake) error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => /\.\.\./.test(m)),
        `Expected CSS ellipsis error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => /JSON/i.test(m)),
        `Expected invalid JSON error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--unknown-flag")),
        `Expected --unknown-flag bash error in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("-z")),
        `Expected -z bash error in:\n${messages.join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches hardened TS import holes, CSS private tokens/@property/@import/@fontsource, strict CLI semantics, and indented/quoted fences", () => {
    const repo = createTempDocsRepo({ withNodeModules: true })
    try {
      writeFile(
        repo.dir,
        "docs/guides/hardened-examples.md",
        `# Hardened examples

\`\`\`ts
export const loadTwoArg = () =>
  import("@themattic/core/themes/missing-two-arg.css", {
    with: { type: "css" },
  })
export const loadTemplate = () =>
  import(\`@themattic/core/themes/missing-template.css\`)
export type BadThemeType = typeof import("@themattic/core/themes/missing-type.css")
import "@fontsource/ibm-plex-mono/999.css"
import "./does-not-exist-local.css"
\`\`\`

\`\`\`css
@import;
@import "@fontsource-variable/nonexistent-font";
@import "@fontsource/ibm-plex-mono/999.css";
@property --tm-fake-prop {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}
@property --_tm-secret-prop {
  syntax: "*";
  inherits: false;
}
:root {
  --_tm-internal: 2px;
  gap: var(--_tm-internal);
}
\`\`\`

\`\`\`bash
themattic
themattic bogus
themattic sync extra-arg
themattic sync --check=bogus
themattic sync --from
themattic sync --from --unknown-after-from
themattic sync --check --replace
themattic sync --check --prune
pnpm --filter=app exec themattic sync --filter-bad
pnpm -F=app exec themattic sync --short-filter-bad
npx --package=@themattic/core themattic sync --pkg-bad
\`\`\`

1. Indented fence inside a list item:

    \`\`\`json
    { "brokenInList": }
    \`\`\`

> Blockquote-nested fence:
> \`\`\`css
> :root {
>   --tm-quoted-fake: 1px;
> }
> \`\`\`
`
      )

      const res = checkDocExamples(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map(
        (v) => `${v.file}:${v.line ?? 0}: ${v.message}`
      )

      for (const expected of [
        "missing-two-arg.css",
        "missing-template.css",
        "missing-type.css",
        "@fontsource/ibm-plex-mono/999.css",
        "./does-not-exist-local.css",
        "Empty or unparseable CSS @import",
        "@fontsource-variable/nonexistent-font",
        "--tm-fake-prop",
        "--_tm-secret-prop",
        "--_tm-internal",
        "Missing subcommand",
        'Unknown "themattic" subcommand "bogus"',
        'Unexpected extra positional argument "extra-arg"',
        'Boolean CLI flag "--check" does not accept a value',
        'CLI option "--from" is missing its required value',
        'CLI option "--from" requires a value before "--unknown-after-from"',
        'Unknown CLI flag "--unknown-after-from"',
        "cannot be combined with --replace",
        "cannot be combined with --prune",
        "--filter-bad",
        "--short-filter-bad",
        "--pkg-bad",
        "Invalid JSON",
        "--tm-quoted-fake",
      ]) {
        assert.ok(
          messages.some((m) => m.includes(expected)),
          `Expected "${expected}" in:\n${messages.join("\n")}`
        )
      }
    } finally {
      repo.cleanup()
    }
  })

  it("fails closed in extractCliSpec when subcommands cannot be extracted", () => {
    const repo = createTempDocsRepo()
    try {
      writeFile(
        repo.dir,
        "packages/core/src/cli.mjs",
        `import { parseArgs } from "node:util"
export function run() {
  return parseArgs({
    options: { check: { type: "boolean", default: false } },
  })
}
`
      )
      assert.throws(
        () => extractCliSpec(repo.dir),
        /Could not extract CLI subcommands/
      )
    } finally {
      repo.cleanup()
    }
  })
})

describe("checkReferenceCoverage", () => {
  it("passes when all 6 Reference files match live code bidirectionally", () => {
    const repo = createTempDocsRepo()
    try {
      const res = checkReferenceCoverage(repo.dir)
      assert.equal(
        res.ok,
        true,
        `Expected pass, got:\n${res.violations.map((v) => `${v.file}:${v.line}: ${v.message}`).join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches missing Reference entries, stale extra entries, mismatched Preset fonts, missing Surface values, and mismatched token families", () => {
    const repo = createTempDocsRepo()
    try {
      // Drop --prune and add stale --bogus in cli.md
      const cliPath = join(repo.dir, "docs/reference/cli.md")
      const cli = readFileSync(cliPath, "utf8").replace(
        "## `--prune`",
        "## `--bogus`"
      )
      writeFileSync(cliPath, cli, "utf8")

      // Mismatch fonts in presets.md: drop inter from linear.css and add bogus font to systemOnly nova.css
      const presetsPath = join(repo.dir, "docs/reference/presets.md")
      const presets = readFileSync(presetsPath, "utf8")
        .replace("`@fontsource-variable/inter`", "System fonts")
        .replace(
          "System fonts only.",
          "Uses `@fontsource-variable/inter` erroneously."
        )
      writeFileSync(presetsPath, presets, "utf8")

      // Drop a Surface value in html-hooks.md
      const hooksPath = join(repo.dir, "docs/reference/html-hooks.md")
      const hooks = readFileSync(hooksPath, "utf8").replace("`tooltip`, ", "")
      writeFileSync(hooksPath, hooks, "utf8")

      // Drop --tm-badge-* and add nonexistent --tm-ghost-* in tokens.md
      const tokensPath = join(repo.dir, "docs/reference/tokens.md")
      const tokens = readFileSync(tokensPath, "utf8").replace(
        "`--tm-badge-*`",
        "`--tm-ghost-*`"
      )
      writeFileSync(tokensPath, tokens, "utf8")

      // Drop VITE_MEDIA_BASE in environment.md
      const envPath = join(repo.dir, "docs/reference/environment.md")
      writeFileSync(
        envPath,
        `# Environment\n\n## \`VITE_SITE_URL\`\n\n\`\`\`bash\nVITE_SITE_URL=https://example.com\n\`\`\`\n\nSee [Core](../learn/01-why-themattic.md#core).\n`,
        "utf8"
      )

      const res = checkReferenceCoverage(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map((v) => `${v.file}: ${v.message}`)
      assert.ok(
        messages.some((m) => m.includes("--prune")),
        `Expected missing --prune in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--bogus")),
        `Expected stale --bogus in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("linear.css") && m.includes("@fontsource-variable/inter")
        ),
        `Expected missing Linear font package in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("nova.css") && m.includes("@fontsource-variable/inter")
        ),
        `Expected bogus Nova font package in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("tooltip")),
        `Expected missing tooltip Surface value in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--tm-badge-*")),
        `Expected missing --tm-badge-* family in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("--tm-ghost-*")),
        `Expected stale --tm-ghost-* family in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("VITE_MEDIA_BASE")),
        `Expected missing VITE_MEDIA_BASE in:\n${messages.join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches extra Reference files, vacuous signature blocks, package-exports drift, preset weight/unlisted/surface drift, prose-only hook/zone checks, and strict 2-way token families", () => {
    const repo = createTempDocsRepo()
    try {
      // Extra unexpected file in docs/reference/
      writeFile(
        repo.dir,
        "docs/reference/extra.md",
        `# Extra\n\n## \`extra\`\n\n\`\`\`bash\nthemattic --help\n\`\`\`\n\nSee [Core](../learn/01-why-themattic.md#core).\n`
      )

      // Missing and stale entries + vacuous text/not-code signature blocks in package-exports.md
      const pkgExportsPath = join(repo.dir, "docs/reference/package-exports.md")
      const pkgExports = readFileSync(pkgExportsPath, "utf8")
        .replace(
          '## `@themattic/core/package.json`\n\n```json\n{\n  "name": "@themattic/core"\n}\n```',
          "## `@themattic/core/stale.json`\n\n```text\nnot a real signature\n```"
        )
        .replace(
          '## `@themattic/core/rules.json`\n\n```json\n{\n  "schemaVersion": 1\n}\n```',
          "## `@themattic/core/rules.json`\n\n```tsx not-code\nconst ignored = 1\n```"
        )
      writeFileSync(pkgExportsPath, pkgExports, "utf8")

      // Presets: drop static weight 700.css, add bogus weight 900.css, drop unlisted Berkeley Mono, flip linear.css Surface scope
      const presetsPath = join(repo.dir, "docs/reference/presets.md")
      const presets = readFileSync(presetsPath, "utf8")
        .replace(
          "`@fontsource/josefin-sans/700.css`",
          "`@fontsource/josefin-sans/900.css`"
        )
        .replace(" (plus optional Berkeley Mono)", "")
        .replace(
          "- **Surfaces:** Declares contextual `--tm-zone-*` tokens.",
          "- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens."
        )
      writeFileSync(presetsPath, presets, "utf8")

      // html-hooks.md: keep "card" only in TSX code block (not prose) and drop "false" from data-tm-segmented
      const hooksPath = join(repo.dir, "docs/reference/html-hooks.md")
      const hooks = readFileSync(hooksPath, "utf8")
        .replace("`card`, ", "")
        .replace(" or `false`", "")
      writeFileSync(hooksPath, hooks, "utf8")

      // tokens.md: drop outline-edge, drop --tm-zone-accent-foreground, add stale single token --tm-bogus, add invalid single-segment wildcard --tm-scale-*
      const tokensPath = join(repo.dir, "docs/reference/tokens.md")
      const tokens = readFileSync(tokensPath, "utf8")
        .replace(", plus `outline-edge`", "")
        .replace("`--tm-zone-accent-foreground`, ", "")
        .replace(
          "`--tm-scale`, ",
          "`--tm-scale`, `--tm-scale-*`, `--tm-bogus`, "
        )
      writeFileSync(tokensPath, tokens, "utf8")

      const res = checkReferenceCoverage(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map((v) => `${v.file}: ${v.message}`)

      for (const expected of [
        "Unexpected extra Reference file",
        'Missing Reference entry for "@themattic/core/package.json"',
        'Stale or unknown Reference entry "@themattic/core/stale.json"',
        "must include a valid fenced signature code block",
        "@fontsource/josefin-sans/700.css",
        "@fontsource/josefin-sans/900.css",
        "Berkeley Mono",
        "must document that it declares contextual --tm-zone-* tokens",
        'missing Surface value "card"',
        'missing value "false"',
        'missing Role "outline-edge"',
        'missing direct zone token "--tm-zone-accent-foreground"',
        'Stale or nonexistent single-segment token "--tm-bogus"',
        'Stale or nonexistent token family "--tm-scale-*"',
      ]) {
        assert.ok(
          messages.some((m) => m.includes(expected)),
          `Expected "${expected}" in:\n${messages.join("\n")}`
        )
      }
    } finally {
      repo.cleanup()
    }
  })

  it("fails closed on missing or malformed src/generated/themes.json without throwing raw errors", () => {
    const repo = createTempDocsRepo()
    try {
      const themesPath = join(repo.dir, "src/generated/themes.json")
      unlinkSync(themesPath)
      const missingRes = checkReferenceCoverage(repo.dir)
      assert.equal(missingRes.ok, false)
      assert.ok(
        missingRes.violations.some((v) =>
          v.message.includes('Missing "src/generated/themes.json"')
        )
      )

      writeFileSync(themesPath, "{ not valid json", "utf8")
      const malformedRes = checkReferenceCoverage(repo.dir)
      assert.equal(malformedRes.ok, false)
      assert.ok(
        malformedRes.violations.some(
          (v) =>
            v.file === "src/generated/themes.json" &&
            v.message.includes("Invalid src/generated/themes.json")
        )
      )
    } finally {
      repo.cleanup()
    }
  })
})

describe("checkCrossLinks", () => {
  it("passes when every Reference mention is linked properly and Learn forward links only appear in final What this unlocks", () => {
    const repo = createTempDocsRepo()
    try {
      const res = checkCrossLinks(repo.dir)
      assert.equal(
        res.ok,
        true,
        `Expected pass, got:\n${res.violations.map((v) => `${v.file}:${v.line}: ${v.message}`).join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches unlinked second mentions, wrong anchor targets, missing Learn links, and forward links in Learn body", () => {
    const repo = createTempDocsRepo()
    try {
      // Second mention of --check unlinked, plus wrong anchor for --replace
      writeFile(
        repo.dir,
        "docs/guides/sync-components-in-ci.md",
        `# Sync in CI

See [Stock component](../learn/02-stock-and-sync.md#stock-component).
First mention [\`--check\`](../reference/cli.md#--check) is linked, second mention \`--check\` is bare.
Wrong target [\`--replace\`](../reference/cli.md#--prune) is broken.
`
      )

      // Forward link inside Learn 01 body (outside final What this unlocks)
      writeFile(
        repo.dir,
        "docs/learn/01-why-themattic.md",
        `# Why Themattic

## Core

Premature link to [Stock](./02-stock-and-sync.md#stock-component).

## What this unlocks

Allowed link to [Stock](./02-stock-and-sync.md#stock-component).
`
      )

      // Reference entry missing a Learn link
      writeFile(
        repo.dir,
        "docs/reference/environment.md",
        `# Environment

## \`VITE_SITE_URL\`

\`\`\`bash
VITE_SITE_URL=https://example.com
\`\`\`

No learn link here.

## \`VITE_MEDIA_BASE\`

\`\`\`bash
VITE_MEDIA_BASE=https://media.example.com
\`\`\`

See [Core](../learn/01-why-themattic.md#core).
`
      )

      // Guide missing Learn link
      writeFile(
        repo.dir,
        "docs/guides/no-learn-link.md",
        `# Orphan guide

Runs [\`themattic sync\`](../reference/cli.md#themattic-sync) without linking to Learn.
`
      )

      const res = checkCrossLinks(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map(
        (v) => `${v.file}:${v.line ?? 0}: ${v.message}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("sync-components-in-ci.md:4:") && m.includes("--check")
        ),
        `Expected unlinked second mention of --check in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("sync-components-in-ci.md:5:") && m.includes("--replace")
        ),
        `Expected wrong anchor error for --replace in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) => m.includes("01-why-themattic.md:5:") && /forward/i.test(m)
        ),
        `Expected forward link error on line 5 in:\n${messages.join("\n")}`
      )
      assert.ok(
        !messages.some((m) => m.includes("01-why-themattic.md:9:")),
        `Final What this unlocks forward link must be allowed, got:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) => m.includes("environment.md") && m.includes("VITE_SITE_URL")
        ),
        `Expected missing Learn link on VITE_SITE_URL in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some((m) => m.includes("no-learn-link.md")),
        `Expected missing Learn link on guide in:\n${messages.join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("strips HTML comments, scans inline HTML <code>, catches same-page Learn forward links, requires #heading on Reference->Learn links, and flags duplicate Reference symbols across files", () => {
    const repo = createTempDocsRepo()
    try {
      // Guide with only a commented-out Learn link + bare HTML <code>--check</code>
      writeFile(
        repo.dir,
        "docs/guides/sync-components-in-ci.md",
        `# Sync in CI

<!-- [Stock component](../learn/02-stock-and-sync.md#stock-component) -->
Pass <code>--check</code> in CI.
`
      )

      // Learn page with same-page forward link in body AND backward same-page link (allowed)
      writeFile(
        repo.dir,
        "docs/learn/01-why-themattic.md",
        `# Why Themattic

## Core

Premature same-page link to [Details](#details).

## Details

Valid backward link to [Core](#core).

## What this unlocks

Continue to [Stock and sync](./02-stock-and-sync.md#stock-component).
`
      )

      // Reference entry whose Learn link lacks #anchor, and another whose Learn link is commented out
      writeFile(
        repo.dir,
        "docs/reference/environment.md",
        `# Environment

## \`VITE_SITE_URL\`

\`\`\`bash
VITE_SITE_URL=https://example.com
\`\`\`

See [Why Themattic](../learn/01-why-themattic.md).

## \`VITE_MEDIA_BASE\`

\`\`\`bash
VITE_MEDIA_BASE=https://media.example.com
\`\`\`

<!-- See [Core](../learn/01-why-themattic.md#core). -->
`
      )

      // Duplicate Reference symbol across files
      writeFile(
        repo.dir,
        "docs/reference/duplicate-symbol.md",
        `# Duplicate

## \`--check\`

\`\`\`bash
themattic sync --check
\`\`\`

See [Core](../learn/01-why-themattic.md#core).
`
      )

      const res = checkCrossLinks(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map(
        (v) => `${v.file}:${v.line ?? 0}: ${v.message}`
      )

      assert.ok(
        messages.some(
          (m) =>
            m.includes("sync-components-in-ci.md:0:") &&
            m.includes("docs/learn/")
        ),
        `Expected commented-out Learn link not to satisfy guide check in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("sync-components-in-ci.md:4:") && m.includes("--check")
        ),
        `Expected inline HTML <code>--check</code> violation in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("01-why-themattic.md:5:") &&
            m.includes('"#details"') &&
            /forward/i.test(m)
        ),
        `Expected same-page forward link error at line 5 in:\n${messages.join("\n")}`
      )
      assert.ok(
        !messages.some((m) => m.includes("01-why-themattic.md:9:")),
        `Same-page backward link at line 9 must be allowed, got:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) => m.includes("environment.md:3:") && m.includes("VITE_SITE_URL")
        ),
        `Expected Learn link without #anchor to fail on VITE_SITE_URL in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("environment.md:11:") && m.includes("VITE_MEDIA_BASE")
        ),
        `Expected commented-out Learn link to fail on VITE_MEDIA_BASE in:\n${messages.join("\n")}`
      )
      assert.ok(
        messages.some(
          (m) =>
            m.includes("duplicate-symbol.md:3:") &&
            m.includes("Duplicate Reference symbol") &&
            m.includes("--check")
        ),
        `Expected cross-file duplicate symbol violation in:\n${messages.join("\n")}`
      )
    } finally {
      repo.cleanup()
    }
  })
})

describe("checkInternalLinks", () => {
  it("passes valid relative links, duplicate heading anchors, and redirect aliases while catching broken files and anchors", () => {
    const repo = createTempDocsRepo()
    try {
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify(
          {
            pages: {},
            anchors: {
              "docs/learn/01-why-themattic.md#legacy-core":
                "docs/learn/01-why-themattic.md#core",
            },
          },
          null,
          2
        ) + "\n"
      )
      writeFile(
        repo.dir,
        "docs/testing.md",
        `# Testing

## Repeat

## Repeat

Valid [alias](learn/01-why-themattic.md#legacy-core), valid [duplicate](#repeat-1), valid [external](https://example.com).
`
      )

      const passRes = checkInternalLinks(repo.dir)
      assert.equal(
        passRes.ok,
        true,
        `Expected pass, got:\n${passRes.violations.map((v) => `${v.file}:${v.line}: ${v.message}`).join("\n")}`
      )

      writeFile(
        repo.dir,
        "docs/testing.md",
        `# Testing

Broken [file](does-not-exist.md) and broken [anchor](learn/01-why-themattic.md#no-such-heading).
`
      )
      const failRes = checkInternalLinks(repo.dir)
      assert.equal(failRes.ok, false)
      assert.ok(
        failRes.violations.some((v) => v.message.includes("does-not-exist.md"))
      )
      assert.ok(
        failRes.violations.some((v) => v.message.includes("no-such-heading"))
      )
    } finally {
      repo.cleanup()
    }
  })

  it("catches empty destinations, multi-line links and ref defs, malformed trailing tokens, broken local images/HTML anchors, and case-mismatched paths", () => {
    const repo = createTempDocsRepo()
    try {
      writeFile(
        repo.dir,
        "docs/testing.md",
        `# Testing

Valid [quoted title](README.md "Docs Root"), [single title](README.md 'Docs'), and [paren title](README.md (Docs)).

Empty [empty]().
Multi-line [broken
across lines](missing-multiline.md).
Multi-line ref [ref link][ml-ref].
Malformed [trailing](README.md unexpected-extra).
Broken image ![diagram](missing-diagram.png).
Broken HTML <a href="missing-html.md">HTML link</a>.
Case mismatch [wrong case](learn/01-Why-Themattic.md).

[ml-ref]:
  missing-ref-target.md
`
      )

      const res = checkInternalLinks(repo.dir)
      assert.equal(res.ok, false)
      const messages = res.violations.map(
        (v) => `${v.file}:${v.line ?? 0}: ${v.message}`
      )

      assert.ok(
        !messages.some((m) => m.includes("testing.md:3:")),
        `Valid titled links must pass, got:\n${messages.join("\n")}`
      )
      for (const expected of [
        "testing.md:5: Empty link destination",
        'testing.md:6: Broken relative link "missing-multiline.md"',
        'testing.md:8: Broken relative link "missing-ref-target.md"',
        "testing.md:9: Malformed link destination",
        'testing.md:10: Broken relative image "missing-diagram.png"',
        'testing.md:11: Broken relative link "missing-html.md"',
        "01-Why-Themattic.md",
      ]) {
        assert.ok(
          messages.some((m) => m.includes(expected)),
          `Expected "${expected}" in:\n${messages.join("\n")}`
        )
      }
    } finally {
      repo.cleanup()
    }
  })
})

describe("URL inventory, redirects, and git history checks", () => {
  it("formats docs/urls.json to match Prettier and catches drift plus dead or cyclic redirects", async () => {
    const repo = createTempDocsRepo()
    try {
      const writtenPath = await writeUrlInventory(repo.dir)
      assert.equal(existsSync(writtenPath), true)
      const raw = readFileSync(writtenPath, "utf8")
      const prettierCheck = await prettier.check(raw, {
        parser: "json",
        tabWidth: 2,
        printWidth: 80,
        endOfLine: "lf",
      })
      assert.equal(prettierCheck, true, "docs/urls.json must match Prettier")
      assert.equal(raw, await formatUrlInventory(buildUrlInventory(repo.dir)))
      assert.equal(checkUrlsAndRedirects(repo.dir).ok, true)

      // Introduce urls.json drift
      writeFile(
        repo.dir,
        "docs/urls.json",
        JSON.stringify({ pages: {} }, null, 2) + "\n"
      )
      const driftRes = checkUrlsAndRedirects(repo.dir)
      assert.equal(driftRes.ok, false)
      assert.ok(driftRes.violations.some((v) => v.check === "urls"))

      // Restore urls.json and add invalid redirects (existing source, missing target, chain/cycle)
      await writeUrlInventory(repo.dir)
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify(
          {
            pages: {
              "docs/README.md": "docs/learn/01-why-themattic.md",
              "docs/old-a.md": "docs/old-b.md",
              "docs/old-b.md": "docs/README.md",
              "docs/dead.md": "docs/missing-target.md",
            },
            anchors: {
              "docs/learn/01-why-themattic.md#core":
                "docs/learn/02-stock-and-sync.md#stock-component",
              "docs/learn/01-why-themattic.md#gone":
                "docs/learn/01-why-themattic.md#nonexistent",
            },
          },
          null,
          2
        ) + "\n"
      )
      const badRedirects = checkUrlsAndRedirects(repo.dir)
      assert.equal(badRedirects.ok, false)
      const msgs = badRedirects.violations.map((v) => v.message)
      assert.ok(msgs.some((m) => m.includes("docs/README.md")))
      assert.ok(msgs.some((m) => m.includes("docs/old-a.md")))
      assert.ok(msgs.some((m) => m.includes("docs/dead.md")))
      assert.ok(
        msgs.some((m) => m.includes("docs/learn/01-why-themattic.md#core"))
      )
      assert.ok(
        msgs.some((m) => m.includes("docs/learn/01-why-themattic.md#gone"))
      )

      // Malformed redirects.pages key formats must be rejected
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify(
          {
            pages: {
              "./docs/leading-dot.md": "docs/README.md",
              "docs/with-hash.md#frag": "docs/README.md",
              "docs/../escape.md": "docs/README.md",
              "README.md": "docs/README.md",
            },
            anchors: {},
          },
          null,
          2
        ) + "\n"
      )
      const badKeys = checkUrlsAndRedirects(repo.dir)
      assert.equal(badKeys.ok, false)
      const keyMsgs = badKeys.violations.map((v) => v.message)
      for (const badKey of [
        "./docs/leading-dot.md",
        "docs/with-hash.md#frag",
        "docs/../escape.md",
        "README.md",
      ]) {
        assert.ok(
          keyMsgs.some((m) => m.includes(badKey)),
          `Expected malformed pages key "${badKey}" error in:\n${keyMsgs.join("\n")}`
        )
      }
    } finally {
      repo.cleanup()
    }
  })

  it("enforces git base-ref redirects for deleted pages, anchors, and committed redirects while validating current manifests even before urls.json existed", async () => {
    const repo = createTempDocsRepo()
    try {
      git(repo.dir, ["init", "-b", "main"])
      // Initial commit WITHOUT docs/urls.json
      unlinkSync(join(repo.dir, "docs/urls.json"))
      git(repo.dir, ["add", "."])
      git(repo.dir, ["commit", "-m", "Initial without urls.json"])

      // Drifted docs/urls.json must still fail even when base ref lacks docs/urls.json
      writeFile(
        repo.dir,
        "docs/urls.json",
        JSON.stringify({ pages: {} }, null, 2) + "\n"
      )
      const noBaseDrifted = checkGitRedirects("main", repo.dir)
      assert.equal(noBaseDrifted.ok, false)
      assert.ok(noBaseDrifted.violations.some((v) => v.check === "urls"))
      assert.ok(
        noBaseDrifted.skippedReason &&
          /docs\/urls\.json/.test(noBaseDrifted.skippedReason)
      )

      await writeUrlInventory(repo.dir)
      const noBaseUrls = checkGitRedirects("main", repo.dir)
      assert.equal(noBaseUrls.ok, true)
      assert.ok(
        noBaseUrls.skippedReason &&
          /docs\/urls\.json/.test(noBaseUrls.skippedReason),
        "Expected explicit skippedReason when base ref lacks docs/urls.json"
      )

      // Commit docs/urls.json on main
      git(repo.dir, ["add", "docs/urls.json"])
      git(repo.dir, ["commit", "-m", "Add urls.json"])

      // Branch: delete a page AND rename an anchor without redirects
      git(repo.dir, ["checkout", "-b", "remove-doc"])
      unlinkSync(join(repo.dir, "docs/guides/sync-components-in-ci.md"))
      writeFile(
        repo.dir,
        "docs/learn/02-stock-and-sync.md",
        `# Stock and sync\n\n## Renamed stock heading\n\nBuilds on [Core](./01-why-themattic.md#core).\n`
      )
      await writeUrlInventory(repo.dir)

      const missingRedirects = checkGitRedirects("main", repo.dir)
      assert.equal(missingRedirects.ok, false)
      assert.ok(
        missingRedirects.violations.some((v) =>
          v.message.includes("docs/guides/sync-components-in-ci.md")
        )
      )
      assert.ok(
        missingRedirects.violations.some((v) =>
          v.message.includes("docs/learn/02-stock-and-sync.md#stock-component")
        )
      )

      // Add valid page redirect and anchor alias -> passes!
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify(
          {
            pages: {
              "docs/guides/sync-components-in-ci.md": "docs/README.md",
            },
            anchors: {
              "docs/learn/02-stock-and-sync.md#stock-component":
                "docs/learn/02-stock-and-sync.md#renamed-stock-heading",
            },
          },
          null,
          2
        ) + "\n"
      )
      const withRedirects = checkGitRedirects("main", repo.dir)
      assert.equal(
        withRedirects.ok,
        true,
        `Expected pass with valid redirects, got:\n${withRedirects.violations.map((v) => v.message).join("\n")}`
      )

      // Commit those redirects as a new base, then verify deleting a committed redirect fails!
      git(repo.dir, ["add", "-A"])
      git(repo.dir, ["commit", "-m", "Commit redirects"])
      git(repo.dir, ["checkout", "-b", "delete-committed-redirects"])
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify({ pages: {}, anchors: {} }, null, 2) + "\n"
      )
      const deletedRedirects = checkGitRedirects("remove-doc", repo.dir)
      assert.equal(deletedRedirects.ok, false)
      assert.ok(
        deletedRedirects.violations.some((v) =>
          v.message.includes(
            'Removed committed page redirect "docs/guides/sync-components-in-ci.md"'
          )
        ),
        `Expected deleted committed page redirect error in:\n${deletedRedirects.violations.map((v) => v.message).join("\n")}`
      )
      assert.ok(
        deletedRedirects.violations.some((v) =>
          v.message.includes(
            'Removed committed anchor redirect "docs/learn/02-stock-and-sync.md#stock-component"'
          )
        ),
        `Expected deleted committed anchor redirect error in:\n${deletedRedirects.violations.map((v) => v.message).join("\n")}`
      )

      // Restoring the deleted page and anchor allows removing their committed redirects
      writeFile(
        repo.dir,
        "docs/guides/sync-components-in-ci.md",
        `# Sync Stock components in CI\n\nSee [Core](../learn/01-why-themattic.md#core).\n`
      )
      writeFile(
        repo.dir,
        "docs/learn/02-stock-and-sync.md",
        `# Stock and sync\n\n## Stock component\n\n## Renamed stock heading\n\nBuilds on [Core](./01-why-themattic.md#core).\n`
      )
      await writeUrlInventory(repo.dir)
      const restored = checkGitRedirects("remove-doc", repo.dir)
      assert.equal(
        restored.ok,
        true,
        `Expected pass after restoring page & anchor, got:\n${restored.violations.map((v) => v.message).join("\n")}`
      )

      // Switch back to remove-doc and verify redirecting a removed anchor to its parent page (no #anchor)
      unlinkSync(join(repo.dir, "docs/guides/sync-components-in-ci.md"))
      git(repo.dir, ["checkout", "-f", "remove-doc"])
      writeFile(
        repo.dir,
        "docs/redirects.json",
        JSON.stringify(
          {
            pages: {
              "docs/guides/sync-components-in-ci.md": "docs/README.md",
            },
            anchors: {
              "docs/learn/02-stock-and-sync.md#stock-component":
                "docs/learn/02-stock-and-sync.md",
            },
          },
          null,
          2
        ) + "\n"
      )
      assert.equal(checkGitRedirects("main", repo.dir).ok, true)

      // GIT_DIR / GIT_WORK_TREE hook env pollution must not hijack checkGitRedirects
      const prevGitDir = process.env.GIT_DIR
      const prevGitWorkTree = process.env.GIT_WORK_TREE
      try {
        process.env.GIT_DIR = join(ROOT, ".git")
        process.env.GIT_WORK_TREE = ROOT
        const underHookEnv = checkGitRedirects("main", repo.dir)
        assert.equal(
          underHookEnv.ok,
          true,
          `Expected checkGitRedirects to ignore GIT_DIR/GIT_WORK_TREE pollution, got:\n${underHookEnv.violations.map((v) => v.message).join("\n")}`
        )
      } finally {
        if (prevGitDir === undefined) delete process.env.GIT_DIR
        else process.env.GIT_DIR = prevGitDir
        if (prevGitWorkTree === undefined) delete process.env.GIT_WORK_TREE
        else process.env.GIT_WORK_TREE = prevGitWorkTree
      }

      // Nonexistent base ref must fail closed
      assert.throws(
        () => checkGitRedirects("nonexistent-ref", repo.dir),
        /Failed to resolve git base ref/
      )
    } finally {
      repo.cleanup()
    }
  })

  it("exposes runAllDocChecks and enforces CLI exit codes 0, 1, and 2", () => {
    const repo = createTempDocsRepo({ withNodeModules: true })
    try {
      const allOk = runAllDocChecks(repo.dir)
      assert.equal(
        allOk.ok,
        true,
        `Expected all checks to pass on fixture, got:\n${allOk.violations.map((v) => `${v.file}:${v.line}: [${v.check}] ${v.message}`).join("\n")}`
      )

      // Test CLI argument validation directly against scripts/check-docs.ts
      const badFlag = spawnSync(
        process.execPath,
        [join(ROOT, "scripts/check-docs.ts"), "--unknown"],
        { cwd: ROOT, encoding: "utf8" }
      )
      assert.equal(badFlag.status, 2)

      const conflictFlags = spawnSync(
        process.execPath,
        [
          join(ROOT, "scripts/check-docs.ts"),
          "--write-urls",
          "--check-redirects",
          "--base",
          "main",
        ],
        { cwd: ROOT, encoding: "utf8" }
      )
      assert.equal(conflictFlags.status, 2)

      const strayBase = spawnSync(
        process.execPath,
        [join(ROOT, "scripts/check-docs.ts"), "--base", "main"],
        { cwd: ROOT, encoding: "utf8" }
      )
      assert.equal(strayBase.status, 2)

      // Stage script inside temp repo to test exit 0 and exit 1 end-to-end
      mkdirSync(join(repo.dir, "scripts"), { recursive: true })
      mkdirSync(join(repo.dir, "packages/core/gen"), { recursive: true })
      mkdirSync(join(repo.dir, "src/inspector"), { recursive: true })
      symlinkSync(
        join(ROOT, "packages/core/node_modules"),
        join(repo.dir, "packages/core/node_modules")
      )
      copyFileSync(
        join(ROOT, "scripts/check-docs.ts"),
        join(repo.dir, "scripts/check-docs.ts")
      )
      copyFileSync(
        join(ROOT, "scripts/lib.ts"),
        join(repo.dir, "scripts/lib.ts")
      )
      copyFileSync(
        join(ROOT, "scripts/ci-gate-integrity.ts"),
        join(repo.dir, "scripts/ci-gate-integrity.ts")
      )
      copyFileSync(
        join(ROOT, "packages/core/gen/io.mjs"),
        join(repo.dir, "packages/core/gen/io.mjs")
      )
      copyFileSync(
        join(ROOT, "src/fontCatalog.ts"),
        join(repo.dir, "src/fontCatalog.ts")
      )
      copyFileSync(
        join(ROOT, "src/inspector/fontHints.ts"),
        join(repo.dir, "src/inspector/fontHints.ts")
      )

      const writeRun = spawnSync(
        process.execPath,
        [join(repo.dir, "scripts/check-docs.ts"), "--write-urls"],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(writeRun.status, 0, writeRun.stderr)

      const passRun = spawnSync(
        process.execPath,
        [join(repo.dir, "scripts/check-docs.ts")],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(passRun.status, 0, passRun.stderr)

      // CLI --check-redirects exit 0 and exit 1 via spawnSync
      git(repo.dir, ["init", "-b", "main"])
      git(repo.dir, ["add", "docs"])
      git(repo.dir, ["commit", "-m", "Commit docs"])
      const redirectPassRun = spawnSync(
        process.execPath,
        [
          join(repo.dir, "scripts/check-docs.ts"),
          "--check-redirects",
          "--base",
          "main",
        ],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(redirectPassRun.status, 0, redirectPassRun.stderr)

      unlinkSync(join(repo.dir, "docs/guides/sync-components-in-ci.md"))
      const writeAfterDelete = spawnSync(
        process.execPath,
        [join(repo.dir, "scripts/check-docs.ts"), "--write-urls"],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(writeAfterDelete.status, 0, writeAfterDelete.stderr)

      const redirectFailRun = spawnSync(
        process.execPath,
        [
          join(repo.dir, "scripts/check-docs.ts"),
          "--check-redirects",
          "--base",
          "main",
        ],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(redirectFailRun.status, 1)
      assert.match(redirectFailRun.stderr, /sync-components-in-ci\.md/)

      writeFile(
        repo.dir,
        "docs/guides/sync-components-in-ci.md",
        `# Broken\n\n\`\`\`json\n{ bad }\n\`\`\`\n`
      )
      const failRun = spawnSync(
        process.execPath,
        [join(repo.dir, "scripts/check-docs.ts")],
        { cwd: repo.dir, encoding: "utf8", env: gitEnvForCwd() }
      )
      assert.equal(failRun.status, 1)
      assert.match(failRun.stderr, /sync-components-in-ci\.md:\d+:/)
    } finally {
      repo.cleanup()
    }
  })
})
