import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  auditGeneratedMode,
  auditSurfaceRow,
  bareHexPattern,
  createVarResolver,
  dtcg,
  formatHexSafe,
  formatOklch,
  isOutOfSrgbGamut,
  mapToSrgb,
  matrix,
  parseCssColor,
  resolveTokenColor,
  resolveVarExpr,
  sameColor,
  seed,
  setRule,
  splitVarCall,
  summarizeDtcg,
  tryFormatOklch,
  zones,
  type Tokens,
} from "../src/index.ts"

describe("@themattic/theme canonical color primitives", () => {
  it("bareHexPattern matches bare hex strings without leading # and rejects valid CSS colors", () => {
    for (const bare of ["500", "510", "1000", "fff", "000000", "deadbeef"]) {
      assert.equal(
        bareHexPattern.test(bare),
        true,
        `expected match for ${bare}`
      )
    }
    for (const valid of [
      "#500",
      "#ffffff",
      "red",
      "oklch(0.6 0.2 250)",
      "transparent",
      "50",
    ]) {
      assert.equal(
        bareHexPattern.test(valid),
        false,
        `unexpected match for ${valid}`
      )
    }
  })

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

  it("mapToSrgb and isOutOfSrgbGamut map wide-gamut colors into sRGB", () => {
    const wide = parseCssColor("oklch(0.7 0.35 150)")
    assert.ok(wide)
    const mapped = mapToSrgb(wide)
    assert.equal(isOutOfSrgbGamut(mapped), false)
    assert.ok(mapped.r >= -1e-5 && mapped.r <= 1 + 1e-5)
    assert.ok(mapped.g >= -1e-5 && mapped.g <= 1 + 1e-5)
    assert.ok(mapped.b >= -1e-5 && mapped.b <= 1 + 1e-5)

    assert.equal(
      isOutOfSrgbGamut({ mode: "rgb", r: 1.05, g: 0.5, b: 0.2 }),
      true
    )
    assert.equal(
      isOutOfSrgbGamut({ mode: "rgb", r: 0.2, g: 0.5, b: 0.8 }),
      false
    )
  })

  it("formatOklch formats opaque and translucent colors consistently with normalized hue", () => {
    const blue = parseCssColor("#2563eb")
    assert.ok(blue)
    assert.equal(formatOklch(blue), "oklch(0.5461 0.2152 262.88)")

    const translucent = parseCssColor("oklch(0.6 0.15 250 / 0.5)")
    assert.ok(translucent)
    assert.equal(formatOklch(translucent), "oklch(0.6 0.15 250 / 0.5)")

    // Achromatic colors normalize hue to 0
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0, h: 270 }),
      "oklch(0.5 0 0)"
    )
    // Negative hue wraps into [0, 360)
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: -30 }),
      "oklch(0.5 0.1 330)"
    )
    // Hue rounding near 360 wraps to 0 (never emits 360)
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: -0.001 }),
      "oklch(0.5 0.1 0)"
    )
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: 359.999 }),
      "oklch(0.5 0.1 0)"
    )
    // Non-finite alpha defaults cleanly to opaque 1
    assert.equal(
      formatOklch({ mode: "oklch", l: 0.5, c: 0.1, h: 200, alpha: Number.NaN }),
      "oklch(0.5 0.1 200)"
    )

    // tryFormatOklch returns undefined on CSS Color 4 `none` (non-finite) channels
    const noneL = parseCssColor("oklch(none 0.1 200)")
    const noneC = parseCssColor("oklch(0.5 none 200)")
    assert.ok(noneL && noneC)
    assert.equal(tryFormatOklch(noneL), undefined)
    assert.equal(tryFormatOklch(noneC), undefined)
    assert.equal(tryFormatOklch(blue), "oklch(0.5461 0.2152 262.88)")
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
    assert.equal(
      sameColor("rgb(none 100 200)", "rgb(none 100 200)"),
      sameColor("rgb(none 100 200)", "rgb(none  100 200)")
    )
  })
})

describe("@themattic/theme canonical var() expression resolver", () => {
  it("splitVarCall parses simple and nested fallback var() expressions", () => {
    assert.deepEqual(splitVarCall("var(--primary)"), {
      name: "primary",
      fallback: undefined,
    })
    assert.deepEqual(splitVarCall("  var( --tm-card-bg , #fff )  "), {
      name: "tm-card-bg",
      fallback: "#fff",
    })
    assert.deepEqual(splitVarCall("var(--a, var(--b, oklch(0.5 0.1 200)))"), {
      name: "a",
      fallback: "var(--b, oklch(0.5 0.1 200))",
    })
    assert.equal(splitVarCall("color-mix(in oklab, var(--a), red)"), undefined)
    assert.equal(splitVarCall("var(--bad))"), undefined)
    assert.equal(splitVarCall("var(no-dashes)"), undefined)
    // Must validate parentheses across the entire fallback (no early break at comma)
    assert.equal(splitVarCall("var(--a, #fff) var(--b)"), undefined)
    assert.equal(splitVarCall("var(--a, #fff))"), undefined)
    assert.equal(splitVarCall("var(--a, rgb(1, 2)"), undefined)
  })

  it("splitVarCall and resolveVarExpr accept case-insensitive var() calls", () => {
    assert.deepEqual(splitVarCall("VAR(--primary)"), {
      name: "primary",
      fallback: undefined,
    })
    assert.deepEqual(splitVarCall("  Var( --a , VAR(--b, #fff) ) "), {
      name: "a",
      fallback: "VAR(--b, #fff)",
    })
    assert.equal(splitVarCall("VAR (--primary)"), undefined)
    assert.equal(
      resolveVarExpr("VAR(--a)", {
        a: "Var(--missing, VAR(--b))",
        b: "#2563eb",
      }),
      "#2563eb"
    )
  })

  it("resolveVarExpr resolves alias chains, nested fallbacks, cycles, prototype keys, and overrides", () => {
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

    // Disabling fallback stops when target is missing
    assert.equal(
      resolveVarExpr("var(--missing, #111111)", tokens, {
        allowFallback: false,
      }),
      undefined
    )

    // Observer records aliases followed in order
    const aliases: string[] = []
    assert.equal(
      resolveVarExpr("var(--a)", tokens, {
        onAlias: (name) => aliases.push(name),
      }),
      "#2563eb"
    )
    assert.deepEqual(aliases, ["a", "b"])

    // initialStack prevents following back into the starting key
    assert.equal(
      resolveVarExpr("var(--a)", tokens, { initialStack: ["a"] }),
      undefined
    )
  })

  it("createVarResolver supports edit-aware sentinel overrides and custom leaf parsers", () => {
    const EDIT = Symbol("edit")
    const tokens: Tokens = {
      "card-foreground": "var(--foreground)",
      foreground: "#111111",
      fallbackToEdit: "var(--missing, var(--foreground))",
      independent: "#2563eb",
    }
    const resolver = createVarResolver<string | typeof EDIT>(tokens, {
      parseLeaf: (raw) => (parseCssColor(raw) ? raw : undefined),
      override: (key) =>
        key === "foreground" ? { hit: true, value: EDIT } : undefined,
    })

    assert.equal(resolver.key("foreground"), EDIT)
    assert.equal(resolver.key("card-foreground"), EDIT)
    assert.equal(resolver.key("fallbackToEdit"), EDIT)
    assert.equal(resolver.key("independent"), "#2563eb")
    assert.equal(resolver.expr("500"), undefined)
  })

  it("createVarResolver never poisons cache with cycle-dependent intermediate results", () => {
    const tokens: Tokens = {
      a: "var(--b, #111111)",
      b: "var(--a)",
    }
    const shared = createVarResolver<string>(tokens, { parseLeaf: (v) => v })
    const fresh = createVarResolver<string>(tokens, { parseLeaf: (v) => v })

    assert.equal(shared.key("a"), "#111111")
    assert.equal(shared.key("b"), "#111111")
    assert.equal(shared.key("b"), fresh.key("b"))

    // Mutually cyclic fallbacks also stay lookup-order-independent
    const mutual: Tokens = {
      c: "var(--a, #222222)",
      a: "var(--c, #111111)",
    }
    const sharedMutual = createVarResolver<string>(mutual, {
      parseLeaf: (v) => v,
    })
    const freshMutual = createVarResolver<string>(mutual, {
      parseLeaf: (v) => v,
    })
    assert.equal(sharedMutual.key("c"), "#111111")
    assert.equal(sharedMutual.key("a"), freshMutual.key("a"))
    assert.equal(sharedMutual.key("a"), "#222222")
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

  it("does not expand multi-token var() expressions and rejects them as standalone colors", () => {
    const tokens: Tokens = {
      x: "var(--a, #fff) var(--b)",
      a: "#111111",
      b: "#222222",
    }
    // Raw string mode leaves non-standalone expressions untouched (does NOT unpack --a)
    assert.equal(resolveVarExpr(tokens.x, tokens), tokens.x)
    // Color leaf parsers and resolveTokenColor reject the multi-token expression
    assert.equal(
      resolveVarExpr(tokens.x, tokens, { parseLeaf: parseCssColor }),
      undefined
    )
    assert.equal(resolveTokenColor(tokens, "x"), undefined)
  })
})

describe("@themattic/theme unified auditSurfaceRow & summarizeDtcg", () => {
  const sampleTokens: Tokens = {
    background: "#ffffff",
    foreground: "#111111",
    primary: "#2563eb",
    card: "#f8fafc",
    popover: "#ffffff",
    sidebar: "#f1f5f9",
    accent: "#e2e8f0",
  }

  it("auditSurfaceRow matches auditGeneratedMode(plan, mode, {}).surfaces[zone] across all 7 surfaces", () => {
    for (const mode of ["light", "dark"] as const) {
      const plan = seed(sampleTokens, mode)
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
    const plan = seed(sampleTokens, "light")
    const baseRow = matrix(plan, "light").page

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

  it("summarizeDtcg computes gamut-mapped counts, quantized contrast totals, and DTCG JSON in one pass", () => {
    const basePlan = seed({ background: "#09090b", primary: "#3b82f6" }, "dark")
    const vividPlan = setRule(basePlan, "menu", "control", {
      kind: "fixed",
      value: [50, 150, 240, 0.3],
    })

    const base = summarizeDtcg(basePlan, "dark")
    const vivid = summarizeDtcg(vividPlan, "dark")

    assert.equal(vivid.tokenCount, 105)
    assert.ok(vivid.gamutMappedCount > base.gamutMappedCount)
    assert.equal(vivid.data, dtcg(vividPlan, "dark"))

    // OKLCH gamut mapping, the same sRGB value the CSS export writes (#00615f)
    const parsed = JSON.parse(vivid.data) as Record<
      string,
      Record<string, { $value: { hex: string } }>
    >
    assert.equal(parsed.menu.control.$value.hex, "#00615f")

    // Mapping moves no pair of this plan across its target, so the totals
    // of the exported colors still equal the Generated-mode audit's.
    const genAudit = auditGeneratedMode(vividPlan, "dark", {})
    assert.equal(vivid.belowTarget, genAudit.totalFailed)
    assert.equal(vivid.unknownCount, genAudit.totalUnknown)
  })
})
