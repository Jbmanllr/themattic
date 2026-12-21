import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  formatOklch,
  formatPaintedHex,
  isOutOfSrgbGamut,
  mixPaintedColors,
  parseCssColor,
  resolveVarExpr,
  sameColor,
  seedPlans,
  toPaintedSrgb,
  zones,
  type Color,
  type Tokens,
} from "../src/index.ts"
import { toExportedSrgb, toPaintedSrgbWithGamut } from "../src/color.ts"
import { auditContrast } from "../src/contrast/index.ts"
import { formatExportColor } from "../src/export.ts"

describe("@themattic/theme canonical color primitives", () => {
  it("parseCssColor parses valid CSS colors and rejects bare hex, CSS functions, and invalid strings", () => {
    assert.ok(parseCssColor("#2563eb"))
    assert.ok(parseCssColor("  #fff  "))
    assert.ok(parseCssColor("oklch(0.6 0.15 250 / 0.5)"))
    assert.ok(parseCssColor("lch(50% 40 240)"))
    assert.ok(parseCssColor("rebeccapurple"))

    for (const cssColor4 of [
      "rgb(37 99 235 / 0.8)",
      "rgba(37, 99, 235, 0.8)",
      "hsl(221 83% 53%)",
      "hsla(221, 83%, 53%, 0.5)",
      "hwb(120 10% 20%)",
      "lab(50 20 -30)",
      "oklab(0.6 0.1 -0.1)",
      "color(srgb 0.2 0.4 0.8 / 0.9)",
      "color(srgb-linear 0.2 0.4 0.8)",
      "color(display-p3 0.2 0.4 0.9)",
      "color(xyz-d50 0.2 0.3 0.4)",
      "color(xyz-d65 0.2 0.3 0.4)",
      "color(xyz 0.2 0.3 0.4)",
    ]) {
      const parsed = parseCssColor(cssColor4)
      assert.ok(parsed, `expected CSS Color 4 input to parse: ${cssColor4}`)
      assert.ok(
        toPaintedSrgb(parsed),
        `expected CSS Color 4 input to convert to sRGB: ${cssColor4}`
      )
      assert.ok(
        formatOklch(parsed),
        `expected CSS Color 4 input to format as OKLCH: ${cssColor4}`
      )
    }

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

    // CSS Color 4 `none` channels resolve to 0 per §4.4; dimension-unit CSS functions stay untouched
    assert.deepEqual(formatExportColor("oklch(none 0.1 200)", "oklch"), {
      value: "oklch(0 0.1 200)",
      gamutMapped: false,
    })
    assert.deepEqual(formatExportColor("oklch(0.5 none 200)", "oklch"), {
      value: "oklch(0.5 0 0)",
      gamutMapped: false,
    })
    assert.deepEqual(formatExportColor("calc(1px)", "hex"), {
      value: "calc(1px)",
      gamutMapped: false,
    })
  })

  it("formatPaintedHex safely formats 6-digit/8-digit/opaque-only painted hex across strings, Culori colors, and Color tuples with fallbacks", () => {
    const vividTuple: Color = [50, 150, 240, 1]
    const vividTranslucent: Color = [50, 150, 240, 0.5]
    assert.equal(formatPaintedHex("#2563eb"), "#2563eb")
    assert.equal(formatPaintedHex("rgb(255 0 0 / 50%)"), "#ff000080")
    assert.equal(
      formatPaintedHex("rgb(255 0 0 / 50%)", { alpha: false }),
      "#ff0000"
    )
    assert.equal(formatPaintedHex({ mode: "rgb", r: 0, g: 1, b: 0 }), "#00ff00")
    assert.equal(
      formatPaintedHex({ mode: "rgb", r: 0, g: 1, b: 0, alpha: 0.5 }),
      "#00ff0080"
    )
    assert.equal(
      formatPaintedHex(
        { mode: "rgb", r: 0, g: 1, b: 0, alpha: 0.5 },
        { alpha: false }
      ),
      "#00ff00"
    )
    // Out-of-sRGB colors clip per channel as browsers paint them
    assert.equal(formatPaintedHex("lch(50% 150 240)"), "#009cff")
    assert.equal(formatPaintedHex(vividTuple), "#009cff")
    assert.equal(formatPaintedHex(vividTranslucent), "#009cff80")
    assert.equal(
      formatPaintedHex(vividTranslucent, { alpha: false }),
      "#009cff"
    )
    assert.equal(formatPaintedHex("transparent"), "#00000000")
    assert.equal(formatPaintedHex("transparent", { alpha: false }), "#000000")
    // Rejects bare hex, unparseable strings, undefined, and non-finite channels
    assert.equal(formatPaintedHex("500"), "#808080")
    assert.equal(formatPaintedHex("fff"), "#808080")
    assert.equal(formatPaintedHex("var(--primary)"), "#808080")
    assert.equal(
      formatPaintedHex("not-a-color", { fallback: "#123456" }),
      "#123456"
    )
    assert.equal(formatPaintedHex(undefined, { fallback: "" }), "")
    assert.equal(
      formatPaintedHex(
        { mode: "rgb", r: Number.NaN, g: 0, b: 0 },
        { fallback: "#abcdef" }
      ),
      "#abcdef"
    )
    assert.equal(
      formatPaintedHex(
        { mode: "rgb", r: 0, g: 1, b: 0, alpha: Number.NaN },
        { fallback: "#abcdef" }
      ),
      "#abcdef"
    )
    assert.equal(
      formatPaintedHex([Number.NaN, 0, 0, 1], { fallback: "#abcdef" }),
      "#abcdef"
    )
  })

  it("toPaintedSrgb, toPaintedSrgbWithGamut, toExportedSrgb, and isOutOfSrgbGamut separate painted clipping from exported OKLCH gamut mapping", () => {
    const vividCss = "lch(50% 150 240)"
    const vividTuple: Color = [50, 150, 240, 1]

    // Out-of-gamut: painted clips to #009cff, exported gamut-maps in OKLCH to #00615f
    const paintedCss = toPaintedSrgb(vividCss)
    const paintedTuple = toPaintedSrgbWithGamut(vividTuple)
    const exportedCss = toExportedSrgb(vividCss)
    const exportedTuple = toExportedSrgb(vividTuple)

    assert.ok(paintedCss && paintedTuple && exportedCss && exportedTuple)
    assert.equal(formatPaintedHex(paintedCss), "#009cff")
    assert.equal(formatPaintedHex(paintedTuple.rgb), "#009cff")
    assert.equal(paintedTuple.outOfGamut, true)
    assert.deepEqual(paintedTuple.rgb, paintedCss)

    assert.equal(exportedCss.gamutMapped, true)
    assert.equal(exportedTuple.gamutMapped, true)
    assert.equal(formatPaintedHex(exportedCss.rgb), "#00615f")
    assert.equal(formatPaintedHex(exportedTuple.rgb), "#00615f")
    assert.deepEqual(exportedTuple.rgb, exportedCss.rgb)

    assert.equal(isOutOfSrgbGamut(vividCss), true)
    assert.equal(isOutOfSrgbGamut(vividTuple), true)
    assert.equal(isOutOfSrgbGamut({ mode: "rgb", r: 1.05, g: 0, b: 0 }), true)
    assert.equal(
      isOutOfSrgbGamut({ mode: "rgb", r: 0.5, g: 0.5, b: 0.5 }),
      false
    )
    assert.equal(isOutOfSrgbGamut("not-a-color"), false)

    // In-gamut: painted and exported agree exactly and skip gamut mapping
    const inGamutCss = "#2563eb"
    const inGamutTuple: Color = [50, 20, 240, 0.5]
    const paintedIn = toPaintedSrgbWithGamut(inGamutCss)
    const exportedIn = toExportedSrgb(inGamutCss)
    assert.ok(paintedIn && exportedIn)
    assert.equal(paintedIn.outOfGamut, false)
    assert.equal(exportedIn.gamutMapped, false)
    assert.deepEqual(paintedIn.rgb, exportedIn.rgb)

    const paintedTupleIn = toPaintedSrgbWithGamut(inGamutTuple)
    const exportedTupleIn = toExportedSrgb(inGamutTuple)
    assert.ok(paintedTupleIn && exportedTupleIn)
    assert.equal(paintedTupleIn.outOfGamut, false)
    assert.equal(exportedTupleIn.gamutMapped, false)
    assert.deepEqual(paintedTupleIn.rgb, exportedTupleIn.rgb)
    assert.equal(isOutOfSrgbGamut(inGamutTuple), false)

    // Invalid inputs return undefined
    assert.equal(toPaintedSrgb("500"), undefined)
    assert.equal(toPaintedSrgbWithGamut("var(--primary)"), undefined)
    assert.equal(toExportedSrgb("not-a-color"), undefined)
    assert.equal(toExportedSrgb([Number.NaN, 0, 0, 1]), undefined)
  })

  it("formatOklch formats canonical 4-decimal OKLCH across strings, Culori colors, and Color tuples byte-for-byte with CSS export", () => {
    assert.equal(formatOklch("#2563eb"), "oklch(0.5461 0.2152 262.88)")
    assert.equal(
      formatOklch("oklch(0.6 0.15 250 / 0.5)"),
      "oklch(0.6 0.15 250 / 0.5)"
    )
    // Achromatic hue normalizes to 0; negative & near-360° hues wrap into [0, 360)
    assert.equal(formatOklch("oklch(0.5 0 270)"), "oklch(0.5 0 0)")
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: -30 }),
      "oklch(0.5 0.1 330)"
    )
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: -0.001 }),
      "oklch(0.5 0.1 0)"
    )
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: 359.999 }),
      "oklch(0.5 0.1 0)"
    )
    // Color tuple matches exported OKLCH CSS byte-for-byte (4-decimal L/C/A, 2-decimal H)
    const tuple: Color = [27.25, 12.5, 340, 0.5]
    const exported = formatExportColor("lch(27.25% 12.5 340 / 0.5)", "oklch")
    assert.equal(formatOklch(tuple), exported.value)
    // Achromatic Color tuple normalizes hue to 0 and omits opaque alpha
    assert.equal(formatOklch([50, 0, 270, 1]), "oklch(0.569 0 0)")
    assert.equal(formatOklch("oklch(0.5 0.1 200 / 1)"), "oklch(0.5 0.1 200)")
    // Translucent Color tuple rounds alpha to 4 decimals and matches CSS export
    const roundedAlphaTuple: Color = [50, 20, 240, 0.333333]
    assert.equal(
      formatOklch(roundedAlphaTuple),
      formatExportColor("lch(50% 20 240 / 0.333333)", "oklch").value
    )
    assert.match(formatOklch(roundedAlphaTuple) ?? "", / \/ 0\.3333\)$/)
    // CSS Color 4 `none` channels resolve to 0; non-finite or invalid inputs return undefined
    assert.equal(formatOklch("oklch(none 0.1 200)"), "oklch(0 0.1 200)")
    assert.equal(formatOklch("oklch(0.5 none 200)"), "oklch(0.5 0 0)")
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: 200, alpha: Number.NaN }),
      undefined
    )
    assert.equal(formatOklch("not-a-color"), undefined)
    assert.equal(formatOklch("500"), undefined)
    assert.equal(formatOklch([Number.NaN, 0, 0, 1]), undefined)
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
    assert.equal(sameColor("oklch(none 0.1 200)", "oklch(none 0.1 200)"), true)
    assert.equal(sameColor("oklch(none 0.1 200)", "oklch(none  0.1 200)"), true)
    assert.equal(sameColor("oklch(0.5 none 200)", "oklch(0.5 none 200)"), true)
    assert.equal(
      sameColor("oklch(0.5 none 200)", "oklch(0.5  none  200)"),
      true
    )
    assert.equal(
      sameColor("oklch(0.5 0.1 none)", "oklch(0.5  0.1  none)"),
      true
    )
    assert.equal(sameColor("rgb(none 100 200)", "rgb(none 100 200)"), true)
    assert.equal(sameColor("rgb(none 100 200)", "rgb(none  100 200)"), true)
  })

  it("parseCssColor parses uppercase and mixed-case CSS Color 4 functions, units, none, and transparent", () => {
    assert.equal(formatPaintedHex("RGB(255, 0, 128)"), "#ff0080")
    assert.equal(formatOklch("OKLCH(0.5 0.1 240)"), "oklch(0.5 0.1 240)")
    assert.equal(isOutOfSrgbGamut("color(DISPLAY-P3 1 0 0)"), true)
    assert.ok(toPaintedSrgb("color(DISPLAY-P3 1 0 0)"))
    assert.equal(formatPaintedHex("hsl(120DEG 100% 50%)"), "#00ff00")
    assert.equal(formatOklch("oklch(98.5% 0 NONE)"), "oklch(0.985 0 0)")
    assert.equal(parseCssColor("TRANSPARENT")?.alpha, 0)
    assert.equal(formatPaintedHex("TRANSPARENT"), "#00000000")
    assert.equal(formatPaintedHex("RebeccaPurple"), "#663399")
  })

  it("treats CSS Color 4 none channels as 0 across conversions and sets / none alpha to 0 while rejecting explicit NaN/Infinity", () => {
    const paintedNoneR = toPaintedSrgb("rgb(none 128 0)")
    assert.ok(paintedNoneR)
    assert.equal(paintedNoneR.r, 0)
    assert.equal(formatPaintedHex("rgb(none 128 0)"), "#008000")
    assert.equal(formatPaintedHex("rgb(255 none 0)"), "#ff0000")
    assert.equal(toPaintedSrgb("color(srgb none 0.2 0.8)")?.r, 0)
    assert.equal(toExportedSrgb("rgb(none 128 0)")?.gamutMapped, false)

    assert.equal(formatOklch("oklch(none 0.1 240)"), "oklch(0 0.1 240)")
    assert.equal(formatOklch("oklch(0.5 none 240)"), "oklch(0.5 0 0)")
    assert.match(formatOklch("oklab(none 0.1 -0.1)") ?? "", /^oklch\(0 /)

    assert.equal(sameColor("oklch(none 0.1 240)", "oklch(none 0.1 240)"), true)
    assert.equal(sameColor("oklch(none 0.1 240)", "oklch(0 0.1 240)"), true)
    assert.equal(sameColor("oklch(0.5 none 240)", "oklch(0.5 0 0)"), true)

    assert.equal(parseCssColor("rgb(255 0 0 / none)")?.alpha, 0)
    assert.equal(parseCssColor("oklch(0.5 0.1 240 / NONE )")?.alpha, 0)
    assert.equal(parseCssColor("color(display-p3 1 0 0 / none)")?.alpha, 0)
    assert.equal(formatPaintedHex("rgb(255 0 0 / none)"), "#ff000000")
    assert.equal(
      formatOklch("oklch(0.5 0.1 240 / none)"),
      "oklch(0.5 0.1 240 / 0)"
    )
    assert.equal(sameColor("rgb(255 0 0 / none)", "rgb(255 0 0 / 0)"), true)
    assert.equal(sameColor("rgb(255 0 0 / none)", "rgb(255 0 0)"), false)

    assert.equal(
      toPaintedSrgb({ mode: "rgb", r: Number.NaN, g: 0, b: 0 }),
      undefined
    )
    assert.equal(
      toPaintedSrgb({ mode: "rgb", r: Number.POSITIVE_INFINITY, g: 0, b: 0 }),
      undefined
    )
    assert.equal(
      formatOklch({ mode: "oklch", l: Number.NaN, c: 0.1, h: 200 }),
      undefined
    )
    assert.equal(
      formatOklch({
        mode: "oklch",
        l: 0.5,
        c: Number.POSITIVE_INFINITY,
        h: 200,
      }),
      undefined
    )
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: Number.NaN }),
      undefined
    )
  })

  it("omits alpha suffix when rounded OKLCH or 8-bit hex alpha equals opaque", () => {
    assert.equal(
      formatOklch("rgb(255 0 0 / 0.99999)"),
      "oklch(0.628 0.2577 29.23)"
    )
    assert.equal(
      formatOklch("oklch(0.5 0.1 240 / 0.99995)"),
      "oklch(0.5 0.1 240)"
    )
    assert.equal(
      formatOklch("oklch(0.5 0.1 240 / 0.99994)"),
      "oklch(0.5 0.1 240 / 0.9999)"
    )
    assert.equal(formatPaintedHex("rgb(255 0 0 / 0.999)"), "#ff0000")
    assert.equal(
      formatPaintedHex({ mode: "rgb", r: 1, g: 0, b: 0, alpha: 254.5 / 255 }),
      "#ff0000"
    )
    assert.equal(
      formatPaintedHex({ mode: "rgb", r: 1, g: 0, b: 0, alpha: 254.4 / 255 }),
      "#ff0000fe"
    )
  })

  it("mixPaintedColors blends clamped painted sRGB colors with premultiplied alpha and rejects invalid inputs", () => {
    assert.equal(
      mixPaintedColors("#ffffff", "transparent", 0.5),
      "rgba(255, 255, 255, 0.5)"
    )
    assert.equal(
      mixPaintedColors("rgba(255, 0, 0, 0.2)", "rgba(0, 0, 255, 0.8)", 0.5),
      "rgba(51, 0, 204, 0.5)"
    )
    assert.equal(
      mixPaintedColors("#ff0000", "#0000ff", 0.5),
      "rgb(128, 0, 128)"
    )
    assert.equal(
      mixPaintedColors("transparent", "transparent", 0.5),
      "rgba(0, 0, 0, 0)"
    )
    assert.equal(mixPaintedColors("#ff0000", "#0000ff", 0), "rgb(255, 0, 0)")
    assert.equal(mixPaintedColors("#ff0000", "#0000ff", 1), "rgb(0, 0, 255)")
    assert.equal(mixPaintedColors("#ff0000", "#0000ff", -0.5), "rgb(255, 0, 0)")
    assert.equal(mixPaintedColors("#ff0000", "#0000ff", 1.5), "rgb(0, 0, 255)")

    // Wide-gamut input clamps to painted sRGB before mixing (no negative or >255 channels)
    const wideMix = mixPaintedColors("lch(50% 150 240)", "#ffffff", 0.5)
    assert.ok(wideMix)
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(wideMix)
    assert.ok(match, `expected clamped rgb(...) string, got ${wideMix}`)
    for (const channel of [match[1], match[2], match[3]]) {
      const value = Number(channel)
      assert.ok(value >= 0 && value <= 255, `channel out of range: ${value}`)
    }
    // Painted lch(50% 150 240) clips to #009cff (0, 156, 255); midpoint with #ffffff is (128, 206, 255)
    assert.equal(wideMix, "rgb(128, 206, 255)")

    // Invalid inputs, var(), bare hex, or non-finite t return undefined
    assert.equal(mixPaintedColors("var(--primary)", "#ffffff", 0.5), undefined)
    assert.equal(mixPaintedColors("#ffffff", "500", 0.5), undefined)
    assert.equal(mixPaintedColors("#ffffff", "#000000", Number.NaN), undefined)
    assert.equal(
      mixPaintedColors("#ffffff", "#000000", Number.POSITIVE_INFINITY),
      undefined
    )
  })

  it("mixPaintedColors omits near-opaque alpha that rounds to 1 at 2 decimals instead of emitting rgba(..., 1)", () => {
    assert.equal(
      mixPaintedColors("rgb(255 0 0 / 0.99)", "rgb(255 0 0 / 1)", 0.5),
      "rgb(255, 0, 0)"
    )
    assert.equal(
      mixPaintedColors("rgb(255 0 0 / 0.999)", "rgb(255 0 0 / 0.999)", 0.5),
      "rgb(255, 0, 0)"
    )
    assert.equal(
      mixPaintedColors("rgb(255 0 0 / 0.994)", "rgb(255 0 0 / 0.994)", 0.5),
      "rgba(255, 0, 0, 0.99)"
    )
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

describe("@themattic/theme unified auditContrast (generated mode)", () => {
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

  it("audits all 7 surfaces identically whether edits is omitted or empty", () => {
    for (const mode of ["light", "dark"] as const) {
      const plan = samplePlans[mode]
      const omitted = auditContrast({ colorMode: "generated", plan, mode })
      const empty = auditContrast({
        colorMode: "generated",
        plan,
        mode,
        edits: {},
      })

      assert.equal(omitted.colorMode, "generated")
      for (const zone of zones) {
        assert.deepEqual(
          omitted.surfaces[zone],
          empty.surfaces[zone],
          `parity mismatch for ${mode} ${zone}`
        )
      }
    }
  })

  it("uses 8-bit quantized sRGB compositing and flags translucent surfaces as unknown", () => {
    const translucentFg = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: {
        ...samplePlans.light,
        base: [100, 0, 0, 1],
        overrides: {
          ...samplePlans.light.overrides,
          "page/text": { kind: "fixed", value: [0, 0, 0, 0.5] },
        },
      },
    }).surfaces.page
    const textPair = translucentFg.pairs.find(
      (p) => p.fgRole === "text" && p.bgRole === "surface"
    )
    assert.ok(textPair && textPair.score !== null)
    // 50% is 128/255 in 8 bits: black over white => #7f7f7f, which Chromium
    // and WebKit both paint => 4.00411:1
    assert.equal(textPair.fgHex, "#7f7f7f")
    assert.ok(Math.abs(textPair.score - 4.00411) < 0.001)
    assert.equal(textPair.status, "fail")

    const translucentSurface = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: {
        ...samplePlans.light,
        base: [0, 0, 0, 0.5],
      },
    }).surfaces.page
    const unknownPair = translucentSurface.pairs.find(
      (p) => p.fgRole === "text" && p.bgRole === "surface"
    )
    assert.equal(unknownPair?.status, "unknown")
    assert.equal(unknownPair?.score, null)
  })
})
