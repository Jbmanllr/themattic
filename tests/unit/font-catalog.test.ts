import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Tokens } from "@themattic/theme"
import {
  FONT_TOKEN_KEYS,
  detectDisplayFonts,
  parseFontStack,
} from "../../src/fontCatalog.ts"
import { deriveFontInstallHints } from "../../src/inspector/fontHints.ts"

describe("fontCatalog — display font detection and @fontsource install hints", () => {
  it("detects display fonts across all FONT_TOKEN_KEYS including tm-action-font without false positives", () => {
    const tokens: Tokens = {
      "font-sans": '"Inter Variable", sans-serif',
      "font-serif": '"Source Serif 4 Variable", Georgia, serif',
      "font-mono": '"JetBrains Mono Variable", monospace',
      "tm-heading-font": "var(--font-sans)",
      "tm-action-font": '"Jersey 10", sans-serif',
    }
    const detected = detectDisplayFonts(
      FONT_TOKEN_KEYS.map((key) => tokens[key])
    )
    assert.deepEqual(detected, ["jersey-10"])

    assert.deepEqual(detectDisplayFonts(['"Barlow Condensed", sans-serif']), [
      "barlow-condensed",
    ])
    assert.deepEqual(detectDisplayFonts(['"Barlow", sans-serif']), ["barlow"])
    assert.deepEqual(
      detectDisplayFonts([
        '"Barlow Condensed", "Barlow", sans-serif',
        '"Barlow", sans-serif',
      ]),
      ["barlow-condensed", "barlow"]
    )
    assert.deepEqual(
      detectDisplayFonts([
        '"Space Grotesk Variable", sans-serif',
        '"Newsreader Variable", Georgia, serif',
        '"IBM Plex Mono", monospace',
      ]),
      ["space-grotesk", "newsreader", "ibm-plex-mono"]
    )
    assert.deepEqual(
      detectDisplayFonts([
        "var(--font-sans)",
        "initial",
        "inherit",
        undefined,
        '"Geist Variable", sans-serif',
      ]),
      []
    )
  })

  it("derives @fontsource hints for variable and static fonts, ignores trailing fallbacks after system fonts, and flags unlisted families", () => {
    const bundled = deriveFontInstallHints({
      "font-sans": '"Inter Variable", sans-serif',
      "tm-heading-font": '"Space Grotesk Variable", sans-serif',
      "tm-action-font": '"Barlow Condensed", "Jersey 10", sans-serif',
    })
    assert.equal(bundled.systemOnly, false)
    assert.deepEqual(bundled.unlistedFamilies, [])
    assert.deepEqual(bundled.packages, [
      {
        family: "Inter",
        pkg: "@fontsource-variable/inter",
        imports: ['@import "@fontsource-variable/inter";'],
      },
      {
        family: "Space Grotesk",
        pkg: "@fontsource-variable/space-grotesk",
        imports: ['@import "@fontsource-variable/space-grotesk";'],
      },
      {
        family: "Barlow Condensed",
        pkg: "@fontsource/barlow-condensed",
        imports: [
          '@import "@fontsource/barlow-condensed/600.css";',
          '@import "@fontsource/barlow-condensed/700.css";',
          '@import "@fontsource/barlow-condensed/800.css";',
        ],
      },
      {
        family: "Jersey 10",
        pkg: "@fontsource/jersey-10",
        imports: ['@import "@fontsource/jersey-10/400.css";'],
      },
    ])

    // System-font-first stack (e.g. Liquid) must stay systemOnly even with trailing webfont fallback.
    const systemOnly = deriveFontInstallHints({
      "font-sans": 'system-ui, -apple-system, "Inter Variable", sans-serif',
      "font-serif": "ui-serif, Georgia, serif",
      "font-mono": "ui-monospace, SFMono-Regular, monospace",
    })
    assert.equal(systemOnly.systemOnly, true)
    assert.deepEqual(systemOnly.packages, [])
    assert.deepEqual(systemOnly.unlistedFamilies, [])

    const mixed = deriveFontInstallHints({
      "font-sans": '"PP Neue Montreal", "Inter Variable", sans-serif',
      "tm-heading-font": '"Satoshi", sans-serif',
      "font-mono": '"JetBrains Mono Variable", monospace',
    })
    assert.equal(mixed.systemOnly, false)
    assert.deepEqual(
      mixed.packages.map((p) => p.pkg),
      ["@fontsource-variable/inter", "@fontsource-variable/jetbrains-mono"]
    )
    assert.deepEqual(mixed.unlistedFamilies, ["PP Neue Montreal", "Satoshi"])
    assert.ok(mixed.installCommand.includes("@fontsource-variable/inter"))

    assert.deepEqual(parseFontStack("var(--font-sans)"), [])
    assert.deepEqual(parseFontStack("initial"), [])
    assert.deepEqual(parseFontStack("inherit"), [])
    assert.deepEqual(
      parseFontStack(`"Space Grotesk Variable", 'Inter', sans-serif`),
      ["Space Grotesk Variable", "Inter", "sans-serif"]
    )
  })
})
