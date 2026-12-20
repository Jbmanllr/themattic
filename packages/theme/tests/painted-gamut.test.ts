import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { seedPlans, type Tokens } from "../src/index.ts"
import { auditContrast, solveContrastFix } from "../src/contrast/index.ts"
import { formatExportColor } from "../src/export.ts"

describe("@themattic/theme contrast audit measures the color the browser paints", () => {
  it("clamps an out-of-sRGB generated color per channel, as Chromium and WebKit paint it", () => {
    const plan = seedPlans({
      light: { background: "#ffffff" },
      dark: { background: "#09090b" },
    }).light
    // lch(50% 150 240) is outside sRGB. Both engines paint it #009cff; OKLCH
    // gamut mapping, which the exports use, would give #00615f.
    const audit = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: {
        ...plan,
        base: [100, 0, 0, 1],
        overrides: {
          ...plan.overrides,
          "page/text": { kind: "fixed", value: [50, 150, 240, 1] },
        },
      },
    }).surfaces.page
    const pair = audit.pairs.find(
      (p) => p.fgRole === "text" && p.bgRole === "surface"
    )
    assert.equal(pair?.fgHex, "#009cff")
    assert.equal(pair?.bgHex, "#ffffff")
  })
})

describe("@themattic/theme Tokens-mode contrast measures the token color the browser paints", () => {
  // Outside sRGB: painted #009cff, gamut-mapped #00615f.
  const vivid = "lch(50% 150 240)"
  const tokens: Tokens = {
    background: "#ffffff",
    foreground: "#111111",
    primary: vivid,
    "primary-foreground": "#ffffff",
    muted: "#f5f5f5",
    "muted-foreground": "#525252",
  }

  function inGamutHex(css: string) {
    return formatExportColor(css, "hex").value
  }

  it("fails white text on an out-of-sRGB primary that only passes once gamut-mapped", () => {
    const pair = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: tokens,
    }).pairs.find((p) => p.id === "tokens:primary-foreground")
    assert.ok(pair && pair.score !== null)
    assert.equal(pair.bgHex, "#009cff")
    // WCAG 2.x: white on #009cff is 2.92:1 (on the mapped #00615f, 7.30:1).
    assert.ok(Math.abs(pair.score - 2.92) < 0.005, String(pair.score))
    assert.equal(pair.status, "fail")
  })

  it("measures a direct override in Generated mode the same way", () => {
    const plan = seedPlans({
      light: { background: "#ffffff", primary: "#1d4ed8" },
      dark: { background: "#09090b", primary: "#60a5fa" },
    }).light
    const pair = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan,
      edits: {
        "tm-button-primary": vivid,
      },
    }).surfaces.page.pairs.find(
      (p) => p.fgRole === "onPrimary" && p.bgRole === "primary"
    )
    assert.ok(pair)
    assert.equal(pair.pinned, true)
    assert.equal(pair.bgHex, "#009cff")
  })

  it("fixes the pair that fails as painted, and writes a color inside sRGB", () => {
    const fix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: tokens },
      { kind: "pair", pairId: "tokens:primary-foreground" }
    )
    assert.equal(fix.ok, true)
    if (!fix.ok) return
    const after = fix.patch.edits["primary-foreground"]
    assert.ok(after)
    assert.equal(fix.changes[0].afterHex, inGamutHex(after))
    const recheck = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { ...tokens, ...fix.patch.edits },
    })
    assert.equal(
      recheck.pairs.find((p) => p.id === "tokens:primary-foreground")?.status,
      "pass"
    )
  })

  it("replaces an out-of-sRGB token with a color inside sRGB that passes as painted", () => {
    const broken: Tokens = {
      ...tokens,
      primary: "#1d4ed8",
      "muted-foreground": vivid,
    }
    const fix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: broken },
      { kind: "pair", pairId: "tokens:muted-foreground" }
    )
    assert.equal(fix.ok, true)
    if (!fix.ok) return
    const [change] = fix.changes
    assert.equal(change.beforeHex, "#009cff")
    // Painted and gamut-mapped agree on the written color: it is inside sRGB.
    assert.equal(change.afterHex, inGamutHex(change.afterCss))
    const recheck = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { ...broken, ...fix.patch.edits },
    })
    const pair = recheck.pairs.find((p) => p.id === "tokens:muted-foreground")
    assert.equal(pair?.status, "pass")
    assert.equal(pair?.fgHex, change.afterHex)
  })
})

describe("@themattic/theme contrast audit composites a translucent color in 8 bits", () => {
  const destructive = "oklch(0.5770 0.2450 27.3250)"

  it("reads Base Nova's destructive at 90% on a white card as the #e91923 both engines paint", () => {
    // The destructive is #e7000b in 8 bits and 90% is 230/255: red is
    // (231 * 230 + 255 * 25) / 255 = 233.4, green 25, blue 34.9. Chromium 160
    // and WebKit 27.2 paint color-mix(in oklab, <destructive> 90%,
    // transparent) over white as #e91923.
    const pair = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { background: "#ffffff", card: "#ffffff", destructive },
    }).pairs.find((p) => p.id === "tokens:destructive-alert")
    assert.ok(pair && pair.score !== null)
    assert.equal(pair.fgHex, "#e91923")
    assert.equal(pair.bgHex, "#ffffff")
    assert.ok(Math.abs(pair.score - 4.5375) < 0.0001, String(pair.score))
    assert.equal(pair.status, "pass")
  })

  it("composites each layer of a translucent stack in 8 bits before the next", () => {
    // Card: #3a81f6 at 128/255 over white = #9cc0fa. Text: #e7000b at
    // 230/255 over that card = #e01322.
    const pair = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: {
        background: "#ffffff",
        card: "oklch(0.6200 0.1900 260 / 0.5)",
        destructive,
      },
    }).pairs.find((p) => p.id === "tokens:destructive-alert")
    assert.equal(pair?.bgHex, "#9cc0fa")
    assert.equal(pair?.fgHex, "#e01322")
  })
})
