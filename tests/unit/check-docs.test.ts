import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  cpSync,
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
  type CheckResult,
  type DocViolation,
} from "../../scripts/check-docs.ts"
import { gitEnvForCwd } from "../../scripts/lib.ts"

const ROOT = resolve(import.meta.dirname, "../..")
const LEARN_CORE_LINK = "See [Core](../learn/01-why-themattic.md#core)."
const LEARN_STOCK_LINK =
  "See [Stock component](../learn/02-stock-and-sync.md#stock-component)."

function writeFile(rootDir: string, relPath: string, content: string): void {
  const fullPath = join(rootDir, relPath)
  mkdirSync(dirname(fullPath), { recursive: true })
  writeFileSync(fullPath, content, "utf8")
}

function writeFiles(rootDir: string, files: Record<string, string>): void {
  for (const [relPath, content] of Object.entries(files)) {
    writeFile(rootDir, relPath, content)
  }
}

function writeJson(rootDir: string, relPath: string, data: unknown): void {
  writeFile(rootDir, relPath, JSON.stringify(data, null, 2) + "\n")
}

function refEntry(
  heading: string,
  lang: string,
  code: string,
  prose: string
): string {
  return `## ${heading}\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n${prose}`
}

function refDoc(title: string, entries: readonly string[]): string {
  return `# ${title}\n\n${entries.join("\n\n")}\n`
}

function patchFile(
  rootDir: string,
  relPath: string,
  replacements: readonly (readonly [string, string])[]
): void {
  const fullPath = join(rootDir, relPath)
  let text = readFileSync(fullPath, "utf8")
  for (const [search, replace] of replacements) {
    assert.ok(
      text.includes(search),
      `patchFile: "${search}" not found in ${relPath}`
    )
    text = text.replace(search, replace)
  }
  writeFileSync(fullPath, text, "utf8")
}

function formatViolations(
  violations: readonly DocViolation[],
  options: {
    readonly includeLine?: boolean
    readonly includeCheck?: boolean
  } = {}
): string[] {
  const { includeLine = true, includeCheck = false } = options
  return violations.map((v) => {
    const loc = includeLine ? `${v.file}:${v.line ?? 0}` : v.file
    return includeCheck
      ? `${loc}: [${v.check}] ${v.message}`
      : `${loc}: ${v.message}`
  })
}

function assertPass(res: CheckResult, context = "Expected pass"): void {
  assert.equal(
    res.ok,
    true,
    `${context}, got:\n${formatViolations(res.violations, { includeCheck: true }).join("\n")}`
  )
}

type MessageExpectation =
  | string
  | RegExp
  | readonly [label: string, match: (message: string) => boolean]

function assertContainsAll(
  messages: readonly string[],
  expected: readonly MessageExpectation[]
): void {
  for (const exp of expected) {
    const matched =
      typeof exp === "string"
        ? messages.some((m) => m.includes(exp))
        : exp instanceof RegExp
          ? messages.some((m) => exp.test(m))
          : messages.some(exp[1])
    const label = Array.isArray(exp) ? exp[0] : String(exp)
    assert.ok(matched, `Expected ${label} in:\n${messages.join("\n")}`)
  }
}

function runDocsCli(
  scriptPath: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv = gitEnvForCwd()
) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    encoding: "utf8",
    env,
  })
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

interface TempRepoOptions {
  readonly withNodeModules?: boolean
}

function createTempDocsRepo(options: TempRepoOptions = {}): {
  dir: string
  cleanup: () => void
} {
  const { withNodeModules = false } = options
  const dir = mkdtempSync(join(tmpdir(), "themattic-check-docs-"))

  if (withNodeModules) {
    symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"))
  }

  writeFiles(dir, {
    "src/vite-env.d.ts": `/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_MEDIA_BASE?: string
  readonly VITE_DECLARATION_ONLY?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
`,
    "src/lib/media.ts": `// VITE_COMMENT_ONLY should never be treated as a live env var
export const mediaBase = import.meta.env.VITE_MEDIA_BASE ?? ""
`,
    "src/components/ui/button.tsx": `import type { ComponentProps } from "react"
export function Button(props: ComponentProps<"button">) {
  return <button {...props} />
}
`,
    "vite.config.ts": `/* VITE_BLOCK_COMMENT_ONLY */
export function readSiteUrl(env: Record<string, string | undefined>) {
  return env.VITE_SITE_URL ?? ""
}
`,
  })

  writeJson(dir, "packages/core/package.json", {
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
  })

  writeFiles(dir, {
    "packages/core/src/cli.mjs": `import { parseArgs } from "node:util"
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
`,
    "packages/core/stock/card.tsx": `export const cls = "[--card-spacing:--spacing(4)]"\n`,
    "packages/core/core.css": `:root {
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
`,
  })

  writeJson(dir, "packages/core/rules.json", {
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
  })

  writeFiles(dir, {
    "packages/core/themes/ecrin.css": `:root { --tm-badge-edge: 1px; }\n`,
    "packages/core/themes/linear.css": `:root { --tm-zone-card-surface: oklch(0.98 0 0); }\n`,
    "packages/core/themes/nova.css": `:root { --tm-scale: 100%; }\n`,
  })

  writeJson(dir, "src/generated/themes.json", {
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
  })

  writeFiles(dir, {
    "docs/README.md": `# Themattic Docs

- [Core quick start](quick-starts/core.md)
- [Why Themattic](learn/01-why-themattic.md)
- [Stock and sync](learn/02-stock-and-sync.md)
- [Sync in CI](guides/sync-components-in-ci.md)
- [Package exports](reference/package-exports.md)
`,
    "docs/quick-starts/core.md": `# Core quick start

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
`,
    "docs/learn/01-why-themattic.md": `# Why Themattic

## Core

Core ships [\`@themattic/core/core.css\`](../reference/package-exports.md#thematticcorecorecss) and [\`@themattic/core/themes/linear.css\`](../reference/presets.md#thematticcorethemeslinearcss).

## What this unlocks

Continue to [Stock and sync](./02-stock-and-sync.md#stock-component).
`,
    "docs/learn/02-stock-and-sync.md": `# Stock and sync

## Stock component

Builds on [Core](./01-why-themattic.md#core). Run [\`themattic sync\`](../reference/cli.md#themattic-sync) with [\`--check\`](../reference/cli.md#--check).
`,
    "docs/guides/sync-components-in-ci.md": `# Sync Stock components in CI

${LEARN_STOCK_LINK} Pass [\`--check\`](../reference/cli.md#--check) to [\`themattic sync\`](../reference/cli.md#themattic-sync).

\`\`\`json
{
  "scripts": {
    "sync:check": "themattic sync --check"
  }
}
\`\`\`
`,
    "docs/reference/package-exports.md": refDoc("Package exports", [
      refEntry(
        "`@themattic/core`",
        "css",
        '@import "@themattic/core";',
        `Default stylesheet entry. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`@themattic/core/core.css`",
        "css",
        '@import "@themattic/core/core.css";',
        `Explicit stylesheet entry. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`@themattic/core/themes/*.css`",
        "css",
        '@import "@themattic/core/themes/linear.css";',
        `Preset sheets. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`@themattic/core/rules.json`",
        "json",
        '{\n  "schemaVersion": 1\n}',
        `Rules manifest. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`@themattic/core/package.json`",
        "json",
        '{\n  "name": "@themattic/core"\n}',
        `Package metadata. ${LEARN_CORE_LINK}`
      ),
    ]),
    "docs/reference/cli.md": refDoc("CLI", [
      refEntry(
        "`themattic sync`",
        "bash",
        "themattic sync",
        `Syncs components. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--from`",
        "bash",
        "themattic sync --from stock",
        `Source folder. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--out`",
        "bash",
        "themattic sync --out src/components/ui",
        `Output folder. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--check`",
        "bash",
        "themattic sync --check",
        `Checks drift. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--replace`",
        "bash",
        "themattic sync --replace",
        `Replaces synced files. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--prune`",
        "bash",
        "themattic sync --prune",
        `Prunes orphans. ${LEARN_STOCK_LINK}`
      ),
      refEntry(
        "`--help`",
        "bash",
        "themattic -h",
        `Shows help via \`-h\` or \`--help\`. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--version`",
        "bash",
        "themattic -v",
        `Shows version via \`-v\` or \`--version\`. ${LEARN_CORE_LINK}`
      ),
    ]),
    "docs/reference/presets.md": refDoc("Presets", [
      refEntry(
        "`@themattic/core/themes/ecrin.css`",
        "css",
        '@import "@themattic/core/themes/ecrin.css";',
        `- **Surfaces:** Does not declare contextual \`--tm-zone-*\` tokens.\n- **Fonts:** Requires \`@fontsource-variable/source-sans-3\` and \`@fontsource/josefin-sans\` (\`@fontsource/josefin-sans/400.css\`, \`@fontsource/josefin-sans/500.css\`, \`@fontsource/josefin-sans/600.css\`, \`@fontsource/josefin-sans/700.css\`). ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`@themattic/core/themes/linear.css`",
        "css",
        '@import "@themattic/core/themes/linear.css";',
        `- **Surfaces:** Declares contextual \`--tm-zone-*\` tokens.\n- **Fonts:** Requires \`@fontsource-variable/inter\` (plus optional Berkeley Mono). ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`@themattic/core/themes/nova.css`",
        "css",
        '@import "@themattic/core/themes/nova.css";',
        `- **Surfaces:** Does not declare contextual \`--tm-zone-*\` tokens.\n- **Fonts:** System fonts only. ${LEARN_CORE_LINK}`
      ),
    ]),
    "docs/reference/html-hooks.md": refDoc("HTML hooks", [
      refEntry(
        "`data-tm-surface`",
        "tsx",
        'export function Panel() {\n  return <div data-tm-surface="card" />\n}',
        `Supported values: \`page\`, \`dialog\`, \`menu\`, \`card\`, \`sidebar\`, \`selected\`, \`tooltip\`, \`custom\`. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`data-tm-segmented`",
        "tsx",
        'export function Group() {\n  return <div data-tm-segmented="true" />\n}',
        `Values \`true\` or \`false\`. ${LEARN_CORE_LINK}`
      ),
    ]),
    "docs/reference/tokens.md": refDoc("Tokens", [
      refEntry(
        "`--card-inline`",
        "css",
        ":root { --card-inline: 1rem; }",
        `Card inline padding. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--card-gap`",
        "css",
        ":root { --card-gap: 1rem; }",
        `Card inner gap. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--tm-scale`",
        "css",
        ":root { --tm-scale: 100%; }",
        `Root scale. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--tm-spacing-x`",
        "css",
        ":root { --tm-spacing-x: 0.25rem; }",
        `Horizontal spacing unit. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--tm-card-space`",
        "css",
        ":root { --tm-card-space: 1rem; }",
        `Card spacing override. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--tm-zone-*`",
        "css",
        ":root { --tm-zone-card-surface: oklch(0.98 0 0); }",
        `Surfaces: \`page\`, \`dialog\`, \`menu\`, \`card\`, \`sidebar\`, \`selected\`, \`tooltip\`, \`custom\`.\nRoles: \`surface\`, \`control\`, \`hover\`, \`ink\`, \`muted\`, \`border\`, \`primary\`, \`action-hover\`, \`on-primary\`, \`text\`, \`field\`, \`field-edge\`, \`field-hover\`, \`ring\`, \`active\`, plus \`outline-edge\`.\nDirect tokens: \`--tm-zone-accent-foreground\`, \`--tm-zone-sidebar-accent-foreground\`.\n${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`--tm-*` component token families",
        "css",
        ":root { --tm-button-clip: border-box; }",
        `Families: \`--tm-badge-*\`, \`--tm-button-*\`, \`--tm-card-*\`, \`--tm-duration\`, \`--tm-scale\`, \`--tm-spacing-*\`. Private \`--_tm-*\` tokens are internal.\n${LEARN_CORE_LINK}`
      ),
    ]),
    "docs/reference/environment.md": refDoc("Environment", [
      refEntry(
        "`VITE_SITE_URL`",
        "bash",
        "VITE_SITE_URL=https://example.com",
        `Site origin. ${LEARN_CORE_LINK}`
      ),
      refEntry(
        "`VITE_MEDIA_BASE`",
        "bash",
        "VITE_MEDIA_BASE=https://media.example.com",
        `Media prefix. ${LEARN_CORE_LINK}`
      ),
    ]),
  })

  writeJson(dir, "docs/urls.json", buildUrlInventory(dir))
  writeJson(dir, "docs/redirects.json", { pages: {}, anchors: {} })

  return {
    dir,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}

function withTempDocsRepo(fn: (dir: string) => void): void
function withTempDocsRepo(fn: (dir: string) => Promise<void>): Promise<void>
function withTempDocsRepo(
  options: TempRepoOptions,
  fn: (dir: string) => void
): void
function withTempDocsRepo(
  options: TempRepoOptions,
  fn: (dir: string) => Promise<void>
): Promise<void>
function withTempDocsRepo(
  optionsOrFn: TempRepoOptions | ((dir: string) => void | Promise<void>),
  maybeFn?: (dir: string) => void | Promise<void>
): void | Promise<void> {
  const options = typeof optionsOrFn === "function" ? {} : optionsOrFn
  const fn = typeof optionsOrFn === "function" ? optionsOrFn : maybeFn
  if (!fn) throw new Error("withTempDocsRepo requires a callback")
  const repo = createTempDocsRepo(options)
  try {
    const result = fn(repo.dir)
    if (result instanceof Promise) {
      return result.finally(() => repo.cleanup())
    }
    repo.cleanup()
    return result
  } catch (err) {
    repo.cleanup()
    throw err
  }
}

describe("slugifyHeading", () => {
  it("matches canonical GitHub heading anchors from the docs contract", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["`@themattic/core`", "thematticcore"],
      ["`@themattic/core/core.css`", "thematticcorecorecss"],
      ["`@themattic/core/themes/*.css`", "thematticcorethemescss"],
      ["`themattic sync`", "themattic-sync"],
      ["`--from`", "--from"],
      ["`data-tm-surface`", "data-tm-surface"],
      ["`--tm-zone-*`", "--tm-zone-"],
      ["`--tm-*` component token families", "--tm--component-token-families"],
      ["`VITE_SITE_URL`", "vite_site_url"],
      [
        "Using [Core](../learn/01-why-themattic.md) **fast**",
        "using-core-fast",
      ],
    ]
    for (const [heading, expected] of cases) {
      assert.equal(slugifyHeading(heading), expected)
    }
  })
})

describe("checkDocExamples", () => {
  it("passes valid TSX with fold markers, CSS, JSON, bash CLI flags, and not-code blocks", () => {
    withTempDocsRepo({ withNodeModules: true }, (dir) => {
      writeFile(
        dir,
        "docs/guides/not-code-sample.md",
        `# Sample

${LEARN_CORE_LINK}

\`\`\`tsx not-code
const deliberatelyInvalid: number = "ignored"
\`\`\`

\`\`\`text
Plain text output ...
\`\`\`
`
      )
      assertPass(checkDocExamples(dir))
    })
  })

  it("catches TSX type errors, broken PostCSS, invalid theme imports, unknown --tm-* tokens, literal ellipsis in CSS, invalid JSON, unmarked fences, and invalid bash CLI flags", () => {
    withTempDocsRepo({ withNodeModules: true }, (dir) => {
      writeFile(
        dir,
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

      const res = checkDocExamples(dir)
      assert.equal(res.ok, false)
      assertContainsAll(formatViolations(res.violations), [
        /language|info string/i,
        [
          "TS2322 at exact doc line 11",
          (m) => m.includes("broken-examples.md:11:") && /TS2322/.test(m),
        ],
        [
          "nonexistent theme import error in TSX at line 18",
          (m) =>
            m.includes("broken-examples.md:18:") && /nonexistent\.css/.test(m),
        ],
        /Unclosed block|CSS syntax/i,
        [
          "invalid CSS @import error at line 27",
          (m) =>
            m.includes("broken-examples.md:27:") && /nonexistent\.css/.test(m),
        ],
        "--tm-fake-token",
        "--tm-also-fake",
        /\.\.\./,
        /JSON/i,
        "--unknown-flag",
        "-z",
      ])
    })
  })

  it("catches hardened TS import holes, CSS private tokens/@property/@import/@fontsource, strict CLI semantics, and indented/quoted fences", () => {
    withTempDocsRepo({ withNodeModules: true }, (dir) => {
      writeFile(
        dir,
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

      const res = checkDocExamples(dir)
      assert.equal(res.ok, false)
      assertContainsAll(formatViolations(res.violations), [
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
      ])
    })
  })

  it("fails closed in extractCliSpec when subcommands cannot be extracted", () => {
    withTempDocsRepo((dir) => {
      writeFile(
        dir,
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
        () => extractCliSpec(dir),
        /Could not extract CLI subcommands/
      )
    })
  })
})

describe("checkReferenceCoverage", () => {
  it("passes when all 6 Reference files match live code bidirectionally", () => {
    withTempDocsRepo((dir) => {
      assertPass(checkReferenceCoverage(dir))
    })
  })

  it("catches missing Reference entries, stale extra entries, mismatched Preset fonts, missing Surface values, and mismatched token families", () => {
    withTempDocsRepo((dir) => {
      // Drop --prune and add stale --bogus in cli.md
      patchFile(dir, "docs/reference/cli.md", [
        ["## `--prune`", "## `--bogus`"],
      ])

      // Mismatch fonts in presets.md: drop inter from linear.css and add bogus font to systemOnly nova.css
      patchFile(dir, "docs/reference/presets.md", [
        ["`@fontsource-variable/inter`", "System fonts"],
        [
          "System fonts only.",
          "Uses `@fontsource-variable/inter` erroneously.",
        ],
      ])

      // Drop a Surface value in html-hooks.md
      patchFile(dir, "docs/reference/html-hooks.md", [["`tooltip`, ", ""]])

      // Drop --tm-badge-* and add nonexistent --tm-ghost-* in tokens.md
      patchFile(dir, "docs/reference/tokens.md", [
        ["`--tm-badge-*`", "`--tm-ghost-*`"],
      ])

      // Drop VITE_MEDIA_BASE in environment.md
      writeFile(
        dir,
        "docs/reference/environment.md",
        `# Environment\n\n## \`VITE_SITE_URL\`\n\n\`\`\`bash\nVITE_SITE_URL=https://example.com\n\`\`\`\n\nSee [Core](../learn/01-why-themattic.md#core).\n`
      )

      const res = checkReferenceCoverage(dir)
      assert.equal(res.ok, false)
      assertContainsAll(
        formatViolations(res.violations, { includeLine: false }),
        [
          "--prune",
          "--bogus",
          [
            "missing Linear font package",
            (m) =>
              m.includes("linear.css") &&
              m.includes("@fontsource-variable/inter"),
          ],
          [
            "bogus Nova font package",
            (m) =>
              m.includes("nova.css") &&
              m.includes("@fontsource-variable/inter"),
          ],
          "tooltip",
          "--tm-badge-*",
          "--tm-ghost-*",
          "VITE_MEDIA_BASE",
        ]
      )
    })
  })

  it("catches extra Reference files, vacuous signature blocks, package-exports drift, preset weight/unlisted/surface drift, prose-only hook/zone checks, and strict 2-way token families", () => {
    withTempDocsRepo((dir) => {
      writeFile(
        dir,
        "docs/reference/extra.md",
        refDoc("Extra", [
          refEntry("`extra`", "bash", "themattic --help", LEARN_CORE_LINK),
        ])
      )
      patchFile(dir, "docs/reference/package-exports.md", [
        [
          '## `@themattic/core/package.json`\n\n```json\n{\n  "name": "@themattic/core"\n}\n```',
          "## `@themattic/core/stale.json`\n\n```text\nnot a real signature\n```",
        ],
        [
          '## `@themattic/core/rules.json`\n\n```json\n{\n  "schemaVersion": 1\n}\n```',
          "## `@themattic/core/rules.json`\n\n```tsx not-code\nconst ignored = 1\n```",
        ],
      ])
      patchFile(dir, "docs/reference/presets.md", [
        [
          "`@fontsource/josefin-sans/700.css`",
          "`@fontsource/josefin-sans/900.css`",
        ],
        [" (plus optional Berkeley Mono)", ""],
        [
          "- **Surfaces:** Declares contextual `--tm-zone-*` tokens.",
          "- **Surfaces:** Does not declare contextual `--tm-zone-*` tokens.",
        ],
      ])
      patchFile(dir, "docs/reference/html-hooks.md", [
        ["`card`, ", ""],
        [" or `false`", ""],
      ])
      patchFile(dir, "docs/reference/tokens.md", [
        [", plus `outline-edge`", ""],
        ["`--tm-zone-accent-foreground`, ", ""],
        ["`--tm-scale`, ", "`--tm-scale`, `--tm-scale-*`, `--tm-bogus`, "],
      ])

      const res = checkReferenceCoverage(dir)
      assert.equal(res.ok, false)
      assertContainsAll(
        formatViolations(res.violations, { includeLine: false }),
        [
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
        ]
      )
    })
  })

  it("fails closed on missing or malformed src/generated/themes.json without throwing raw errors", () => {
    withTempDocsRepo((dir) => {
      const themesPath = join(dir, "src/generated/themes.json")
      unlinkSync(themesPath)
      const missingRes = checkReferenceCoverage(dir)
      assert.equal(missingRes.ok, false)
      assert.ok(
        missingRes.violations.some((v) =>
          v.message.includes('Missing "src/generated/themes.json"')
        )
      )

      writeFileSync(themesPath, "{ not valid json", "utf8")
      const malformedRes = checkReferenceCoverage(dir)
      assert.equal(malformedRes.ok, false)
      assert.ok(
        malformedRes.violations.some(
          (v) =>
            v.file === "src/generated/themes.json" &&
            v.message.includes("Invalid src/generated/themes.json")
        )
      )
    })
  })
})

describe("checkCrossLinks", () => {
  it("passes when every Reference mention is linked properly and Learn forward links only appear in final What this unlocks", () => {
    withTempDocsRepo((dir) => {
      assertPass(checkCrossLinks(dir))
    })
  })

  it("catches unlinked second mentions, wrong anchor targets, missing Learn links, and forward links in Learn body", () => {
    withTempDocsRepo((dir) => {
      writeFiles(dir, {
        "docs/guides/sync-components-in-ci.md": `# Sync in CI

${LEARN_STOCK_LINK}
First mention [\`--check\`](../reference/cli.md#--check) is linked, second mention \`--check\` is bare.
Wrong target [\`--replace\`](../reference/cli.md#--prune) is broken.
`,
        "docs/learn/01-why-themattic.md": `# Why Themattic

## Core

Premature link to [Stock](./02-stock-and-sync.md#stock-component).

## What this unlocks

Allowed link to [Stock](./02-stock-and-sync.md#stock-component).
`,
        "docs/reference/environment.md": refDoc("Environment", [
          refEntry(
            "`VITE_SITE_URL`",
            "bash",
            "VITE_SITE_URL=https://example.com",
            "No learn link here."
          ),
          refEntry(
            "`VITE_MEDIA_BASE`",
            "bash",
            "VITE_MEDIA_BASE=https://media.example.com",
            LEARN_CORE_LINK
          ),
        ]),
        "docs/guides/no-learn-link.md": `# Orphan guide

Runs [\`themattic sync\`](../reference/cli.md#themattic-sync) without linking to Learn.
`,
      })

      const res = checkCrossLinks(dir)
      assert.equal(res.ok, false)
      const messages = formatViolations(res.violations)
      assertContainsAll(messages, [
        [
          "unlinked second mention of --check",
          (m) =>
            m.includes("sync-components-in-ci.md:4:") && m.includes("--check"),
        ],
        [
          "wrong anchor error for --replace",
          (m) =>
            m.includes("sync-components-in-ci.md:5:") &&
            m.includes("--replace"),
        ],
        [
          "forward link error on line 5",
          (m) => m.includes("01-why-themattic.md:5:") && /forward/i.test(m),
        ],
        [
          "missing Learn link on VITE_SITE_URL",
          (m) => m.includes("environment.md") && m.includes("VITE_SITE_URL"),
        ],
        "no-learn-link.md",
      ])
      assert.ok(
        !messages.some((m) => m.includes("01-why-themattic.md:9:")),
        `Final What this unlocks forward link must be allowed, got:\n${messages.join("\n")}`
      )
    })
  })

  it("strips HTML comments, scans inline HTML <code>, catches same-page Learn forward links, requires #heading on Reference->Learn links, and flags duplicate Reference symbols across files", () => {
    withTempDocsRepo((dir) => {
      writeFiles(dir, {
        "docs/guides/sync-components-in-ci.md": `# Sync in CI

<!-- [Stock component](../learn/02-stock-and-sync.md#stock-component) -->
Pass <code>--check</code> in CI.
`,
        "docs/learn/01-why-themattic.md": `# Why Themattic

## Core

Premature same-page link to [Details](#details).

## Details

Valid backward link to [Core](#core).

## What this unlocks

Continue to [Stock and sync](./02-stock-and-sync.md#stock-component).
`,
        "docs/reference/environment.md": refDoc("Environment", [
          refEntry(
            "`VITE_SITE_URL`",
            "bash",
            "VITE_SITE_URL=https://example.com",
            "See [Why Themattic](../learn/01-why-themattic.md)."
          ),
          refEntry(
            "`VITE_MEDIA_BASE`",
            "bash",
            "VITE_MEDIA_BASE=https://media.example.com",
            `<!-- ${LEARN_CORE_LINK} -->`
          ),
        ]),
        "docs/reference/duplicate-symbol.md": refDoc("Duplicate", [
          refEntry(
            "`--check`",
            "bash",
            "themattic sync --check",
            LEARN_CORE_LINK
          ),
        ]),
      })

      const res = checkCrossLinks(dir)
      assert.equal(res.ok, false)
      const messages = formatViolations(res.violations)
      assertContainsAll(messages, [
        [
          "commented-out Learn link rejected on guide",
          (m) =>
            m.includes("sync-components-in-ci.md:0:") &&
            m.includes("docs/learn/"),
        ],
        [
          "inline HTML <code>--check</code> violation",
          (m) =>
            m.includes("sync-components-in-ci.md:4:") && m.includes("--check"),
        ],
        [
          "same-page forward link error at line 5",
          (m) =>
            m.includes("01-why-themattic.md:5:") &&
            m.includes('"#details"') &&
            /forward/i.test(m),
        ],
        [
          "Learn link without #anchor rejected on VITE_SITE_URL",
          (m) => m.includes("environment.md:3:") && m.includes("VITE_SITE_URL"),
        ],
        [
          "commented-out Learn link rejected on VITE_MEDIA_BASE",
          (m) =>
            m.includes("environment.md:11:") && m.includes("VITE_MEDIA_BASE"),
        ],
        [
          "cross-file duplicate symbol violation",
          (m) =>
            m.includes("duplicate-symbol.md:3:") &&
            m.includes("Duplicate Reference symbol") &&
            m.includes("--check"),
        ],
      ])
      assert.ok(
        !messages.some((m) => m.includes("01-why-themattic.md:9:")),
        `Same-page backward link at line 9 must be allowed, got:\n${messages.join("\n")}`
      )
    })
  })
})

describe("checkInternalLinks", () => {
  it("passes valid relative links, duplicate heading anchors, and redirect aliases while catching broken files and anchors", () => {
    withTempDocsRepo((dir) => {
      writeJson(dir, "docs/redirects.json", {
        pages: {},
        anchors: {
          "docs/learn/01-why-themattic.md#legacy-core":
            "docs/learn/01-why-themattic.md#core",
        },
      })
      writeFile(
        dir,
        "docs/testing.md",
        `# Testing

## Repeat

## Repeat

Valid [alias](learn/01-why-themattic.md#legacy-core), valid [duplicate](#repeat-1), valid [external](https://example.com).
`
      )
      assertPass(checkInternalLinks(dir))

      writeFile(
        dir,
        "docs/testing.md",
        `# Testing

Broken [file](does-not-exist.md) and broken [anchor](learn/01-why-themattic.md#no-such-heading).
`
      )
      const failRes = checkInternalLinks(dir)
      assert.equal(failRes.ok, false)
      assertContainsAll(formatViolations(failRes.violations), [
        "does-not-exist.md",
        "no-such-heading",
      ])
    })
  })

  it("catches empty destinations, multi-line links and ref defs, malformed trailing tokens, broken local images/HTML anchors, and case-mismatched paths", () => {
    withTempDocsRepo((dir) => {
      writeFile(
        dir,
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

      const res = checkInternalLinks(dir)
      assert.equal(res.ok, false)
      const messages = formatViolations(res.violations)

      assert.ok(
        !messages.some((m) => m.includes("testing.md:3:")),
        `Valid titled links must pass, got:\n${messages.join("\n")}`
      )
      assertContainsAll(messages, [
        "testing.md:5: Empty link destination",
        'testing.md:6: Broken relative link "missing-multiline.md"',
        'testing.md:8: Broken relative link "missing-ref-target.md"',
        "testing.md:9: Malformed link destination",
        'testing.md:10: Broken relative image "missing-diagram.png"',
        'testing.md:11: Broken relative link "missing-html.md"',
        "01-Why-Themattic.md",
      ])
    })
  })

  it("bans relative repository links in packages/core/README.md while allowing absolute URLs and same-page anchors", () => {
    withTempDocsRepo((dir) => {
      writeFile(
        dir,
        "packages/core/README.md",
        `# @themattic/core

See [Docs](https://github.com/Jbmanllr/themattic/tree/main/docs) and [Quickstart](#quickstart).

## Quickstart

OK.
`
      )
      assertPass(checkInternalLinks(dir))

      writeFile(dir, "packages/core/LICENSE", "MIT\n")
      writeFile(
        dir,
        "packages/core/README.md",
        `# @themattic/core

See [LICENSE](./LICENSE).
`
      )
      const failRes = checkInternalLinks(dir)
      assert.equal(failRes.ok, false)
      assertContainsAll(formatViolations(failRes.violations), [
        "packages/core/README.md:3:",
        "./LICENSE",
        "npmjs.com",
      ])
    })
  })
})

describe("URL inventory, redirects, and git history checks", () => {
  it("formats docs/urls.json to match Prettier and catches drift plus dead or cyclic redirects", async () => {
    await withTempDocsRepo(async (dir) => {
      const writtenPath = await writeUrlInventory(dir)
      assert.equal(existsSync(writtenPath), true)
      const raw = readFileSync(writtenPath, "utf8")
      const prettierCheck = await prettier.check(raw, {
        parser: "json",
        tabWidth: 2,
        printWidth: 80,
        endOfLine: "lf",
      })
      assert.equal(prettierCheck, true, "docs/urls.json must match Prettier")
      assert.equal(raw, await formatUrlInventory(buildUrlInventory(dir)))
      assertPass(checkUrlsAndRedirects(dir))

      writeJson(dir, "docs/urls.json", { pages: {} })
      const driftRes = checkUrlsAndRedirects(dir)
      assert.equal(driftRes.ok, false)
      assert.ok(driftRes.violations.some((v) => v.check === "urls"))

      await writeUrlInventory(dir)
      writeJson(dir, "docs/redirects.json", {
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
      })
      const badRedirects = checkUrlsAndRedirects(dir)
      assert.equal(badRedirects.ok, false)
      assertContainsAll(
        badRedirects.violations.map((v) => v.message),
        [
          "docs/README.md",
          "docs/old-a.md",
          "docs/dead.md",
          "docs/learn/01-why-themattic.md#core",
          "docs/learn/01-why-themattic.md#gone",
        ]
      )

      writeJson(dir, "docs/redirects.json", {
        pages: {
          "./docs/leading-dot.md": "docs/README.md",
          "docs/with-hash.md#frag": "docs/README.md",
          "docs/../escape.md": "docs/README.md",
          "README.md": "docs/README.md",
        },
        anchors: {},
      })
      const badKeys = checkUrlsAndRedirects(dir)
      assert.equal(badKeys.ok, false)
      assertContainsAll(
        badKeys.violations.map((v) => v.message),
        [
          "./docs/leading-dot.md",
          "docs/with-hash.md#frag",
          "docs/../escape.md",
          "README.md",
        ]
      )
    })
  })

  it("enforces git base-ref redirects for deleted pages, anchors, and committed redirects while validating current manifests even before urls.json existed", async () => {
    await withTempDocsRepo(async (dir) => {
      git(dir, ["init", "-b", "main"])
      unlinkSync(join(dir, "docs/urls.json"))
      git(dir, ["add", "."])
      git(dir, ["commit", "-m", "Initial without urls.json"])

      writeJson(dir, "docs/urls.json", { pages: {} })
      const noBaseDrifted = checkGitRedirects("main", dir)
      assert.equal(noBaseDrifted.ok, false)
      assert.ok(noBaseDrifted.violations.some((v) => v.check === "urls"))
      assert.ok(
        noBaseDrifted.skippedReason &&
          /docs\/urls\.json/.test(noBaseDrifted.skippedReason)
      )

      await writeUrlInventory(dir)
      const noBaseUrls = checkGitRedirects("main", dir)
      assertPass(noBaseUrls)
      assert.ok(
        noBaseUrls.skippedReason &&
          /docs\/urls\.json/.test(noBaseUrls.skippedReason),
        "Expected explicit skippedReason when base ref lacks docs/urls.json"
      )

      git(dir, ["add", "docs/urls.json"])
      git(dir, ["commit", "-m", "Add urls.json"])

      git(dir, ["checkout", "-b", "remove-doc"])
      unlinkSync(join(dir, "docs/guides/sync-components-in-ci.md"))
      writeFile(
        dir,
        "docs/learn/02-stock-and-sync.md",
        `# Stock and sync\n\n## Renamed stock heading\n\nBuilds on [Core](./01-why-themattic.md#core).\n`
      )
      await writeUrlInventory(dir)

      const missingRedirects = checkGitRedirects("main", dir)
      assert.equal(missingRedirects.ok, false)
      assertContainsAll(
        missingRedirects.violations.map((v) => v.message),
        [
          "docs/guides/sync-components-in-ci.md",
          "docs/learn/02-stock-and-sync.md#stock-component",
        ]
      )

      writeJson(dir, "docs/redirects.json", {
        pages: {
          "docs/guides/sync-components-in-ci.md": "docs/README.md",
        },
        anchors: {
          "docs/learn/02-stock-and-sync.md#stock-component":
            "docs/learn/02-stock-and-sync.md#renamed-stock-heading",
        },
      })
      assertPass(
        checkGitRedirects("main", dir),
        "Expected pass with valid redirects"
      )

      git(dir, ["add", "-A"])
      git(dir, ["commit", "-m", "Commit redirects"])
      git(dir, ["checkout", "-b", "delete-committed-redirects"])
      writeJson(dir, "docs/redirects.json", { pages: {}, anchors: {} })

      const deletedRedirects = checkGitRedirects("remove-doc", dir)
      assert.equal(deletedRedirects.ok, false)
      assertContainsAll(
        deletedRedirects.violations.map((v) => v.message),
        [
          'Removed committed page redirect "docs/guides/sync-components-in-ci.md"',
          'Removed committed anchor redirect "docs/learn/02-stock-and-sync.md#stock-component"',
        ]
      )

      writeFiles(dir, {
        "docs/guides/sync-components-in-ci.md": `# Sync Stock components in CI\n\n${LEARN_CORE_LINK}\n`,
        "docs/learn/02-stock-and-sync.md": `# Stock and sync\n\n## Stock component\n\n## Renamed stock heading\n\nBuilds on [Core](./01-why-themattic.md#core).\n`,
      })
      await writeUrlInventory(dir)
      assertPass(
        checkGitRedirects("remove-doc", dir),
        "Expected pass after restoring page & anchor"
      )

      unlinkSync(join(dir, "docs/guides/sync-components-in-ci.md"))
      git(dir, ["checkout", "-f", "remove-doc"])
      writeJson(dir, "docs/redirects.json", {
        pages: {
          "docs/guides/sync-components-in-ci.md": "docs/README.md",
        },
        anchors: {
          "docs/learn/02-stock-and-sync.md#stock-component":
            "docs/learn/02-stock-and-sync.md",
        },
      })
      assertPass(checkGitRedirects("main", dir))

      const prevGitDir = process.env.GIT_DIR
      const prevGitWorkTree = process.env.GIT_WORK_TREE
      try {
        process.env.GIT_DIR = join(ROOT, ".git")
        process.env.GIT_WORK_TREE = ROOT
        assertPass(
          checkGitRedirects("main", dir),
          "Expected checkGitRedirects to ignore GIT_DIR/GIT_WORK_TREE pollution"
        )
      } finally {
        if (prevGitDir === undefined) delete process.env.GIT_DIR
        else process.env.GIT_DIR = prevGitDir
        if (prevGitWorkTree === undefined) delete process.env.GIT_WORK_TREE
        else process.env.GIT_WORK_TREE = prevGitWorkTree
      }

      assert.throws(
        () => checkGitRedirects("nonexistent-ref", dir),
        /Failed to resolve git base ref/
      )
    })
  })

  it("exposes runAllDocChecks and enforces CLI exit codes 0, 1, and 2", () => {
    withTempDocsRepo({ withNodeModules: true }, (dir) => {
      assertPass(runAllDocChecks(dir), "Expected all checks to pass on fixture")

      const rootCli = join(ROOT, "scripts/check-docs.ts")
      for (const badArgs of [
        ["--unknown"],
        ["--write-urls", "--check-redirects", "--base", "main"],
        ["--base", "main"],
      ]) {
        assert.equal(runDocsCli(rootCli, badArgs, ROOT).status, 2)
      }

      mkdirSync(join(dir, "scripts"), { recursive: true })
      mkdirSync(join(dir, "packages/core/gen"), { recursive: true })
      mkdirSync(join(dir, "src/inspector"), { recursive: true })
      cpSync(join(ROOT, "scripts/docs"), join(dir, "scripts/docs"), {
        recursive: true,
      })
      for (const rel of [
        "scripts/check-docs.ts",
        "scripts/lib.ts",
        "packages/core/gen/io.mjs",
        "src/fontCatalog.ts",
        "src/inspector/fontHints.ts",
      ]) {
        copyFileSync(join(ROOT, rel), join(dir, rel))
      }

      const stagedCli = join(dir, "scripts/check-docs.ts")
      const writeRun = runDocsCli(stagedCli, ["--write-urls"], dir)
      assert.equal(writeRun.status, 0, writeRun.stderr)

      const passRun = runDocsCli(stagedCli, [], dir)
      assert.equal(passRun.status, 0, passRun.stderr)

      git(dir, ["init", "-b", "main"])
      git(dir, ["add", "docs"])
      git(dir, ["commit", "-m", "Commit docs"])
      const redirectPassRun = runDocsCli(
        stagedCli,
        ["--check-redirects", "--base", "main"],
        dir
      )
      assert.equal(redirectPassRun.status, 0, redirectPassRun.stderr)

      unlinkSync(join(dir, "docs/guides/sync-components-in-ci.md"))
      const writeAfterDelete = runDocsCli(stagedCli, ["--write-urls"], dir)
      assert.equal(writeAfterDelete.status, 0, writeAfterDelete.stderr)

      const redirectFailRun = runDocsCli(
        stagedCli,
        ["--check-redirects", "--base", "main"],
        dir
      )
      assert.equal(redirectFailRun.status, 1)
      assert.match(redirectFailRun.stderr, /sync-components-in-ci\.md/)

      writeFile(
        dir,
        "docs/guides/sync-components-in-ci.md",
        `# Broken\n\n\`\`\`json\n{ bad }\n\`\`\`\n`
      )
      const failRun = runDocsCli(stagedCli, [], dir)
      assert.equal(failRun.status, 1)
      assert.match(failRun.stderr, /sync-components-in-ci\.md:\d+:/)
    })
  })
})
