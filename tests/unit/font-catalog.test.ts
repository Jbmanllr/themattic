import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { describe, it } from "node:test"
import type { Tokens } from "@themattic/theme"
import {
  FONT_TOKEN_KEYS,
  baseFontCatalog,
  detectDisplayFonts,
  displayFontCatalog,
  displayFontIds,
  fontCatalog,
  isDisplayFontId,
  parseFontStack,
} from "../../src/fontCatalog.ts"
import { deriveFontInstallHints } from "../../src/fontHints.ts"

const fontsDir = resolve(import.meta.dirname, "../../src/fonts")

describe("fontCatalog — single source of truth for display fonts and install hints", () => {
  it("exports canonical FONT_TOKEN_KEYS including tm-action-font", () => {
    assert.deepEqual(FONT_TOKEN_KEYS, [
      "font-sans",
      "font-serif",
      "font-mono",
      "tm-heading-font",
      "tm-action-font",
    ])
  })

  it("keeps catalog ids, packages, display CSS files, and guards consistent and complete", () => {
    assert.equal(
      fontCatalog.length,
      baseFontCatalog.length + displayFontCatalog.length
    )

    const ids = new Set<string>()
    const pkgs = new Set<string>()
    for (const entry of fontCatalog) {
      assert.equal(ids.has(entry.id), false, `duplicate font id: ${entry.id}`)
      ids.add(entry.id)
      assert.equal(
        pkgs.has(entry.pkg),
        false,
        `duplicate font pkg: ${entry.pkg}`
      )
      pkgs.add(entry.pkg)
      assert.ok(
        entry.match.test(entry.label),
        `${entry.id} match should match its own label "${entry.label}"`
      )
      assert.ok(entry.imports.length > 0, `${entry.id} needs CSS imports`)
    }

    assert.deepEqual(
      displayFontIds,
      displayFontCatalog.map((entry) => entry.id)
    )
    for (const entry of displayFontCatalog) {
      assert.equal(
        existsSync(resolve(fontsDir, entry.displayCssFile)),
        true,
        `missing display CSS chunk for ${entry.id}: ${entry.displayCssFile}`
      )
      assert.equal(isDisplayFontId(entry.id), true)
    }
    for (const entry of baseFontCatalog) {
      assert.equal(isDisplayFontId(entry.id), false)
    }
    assert.equal(isDisplayFontId("not-a-font"), false)
    assert.equal(isDisplayFontId(42), false)
    assert.equal(isDisplayFontId(null), false)
  })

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

  it("keeps deriveFontInstallHints in parity with fontCatalog for every entry and tm-action-font", () => {
    for (const entry of fontCatalog) {
      const hints = deriveFontInstallHints({
        "tm-action-font": `"${entry.label}", sans-serif`,
      })
      assert.equal(hints.systemOnly, false)
      assert.deepEqual(hints.unlistedFamilies, [])
      assert.deepEqual(hints.packages, [
        {
          family: entry.label,
          pkg: entry.pkg,
          imports: entry.imports,
        },
      ])
    }

    assert.deepEqual(parseFontStack("var(--font-sans)"), [])
    assert.deepEqual(parseFontStack("initial"), [])
    assert.deepEqual(parseFontStack("inherit"), [])
    assert.deepEqual(
      parseFontStack(`"Space Grotesk Variable", 'Inter', sans-serif`),
      ["Space Grotesk Variable", "Inter", "sans-serif"]
    )
  })
})
