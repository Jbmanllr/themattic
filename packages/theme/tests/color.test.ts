import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  auditGeneratedMode,
  auditSurfaceRow,
  formatExportColor,
  formatHexSafe,
  matrix,
  parseCssColor,
  resolveVarExpr,
  sameColor,
  seedPlans,
  zones,
  type Tokens,
} from "../src/index.ts"

describe("@themattic/theme canonical color primitives", () => {
  it("parseCssColor parses valid CSS colors and rejects bare hex, CSS functions, and invalid strings", () => {
    assert.ok(parseCssColor("#2563eb"))
    assert.ok(parseCssColor("  #fff  "))
    assert.ok(parseCssColor("oklch(0.6 0.15 250 / 0.5)"))
    assert.ok(parseCssColor("lch(50% 40 240)"))
    assert.ok(parseCssColor("rebeccapurple"))

    const transparent = parseCssColor("transparent")
    assert.ok(transparent)
    assert.equal(transparent.alpha, 0)

    for (const invalid of [
      "",
      "   ",
      "500",
      "510",
      "fff",
      "fb2c36",
      "deadbeef",
      "var(--primary)",
      "color-mix(in oklab, red, blue)",
      "calc(1px)",
      "blur(10px)",
      "rgb(1px 2px 3px)",
      "not-a-color",
      "red; color: black",
    ]) {
      assert.equal(
        parseCssColor(invalid),
        undefined,
        `expected undefined for ${JSON.stringify(invalid)}`
      )
    }
  })

  it("formatExportColor converts OKLCH/HEX/HSL/RGB with alpha, normalizes OKLCH hue, gamut-maps sRGB targets, and preserves non-colors", () => {
    assert.deepEqual(formatExportColor("#2563eb", "oklch"), {
      value: "oklch(0.5461 0.2152 262.88)",
      gamutMapped: false,
    })

    const sample = "oklch(0.6 0.15 250 / 0.5)"
    const ok = formatExportColor(sample, "oklch")
    assert.equal(ok.gamutMapped, false)
    assert.equal(ok.value, "oklch(0.6 0.15 250 / 0.5)")

    const hex = formatExportColor(sample, "hex")
    assert.match(hex.value, /^#[0-9a-f]{8}$/i)

    const hsl = formatExportColor(sample, "hsl")
    assert.match(hsl.value, /^hsla?\(/i)
    assert.ok(hsl.value.includes("0.5"))

    const rgb = formatExportColor(sample, "rgb")
    assert.match(rgb.value, /^rgba?\(/i)
    assert.ok(rgb.value.includes("0.5"))

    // Achromatic hue normalizes to 0; negative & near-360 hues wrap into [0, 360)
    assert.equal(
      formatExportColor("oklch(0.5 0 270)", "oklch").value,
      "oklch(0.5 0 0)"
    )
    assert.equal(
      formatExportColor("oklch(0.5 0.1 -30)", "oklch").value,
      "oklch(0.5 0.1 330)"
    )
    assert.equal(
      formatExportColor("oklch(0.5 0.1 -0.001)", "oklch").value,
      "oklch(0.5 0.1 0)"
    )
    assert.equal(
      formatExportColor("oklch(0.5 0.1 359.999)", "oklch").value,
      "oklch(0.5 0.1 0)"
    )

    // Wide-gamut colors gamut-map perceptually only for sRGB export targets
    const wide = "oklch(0.7 0.35 150)"
    assert.equal(formatExportColor(wide, "oklch").gamutMapped, false)
    const wideHex = formatExportColor(wide, "hex")
    assert.equal(wideHex.gamutMapped, true)
    assert.match(wideHex.value, /^#[0-9a-f]{6}$/i)
    const wideRgb = formatExportColor(wide, "rgb")
    assert.equal(wideRgb.gamutMapped, true)
    assert.match(wideRgb.value, /^rgb\(/i)
    assert.deepEqual(formatExportColor("#2563eb", "hex"), {
      value: "#2563eb",
      gamutMapped: false,
    })

    // CSS Color 4 `none` (non-finite) channels and dimension-unit CSS functions stay untouched
    assert.deepEqual(formatExportColor("oklch(none 0.1 200)", "oklch"), {
      value: "oklch(none 0.1 200)",
      gamutMapped: false,
    })
    assert.deepEqual(formatExportColor("oklch(0.5 none 200)", "oklch"), {
      value: "oklch(0.5 none 200)",
      gamutMapped: false,
    })
    assert.deepEqual(formatExportColor("calc(1px)", "hex"), {
      value: "calc(1px)",
      gamutMapped: false,
    })
  })

  it("formatHexSafe safely converts strings or colors to 6-digit hex and falls back on bare hex or invalid input", () => {
    assert.equal(formatHexSafe("#2563eb"), "#2563eb")
    assert.equal(formatHexSafe("rgb(255 0 0 / 50%)"), "#ff0000")
    assert.equal(formatHexSafe({ mode: "rgb", r: 0, g: 1, b: 0 }), "#00ff00")
    assert.equal(formatHexSafe("500"), "#808080")
    assert.equal(formatHexSafe("fff"), "#808080")
    assert.equal(formatHexSafe("var(--primary)"), "#808080")
    assert.equal(formatHexSafe("not-a-color", "#123456"), "#123456")
    assert.equal(formatHexSafe(undefined, ""), "")
    assert.equal(
      formatHexSafe({ mode: "rgb", r: Number.NaN, g: 0, b: 0 }, "#abcdef"),
      "#abcdef"
    )
  })

  it("sameColor compares colors perceptually in OKLCH and rejects non-colors", () => {
    assert.equal(sameColor("#2563eb", "rgb(37 99 235)"), true)
    assert.equal(sameColor("#2563eb", "oklch(0.5461 0.2152 262.88)"), true)
    assert.equal(sameColor("#ffffff", "lch(100% 0 180)"), true)
    assert.equal(sameColor("#ffffff", "lch(100% 0 0)"), true)
    assert.equal(sameColor("transparent", "rgba(0, 0, 0, 0)"), true)

    assert.equal(sameColor("#ffffff", "#fefefe"), false)
    assert.equal(sameColor("#2563eb", "#1d4ed8"), false)
    assert.equal(sameColor("rgb(0 0 0 / 0.5)", "rgb(0 0 0 / 0.6)"), false)
    assert.equal(sameColor("500", "#550000"), false)
    assert.equal(sameColor("500", "500"), false)
    assert.equal(sameColor(undefined, "#ffffff"), false)
    assert.equal(sameColor("var(--primary)", "var(--primary)"), false)
  })

  it("sameColor treats CSS Color 4 none channels consistently regardless of whitespace", () => {
    assert.equal(sameColor("oklch(none 0.1 200)", "oklch(none 0.1 200)"), false)
    assert.equal(
      sameColor("oklch(none 0.1 200)", "oklch(none  0.1 200)"),
      false
    )
    assert.equal(sameColor("oklch(0.5 none 200)", "oklch(0.5 none 200)"), false)
    assert.equal(
      sameColor("oklch(0.5 none 200)", "oklch(0.5  none  200)"),
      false
    )
    assert.equal(
      sameColor("oklch(0.5 0.1 none)", "oklch(0.5  0.1  none)"),
      true
    )
    assert.equal(sameColor("rgb(none 100 200)", "rgb(none 100 200)"), true)
    assert.equal(sameColor("rgb(none 100 200)", "rgb(none  100 200)"), true)
  })
})

describe("@themattic/theme canonical var() expression resolver", () => {
  it("resolves simple, case-insensitive, whitespace-padded, and nested fallback var() calls while ignoring malformed calls", () => {
    const tokens: Tokens = {
      primary: "#2563eb",
      "tm-card-bg": "#111111",
    }
    assert.equal(resolveVarExpr("var(--primary)", tokens), "#2563eb")
    assert.equal(resolveVarExpr("VAR(--primary)", tokens), "#2563eb")
    assert.equal(
      resolveVarExpr("  var( --tm-card-bg , #fff )  ", tokens),
      "#111111"
    )
    assert.equal(resolveVarExpr("  var( --missing , #fff )  ", tokens), "#fff")
    assert.equal(
      resolveVarExpr("var(--a, var(--b, oklch(0.5 0.1 200)))", tokens),
      "oklch(0.5 0.1 200)"
    )
    assert.equal(
      resolveVarExpr("VAR(--a)", {
        a: "Var(--missing, VAR(--b))",
        b: "#2563eb",
      }),
      "#2563eb"
    )

    // Non-standalone or malformed var() syntax is left untouched as a leaf
    // (rejected by parseLeaf when parsing colors).
    for (const raw of [
      "color-mix(in oklab, var(--primary), red)",
      "var(--primary))",
      "var(no-dashes)",
      "VAR (--primary)",
      "var(--primary, #fff) var(--tm-card-bg)",
      "var(--primary, #fff))",
      "var(--primary, rgb(1, 2)",
    ]) {
      assert.equal(resolveVarExpr(raw, tokens), raw)
      assert.equal(
        resolveVarExpr(raw, tokens, { parseLeaf: parseCssColor }),
        undefined
      )
    }
  })

  it("resolveVarExpr resolves alias chains, nested fallbacks, cycles, prototype keys, and initialStack", () => {
    const tokens: Tokens = {
      a: "var(--b)",
      b: "#2563eb",
      nested: "var(--missing, var(--also-missing, var(--b)))",
      cyc1: "var(--cyc2)",
      cyc2: "var(--cyc1)",
      cycFallback: "var(--cyc3, #111111)",
      cyc3: "var(--cycFallback)",
      proto: "var(--constructor)",
      fnFallback: "var(--missing, linear-gradient(180deg, #fff, #000))",
    }

    assert.equal(resolveVarExpr("var(--a)", tokens), "#2563eb")
    assert.equal(resolveVarExpr("var(--nested)", tokens), "#2563eb")
    assert.equal(
      resolveVarExpr("var(--fnFallback)", tokens),
      "linear-gradient(180deg, #fff, #000)"
    )
    assert.equal(resolveVarExpr("var(--cyc1)", tokens), undefined)
    assert.equal(resolveVarExpr("var(--proto)", tokens), undefined)
    // Cycle with CSS fallback on the outer expression resolves to its fallback
    assert.equal(resolveVarExpr("var(--cycFallback)", tokens), "#111111")

    // initialStack prevents following back into the starting key
    assert.equal(
      resolveVarExpr("var(--a)", tokens, { initialStack: ["a"] }),
      undefined
    )
  })

  it("onAlias emits top-down aliases ONLY for the winning resolved branch (never abandoned fallbacks or cycles)", () => {
    const tokens: Tokens = {
      "tm-card-image": "var(--broken, var(--tm-page-image))",
      broken: "var(--missing)",
      "tm-page-image": "linear-gradient(red, blue)",
      cycA: "var(--cycB)",
      cycB: "var(--cycA)",
      chainA: "var(--chainB)",
      chainB: "var(--tm-page-image)",
    }

    const fallbackAliases: string[] = []
    assert.equal(
      resolveVarExpr(tokens["tm-card-image"], tokens, {
        initialStack: ["tm-card-image"],
        onAlias: (name) => fallbackAliases.push(name),
      }),
      "linear-gradient(red, blue)"
    )
    assert.deepEqual(fallbackAliases, ["tm-page-image"])

    const cycleAliases: string[] = []
    assert.equal(
      resolveVarExpr("var(--cycA)", tokens, {
        onAlias: (name) => cycleAliases.push(name),
      }),
      undefined
    )
    assert.deepEqual(cycleAliases, [])

    const multiHopAliases: string[] = []
    assert.equal(
      resolveVarExpr("var(--chainA)", tokens, {
        onAlias: (name) => multiHopAliases.push(name),
      }),
      "linear-gradient(red, blue)"
    )
    assert.deepEqual(multiHopAliases, ["chainA", "chainB", "tm-page-image"])
  })
})

describe("@themattic/theme unified auditSurfaceRow", () => {
  const sampleTokens: Tokens = {
    background: "#ffffff",
    foreground: "#111111",
    primary: "#2563eb",
    card: "#f8fafc",
    popover: "#ffffff",
    sidebar: "#f1f5f9",
    accent: "#e2e8f0",
  }
  const samplePlans = seedPlans({ light: sampleTokens, dark: sampleTokens })

  it("auditSurfaceRow matches auditGeneratedMode(plan, mode, {}).surfaces[zone] across all 7 surfaces", () => {
    for (const mode of ["light", "dark"] as const) {
      const plan = samplePlans[mode]
      const rows = matrix(plan, mode)
      const fullAudit = auditGeneratedMode(plan, mode, {})

      for (const zone of zones) {
        assert.deepEqual(
          auditSurfaceRow(rows[zone], zone),
          fullAudit.surfaces[zone],
          `parity mismatch for ${mode} ${zone}`
        )
      }
    }
  })

  it("auditSurfaceRow uses 8-bit quantized sRGB compositing and flags translucent surfaces as unknown", () => {
    const baseRow = matrix(samplePlans.light, "light").page

    const translucentFg = auditSurfaceRow(
      { ...baseRow, text: [0, 0, 0, 0.5], surface: [100, 0, 0, 1] },
      "page"
    )
    const textPair = translucentFg.pairs.find(
      (p) => p.fgRole === "text" && p.bgRole === "surface"
    )
    assert.ok(textPair && textPair.score !== null)
    // 50% is 128/255 in 8 bits: black over white => #7f7f7f, which Chromium
    // and WebKit both paint => 4.00411:1
    assert.equal(textPair.fgHex, "#7f7f7f")
    assert.ok(Math.abs(textPair.score - 4.00411) < 0.001)
    assert.equal(textPair.status, "fail")

    const translucentSurface = auditSurfaceRow(
      { ...baseRow, surface: [0, 0, 0, 0.5] },
      "page"
    )
    const unknownPair = translucentSurface.pairs.find(
      (p) => p.fgRole === "text" && p.bgRole === "surface"
    )
    assert.equal(unknownPair?.status, "unknown")
    assert.equal(unknownPair?.score, null)
  })
})
