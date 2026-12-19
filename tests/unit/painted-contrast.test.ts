import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  auditTokensMode,
  mapToSrgb,
  parseCssColor,
  themeCatalogSchema,
  type Tokens,
} from "@themattic/theme"
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const themes = themeCatalogSchema.parse(themesJson)
const modes = ["light", "dark"] as const

function modeTokens(name: string, mode: (typeof modes)[number]): Tokens {
  const theme = themes[name]
  return mode === "light" ? theme.light : { ...theme.light, ...theme.dark }
}

describe("Tokens-mode contrast on the colors the browser paints", () => {
  it("fails Nova's primary foreground on an out-of-sRGB primary that only passes once gamut-mapped", () => {
    // Chromium and WebKit paint lch(50% 150 240) as #009cff; gamut-mapped it
    // is #00615f, where the same pair reads 7.00:1.
    const audit = auditTokensMode(
      { ...modeTokens("Nova", "light"), primary: "lch(50% 150 240)" },
      "light"
    )
    const pair = audit.pairs.find((p) => p.id === "tokens:primary-foreground")
    assert.ok(pair && pair.score !== null)
    assert.equal(pair.bgHex, "#009cff")
    assert.ok(Math.abs(pair.score - 2.79) < 0.005, String(pair.score))
    assert.equal(pair.status, "fail")
  })

  it("changes no built-in Preset's Tokens-mode outcome except one pair that gamut mapping failed by a rounding step", () => {
    const names = Object.keys(themes)
    assert.equal(names.length, 23)
    let pairCount = 0
    const differing: string[] = []
    for (const name of names) {
      for (const mode of modes) {
        const tokens = modeTokens(name, mode)
        const mapped: Tokens = {}
        for (const [key, value] of Object.entries(tokens)) {
          const parsed = parseCssColor(value)
          if (!parsed) {
            mapped[key] = value
            continue
          }
          const { r, g, b, alpha } = mapToSrgb(parsed)
          mapped[key] = `color(srgb ${r} ${g} ${b} / ${alpha ?? 1})`
        }
        const painted = auditTokensMode(tokens, mode).pairs
        const exported = auditTokensMode(mapped, mode).pairs
        pairCount += painted.length
        assert.deepEqual(
          painted.map((p) => p.id),
          exported.map((p) => p.id),
          `${name} ${mode}`
        )
        painted.forEach((pair, index) => {
          const other = exported[index]
          if (pair.status === other.status) return
          differing.push(
            `${name} ${mode} ${pair.id}: ${other.status} mapped (${other.fgHex}), ${pair.status} painted (${pair.fgHex})`
          )
        })
      }
    }
    assert.equal(pairCount, 912)
    // The shared Base Nova destructive, oklch(0.5770 0.2450 27.3250), is just
    // outside sRGB. At 90% over a white card Chromium and WebKit paint
    // #e91923: the clamped green channel (0x19), 4.50:1. Gamut mapping lifts
    // green one step (0x1a), 4.496:1, which read as a failure.
    const destructiveAlert =
      "light tokens:destructive-alert: fail mapped (#ea1a23), pass painted (#ea1923)"
    assert.deepEqual(
      differing,
      ["Nova", "Mira", "Lyra", "Vega", "Rhea", "Luma", "Maia", "Sera"].map(
        (name) => `${name} ${destructiveAlert}`
      )
    )
  })
})
