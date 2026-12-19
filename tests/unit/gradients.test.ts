import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { themeSchema } from "@themattic/theme"
import { z } from "zod"
import {
  angleDegrees,
  encodeLayers,
  makeGradient,
  parseLayers,
  positionExtent,
  positionUnit,
  stopPositions,
  type Gradient,
  type Kind,
  type Layer,
} from "../../src/gradients.ts"
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const themes = z.record(z.string(), themeSchema).parse(themesJson)

function expectGradient(layer: Layer | undefined): Gradient {
  assert.ok(layer, "Expected gradient layer")
  assert.notEqual(layer.kind, "raw", "Expected editable gradient layer")
  if (layer.kind === "raw") {
    assert.fail("Expected editable gradient layer, got raw")
  }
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

  it("computes implicit stops, ranges, units, and default layer creation", () => {
    const custom =
      "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
    const fallback = "linear-gradient(in oklch, red, 30%, blue)"
    const customLayer = expectGradient(parseLayers(`${custom}, ${fallback}`)[0])
    const conicLayer = expectGradient(
      parseLayers(
        "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)"
      )[0]
    )
    const fade = expectGradient(
      parseLayers(
        "linear-gradient(white, red 30% 50%, gold, green, black 110%)"
      )[0]
    )

    assert.deepEqual(stopPositions(fade), [0, 30, 70, 90, 110])
    assert.equal(positionUnit(fade), "%")
    assert.equal(positionUnit(customLayer), "px")
    assert.deepEqual(stopPositions(customLayer), [0, 4])
    assert.equal(positionUnit(conicLayer), "deg")
    assert.deepEqual(stopPositions(conicLayer), [0, 180])
    assert.deepEqual(
      stopPositions(
        expectGradient(parseLayers("linear-gradient(red -25%, green, blue)")[0])
      ),
      [-25, 37.5, 100]
    )
    assert.equal(
      positionUnit(
        expectGradient(parseLayers("linear-gradient(red 2px, blue 100%)")[0])
      ),
      undefined
    )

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

  it("resolves angle controls and conic/unit extents", () => {
    const custom = expectGradient(
      parseLayers(
        "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)"
      )[0]
    )
    const dial = expectGradient(
      parseLayers(
        "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)"
      )[0]
    )
    const fade = expectGradient(
      parseLayers(
        "linear-gradient(white, red 30% 50%, gold, green, black 110%)"
      )[0]
    )
    assert.equal(fade.kind, "linear")
    if (fade.kind !== "linear") assert.fail("Expected linear layer")

    assert.equal(angleDegrees(dial), 45)
    assert.equal(angleDegrees(custom), 90)
    assert.equal(angleDegrees(fade), 180)
    assert.equal(angleDegrees({ ...fade, angle: "-100grad" }), 270)
    assert.equal(angleDegrees({ ...fade, angle: "to top right" }), undefined)
    assert.equal(positionExtent("deg"), 360)
    assert.equal(positionExtent("px"), undefined)
  })
})
