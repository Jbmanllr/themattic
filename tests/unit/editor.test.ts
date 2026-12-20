import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  activeEditedKeys,
  isColorToken,
  needsMode,
  tokenValue,
} from "../../src/editor.ts"

describe("editor tokenValue validation seam", () => {
  it("rejects bare hex numbers for both color and border-color tokens in Node", () => {
    for (const token of [
      "primary",
      "background",
      "border",
      "tm-field-invalid-border",
      "tm-field-focus-edge",
    ]) {
      assert.equal(
        tokenValue(token, "500"),
        undefined,
        `${token} must reject bare numeric hex "500"`
      )
      assert.equal(
        tokenValue(token, "deadbeef"),
        undefined,
        `${token} must reject bare hex "deadbeef"`
      )
      assert.equal(
        tokenValue(token, "fff"),
        undefined,
        `${token} must reject bare hex "fff"`
      )
      assert.equal(
        tokenValue(token, "not-a-color"),
        undefined,
        `${token} must reject invalid color "not-a-color"`
      )
    }
  })

  it("accepts valid CSS colors and expressions for color and border-color tokens", () => {
    for (const token of [
      "primary",
      "tm-field-invalid-border",
      "tm-field-focus-edge",
    ]) {
      assert.equal(tokenValue(token, "#2563eb"), "#2563eb")
      assert.equal(
        tokenValue(token, "oklch(0.62 0.2 250)"),
        "oklch(0.62 0.2 250)"
      )
      assert.equal(tokenValue(token, "transparent"), "transparent")
      assert.equal(
        tokenValue(
          token,
          "color-mix(in oklab, var(--primary) 40%, transparent)"
        ),
        "color-mix(in oklab, var(--primary) 40%, transparent)"
      )
      assert.equal(tokenValue(token, "var(--ring)"), "var(--ring)")
    }
  })

  it("rejects unsafe CSS declarations in tokenValue", () => {
    assert.equal(tokenValue("radius", "12px; color: red"), undefined)
    assert.equal(tokenValue("primary", "rgb(1, 2, 3"), undefined)
  })

  it("allows negative lengths for shadow offsets and spread while keeping shadow-blur non-negative", () => {
    // Mirror browser CSS.supports behavior: padding-left rejects negative
    // lengths whereas margin-left accepts signed lengths.
    Object.defineProperty(globalThis, "CSS", {
      configurable: true,
      value: {
        supports: (prop: string, value: string) => {
          const isNegative = /^-/.test(value.trim())
          const isLength = /^-?(?:\d*\.?\d+(?:px|rem|em)|0)$/.test(value.trim())
          if (prop === "padding-left") return isLength && !isNegative
          if (prop === "margin-left") return isLength
          return true
        },
      },
    })
    try {
      for (const token of [
        "shadow-x",
        "shadow-y",
        "shadow-spread",
        "shadow-offset-x",
        "shadow-offset-y",
      ]) {
        assert.equal(
          tokenValue(token, "-1px"),
          "-1px",
          `${token} must accept negative length "-1px"`
        )
        assert.equal(
          tokenValue(token, "-2.5rem"),
          "-2.5rem",
          `${token} must accept negative rem length`
        )
        assert.equal(
          tokenValue(token, "-2", true),
          "-2px",
          `${token} must normalize negative bare field number to px`
        )
        assert.equal(
          tokenValue(token, "4", true),
          "4px",
          `${token} must normalize positive bare field number to px`
        )
      }
      assert.equal(tokenValue("shadow-blur", "-1px"), undefined)
      assert.equal(tokenValue("shadow-blur", "-2", true), undefined)
      assert.equal(tokenValue("shadow-blur", "4px"), "4px")
      assert.equal(tokenValue("shadow-blur", "4", true), "4px")
    } finally {
      Reflect.deleteProperty(globalThis, "CSS")
    }
  })

  it("classifies tm-field-focus-edge as a color and mode-specific token without misclassifying width edge tokens", () => {
    assert.equal(isColorToken("tm-field-focus-edge"), true)
    assert.equal(needsMode("tm-field-focus-edge"), true)
    assert.equal(isColorToken("tm-control-edge"), false)
    assert.equal(isColorToken("tm-switch-edge"), false)
  })

  it("activeEditedKeys excludes light-only edits to dark-owned tokens in dark mode", () => {
    const edits = {
      light: {
        "tm-switch-off-opacity": "50%",
        "tm-outline-active": "25%",
        "tm-field-focus-edge": "#ff0000",
        "tm-card-space": "20px",
      },
      dark: {
        radius: "1rem",
      },
    }
    const sourceDark = {
      "tm-switch-off-opacity": "30%",
      "tm-outline-active": "12%",
      "tm-field-focus-edge": "var(--tm-field-border)",
    }

    const darkKeys = activeEditedKeys(edits, "dark", sourceDark)
    assert.equal(darkKeys.has("tm-switch-off-opacity"), false)
    assert.equal(darkKeys.has("tm-outline-active"), false)
    assert.equal(darkKeys.has("tm-field-focus-edge"), false)
    assert.equal(darkKeys.has("tm-card-space"), true)
    assert.equal(darkKeys.has("radius"), true)

    const lightKeys = activeEditedKeys(edits, "light", sourceDark)
    assert.equal(lightKeys.has("tm-switch-off-opacity"), true)
    assert.equal(lightKeys.has("tm-outline-active"), true)
    assert.equal(lightKeys.has("tm-field-focus-edge"), true)
    assert.equal(lightKeys.has("radius"), false)
  })
})
