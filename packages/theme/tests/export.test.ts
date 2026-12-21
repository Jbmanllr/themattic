import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as themeRoot from "../src/index.ts"
import {
  cssVal,
  matrix,
  parseProjectFile,
  resolveTheme,
  roles,
  seedPlans,
  serializeThemeCss,
  updatePlanRule,
  zones,
  type Draft,
  type Surface,
  type Theme,
} from "../src/index.ts"
import { auditContrast } from "../src/contrast/index.ts"
import {
  EXPORT_COLOR_FORMATS,
  consumerTheme,
  exportDtcgFiles,
  exportProjectFile,
  exportShadcnCss,
  exportThemeCss,
  formatExportColor,
  serializeConsumerThemeCss,
  studioOnlyTokens,
} from "../src/export.ts"

function parseCssBlocks(css: string): Theme {
  const [lightPart = "", darkPart = ""] = css.split(".dark {")
  const parseBlock = (part: string) =>
    Object.fromEntries(
      [...part.matchAll(/^ {2}--([\w-]+): (.*?);$/gm)].map(([, k, v]) => [k, v])
    )
  return { light: parseBlock(lightPart), dark: parseBlock(darkPart) }
}

const knownThemes = new Set(["Linear", "Nova", "Glass"])
const knownPalettes = new Set(["Default", "Amber Minimal", "Violet Bloom"])

function sampleDraft(): Draft {
  const lightPlanRes = updatePlanRule(
    seedPlans({
      light: { background: "#ffffff", primary: "#2563eb" },
      dark: { background: "#09090b", primary: "#60a5fa" },
    }).light,
    "card",
    "control",
    { kind: "fixed", value: [92, 4, 240, 1] }
  )
  assert.equal(lightPlanRes.ok, true, lightPlanRes.ok ? "" : lightPlanRes.error)
  return {
    source: { kind: "preset", name: "Linear" },
    palette: "Amber Minimal",
    mode: "dark",
    edits: {
      light: {
        primary: "#2563eb",
        radius: "0.75rem",
        "font-sans": '"Inter Variable", sans-serif',
      },
      dark: {
        primary: "oklch(0.65 0.2 255)",
      },
    },
    surfacePlans: {
      "Amber Minimal": {
        enabled: true,
        light: lightPlanRes.plan,
      },
    },
    links: { spacing: true, padding: false, gap: true },
  }
}

describe("@themattic/theme/export subpath seam and root barrel isolation", () => {
  it("keeps export-only symbols off @themattic/theme root while keeping serializeThemeCss and draft/project parsers on root", () => {
    for (const exportOnly of [
      "exportProjectFile",
      "exportThemeCss",
      "exportShadcnCss",
      "exportDtcgFiles",
      "formatExportColor",
      "EXPORT_COLOR_FORMATS",
      "serializeConsumerThemeCss",
      "studioOnlyTokens",
      "consumerTheme",
      "flatten",
      "summarizeDtcg",
      "serializeProjectFile",
    ]) {
      assert.equal(
        exportOnly in themeRoot,
        false,
        `Export-only symbol "${exportOnly}" must stay off @themattic/theme root`
      )
    }

    for (const rootKept of [
      "serializeThemeCss",
      "parseStoredDraft",
      "parseProjectFile",
    ]) {
      assert.equal(
        rootKept in themeRoot,
        true,
        `Expected "${rootKept}" to remain on @themattic/theme root`
      )
    }
  })

  it("exportProjectFile round-trips a complete Draft losslessly independently of any resolved Theme", () => {
    const draft = sampleDraft()
    const raw = exportProjectFile(draft)
    const parsed = JSON.parse(raw) as Record<string, unknown>
    assert.equal(parsed.format, "themattic.project")
    assert.equal(parsed.version, 1)

    const reopened = parseProjectFile(raw, { knownThemes, knownPalettes })
    assert.equal(reopened.ok, true)
    if (reopened.ok) {
      assert.deepEqual(reopened.draft, draft)
    }

    const partialImported: Draft = {
      source: {
        kind: "imported",
        theme: {
          light: { background: "#ffffff", primary: "#2563eb" },
          dark: {},
        },
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    }
    const reopenedImported = parseProjectFile(
      exportProjectFile(partialImported),
      { knownThemes, knownPalettes }
    )
    assert.equal(reopenedImported.ok, true)
    if (reopenedImported.ok) {
      assert.deepEqual(reopenedImported.draft, partialImported)
    }
  })

  it("serializeConsumerThemeCss preserves authored color notation verbatim while stripping studioOnlyTokens and unsafe entries", () => {
    assert.deepEqual(EXPORT_COLOR_FORMATS, ["oklch", "hex", "hsl", "rgb"])
    assert.equal(studioOnlyTokens.length, 9)

    const theme: Theme = {
      light: {
        background: "#ffffff",
        primary: "oklch(0.7 0.35 150)",
        "tm-chart-radius": "0",
        "tm-figure-color": "oklch(0.7 0.35 150)",
        "_tm-internal": "1px",
        "studio-chrome": "#000",
        bad: "red; } body { display: none",
      },
      dark: {
        background: "lch(10% 1 260)",
        "tm-chart-alt-fill": "#333333",
      },
    }

    assert.equal(
      serializeConsumerThemeCss(theme),
      [
        ":root {",
        "  --background: #ffffff;",
        "  --primary: oklch(0.7 0.35 150);",
        "}",
        ".dark {",
        "  --background: lch(10% 1 260);",
        "}",
        "",
      ].join("\n")
    )
    assert.deepEqual(
      consumerTheme({
        light: { primary: "#fff", "tm-region-gap": "4px" },
        dark: { "tm-axis-width": "1px" },
      }),
      {
        light: { primary: "#fff" },
        dark: {},
      }
    )
    // Studio sheet retains studioOnlyTokens
    assert.ok(serializeThemeCss(theme).includes("--tm-chart-radius: 0;"))
    assert.equal(formatExportColor("#2563eb", "hex").value, "#2563eb")
  })
})

describe("@themattic/theme/export exportThemeCss — theme.css formatting & filtering", () => {
  it("strips studioOnlyTokens, internal keys, and unsafe values before converting standalone colors and counting gamut-mapped entries", () => {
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
        "tm-figure-color": "oklch(0.7 0.35 150)",
        "studio-chrome-bg": "oklch(0.7 0.35 150)",
        "_tm-raised-border": "oklch(0.7 0.35 150)",
        accent: "oklch(0.7 0.35 150); color: red",
      },
      dark: {
        background: "lch(10% 1 260)",
        "tm-figure-color": "oklch(0.6 0.4 30)",
      },
    }

    const hexExport = exportThemeCss({
      theme,
      format: "hex",
    })
    assert.equal(hexExport.file, "theme.css")
    assert.equal(hexExport.gamutMappedCount, 1)

    const parsed = parseCssBlocks(hexExport.content)
    assert.match(parsed.light.primary, /^#[0-9a-f]{6}$/i)
    assert.match(parsed.light["tm-zone-page-control"], /^#[0-9a-f]{6}$/i)
    assert.match(parsed.dark.background, /^#[0-9a-f]{6}$/i)
    // Untouched values
    assert.equal(parsed.light["tm-button-outline-fill"], "transparent")
    assert.equal(parsed.light["tm-card-border"], "var(--border)")
    assert.equal(
      parsed.light["tm-action-primary-hover"],
      "color-mix(in oklab, var(--primary) 80%, transparent)"
    )
    assert.equal(
      parsed.light["tm-surface-shadow"],
      "0 4px 12px rgba(0, 0, 0, 0.15)"
    )
    assert.equal(
      parsed.light["tm-card-image"],
      "linear-gradient(180deg, #ffffff, #f0f0f0)"
    )
    assert.equal(parsed.light["tm-field-fill"], "initial")
    assert.equal(parsed.light.radius, "0.625rem")
    // Studio-only, internal, and unsafe entries stripped
    assert.equal(parsed.light["tm-figure-color"], undefined)
    assert.equal(parsed.dark["tm-figure-color"], undefined)
    assert.equal(parsed.light["studio-chrome-bg"], undefined)
    assert.equal(parsed.light["_tm-raised-border"], undefined)
    assert.equal(parsed.light.accent, undefined)

    // Wide-gamut OKLCH never gamut-maps in oklch target, gamut-maps once in hex/hsl/rgb
    const oklchExport = exportThemeCss({
      theme,
      format: "oklch",
    })
    assert.equal(oklchExport.gamutMappedCount, 0)
    assert.match(parseCssBlocks(oklchExport.content).light.primary, /^oklch\(/)

    const hslExport = exportThemeCss({
      theme,
      format: "hsl",
    })
    assert.equal(hslExport.gamutMappedCount, 1)
    assert.match(parseCssBlocks(hslExport.content).light.primary, /^hsl\(/)

    const rgbExport = exportThemeCss({
      theme,
      format: "rgb",
    })
    assert.equal(rgbExport.gamutMappedCount, 1)
    assert.match(parseCssBlocks(rgbExport.content).light.primary, /^rgb\(/)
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
    for (const fmt of EXPORT_COLOR_FORMATS) {
      const themeCss = exportThemeCss({
        theme,
        format: fmt,
      })
      const parsed = parseCssBlocks(themeCss.content)
      assert.equal(parsed.light["tm-title-weight"], "500")
      assert.equal(parsed.light["tm-menu-item-weight"], "510")
      assert.equal(parsed.light["tm-sidebar-weight"], "400")
      assert.equal(parsed.light["tm-heading-weight"], "1000")
      assert.equal(parsed.light["tm-card-steps"], "4")
      assert.equal(parsed.light.secondary, "510")
      assert.equal(parsed.light.accent, "deadbeef")
      assert.notEqual(parsed.light.primary, "#510")
    }
    const hexParsed = parseCssBlocks(
      exportThemeCss({
        theme,
        format: "hex",
      }).content
    )
    assert.equal(hexParsed.light.primary, "#551100")
  })

  it("never converts non-color tokens whose values match CSS color names while formatting recognized and custom color tokens", () => {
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

    for (const fmt of EXPORT_COLOR_FORMATS) {
      const parsed = parseCssBlocks(
        exportThemeCss({
          theme,
          format: fmt,
        }).content
      )
      assert.equal(parsed.light["font-serif"], "Crimson")
      assert.equal(parsed.light["font-sans"], "Coral")
      assert.equal(parsed.light["font-mono"], "Ivory")
      assert.equal(parsed.light["tm-heading-font"], "Snow")
      assert.equal(parsed.light["tm-action-font"], "Silver")
      assert.equal(parsed.light.spacing, "0.25rem")
      assert.equal(parsed.light.radius, "0.5rem")
      assert.equal(parsed.light["tracking-normal"], "0em")
      assert.equal(parsed.light["shadow-offset-x"], "0px")
      assert.equal(parsed.light["tm-control-edge"], "1px")
      assert.equal(parsed.light["tm-slider-ring"], "0px")
      assert.equal(parsed.dark["font-serif"], "Crimson")

      assert.notEqual(parsed.light["shadow-color"], "Crimson")
      assert.notEqual(parsed.light["sidebar-ring"], "Coral")
      assert.notEqual(parsed.light["tm-outline-edge"], "Silver")
      assert.notEqual(parsed.light["tm-field-focus-edge"], "Crimson")
      assert.notEqual(parsed.light["tm-button-outline-expanded"], "Snow")
      assert.notEqual(parsed.light["tm-zone-card-field-edge"], "Crimson")
      assert.notEqual(parsed.light.brand, "Crimson")
    }

    const hexCss = exportThemeCss({
      theme,
      format: "hex",
    }).content
    assert.ok(hexCss.includes("--font-serif: Crimson;"))
    assert.ok(hexCss.includes("--tm-heading-font: Snow;"))
    assert.ok(hexCss.includes("--my-brand: #ff0000;"))
    assert.ok(hexCss.includes("--brand: #dc143c;"))
    assert.ok(hexCss.includes("--my-brand: #00ff00;"))

    const oklchParsed = parseCssBlocks(
      exportThemeCss({
        theme,
        format: "oklch",
      }).content
    )
    assert.match(oklchParsed.light["my-brand"], /^oklch\(/)
    assert.match(oklchParsed.light.brand, /^oklch\(/)
    assert.match(oklchParsed.dark["my-brand"], /^oklch\(/)
  })

  it("formatExportColor omits near-opaque hex/OKLCH alpha suffixes and handles uppercase and CSS Color 4 none channels", () => {
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.999)", "hex").value,
      "#ff0000"
    )
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.996)", "hex").value,
      "#ff0000fe"
    )
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.99999)", "oklch").value,
      "oklch(0.628 0.2577 29.23)"
    )
    assert.equal(formatExportColor("RGB(255, 0, 0)", "hex").value, "#ff0000")
    assert.equal(formatExportColor("rgb(none 128 0)", "hex").value, "#008000")
    assert.equal(
      formatExportColor("rgb(255 0 0 / none)", "hex").value,
      "#ff000000"
    )
  })

  it("formatExportColor omits near-opaque rgb/hsl alpha that rounds to 1 at 2 decimals while preserving translucent 0.99", () => {
    for (const nearOpaque of [
      "rgb(255 0 0 / 0.995)",
      "rgb(255 0 0 / 0.996)",
      "rgb(255 0 0 / 0.999)",
      "rgb(255 0 0 / 0.99999)",
    ]) {
      assert.equal(
        formatExportColor(nearOpaque, "rgb").value,
        "rgb(255, 0, 0)",
        `expected rgb() without alpha for ${nearOpaque}`
      )
      assert.equal(
        formatExportColor(nearOpaque, "hsl").value,
        "hsl(0, 100%, 50%)",
        `expected hsl() without alpha for ${nearOpaque}`
      )
    }
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.994)", "rgb").value,
      "rgba(255, 0, 0, 0.99)"
    )
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.994)", "hsl").value,
      "hsla(0, 100%, 50%, 0.99)"
    )
    // 8-bit hex keeps distinguishing 0.996 (#fe) from 0.999 (opaque)
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.996)", "hex").value,
      "#ff0000fe"
    )
    assert.equal(
      formatExportColor("rgb(255 0 0 / 0.999)", "hex").value,
      "#ff0000"
    )
  })
})

const sampleGeneratedBase: Theme = {
  light: {
    background: "#ffffff",
    foreground: "#111111",
    primary: "#2563eb",
    "primary-foreground": "#ffffff",
    secondary: "#f3f4f6",
    "secondary-foreground": "#111111",
    muted: "#f3f4f6",
    "muted-foreground": "#525252",
    accent: "#eef2ff",
    "accent-foreground": "#1e3a8a",
    destructive: "#dc2626",
    "destructive-foreground": "#ffffff",
    card: "#ffffff",
    "card-foreground": "#111111",
    popover: "#ffffff",
    "popover-foreground": "#111111",
    border: "#d4d4d8",
    input: "#d4d4d8",
    ring: "#2563eb",
    sidebar: "#fafafa",
    "sidebar-foreground": "#111111",
    "sidebar-primary": "#2563eb",
    "sidebar-primary-foreground": "#ffffff",
    "sidebar-accent": "#eef2ff",
    "sidebar-accent-foreground": "#1e3a8a",
    "sidebar-border": "#d4d4d8",
    "sidebar-ring": "#2563eb",
    radius: "0.5rem",
    "tm-card-radius": "12px",
    "tm-button-border": "var(--tm-zone-page-border)",
    "tm-figure-color": "oklch(0.7 0.35 150)",
  },
  dark: {
    background: "#09090b",
    foreground: "#fafafa",
    primary: "#60a5fa",
    "primary-foreground": "#09090b",
    secondary: "#18181b",
    "secondary-foreground": "#fafafa",
    muted: "#18181b",
    "muted-foreground": "#a1a1aa",
    accent: "#27272a",
    "accent-foreground": "#fafafa",
    destructive: "#f87171",
    "destructive-foreground": "#09090b",
    card: "#111113",
    "card-foreground": "#fafafa",
    popover: "#18181b",
    "popover-foreground": "#fafafa",
    border: "#27272a",
    input: "#27272a",
    ring: "#60a5fa",
    sidebar: "#111113",
    "sidebar-foreground": "#fafafa",
    "sidebar-primary": "#60a5fa",
    "sidebar-primary-foreground": "#09090b",
    "sidebar-accent": "#27272a",
    "sidebar-accent-foreground": "#fafafa",
    "sidebar-border": "#27272a",
    "sidebar-ring": "#60a5fa",
  },
}

describe("@themattic/theme/export exportShadcnCss & exportDtcgFiles — shadcn.css flattening & single-pass DTCG", () => {
  it("flattens contextual Surfaces per selected Surface into standard shadcn variables and formats across all 4 color formats", () => {
    const basePlans = seedPlans(sampleGeneratedBase)
    const vividCard = updatePlanRule(basePlans.light, "card", "primary", {
      kind: "fixed",
      value: [60, 120, 140, 1],
    })
    assert.equal(vividCard.ok, true)
    const plans = { light: vividCard.plan, dark: basePlans.dark }
    const resolved = resolveTheme(
      sampleGeneratedBase,
      { light: {}, dark: {} },
      plans
    )

    for (const surface of ["page", "card", "dialog", "sidebar"] as Surface[]) {
      const oklchOut = exportShadcnCss({
        theme: resolved,
        plans,
        format: "oklch",
        surface,
      })
      assert.equal(oklchOut.file, "shadcn.css")
      assert.equal(oklchOut.gamutMappedCount, 0)

      const parsed = parseCssBlocks(oklchOut.content)
      for (const mode of ["light", "dark"] as const) {
        for (const [k, v] of Object.entries(parsed[mode])) {
          assert.ok(!k.startsWith("tm-"), `Unexpected --tm-* key ${k}`)
          assert.ok(
            !v.includes("var(--tm-"),
            `Unexpected var(--tm-*) ref in ${k}: ${v}`
          )
        }
        assert.equal(
          parsed[mode].background,
          formatExportColor(
            resolved[mode][`tm-zone-${surface}-surface`],
            "oklch"
          ).value
        )
        assert.equal(
          parsed[mode].foreground,
          formatExportColor(resolved[mode][`tm-zone-${surface}-text`], "oklch")
            .value
        )
      }
    }

    // Selected "card" carries the vivid primary -> gamut-maps in hex/hsl/rgb
    for (const fmt of ["hex", "hsl", "rgb"] as const) {
      const out = exportShadcnCss({
        theme: resolved,
        plans,
        format: fmt,
        surface: "card",
      })
      assert.ok(out.gamutMappedCount >= 1, `expected gamut mapping in ${fmt}`)
      const parsed = parseCssBlocks(out.content)
      assert.equal(
        parsed.light.primary,
        formatExportColor(resolved.light["tm-zone-card-primary"], fmt).value
      )
    }

    // Tokens mode (plans: null) strips --tm-* keys and var(--tm-*) refs and returns dtcg: null
    const tokensOnlyShadcn = exportShadcnCss({
      theme: sampleGeneratedBase,
      plans: null,
      format: "hex",
      surface: "card",
    })
    assert.equal(exportDtcgFiles(null), null)
    const tokensParsed = parseCssBlocks(tokensOnlyShadcn.content)
    assert.equal(tokensParsed.light.radius, "0.5rem")
    assert.equal(tokensParsed.light["tm-card-radius"], undefined)
    assert.equal(tokensParsed.light["tm-button-border"], undefined)
    assert.equal(tokensParsed.light["tm-figure-color"], undefined)
    assert.equal(tokensOnlyShadcn.gamutMappedCount, 0)
  })

  it("emits 105-token Light.tokens.json and Dark.tokens.json in a single toExportedSrgb pass with exact contrast counts", () => {
    const basePlans = seedPlans(sampleGeneratedBase)
    const vividDark = updatePlanRule(basePlans.dark, "menu", "control", {
      kind: "fixed",
      value: [50, 150, 240, 0.3],
    })
    assert.equal(vividDark.ok, true)
    const plans = { light: basePlans.light, dark: vividDark.plan }
    const dtcg = exportDtcgFiles(plans)
    assert.ok(dtcg)
    assert.equal(dtcg.light.mode, "light")
    assert.equal(dtcg.light.file, "Light.tokens.json")
    assert.equal(dtcg.light.tokenCount, 105)
    assert.equal(dtcg.dark.mode, "dark")
    assert.equal(dtcg.dark.file, "Dark.tokens.json")
    assert.equal(dtcg.dark.tokenCount, 105)

    // Light mode has in-gamut colors; contrast counts match auditContrast
    const lightAudit = auditContrast({
      colorMode: "generated",
      plan: plans.light,
      mode: "light",
    })
    assert.equal(dtcg.light.belowTarget, lightAudit.totalFailed)
    assert.equal(dtcg.light.unknownCount, lightAudit.totalUnknown)

    // Dark mode vivid menu.control maps to #00615f with alpha 0.3, matching formatExportColor(..., "hex")
    const darkDoc = JSON.parse(dtcg.dark.content) as Record<
      string,
      Record<
        string,
        {
          $type: string
          $value: {
            colorSpace: string
            components: [number, number, number]
            alpha: number
            hex: string
          }
        }
      >
    >
    const darkRows = matrix(plans.dark, "dark")
    let expectedGamutMapped = 0
    for (const zone of zones) {
      for (const role of roles) {
        const entry = darkDoc[zone]?.[role]
        assert.ok(entry, `missing ${zone}.${role}`)
        assert.equal(entry.$type, "color")
        assert.equal(entry.$value.colorSpace, "srgb")
        assert.ok(entry.$value.components.every((c) => c >= 0 && c <= 1))
        const expectedHex = formatExportColor(
          cssVal(darkRows[zone][role]),
          "hex"
        )
        if (expectedHex.gamutMapped) expectedGamutMapped++
        assert.equal(entry.$value.hex, expectedHex.value.slice(0, 7))
      }
    }
    assert.equal(darkDoc.menu.control.$value.hex, "#00615f")
    assert.equal(darkDoc.menu.control.$value.alpha, 0.3)
    assert.equal(dtcg.dark.gamutMappedCount, expectedGamutMapped)
    assert.ok(dtcg.dark.gamutMappedCount >= 1)
  })
})
