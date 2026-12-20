import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { adapterCoverageStats } from "../../src/inspector/adapterCoverage.ts"
import { buildActiveThemeFontSetup } from "../../src/inspector/exportSnippets.ts"

describe("exportSnippets", () => {
  it("derives sorted adapter coverage statistics from @themattic/core/rules.json", () => {
    assert.ok(adapterCoverageStats.totalStockFiles > 0)
    assert.ok(adapterCoverageStats.adaptedFileCount > 0)
    assert.ok(adapterCoverageStats.totalClassLists > 0)
    assert.equal(
      adapterCoverageStats.adaptedFileCount +
        adapterCoverageStats.passThroughCount,
      adapterCoverageStats.totalStockFiles
    )

    const files = adapterCoverageStats.entries.map((entry) => entry.file)
    assert.deepEqual(
      files,
      [...files].sort((a, b) => a.localeCompare(b))
    )
  })

  it("formats system-font-only, @fontsource, and custom/commercial font setup guidance", () => {
    const systemSetup = buildActiveThemeFontSetup({
      "font-sans": "system-ui, -apple-system, sans-serif",
      "font-mono": "ui-monospace, monospace",
    })
    assert.equal(systemSetup.hints.systemOnly, true)
    assert.equal(
      systemSetup.snippet,
      "/* Active theme uses system fonts only — no @fontsource packages needed. */"
    )
    assert.match(systemSetup.note, /system fonts only/i)

    const bundledSetup = buildActiveThemeFontSetup({
      "font-sans": '"Inter Variable", sans-serif',
      "font-mono": '"JetBrains Mono Variable", monospace',
    })
    assert.equal(bundledSetup.hints.systemOnly, false)
    assert.ok(
      bundledSetup.snippet.startsWith(
        "pnpm add @fontsource-variable/inter @fontsource-variable/jetbrains-mono"
      )
    )
    assert.ok(
      bundledSetup.snippet.includes('@import "@fontsource-variable/inter";')
    )
    assert.ok(bundledSetup.note.includes("Inter"))
    assert.ok(bundledSetup.note.includes("JetBrains Mono"))

    const customSetup = buildActiveThemeFontSetup({
      "font-sans": '"PP Neue Montreal", "Inter Variable", sans-serif',
      "tm-heading-font": '"Satoshi", sans-serif',
    })
    assert.ok(
      customSetup.snippet.includes("pnpm add @fontsource-variable/inter")
    )
    assert.ok(
      customSetup.snippet.includes(
        "/* Load custom/commercial fonts separately: PP Neue Montreal, Satoshi */"
      )
    )
    assert.ok(customSetup.note.includes("PP Neue Montreal, Satoshi"))
  })
})
