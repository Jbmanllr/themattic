import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { hex, parseRawShadow, safe, tokenValue } from "../../src/editor.ts"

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

  it("hex delegates to formatHexSafe and rejects bare hex values", () => {
    assert.equal(hex("#2563eb"), "#2563eb")
    assert.equal(hex("500"), "#808080")
    assert.equal(hex("fff"), "#808080")
    assert.equal(hex("var(--primary)"), "#808080")
  })

  it("validates safe() and CSS.supports checks cleanly without unsafe casts", () => {
    assert.equal(safe("var(--primary)"), true)
    assert.equal(safe("12px; color: red"), false)
    assert.equal(safe("rgb(1, 2, 3"), false)
  })
})

describe("shadow raw CSS commit", () => {
  it("reads empty text and CSS-wide keywords as the Auto and None sources", () => {
    assert.deepEqual(parseRawShadow(""), { kind: "auto" })
    assert.deepEqual(parseRawShadow("initial"), { kind: "auto" })
    assert.deepEqual(parseRawShadow("none"), { kind: "none" })
  })

  it("accepts a shadow list as custom CSS", () => {
    assert.deepEqual(parseRawShadow("inset 0 0 3px #f07"), {
      kind: "css",
      value: "inset 0 0 3px #f07",
    })
  })

  it("reports CSS that could escape the declaration as invalid", () => {
    assert.deepEqual(parseRawShadow("0 0 3px red; color: blue"), {
      kind: "invalid",
    })
    assert.deepEqual(parseRawShadow("0 0 3px rgb(1 2 3"), { kind: "invalid" })
  })

  it("reports a value the box-shadow grammar rejects as invalid", () => {
    // Node has no CSS.supports. Every browser rejects this value for box-shadow.
    Object.defineProperty(globalThis, "CSS", {
      configurable: true,
      value: {
        supports: (property: string, value: string) =>
          !(property === "box-shadow" && value === "not a shadow"),
      },
    })
    try {
      assert.deepEqual(parseRawShadow("not a shadow"), { kind: "invalid" })
      assert.deepEqual(parseRawShadow("0 1px 2px red"), {
        kind: "css",
        value: "0 1px 2px red",
      })
    } finally {
      Reflect.deleteProperty(globalThis, "CSS")
    }
  })
})
