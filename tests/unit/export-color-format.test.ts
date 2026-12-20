import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Theme } from "@themattic/theme"
import {
  formatConsumerThemeCss,
  formatThemeColors,
} from "../../src/exportColorFormat.ts"

describe("exportColorFormat — theme-level color formatting & consumer CSS filtering", () => {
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
        secondary: "510",
        accent: "deadbeef",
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
      assert.equal(formatted.theme.light.secondary, "510")
      assert.equal(formatted.theme.light.accent, "deadbeef")
      assert.notEqual(formatted.theme.light.primary, "#510")
    }
    assert.equal(formatThemeColors(theme, "hex").theme.light.primary, "#551100")
  })

  it("never converts non-color tokens whose values match CSS color names while still formatting recognized and custom color tokens", () => {
    const theme: Theme = {
      light: {
        background: "oklch(1 0 0)",
        "font-serif": "Crimson",
        "font-sans": "Coral",
        "font-mono": "Ivory",
        "tm-heading-font": "Snow",
        "tm-action-font": "Silver",
        spacing: "0.25rem",
        radius: "0.5rem",
        "tracking-normal": "0em",
        "shadow-offset-x": "0px",
        "tm-control-edge": "1px",
        "tm-slider-ring": "0px",
        "shadow-color": "Crimson",
        "sidebar-ring": "Coral",
        "tm-outline-edge": "Silver",
        "tm-field-focus-edge": "Crimson",
        "tm-button-outline-expanded": "Snow",
        "tm-zone-card-field-edge": "Crimson",
        "my-brand": "#ff0000",
        brand: "Crimson",
      },
      dark: {
        "font-serif": "Crimson",
        "my-brand": "#00ff00",
      },
    }

    for (const fmt of ["oklch", "hex", "hsl", "rgb"] as const) {
      const { theme: formatted } = formatThemeColors(theme, fmt)
      // Non-color tokens remain untouched across every format
      assert.equal(formatted.light["font-serif"], "Crimson")
      assert.equal(formatted.light["font-sans"], "Coral")
      assert.equal(formatted.light["font-mono"], "Ivory")
      assert.equal(formatted.light["tm-heading-font"], "Snow")
      assert.equal(formatted.light["tm-action-font"], "Silver")
      assert.equal(formatted.light.spacing, "0.25rem")
      assert.equal(formatted.light.radius, "0.5rem")
      assert.equal(formatted.light["tracking-normal"], "0em")
      assert.equal(formatted.light["shadow-offset-x"], "0px")
      assert.equal(formatted.light["tm-control-edge"], "1px")
      assert.equal(formatted.light["tm-slider-ring"], "0px")
      assert.equal(formatted.dark["font-serif"], "Crimson")

      // Recognized and custom color tokens are still formatted
      assert.notEqual(formatted.light["shadow-color"], "Crimson")
      assert.notEqual(formatted.light["sidebar-ring"], "Coral")
      assert.notEqual(formatted.light["tm-outline-edge"], "Silver")
      assert.notEqual(formatted.light["tm-field-focus-edge"], "Crimson")
      assert.notEqual(formatted.light["tm-button-outline-expanded"], "Snow")
      assert.notEqual(formatted.light["tm-zone-card-field-edge"], "Crimson")
      assert.notEqual(formatted.light.brand, "Crimson")
    }

    const hex = formatThemeColors(theme, "hex").theme
    assert.equal(hex.light["my-brand"], "#ff0000")
    assert.equal(hex.light.brand, "#dc143c")
    assert.equal(hex.dark["my-brand"], "#00ff00")

    const oklch = formatThemeColors(theme, "oklch").theme
    assert.match(oklch.light["my-brand"], /^oklch\(/)
    assert.match(oklch.light.brand, /^oklch\(/)
    assert.match(oklch.dark["my-brand"], /^oklch\(/)

    const consumerHex = formatConsumerThemeCss(theme, "hex").sheet
    assert.ok(consumerHex.includes("--font-serif: Crimson;"))
    assert.ok(consumerHex.includes("--tm-heading-font: Snow;"))
    assert.ok(consumerHex.includes("--brand: #dc143c;"))
  })
})
