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

  it("gives every built-in Preset pair the same Tokens-mode outcome painted as gamut-mapped", () => {
    const names = Object.keys(themes)
    assert.equal(names.length, 23)
    let pairCount = 0
    const differingOutcomes: string[] = []
    const differingColors: string[] = []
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
          const where = `${name} ${mode} ${pair.id}`
          if (pair.status !== other.status) {
            differingOutcomes.push(
              `${where}: ${other.status} mapped, ${pair.status} painted`
            )
          }
          if (pair.fgHex !== other.fgHex || pair.bgHex !== other.bgHex) {
            differingColors.push(
              `${where}: ${other.fgHex} on ${other.bgHex} mapped, ${pair.fgHex} on ${pair.bgHex} painted`
            )
          }
        })
      }
    }
    assert.equal(pairCount, 912)
    assert.deepEqual(differingOutcomes, [])
    // The two conversions do reach different 8-bit colors, in one Preset:
    // Linear's lch(100 5 286.91) clamps to #fffeff and maps to #ffffff. No
    // outcome turns on that step.
    assert.deepEqual(differingColors, [
      "Linear light tokens:primary-foreground: #ffffff on #6d78d5 mapped, #fffeff on #6d78d5 painted",
      "Linear light tokens:tm-action-primary-hover: #ffffff on #5e6ac1 mapped, #fffeff on #5e6ac1 painted",
      "Linear dark tokens:primary-foreground: #ffffff on #5e6ad2 mapped, #fffeff on #5e6ad2 painted",
      "Linear dark tokens:tm-action-primary-hover: #ffffff on #6975e2 mapped, #fffeff on #6975e2 painted",
    ])
  })

  it("reads the shared Base Nova destructive at 90% on a card as the #e91923 both engines paint", () => {
    // oklch(0.5770 0.2450 27.3250) is just outside sRGB; clamped or
    // gamut-mapped it is #e7000b in 8 bits. Chromium and WebKit paint it at
    // 90% over a white card as #e91923, 4.54:1.
    for (const name of [
      "Nova",
      "Mira",
      "Lyra",
      "Vega",
      "Rhea",
      "Luma",
      "Maia",
      "Sera",
    ]) {
      const pair = auditTokensMode(
        modeTokens(name, "light"),
        "light"
      ).pairs.find((p) => p.id === "tokens:destructive-alert")
      assert.ok(pair && pair.score !== null, name)
      assert.equal(pair.fgHex, "#e91923", name)
      assert.equal(pair.bgHex, "#ffffff", name)
      assert.ok(Math.abs(pair.score - 4.5375) < 0.0001, name)
      assert.equal(pair.status, "pass", name)
    }
  })
})
