import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { themeCatalogSchema } from "@themattic/theme"
import {
  angleDegrees,
  buildStopRail,
  changeGradientKind,
  encodeLayers,
  insertMidpointStop,
  layerCss,
  makeGradient,
  parseLayers,
  positionUnit,
  stripVarForValidation,
  tintStopColor,
  type Gradient,
  type Kind,
  type Stop,
} from "../../src/inspector/gradients.ts"
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const themes = themeCatalogSchema.parse(themesJson)

function parseGradient(css: string): Gradient {
  const [layer] = parseLayers(css)
  assert.ok(layer && layer.kind !== "raw", `expected parsed gradient: ${css}`)
  return layer
}

describe("gradients parser and encoder", () => {
  it("parses and re-encodes Clay radial gradient layers", () => {
    const clayImage = themes.Clay.light["tm-primary-image"]
    assert.ok(clayImage, "Expected Clay light tm-primary-image")
    const clay = parseLayers(clayImage)
    assert.equal(clay.length, 2)
    const first = clay[0]
    assert.equal(first.kind, "radial")
    if (first.kind !== "radial") assert.fail("Expected radial layer")
    assert.equal(first.size, "92% 88%")
    assert.equal(first.x, "29%")
    assert.deepEqual(first.stops[0], {
      color: "rgb(255 255 255 / 15%)",
      position: "",
      end: "",
    })
    first.x = "45%"
    assert.equal(encodeLayers(clay), clayImage.replace("29% 0%", "45% 0%"))
  })

  it("round-trips every -image paint token across all presets", () => {
    let count = 0
    for (const [name, theme] of Object.entries(themes)) {
      for (const [mode, tokens] of Object.entries(theme)) {
        for (const [key, css] of Object.entries(tokens)) {
          if (!key.endsWith("-image")) continue
          const stack = parseLayers(css)
          const label = [name, mode, key].join(" ")
          assert.equal(encodeLayers(stack), css, label)
          if (css.startsWith("var(")) {
            assert.deepEqual(stack, [{ kind: "raw", css }])
          } else {
            assert.ok(
              stack.every((layer) => layer.kind !== "raw"),
              label
            )
          }
          count++
        }
      }
    }
    assert.ok(count > 0, "Expected at least one -image paint token")
  })

  it("handles nested CSS functions, two-position stops, conic angles, and raw CSS preservation", () => {
    const custom =
      "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
    const fallback = "linear-gradient(in oklch, red, 30%, blue)"
    const stack = parseLayers(`${custom}, ${fallback}`)
    assert.deepEqual(stack[1], { kind: "raw", css: fallback })
    const first = stack[0]
    assert.equal(first.kind, "linear")
    if (first.kind !== "linear") assert.fail("Expected linear layer")
    assert.equal(first.angle, "to right")
    assert.deepEqual(first.stops[0], {
      color: "var(--primary, rgb(0, 20, 0))",
      position: "0",
      end: "4px",
    })
    first.repeating = true
    assert.equal(encodeLayers(stack), `repeating-${custom}, ${fallback}`)

    const conic =
      "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)"
    const [dial] = parseLayers(conic)
    assert.equal(dial.kind, "conic")
    if (dial.kind !== "conic") assert.fail("Expected conic layer")
    assert.equal(dial.x, "-1%")
    assert.equal(dial.angle, ".125turn")
    assert.equal(encodeLayers([dial]), conic)
    assert.deepEqual(parseLayers("none"), [])
    assert.equal(encodeLayers([]), "none")
  })

  it("resolves units, angles, and round-trips default layers", () => {
    const custom = parseGradient(
      "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
    )
    const dial = parseGradient(
      "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)"
    )
    const fade = parseGradient(
      "linear-gradient(white, red 30% 50%, gold, green, black 110%)"
    )

    assert.equal(positionUnit(fade), "%")
    assert.equal(positionUnit(custom), "px")
    assert.equal(positionUnit(dial), "deg")
    assert.equal(
      positionUnit(parseGradient("linear-gradient(red 2px, blue 100%)")),
      undefined
    )

    assert.equal(angleDegrees(dial), 45)
    assert.equal(angleDegrees(custom), 90)
    assert.equal(angleDegrees(fade), 180)
    if (fade.kind !== "linear") assert.fail("Expected linear layer")
    assert.equal(angleDegrees({ ...fade, angle: "-100grad" }), 270)
    assert.equal(angleDegrees({ ...fade, angle: "to top right" }), undefined)

    const kinds: readonly Kind[] = ["linear", "radial", "conic"]
    for (const kind of kinds) {
      const layer = makeGradient(kind)
      assert.deepEqual(parseLayers(encodeLayers([layer])), [layer])
    }
  })

  it("preserves unfamiliar gradient syntax as raw CSS layers", () => {
    for (const css of [
      "conic-gradient(in oklab at 35% 40%, teal, purple)",
      "linear-gradient(red, calc(50% - 4px), green)",
      "radial-gradient(ellipse at left 3px top 2px, red, blue)",
      "linear-gradient(rgb(255 0 0), blue",
    ]) {
      assert.deepEqual(parseLayers(css), [{ kind: "raw", css }])
      assert.equal(encodeLayers(parseLayers(css)), css)
    }
  })

  it("parses uppercase gradient functions case-insensitively and rejects invalid geometry back to raw", () => {
    const upperLinear = parseGradient(
      "LINEAR-GRADIENT(45deg, red 0%, blue 100%)"
    )
    assert.equal(upperLinear.kind, "linear")
    assert.equal(upperLinear.angle, "45deg")
    assert.equal(upperLinear.stops.length, 2)

    const upperRadial = parseGradient(
      "RADIAL-GRADIENT(circle at 50% 50%, red, blue)"
    )
    assert.equal(upperRadial.kind, "radial")
    assert.equal(upperRadial.shape, "circle")

    const upperConic = parseGradient(
      "REPEATING-CONIC-GRADIENT(from 90deg at 20% 80%, red 0deg, blue 180deg)"
    )
    assert.equal(upperConic.kind, "conic")
    assert.equal(upperConic.repeating, true)
    assert.equal(upperConic.angle, "90deg")

    const tomato = parseGradient("linear-gradient(tomato, blue)")
    assert.equal(tomato.kind, "linear")
    assert.equal(tomato.angle, "")
    assert.equal(tomato.stops[0]?.color, "tomato")

    for (const invalid of [
      "linear-gradient(to top top, red, blue)",
      "linear-gradient(to top bottom, red, blue)",
      "linear-gradient(to bottom top, red, blue)",
      "linear-gradient(to left right, red, blue)",
      "linear-gradient(to right left, red, blue)",
      "radial-gradient(circle 50px 50px, red, blue)",
      "radial-gradient(closest-side 50px, red, blue)",
      "radial-gradient(ellipse farthest-corner 40%, red, blue)",
    ]) {
      assert.deepEqual(
        parseLayers(invalid),
        [{ kind: "raw", css: invalid }],
        `expected invalid geometry to fall back to raw: ${invalid}`
      )
    }
  })

  it("rejects invalid single-length ellipse and percentage circle radial geometry to raw and resolves multi-space linear directions", () => {
    for (const invalid of [
      "radial-gradient(ellipse 50px, red, blue)",
      "radial-gradient(ellipse 50%, red, blue)",
      "radial-gradient(circle 50%, red, blue)",
      "radial-gradient(50%, red, blue)",
    ]) {
      assert.deepEqual(
        parseLayers(invalid),
        [{ kind: "raw", css: invalid }],
        `expected invalid radial geometry to fall back to raw: ${invalid}`
      )
    }

    const circleLen = parseGradient("radial-gradient(circle 50px, red, blue)")
    assert.equal(circleLen.kind, "radial")
    assert.equal(circleLen.shape, "circle")
    assert.equal(circleLen.size, "50px")

    const implicitCircle = parseGradient("radial-gradient(50px, red, blue)")
    assert.equal(implicitCircle.kind, "radial")
    assert.equal(implicitCircle.shape, "")
    assert.equal(implicitCircle.size, "50px")

    const ellipseTwo = parseGradient(
      "radial-gradient(ellipse 50px 80px, red, blue)"
    )
    assert.equal(ellipseTwo.kind, "radial")
    assert.equal(ellipseTwo.shape, "ellipse")
    assert.equal(ellipseTwo.size, "50px 80px")

    const ellipseExtent = parseGradient(
      "radial-gradient(ellipse closest-side, red, blue)"
    )
    assert.equal(ellipseExtent.kind, "radial")
    assert.equal(ellipseExtent.shape, "ellipse")
    assert.equal(ellipseExtent.size, "closest-side")

    assert.equal(
      angleDegrees(parseGradient("linear-gradient(to  top, red, blue)")),
      0
    )
    assert.equal(
      angleDegrees(parseGradient("linear-gradient(to   right, red, blue)")),
      90
    )
    assert.equal(
      angleDegrees(parseGradient("linear-gradient(TO\tBOTTOM, red, blue)")),
      180
    )
    assert.equal(
      angleDegrees(parseGradient("linear-gradient(to  left, red, blue)")),
      270
    )
    assert.equal(
      angleDegrees(parseGradient("linear-gradient(to  top  right, red, blue)")),
      undefined
    )
  })
})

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

  it("converts px stop positions to percentages when switching to conic and conic angles to percentages when switching to linear", () => {
    const linearPx = parseGradient(
      "linear-gradient(90deg, red 0px 50px, blue 200px)"
    )
    const conic = changeGradientKind(linearPx, "conic")
    assert.equal(conic.kind, "conic")
    assert.deepEqual(conic.stops, [
      { color: "red", position: "0%", end: "25%" },
      { color: "blue", position: "100%", end: "" },
    ])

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

    const radial = changeGradientKind(linearPx, "radial")
    assert.equal(radial.kind, "radial")
    assert.deepEqual(radial.stops, linearPx.stops)
  })

  it("normalizes negative-only length stops cleanly when converting to conic without emitting -10000%", () => {
    const negLinear = parseGradient("linear-gradient(red -100px, blue -50px)")
    const conic = changeGradientKind(negLinear, "conic")
    assert.equal(conic.kind, "conic")
    assert.deepEqual(conic.stops, [
      { color: "red", position: "-100%", end: "" },
      { color: "blue", position: "-50%", end: "" },
    ])
  })
})

describe("tintStopColor", () => {
  it("formats opaque, translucent, and clamped opacities and rejects bare hex or invalid inputs", () => {
    assert.equal(tintStopColor("#2563eb", 100), "#2563eb")
    assert.equal(tintStopColor("#ffffff", 32), "rgb(255 255 255 / 32%)")
    assert.equal(tintStopColor("#000000", 0), "rgb(0 0 0 / 0%)")
    assert.equal(tintStopColor("#112233", 50.5), "rgb(17 34 51 / 50.5%)")
    assert.equal(tintStopColor("#ff0000", -15), "rgb(255 0 0 / 0%)")
    assert.equal(tintStopColor("#ff0000", 125), "#ff0000")

    assert.equal(tintStopColor("500", 50), undefined)
    assert.equal(tintStopColor("1000", 50), undefined)
    assert.equal(tintStopColor("not-a-color", 50), undefined)
    assert.equal(tintStopColor("#2563eb", Number.NaN), undefined)
  })

  it("clamps wide-gamut stop colors to painted sRGB [0, 255] channels without negative or overflow values", () => {
    const tinted = tintStopColor("lch(50% 150 240)", 50)
    assert.ok(tinted)
    const match =
      /^rgb\((\d+(?:\.\d+)?) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?) \/ 50%\)$/.exec(
        tinted
      )
    assert.ok(match, `expected clamped rgb(...) string, got ${tinted}`)
    const channels = [Number(match[1]), Number(match[2]), Number(match[3])]
    for (const ch of channels) {
      assert.ok(ch >= 0 && ch <= 255, `channel out of [0, 255]: ${ch}`)
    }
    assert.equal(channels[0], 0)
    assert.equal(channels[2], 255)
    assert.equal(tintStopColor("lch(50% 150 240)", 100), "lch(50% 150 240)")
  })

  it("strips alpha when tinting translucent colors to 100% opacity", () => {
    assert.equal(tintStopColor("rgba(255, 0, 0, 0.5)", 100), "rgb(255 0 0)")
    assert.equal(tintStopColor("#ff000080", 100), "rgb(255 0 0)")
    assert.equal(tintStopColor("transparent", 100), "rgb(0 0 0)")
    assert.equal(tintStopColor("rgba(255, 0, 0, 1)", 100), "rgba(255, 0, 0, 1)")
  })
})

describe("insertMidpointStop", () => {
  it("interpolates premultiplied-alpha RGB colors, respects end positions, and handles token/mixed stops", () => {
    const transparentStops: Stop[] = [
      { color: "#ffffff", position: "0%", end: "" },
      { color: "transparent", position: "100%", end: "" },
    ]
    const mid = insertMidpointStop(transparentStops, 0)
    assert.equal(mid.index, 1)
    assert.equal(mid.stops.length, 3)
    assert.deepEqual(mid.stop, {
      position: "50%",
      color: "rgba(255, 255, 255, 0.5)",
      end: "",
    })

    const withEnd: Stop[] = [
      { color: "#ff0000", position: "10%", end: "40%" },
      { color: "#0000ff", position: "80%", end: "" },
    ]
    const afterEnd = insertMidpointStop(withEnd, 0)
    assert.equal(afterEnd.stop?.position, "60%")
    assert.equal(afterEnd.stop?.color, "rgb(128, 0, 128)")

    const tokenStops: Stop[] = [
      { color: "var(--primary)", position: "0%", end: "" },
      { color: "#ffffff", position: "100%", end: "" },
    ]
    const mixedToken = insertMidpointStop(tokenStops, 0)
    assert.equal(
      mixedToken.stop?.color,
      "color-mix(in srgb, var(--primary), #ffffff)"
    )

    const threeStops: Stop[] = [
      { color: "red", position: "0%", end: "" },
      { color: "green", position: "50%", end: "" },
      { color: "blue", position: "100%", end: "" },
    ]
    const beforeLast = insertMidpointStop(threeStops, 2)
    assert.equal(beforeLast.index, 2)
    assert.equal(beforeLast.stop?.position, "75%")

    const mixedUnits: Stop[] = [
      { color: "#ff0000", position: "10px", end: "" },
      { color: "#0000ff", position: "100%", end: "" },
    ]
    const omittedPos = insertMidpointStop(mixedUnits, 0)
    assert.equal(omittedPos.stop?.position, "")
    assert.equal(omittedPos.stop?.color, "rgb(128, 0, 128)")

    const wideStops: Stop[] = [
      { color: "lch(50% 150 240)", position: "0%", end: "" },
      { color: "#ffffff", position: "100%", end: "" },
    ]
    const wideMid = insertMidpointStop(wideStops, 0)
    assert.equal(wideMid.stop?.color, "rgb(128, 206, 255)")
  })

  it("normalizes NaN, non-integer, and out-of-range indices without throwing", () => {
    const stops: Stop[] = [
      { color: "#ff0000", position: "0%", end: "" },
      { color: "#00ff00", position: "50%", end: "" },
      { color: "#0000ff", position: "100%", end: "" },
    ]
    const fromNaN = insertMidpointStop(stops, Number.NaN)
    assert.equal(fromNaN.index, 1)
    assert.equal(fromNaN.stop?.position, "25%")

    const fromFloat = insertMidpointStop(stops, 1.7)
    assert.equal(fromFloat.index, 2)
    assert.equal(fromFloat.stop?.position, "75%")

    const fromInf = insertMidpointStop(stops, Number.POSITIVE_INFINITY)
    assert.equal(fromInf.index, 1)
    assert.equal(fromInf.stop?.position, "25%")

    const fromNeg = insertMidpointStop(stops, -5)
    assert.equal(fromNeg.index, 1)
    assert.equal(fromNeg.stop?.position, "25%")
  })
})

describe("buildStopRail", () => {
  it("distributes omitted stops, normalizes px/deg/negative offsets, and returns empty ramp on mixed units", () => {
    const fade = parseGradient(
      "linear-gradient(white, red 30% 50%, gold, green, black 110%)"
    )
    const fadeRail = buildStopRail(fade.stops)
    assert.equal(fadeRail.unit, "%")
    assert.deepEqual(fadeRail.positions, [0, 30, 70, 90, 110])
    assert.equal(fadeRail.min, 0)
    assert.equal(fadeRail.max, 110)
    assert.equal(
      fadeRail.ramp,
      "linear-gradient(to right, white 0%, red 27.273% 45.455%, gold 63.636%, green 81.818%, black 100%)"
    )

    const pxRail = buildStopRail(
      parseGradient(
        "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
      ).stops
    )
    assert.equal(pxRail.unit, "px")
    assert.deepEqual(pxRail.positions, [0, 4])

    const conicRail = buildStopRail(
      parseGradient(
        "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)"
      ).stops
    )
    assert.equal(conicRail.unit, "deg")
    assert.deepEqual(conicRail.positions, [0, 180])

    const glowRail = buildStopRail(
      parseGradient("linear-gradient(red -25%, green, blue)").stops
    )
    assert.equal(glowRail.unit, "%")
    assert.deepEqual(glowRail.positions, [-25, 37.5, 100])
    assert.equal(glowRail.min, -25)
    assert.equal(glowRail.max, 100)
    assert.equal(
      glowRail.ramp,
      "linear-gradient(to right, red 0%, green 50%, blue 100%)"
    )

    const mixedRail = buildStopRail(
      parseGradient("linear-gradient(red 2px, blue 100%)").stops
    )
    assert.equal(mixedRail.unit, undefined)
    assert.deepEqual(mixedRail.positions, [])
    assert.equal(mixedRail.ramp, "")
  })

  it("rejects non-finite overflow stop positions across positionUnit, buildStopRail, insertMidpointStop, and changeGradientKind", () => {
    const huge = "9".repeat(310) + "px"
    const overflow = parseGradient(`linear-gradient(red 0px, blue ${huge})`)
    assert.equal(positionUnit(overflow), undefined)

    const rail = buildStopRail(overflow.stops)
    assert.equal(rail.unit, undefined)
    assert.deepEqual(rail.positions, [])
    assert.equal(rail.ramp, "")
    assert.equal(Number.isFinite(rail.min), true)
    assert.equal(Number.isFinite(rail.max), true)

    const inserted = insertMidpointStop(overflow.stops, 0)
    assert.equal(inserted.stop?.position, "")

    const conic = changeGradientKind(overflow, "conic")
    for (const stop of conic.stops) {
      assert.doesNotMatch(stop.position, /NaN|Infinity/)
      assert.doesNotMatch(stop.end, /NaN|Infinity/)
    }
  })
})

describe("stripVarForValidation", () => {
  it("replaces var() and color-mix() stop colors with black while preserving linear, radial, and conic geometry", () => {
    const g = parseGradient(
      "repeating-linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
    )
    const stripped = stripVarForValidation(g)
    assert.equal(
      stripped,
      "repeating-linear-gradient(to right, black 0 4px, black 4px 6px)"
    )
    assert.ok(layerCss(g).includes("var(--primary"))

    const radial = parseGradient(
      "radial-gradient(circle at 30% 20%, var(--primary) 0%, color-mix(in oklab, var(--accent) 20%, transparent) 70%)"
    )
    assert.equal(
      stripVarForValidation(radial),
      "radial-gradient(circle at 30% 20%, black 0%, black 70%)"
    )

    const conic = parseGradient(
      "conic-gradient(from .25turn at 20% 80%, var(--primary) 0deg, var(--accent) 180deg)"
    )
    assert.equal(
      stripVarForValidation(conic),
      "conic-gradient(from .25turn at 20% 80%, black 0deg, black 180deg)"
    )
  })
})
