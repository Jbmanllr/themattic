import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  encodeLayers,
  layer,
  layers,
  off,
  parseRawShadow,
} from "../../src/inspector/shadows.ts"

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

  it("routes delimiter-bearing shadows through CssBrowserCheck.probeDeclaration via isSafeCssValue", () => {
    const probed: string[] = []
    const check = {
      probeDeclaration(value: string) {
        probed.push(value)
        return !value.includes("bad-probe")
      },
      supportsProperty: () => true,
    }

    assert.deepEqual(parseRawShadow("0 1px 2px red", check), {
      kind: "css",
      value: "0 1px 2px red",
    })
    assert.deepEqual(probed, [])

    assert.deepEqual(parseRawShadow("0 1px 2px rgb(0 0 0 / 20%)", check), {
      kind: "css",
      value: "0 1px 2px rgb(0 0 0 / 20%)",
    })
    assert.deepEqual(parseRawShadow("0 1px 2px rgb(bad-probe)", check), {
      kind: "invalid",
    })
    assert.deepEqual(probed, [
      "0 1px 2px rgb(0 0 0 / 20%)",
      "0 1px 2px rgb(bad-probe)",
    ])
  })

  it("trims and case-folds none/initial in parseRawShadow and encodes non-finite or scientific-notation numbers for clean round-tripping", () => {
    assert.deepEqual(parseRawShadow("   "), { kind: "auto" })
    assert.deepEqual(parseRawShadow("  INITIAL  "), { kind: "auto" })
    assert.deepEqual(parseRawShadow("  None  "), { kind: "none" })
    assert.deepEqual(parseRawShadow("NONE"), { kind: "none" })

    const encodedTiny = encodeLayers([
      {
        x: 1e-7,
        y: -1e-7,
        blur: 1e-7,
        spread: 0,
        alpha: 1e-7,
        color: "#000000",
        inset: false,
      },
    ])
    assert.doesNotMatch(encodedTiny, /e[+-]?\d/i)
    assert.ok(
      layers(encodedTiny),
      `expected layers() to round-trip tiny values: ${encodedTiny}`
    )

    const encodedNonFinite = encodeLayers([
      {
        x: Number.NaN,
        y: Number.POSITIVE_INFINITY,
        blur: Number.NEGATIVE_INFINITY,
        spread: Number.NaN,
        alpha: Number.POSITIVE_INFINITY,
        color: "#112233",
        inset: false,
      },
    ])
    assert.equal(encodedNonFinite, "0px 0px 0px 0px rgb(17 34 51 / 0%)")
    assert.deepEqual(layers(encodedNonFinite), [
      {
        x: 0,
        y: 0,
        blur: 0,
        spread: 0,
        alpha: 0,
        color: "#112233",
        inset: false,
      },
    ])
  })
})
