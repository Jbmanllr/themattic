import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  auditGeneratedMode,
  auditSurfaceRow,
  auditTokensMode,
  formatHexSafe,
  mapToSrgb,
  matrix,
  parseCssColor,
  seed,
  solveTokensPairFix,
  type Tokens,
} from "../src/index.ts"

describe("@themattic/theme contrast audit measures the color the browser paints", () => {
  it("clamps an out-of-sRGB generated color per channel, as Chromium and WebKit paint it", () => {
    const row = matrix(seed({ background: "#ffffff" }, "light"), "light").page
    // lch(50% 150 240) is outside sRGB. Both engines paint it #009cff; OKLCH
    // gamut mapping, which the exports use, would give #00615f.
    const audit = auditSurfaceRow(
      { ...row, text: [50, 150, 240, 1], surface: [100, 0, 0, 1] },
      "page"
    )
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
    const parsed = parseCssColor(css)
    assert.ok(parsed, css)
    return formatHexSafe(mapToSrgb(parsed))
  }

  it("fails white text on an out-of-sRGB primary that only passes once gamut-mapped", () => {
    const pair = auditTokensMode(tokens, "light").pairs.find(
      (p) => p.id === "tokens:primary-foreground"
    )
    assert.ok(pair && pair.score !== null)
    assert.equal(pair.bgHex, "#009cff")
    // WCAG 2.x: white on #009cff is 2.92:1 (on the mapped #00615f, 7.30:1).
    assert.ok(Math.abs(pair.score - 2.92) < 0.005, String(pair.score))
    assert.equal(pair.status, "fail")
  })

  it("measures a direct override in Generated mode the same way", () => {
    const plan = seed({ background: "#ffffff", primary: "#1d4ed8" }, "light")
    const pair = auditGeneratedMode(plan, "light", {
      "tm-button-primary": vivid,
    }).surfaces.page.pairs.find(
      (p) => p.fgRole === "onPrimary" && p.bgRole === "primary"
    )
    assert.ok(pair)
    assert.equal(pair.pinned, true)
    assert.equal(pair.bgHex, "#009cff")
  })

  it("fixes the pair that fails as painted, and writes a color inside sRGB", () => {
    const fix = solveTokensPairFix(tokens, "light", "tokens:primary-foreground")
    assert.equal(fix.ok, true)
    if (!fix.ok) return
    const after = fix.edits["primary-foreground"]
    assert.ok(after)
    assert.equal(fix.changes[0].afterHex, inGamutHex(after))
    const recheck = auditTokensMode({ ...tokens, ...fix.edits }, "light")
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
    const fix = solveTokensPairFix(broken, "light", "tokens:muted-foreground")
    assert.equal(fix.ok, true)
    if (!fix.ok) return
    const [change] = fix.changes
    assert.equal(change.beforeHex, "#009cff")
    // Painted and gamut-mapped agree on the written color: it is inside sRGB.
    assert.equal(change.afterHex, inGamutHex(change.afterCss))
    const recheck = auditTokensMode({ ...broken, ...fix.edits }, "light")
    const pair = recheck.pairs.find((p) => p.id === "tokens:muted-foreground")
    assert.equal(pair?.status, "pass")
    assert.equal(pair?.fgHex, change.afterHex)
  })
})
