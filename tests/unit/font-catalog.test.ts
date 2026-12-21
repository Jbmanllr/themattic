import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import type { Theme, Tokens } from "@themattic/theme"
import {
  FONT_TOKEN_KEYS,
  baseFontCatalog,
  detectDisplayFonts,
  displayFontById,
  displayFontIds,
  fontCatalog,
  parseFontStack,
} from "../../src/fontCatalog.ts"
import { deriveFontInstallHints } from "../../src/inspector/fontHints.ts"

const ROOT = resolve(import.meta.dirname, "../..")

function parseFontFaceBlocks(css: string): {
  readonly family: string
  readonly weight: string
  readonly src: string
}[] {
  const blocks: { family: string; weight: string; src: string }[] = []
  for (const match of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
    const body = match[1]
    const family = /font-family\s*:\s*["']([^"']+)["']/.exec(body)?.[1] ?? ""
    const weight = /font-weight\s*:\s*([^;]+);/.exec(body)?.[1]?.trim() ?? ""
    const src = /url\(\s*["']([^"']+)["']\s*\)/.exec(body)?.[1] ?? ""
    blocks.push({ family, weight, src })
  }
  return blocks
}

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

  it("resolves every Preset in src/generated/themes.json with zero unexpected unlisted fonts", () => {
    const themes = JSON.parse(
      readFileSync(join(ROOT, "src/generated/themes.json"), "utf8")
    ) as Record<string, Theme>
    const names = Object.keys(themes)
    assert.ok(names.length > 0, "Expected Presets in src/generated/themes.json")

    // Linear's measured reference baseline intentionally prefers the commercial
    // Berkeley Mono font before falling back to system monospace ("SFMono Regular", etc.).
    const knownCommercialByPreset: Readonly<Record<string, readonly string[]>> =
      {
        Linear: ["Berkeley Mono"],
      }

    const unexpected: string[] = []
    for (const [name, theme] of Object.entries(themes)) {
      const allowed = new Set(knownCommercialByPreset[name] ?? [])
      for (const mode of ["light", "dark"] as const) {
        const hints = deriveFontInstallHints(theme[mode])
        const unknown = hints.unlistedFamilies.filter(
          (family) => !allowed.has(family)
        )
        if (unknown.length > 0) {
          unexpected.push(`${name} (${mode}): ${unknown.join(", ")}`)
        }
      }
    }
    assert.deepEqual(
      unexpected,
      [],
      `Presets with unexpected unlisted font families:\n  - ${unexpected.join("\n  - ")}`
    )
    assert.deepEqual(
      deriveFontInstallHints(themes.Linear.light).unlistedFamilies,
      ["Berkeley Mono"],
      "Linear should recognize SFMono Regular as a system font and only flag Berkeley Mono"
    )
  })

  it("keeps every fontCatalog package installed in root package.json and synced with src/fonts/*.css", () => {
    const rootPkg = JSON.parse(
      readFileSync(join(ROOT, "package.json"), "utf8")
    ) as { dependencies?: Record<string, string> }
    const deps = rootPkg.dependencies ?? {}

    for (const entry of fontCatalog) {
      assert.equal(
        typeof deps[entry.pkg],
        "string",
        `Missing font package "${entry.pkg}" (${entry.id}) in root package.json dependencies`
      )
    }

    // Verify every display font has a matching src/fonts/<id>.css with exact font-family, pkg URL, and weights
    for (const id of displayFontIds) {
      const entry = displayFontById.get(id)
      assert.ok(entry, `Missing displayFontById entry for "${id}"`)
      const cssPath = join(ROOT, "src/fonts", `${id}.css`)
      assert.equal(
        existsSync(cssPath),
        true,
        `Missing display font stylesheet src/fonts/${id}.css`
      )
      const blocks = parseFontFaceBlocks(readFileSync(cssPath, "utf8"))
      assert.ok(
        blocks.length > 0,
        `Expected @font-face block(s) in src/fonts/${id}.css`
      )

      const isVariable = entry.pkg.startsWith("@fontsource-variable/")
      const expectedFamily = isVariable
        ? `${entry.label} Variable`
        : entry.label
      for (const block of blocks) {
        assert.equal(
          block.family,
          expectedFamily,
          `src/fonts/${id}.css font-family mismatch: expected "${expectedFamily}", got "${block.family}"`
        )
        assert.ok(
          entry.match.test(block.family),
          `fontCatalog match regex for "${id}" must match "${block.family}"`
        )
        assert.ok(
          block.src.startsWith(`${entry.pkg}/files/`),
          `src/fonts/${id}.css src "${block.src}" must reference "${entry.pkg}/files/"`
        )
      }

      if (isVariable) {
        assert.equal(
          blocks.length,
          1,
          `Variable font src/fonts/${id}.css should declare one @font-face range`
        )
        assert.match(
          blocks[0].weight,
          /^\d+\s+\d+$/,
          `Variable font src/fonts/${id}.css should declare a numeric font-weight range`
        )
      } else {
        const expectedWeights = entry.imports
          .map((imp) => {
            const m = /\/(\d+)\.css";$/.exec(imp)
            assert.ok(m, `Expected weight in static import "${imp}"`)
            return m[1]
          })
          .sort()
        const actualWeights = blocks.map((b) => b.weight).sort()
        assert.deepEqual(
          actualWeights,
          expectedWeights,
          `src/fonts/${id}.css weights mismatch against fontCatalog`
        )
      }
    }

    // No orphan stylesheets in src/fonts/ outside displayFontIds + studio-base.css
    const actualFontCssFiles = readdirSync(join(ROOT, "src/fonts"))
      .filter((name) => name.endsWith(".css"))
      .sort()
    const expectedFontCssFiles = [
      "studio-base.css",
      ...displayFontIds.map((id) => `${id}.css`),
    ].sort()
    assert.deepEqual(
      actualFontCssFiles,
      expectedFontCssFiles,
      "src/fonts/*.css must match studio-base.css plus displayFontIds exactly"
    )

    // Base fonts in studio-base.css + src/fonts.css match baseFontCatalog
    const baseBlocks = [
      ...parseFontFaceBlocks(
        readFileSync(join(ROOT, "src/fonts/studio-base.css"), "utf8")
      ),
      ...parseFontFaceBlocks(readFileSync(join(ROOT, "src/fonts.css"), "utf8")),
    ]
    for (const entry of baseFontCatalog) {
      const expectedFamily = `${entry.label} Variable`
      const match = baseBlocks.find((b) => b.family === expectedFamily)
      assert.ok(
        match,
        `Missing base @font-face for "${expectedFamily}" in src/fonts/studio-base.css or src/fonts.css`
      )
      assert.ok(
        match.src.startsWith(`${entry.pkg}/files/`),
        `Base @font-face for "${expectedFamily}" must reference "${entry.pkg}/files/"`
      )
    }
  })
})
