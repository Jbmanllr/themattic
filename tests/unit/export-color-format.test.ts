import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  formatColorValue,
  formatConsumerThemeCss,
  formatThemeColors,
} from "../../src/exportColorFormat.ts"
import { deriveFontInstallHints } from "../../src/fontHints.ts"
import type { Theme } from "@themattic/theme"

describe("exportColorFormat — OKLCH / HEX / HSL / RGB + perceptual sRGB gamut mapping", () => {
  it("converts standalone parseable colors across OKLCH, HEX, HSL, and RGB while preserving alpha", () => {
    const sample = "oklch(0.6 0.15 250 / 0.5)"

    const ok = formatColorValue(sample, "oklch")
    assert.equal(ok.gamutMapped, false)
    assert.match(ok.value, /^oklch\(.+\/\s*0\.5\)$/)

    const hex = formatColorValue(sample, "hex")
    assert.match(hex.value, /^#[0-9a-f]{8}$/i)

    const hsl = formatColorValue(sample, "hsl")
    assert.match(hsl.value, /^hsla?\(/i)
    assert.ok(hsl.value.includes("0.5"))

    const rgb = formatColorValue(sample, "rgb")
    assert.match(rgb.value, /^rgba?\(/i)
    assert.ok(rgb.value.includes("0.5"))
  })

  it("gamut-maps wide-gamut colors perceptually to sRGB and flags gamutMapped only for sRGB targets", () => {
    const wide = "oklch(0.7 0.35 150)"

    const ok = formatColorValue(wide, "oklch")
    assert.equal(ok.gamutMapped, false)

    const hex = formatColorValue(wide, "hex")
    assert.equal(hex.gamutMapped, true)
    assert.match(hex.value, /^#[0-9a-f]{6}$/i)

    const rgb = formatColorValue(wide, "rgb")
    assert.equal(rgb.gamutMapped, true)
    assert.match(rgb.value, /^rgb\(/i)

    const inGamut = formatColorValue("#2563eb", "hex")
    assert.equal(inGamut.gamutMapped, false)
    assert.equal(inGamut.value, "#2563eb")
  })

  it("leaves var(...), transparent, initial, color-mix(...), shadows, gradients, and non-color tokens untouched, and strips internal/studio keys", () => {
    const theme: Theme = {
      light: {
        background: "#ffffff",
        primary: "oklch(0.7 0.35 150)",
        "tm-zone-page-control": "lch(92% 4 250)",
        "tm-button-outline-fill": "transparent",
        "tm-card-border": "var(--border)",
        "tm-action-primary-hover":
          "color-mix(in oklab, var(--primary) 80%, transparent)",
        "tm-surface-shadow": "0 4px 12px rgba(0, 0, 0, 0.15)",
        "tm-card-image": "linear-gradient(180deg, #ffffff, #f0f0f0)",
        "tm-field-fill": "initial",
        radius: "0.625rem",
        "studio-chrome-bg": "#f5f5f5",
        "_tm-raised-border": "#000000",
      },
      dark: {
        background: "lch(10% 1 260)",
      },
    }

    const formatted = formatThemeColors(theme, "hex")
    assert.equal(formatted.gamutMappedCount, 1)
    assert.match(formatted.theme.light.primary, /^#[0-9a-f]{6}$/i)
    assert.match(
      formatted.theme.light["tm-zone-page-control"],
      /^#[0-9a-f]{6}$/i
    )
    assert.match(formatted.theme.dark.background, /^#[0-9a-f]{6}$/i)
    // Untouched values
    assert.equal(formatted.theme.light["tm-button-outline-fill"], "transparent")
    assert.equal(formatted.theme.light["tm-card-border"], "var(--border)")
    assert.equal(
      formatted.theme.light["tm-action-primary-hover"],
      "color-mix(in oklab, var(--primary) 80%, transparent)"
    )
    assert.equal(
      formatted.theme.light["tm-surface-shadow"],
      "0 4px 12px rgba(0, 0, 0, 0.15)"
    )
    assert.equal(
      formatted.theme.light["tm-card-image"],
      "linear-gradient(180deg, #ffffff, #f0f0f0)"
    )
    assert.equal(formatted.theme.light["tm-field-fill"], "initial")
    assert.equal(formatted.theme.light.radius, "0.625rem")
    // Internal/studio stripped
    assert.equal(formatted.theme.light["studio-chrome-bg"], undefined)
    assert.equal(formatted.theme.light["_tm-raised-border"], undefined)
  })

  it("counts gamut-mapped colors only among the tokens the theme.css export contains", () => {
    // An imported Theme: both colors are outside sRGB, one in a Studio-only token.
    const imported: Theme = {
      light: {
        primary: "oklch(0.7 0.35 150)",
        "tm-figure-color": "oklch(0.7 0.35 150)",
      },
      dark: { "tm-figure-color": "oklch(0.6 0.4 30)" },
    }

    const hex = formatConsumerThemeCss(imported, "hex")
    assert.equal(hex.gamutMappedCount, 1)
    assert.match(
      hex.sheet,
      /^:root \{\n {2}--primary: #[0-9a-f]{6};\n\}\n\.dark \{\n\n\}\n$/
    )

    assert.equal(formatConsumerThemeCss(imported, "oklch").gamutMappedCount, 0)
  })

  it("never treats bare numeric font weights or #-less hex strings as CSS colors", () => {
    const theme: Theme = {
      light: {
        "tm-title-weight": "500",
        "tm-menu-item-weight": "510",
        "tm-sidebar-weight": "400",
        "tm-heading-weight": "1000",
        "tm-card-steps": "4",
        primary: "#510",
      },
      dark: {},
    }
    for (const fmt of ["oklch", "hex", "hsl", "rgb"] as const) {
      const formatted = formatThemeColors(theme, fmt)
      assert.equal(formatted.theme.light["tm-title-weight"], "500")
      assert.equal(formatted.theme.light["tm-menu-item-weight"], "510")
      assert.equal(formatted.theme.light["tm-sidebar-weight"], "400")
      assert.equal(formatted.theme.light["tm-heading-weight"], "1000")
      assert.equal(formatted.theme.light["tm-card-steps"], "4")
      assert.notEqual(formatted.theme.light.primary, "510")
    }
  })

  it("leaves CSS Color 4 none channels untouched instead of coercing them to 0", () => {
    for (const raw of ["oklch(none 0.1 200)", "oklch(0.5 none 200)"]) {
      assert.deepEqual(formatColorValue(raw, "oklch"), {
        value: raw,
        gamutMapped: false,
      })
    }
  })
})

describe("deriveFontInstallHints — active theme @fontsource* guidance", () => {
  it("derives exact @fontsource packages for bundled themes (e.g. Velocity / Glass / Linear)", () => {
    const hints = deriveFontInstallHints({
      "font-sans": '"Inter Variable", sans-serif',
      "font-mono": '"JetBrains Mono Variable", monospace',
      "tm-heading-font": '"Barlow Condensed", sans-serif',
    })
    assert.equal(hints.systemOnly, false)
    assert.deepEqual(
      hints.packages.map((p) => p.pkg),
      [
        "@fontsource-variable/inter",
        "@fontsource-variable/jetbrains-mono",
        "@fontsource/barlow-condensed",
      ]
    )
    assert.equal(hints.unlistedFamilies.length, 0)
    assert.ok(hints.installCommand.includes("@fontsource-variable/inter"))
    assert.ok(hints.cssImports.includes("@fontsource/barlow-condensed/600.css"))
  })

  it("recognizes system-font-only themes (e.g. Liquid) with zero packages needed even with trailing fallback", () => {
    const hints = deriveFontInstallHints({
      "font-sans": 'system-ui, -apple-system, "Inter Variable", sans-serif',
      "font-serif": "ui-serif, Georgia, serif",
      "font-mono": "ui-monospace, SFMono-Regular, monospace",
    })
    assert.equal(hints.systemOnly, true)
    assert.equal(hints.packages.length, 0)
    assert.equal(hints.unlistedFamilies.length, 0)
  })

  it("flags commercial, custom, or unlisted font families clearly", () => {
    const hints = deriveFontInstallHints({
      "font-sans": '"PP Neue Montreal", "Inter Variable", sans-serif',
      "tm-heading-font": '"Satoshi", sans-serif',
    })
    assert.equal(hints.systemOnly, false)
    assert.deepEqual(
      hints.packages.map((p) => p.pkg),
      ["@fontsource-variable/inter"]
    )
    assert.deepEqual(hints.unlistedFamilies, ["PP Neue Montreal", "Satoshi"])
  })
})
