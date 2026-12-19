import assert from "node:assert/strict"
import { describe, it } from "node:test"
import rules from "@themattic/core/rules.json" with { type: "json" }
import {
  adapterCoverageStats,
  buildActiveThemeFontSetup,
  buildCoreInstallCommands,
  buildCssImportOrder,
  computeAdapterCoverageStats,
  cssImportOrder,
  formatFontInstallNote,
  formatFontInstallSnippet,
  installCommands,
} from "../../src/inspector/exportSnippets.ts"

describe("adapter coverage stats", () => {
  it("computes sorted entries, stock totals, adapted counts, pass-through counts, and class list sums from rules.json", () => {
    assert.equal(
      adapterCoverageStats.totalStockFiles,
      Object.keys(rules.upstream.components).length
    )
    assert.equal(
      adapterCoverageStats.adaptedFileCount,
      Object.keys(rules.files).length
    )
    assert.equal(
      adapterCoverageStats.passThroughCount,
      adapterCoverageStats.totalStockFiles -
        adapterCoverageStats.adaptedFileCount
    )
    assert.ok(adapterCoverageStats.totalStockFiles > 0)
    assert.ok(adapterCoverageStats.adaptedFileCount > 0)
    assert.ok(adapterCoverageStats.totalClassLists > 0)

    const files = adapterCoverageStats.entries.map((entry) => entry.file)
    const sorted = [...files].sort((a, b) => a.localeCompare(b))
    assert.deepEqual(files, sorted)
  })

  it("handles synthetic rules catalogs and clamps passThroughCount at zero", () => {
    const stats = computeAdapterCoverageStats({
      upstream: {
        components: {
          "button.tsx": "sha256:a",
          "card.tsx": "sha256:b",
          "label.tsx": "sha256:c",
        },
      },
      files: {
        "card.tsx": [{ key: "card" }],
        "button.tsx": [{ key: "btn-1" }, { key: "btn-2" }],
      },
    })
    assert.deepEqual(stats, {
      entries: [
        { file: "button.tsx", count: 2 },
        { file: "card.tsx", count: 1 },
      ],
      totalStockFiles: 3,
      adaptedFileCount: 2,
      passThroughCount: 1,
      totalClassLists: 3,
    })

    const overflow = computeAdapterCoverageStats({
      upstream: { components: { "button.tsx": "sha256:a" } },
      files: { "button.tsx": [{}], "extra.tsx": [{}, {}] },
    })
    assert.equal(overflow.passThroughCount, 0)
  })
})

describe("CLI and CSS install snippet builders", () => {
  it("builds canonical @themattic/core install and sync commands with customizable paths", () => {
    assert.equal(
      installCommands,
      [
        "pnpm add -D @themattic/core",
        "pnpm exec themattic sync --from stock --out src/components/ui",
        "pnpm exec themattic sync --check",
      ].join("\n")
    )
    assert.equal(
      buildCoreInstallCommands({
        stockDir: "components/stock",
        uiOutDir: "components/ui",
      }),
      [
        "pnpm add -D @themattic/core",
        "pnpm exec themattic sync --from components/stock --out components/ui",
        "pnpm exec themattic sync --check",
      ].join("\n")
    )
  })

  it("builds canonical CSS import order preserving Tailwind, @source not, Core, and theme ordering", () => {
    const lines = cssImportOrder.split("\n")
    assert.deepEqual(lines, [
      '@import "tailwindcss";',
      '@source not "../stock";',
      '@import "tw-animate-css";',
      '@import "shadcn/tailwind.css";',
      '@import "@themattic/core";',
      '@import "./theme.css";',
    ])

    const custom = buildCssImportOrder({
      stockDir: "../upstream",
      themeCssPath: "./styles/custom.css",
    })
    assert.ok(custom.includes('@source not "../upstream";'))
    assert.ok(custom.endsWith('@import "./styles/custom.css";'))
  })
})

describe("active theme font setup & snippet formatter", () => {
  it("formats system-font-only themes with no @fontsource commands", () => {
    const setup = buildActiveThemeFontSetup({
      "font-sans": "system-ui, -apple-system, sans-serif",
      "font-mono": "ui-monospace, monospace",
    })
    assert.equal(setup.hints.systemOnly, true)
    assert.equal(
      setup.snippet,
      "/* Active theme uses system fonts only — no @fontsource packages needed. */"
    )
    assert.match(setup.note, /system fonts only/i)
  })

  it("formats bundled @fontsource install commands and CSS imports separated cleanly", () => {
    const setup = buildActiveThemeFontSetup({
      "font-sans": '"Inter Variable", sans-serif',
      "font-mono": '"JetBrains Mono Variable", monospace',
    })
    assert.equal(setup.hints.systemOnly, false)
    assert.ok(
      setup.snippet.startsWith(
        "pnpm add @fontsource-variable/inter @fontsource-variable/jetbrains-mono"
      )
    )
    assert.ok(setup.snippet.includes('@import "@fontsource-variable/inter";'))
    assert.ok(setup.note.includes("Inter"))
    assert.ok(setup.note.includes("JetBrains Mono"))
  })

  it("appends a custom/commercial font notice when unlisted families are detected", () => {
    const setup = buildActiveThemeFontSetup({
      "font-sans": '"PP Neue Montreal", "Inter Variable", sans-serif',
      "tm-heading-font": '"Satoshi", sans-serif',
    })
    assert.ok(setup.snippet.includes("pnpm add @fontsource-variable/inter"))
    assert.ok(
      setup.snippet.includes(
        "/* Load custom/commercial fonts separately: PP Neue Montreal, Satoshi */"
      )
    )
    assert.ok(setup.note.includes("PP Neue Montreal, Satoshi"))

    // Direct formatters match buildActiveThemeFontSetup
    assert.equal(formatFontInstallSnippet(setup.hints), setup.snippet)
    assert.equal(formatFontInstallNote(setup.hints), setup.note)
  })
})
