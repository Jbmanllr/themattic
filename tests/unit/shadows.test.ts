import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { encodeLayers, layer, layers, off } from "../../src/shadows.ts"

describe("shadow layers encode/decode", () => {
  it("encodes 6-digit hex colors and round-trips through layers()", () => {
    const input = [
      {
        x: 0,
        y: 4,
        blur: 12,
        spread: 0,
        alpha: 12,
        color: "#112233",
        inset: false,
      },
      {
        x: -2,
        y: 6,
        blur: 16,
        spread: 1,
        alpha: 45,
        color: "#abcdef",
        inset: true,
      },
    ]
    const encoded = encodeLayers(input)
    assert.equal(
      encoded,
      "0px 4px 12px 0px rgb(17 34 51 / 12%), inset -2px 6px 16px 1px rgb(171 205 239 / 45%)"
    )
    assert.deepEqual(layers(encoded), input)
  })

  it("handles 3-digit shorthand hex and CSS color notations without truncating channels", () => {
    assert.equal(
      encodeLayers([{ ...layer(), color: "#000" }]),
      "0px 4px 12px 0px rgb(0 0 0 / 12%)"
    )
    assert.equal(
      encodeLayers([{ ...layer(), color: "#f80" }]),
      "0px 4px 12px 0px rgb(255 136 0 / 12%)"
    )
    assert.equal(
      encodeLayers([{ ...layer(), color: "rgb(10, 20, 30)" }]),
      "0px 4px 12px 0px rgb(10 20 30 / 12%)"
    )
    assert.match(
      encodeLayers([{ ...layer(), color: "oklch(0.6 0.2 250)" }]),
      /^0px 4px 12px 0px rgb\(\d+ \d+ \d+ \/ 12%\)$/
    )
  })

  it("handles empty, malformed, and bare-hex color strings gracefully without throwing", () => {
    for (const invalid of [
      "",
      "#",
      "#f",
      "not-a-color",
      "500",
      "var(--primary)",
    ]) {
      assert.equal(
        encodeLayers([{ ...layer(), color: invalid }]),
        "0px 4px 12px 0px rgb(0 0 0 / 12%)",
        `expected safe black fallback for "${invalid}"`
      )
    }
  })

  it("parses off/initial as empty list and rejects malformed or out-of-range shadows", () => {
    assert.deepEqual(layers(off), [])
    assert.deepEqual(layers("initial"), [])
    assert.equal(layers("0 1px 2px black"), undefined)
    assert.equal(layers("0px 0px 0px 0px rgb(300 0 0 / 10%)"), undefined)
    assert.equal(layers("0px 0px 200px 0px rgb(0 0 0 / 10%)"), undefined)
    assert.equal(layers("0px 0px 0px 0px rgb(0 0 0 / 101%)"), undefined)
    assert.equal(
      layers(
        Array.from(
          { length: 6 },
          () => "0px 1px 2px 0px rgb(0 0 0 / 10%)"
        ).join(", ")
      ),
      undefined
    )
  })
})
