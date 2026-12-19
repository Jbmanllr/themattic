import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildStopRail,
  changeGradientKind,
  insertMidpointStop,
  layerCss,
  makeGradient,
  parseLayers,
  stripVarForValidation,
  tintStopColor,
  type Gradient,
  type Stop,
} from "../../src/gradients.ts"

function parseGradient(css: string): Gradient {
  const [layer] = parseLayers(css)
  assert.ok(layer && layer.kind !== "raw", `expected parsed gradient: ${css}`)
  return layer
}

describe("changeGradientKind", () => {
  it("returns the same gradient reference when the target kind is unchanged", () => {
    const g = makeGradient("linear")
    assert.equal(changeGradientKind(g, "linear"), g)
  })

  it("preserves numeric angles between linear and conic, but resets keyword directions", () => {
    const angled = parseGradient("linear-gradient(45deg, red 0%, blue 100%)")
    const conic = changeGradientKind(angled, "conic")
    assert.equal(conic.kind, "conic")
    assert.equal(conic.angle, "45deg")
    assert.equal(conic.x, "50%")
    assert.equal(conic.y, "50%")

    const keyword = parseGradient(
      "linear-gradient(to right, red 0%, blue 100%)"
    )
    const conicFromKeyword = changeGradientKind(keyword, "conic")
    assert.equal(conicFromKeyword.kind, "conic")
    assert.equal(conicFromKeyword.angle, "0deg")
  })

  it("preserves center coordinates between radial and conic and repeating flag across all kinds", () => {
    const radial = parseGradient(
      "repeating-radial-gradient(circle at 25% 75%, red 0%, blue 50%)"
    )
    const conic = changeGradientKind(radial, "conic")
    assert.equal(conic.kind, "conic")
    assert.equal(conic.repeating, true)
    assert.equal(conic.x, "25%")
    assert.equal(conic.y, "75%")

    const backToRadial = changeGradientKind(conic, "radial")
    assert.equal(backToRadial.kind, "radial")
    assert.equal(backToRadial.repeating, true)
    assert.equal(backToRadial.x, "25%")
    assert.equal(backToRadial.y, "75%")
  })

  it("converts px stop positions and end positions to percentages when switching to conic", () => {
    const linearPx = parseGradient(
      "linear-gradient(90deg, red 0px 50px, blue 200px)"
    )
    const conic = changeGradientKind(linearPx, "conic")
    assert.equal(conic.kind, "conic")
    assert.deepEqual(conic.stops, [
      { color: "red", position: "0%", end: "25%" },
      { color: "blue", position: "100%", end: "" },
    ])
  })

  it("converts conic angle stop units to percentages using positionExtent when switching to linear or radial", () => {
    const conicDeg = parseGradient(
      "conic-gradient(from 90deg at 20% 80%, red 0deg 90deg, blue 180deg)"
    )
    const linear = changeGradientKind(conicDeg, "linear")
    assert.equal(linear.kind, "linear")
    assert.equal(linear.angle, "90deg")
    assert.deepEqual(linear.stops, [
      { color: "red", position: "0%", end: "25%" },
      { color: "blue", position: "50%", end: "" },
    ])
  })

  it("keeps px stop units untouched when converting between linear and radial", () => {
    const linearPx = parseGradient(
      "linear-gradient(180deg, red 10px, blue 80px)"
    )
    const radial = changeGradientKind(linearPx, "radial")
    assert.equal(radial.kind, "radial")
    assert.deepEqual(radial.stops, linearPx.stops)
  })
})

describe("tintStopColor", () => {
  it("returns the original hex verbatim at 100% opacity", () => {
    assert.equal(tintStopColor("#2563eb", 100), "#2563eb")
  })

  it("formats translucent colors as CSS rgb(r g b / alpha%)", () => {
    assert.equal(tintStopColor("#ffffff", 32), "rgb(255 255 255 / 32%)")
    assert.equal(tintStopColor("#000000", 0), "rgb(0 0 0 / 0%)")
    assert.equal(tintStopColor("#112233", 50.5), "rgb(17 34 51 / 50.5%)")
  })

  it("clamps out-of-range alpha values into [0, 100]", () => {
    assert.equal(tintStopColor("#ff0000", -15), "rgb(255 0 0 / 0%)")
    assert.equal(tintStopColor("#ff0000", 125), "#ff0000")
  })

  it("rejects bare numeric hex strings, invalid CSS colors, and non-finite alpha", () => {
    assert.equal(tintStopColor("500", 50), undefined)
    assert.equal(tintStopColor("1000", 50), undefined)
    assert.equal(tintStopColor("not-a-color", 50), undefined)
    assert.equal(tintStopColor("#2563eb", Number.NaN), undefined)
  })
})

describe("insertMidpointStop", () => {
  it("interpolates premultiplied-alpha RGB colors and midpoint position between stops", () => {
    const stops: Stop[] = [
      { color: "#ffffff", position: "0%", end: "" },
      { color: "transparent", position: "100%", end: "" },
    ]
    const result = insertMidpointStop(stops, 0)
    assert.equal(result.index, 1)
    assert.equal(result.stops.length, 3)
    assert.deepEqual(result.stop, {
      position: "50%",
      color: "rgba(255, 255, 255, 0.5)",
      end: "",
    })
    assert.deepEqual(result.stops[1], result.stop)
  })

  it("starts midpoint calculation from the preceding stop's end position when present", () => {
    const stops: Stop[] = [
      { color: "#ff0000", position: "10%", end: "40%" },
      { color: "#0000ff", position: "80%", end: "" },
    ]
    const result = insertMidpointStop(stops, 0)
    assert.equal(result.index, 1)
    assert.equal(result.stop?.position, "60%")
    assert.equal(result.stop?.color, "rgb(128, 0, 128)")
  })

  it("falls back to color-mix(in srgb, ...) when either neighbor uses CSS tokens", () => {
    const stops: Stop[] = [
      { color: "var(--primary)", position: "0%", end: "" },
      { color: "#ffffff", position: "100%", end: "" },
    ]
    const result = insertMidpointStop(stops, 0)
    assert.equal(result.index, 1)
    assert.equal(result.stop?.position, "50%")
    assert.equal(
      result.stop?.color,
      "color-mix(in srgb, var(--primary), #ffffff)"
    )
  })

  it("inserts before the final stop when the last stop is selected", () => {
    const stops: Stop[] = [
      { color: "red", position: "0%", end: "" },
      { color: "green", position: "50%", end: "" },
      { color: "blue", position: "100%", end: "" },
    ]
    const result = insertMidpointStop(stops, 2)
    assert.equal(result.index, 2)
    assert.equal(result.stops.length, 4)
    assert.equal(result.stop?.position, "75%")
  })

  it("leaves position omitted when stop units are mixed", () => {
    const stops: Stop[] = [
      { color: "#ff0000", position: "10px", end: "" },
      { color: "#0000ff", position: "100%", end: "" },
    ]
    const result = insertMidpointStop(stops, 0)
    assert.equal(result.index, 1)
    assert.equal(result.stop?.position, "")
    assert.equal(result.stop?.color, "rgb(128, 0, 128)")
  })
})

describe("buildStopRail", () => {
  it("computes normalized min, max, positions, and CSS ramp for percentage and two-position stops", () => {
    const g = parseGradient(
      "linear-gradient(white, red 30% 50%, gold, green, black 110%)"
    )
    const rail = buildStopRail(g.stops)
    assert.equal(rail.unit, "%")
    assert.deepEqual(rail.positions, [0, 30, 70, 90, 110])
    assert.equal(rail.min, 0)
    assert.equal(rail.max, 110)
    assert.equal(
      rail.ramp,
      "linear-gradient(to right, white 0%, red 27.273% 45.455%, gold 63.636%, green 81.818%, black 100%)"
    )
  })

  it("preserves negative glow offsets in min and maps them to 0%..100% on the preview rail", () => {
    const g = parseGradient("linear-gradient(red -25%, green, blue)")
    const rail = buildStopRail(g.stops)
    assert.equal(rail.unit, "%")
    assert.deepEqual(rail.positions, [-25, 37.5, 100])
    assert.equal(rail.min, -25)
    assert.equal(rail.max, 100)
    assert.equal(
      rail.ramp,
      "linear-gradient(to right, red 0%, green 50%, blue 100%)"
    )
  })

  it("returns an empty ramp and undefined unit for mixed-unit stops without emitting NaN", () => {
    const g = parseGradient("linear-gradient(red 2px, blue 100%)")
    const rail = buildStopRail(g.stops)
    assert.equal(rail.unit, undefined)
    assert.deepEqual(rail.positions, [])
    assert.equal(rail.ramp, "")
    assert.ok(!rail.ramp.includes("NaN"))
  })
})

describe("stripVarForValidation", () => {
  it("replaces stop colors containing var() and color-mix() with black while preserving geometry and positions", () => {
    const g = parseGradient(
      "repeating-linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
    )
    const stripped = stripVarForValidation(g)
    assert.equal(
      stripped,
      "repeating-linear-gradient(to right, black 0 4px, black 4px 6px)"
    )
    assert.ok(!stripped.includes("var("))
    // Does not mutate the original gradient
    assert.ok(layerCss(g).includes("var(--primary"))
  })

  it("preserves radial and conic preludes verbatim for CSS.supports validation", () => {
    const conic = parseGradient(
      "conic-gradient(from .25turn at 20% 80%, var(--primary) 0deg, var(--accent) 180deg)"
    )
    assert.equal(
      stripVarForValidation(conic),
      "conic-gradient(from .25turn at 20% 80%, black 0deg, black 180deg)"
    )
  })
})
