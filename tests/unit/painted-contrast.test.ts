import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { themeCatalogSchema, type Tokens } from "@themattic/theme"
import { auditContrast } from "@themattic/theme/contrast"
import { formatExportColor } from "@themattic/theme/export"
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const themes = themeCatalogSchema.parse(themesJson)
const modes = ["light", "dark"] as const

function modeTokens(name: string, mode: (typeof modes)[number]): Tokens {
  const theme = themes[name]
  return mode === "light" ? theme.light : { ...theme.light, ...theme.dark }
}

function hexChannels(hex: string | null): [number, number, number] {
  assert.ok(hex && /^#[0-9a-f]{6}$/i.test(hex), `expected 6-digit hex: ${hex}`)
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function maxChannelDiff(a: string | null, b: string | null): number {
  if (a === b) return 0
  const ca = hexChannels(a)
  const cb = hexChannels(b)
  return Math.max(
    Math.abs(ca[0] - cb[0]),
    Math.abs(ca[1] - cb[1]),
    Math.abs(ca[2] - cb[2])
  )
}

describe("Tokens-mode contrast across built-in Presets (painted vs gamut-mapped)", () => {
  it("gives every built-in Preset pair the same Tokens-mode outcome painted as gamut-mapped within <= 1/255 RGB delta", () => {
    const names = Object.keys(themes)
    assert.ok(names.length >= 14, "expected full built-in Preset catalog")
    let pairCount = 0
    const differingOutcomes: string[] = []
    const largeColorDrifts: string[] = []

    for (const name of names) {
      for (const mode of modes) {
        const tokens = modeTokens(name, mode)
        const mapped: Tokens = {}
        for (const [key, value] of Object.entries(tokens)) {
          mapped[key] = formatExportColor(value, "hex").value
        }
        const painted = auditContrast({
          colorMode: "tokens",
          mode,
          resolvedTokens: tokens,
        }).pairs
        const exported = auditContrast({
          colorMode: "tokens",
          mode,
          resolvedTokens: mapped,
        }).pairs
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
          const fgDiff = maxChannelDiff(pair.fgHex, other.fgHex)
          const bgDiff = maxChannelDiff(pair.bgHex, other.bgHex)
          if (fgDiff > 1 || bgDiff > 1) {
            largeColorDrifts.push(
              `${where}: fgΔ=${fgDiff} bgΔ=${bgDiff} (${other.fgHex}/${other.bgHex} vs ${pair.fgHex}/${pair.bgHex})`
            )
          }
        })
      }
    }

    assert.ok(pairCount >= names.length * modes.length * 18)
    assert.deepEqual(differingOutcomes, [])
    assert.deepEqual(largeColorDrifts, [])
  })

  it("reads the shared Base Nova destructive at 90% on a card as passing #e91923 across all 8 Base Nova presets", () => {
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
      const pair = auditContrast({
        colorMode: "tokens",
        mode: "light",
        resolvedTokens: modeTokens(name, "light"),
      }).pairs.find((p) => p.id === "tokens:destructive-alert")
      assert.ok(pair && pair.score !== null, name)
      assert.equal(pair.fgHex, "#e91923", name)
      assert.equal(pair.bgHex, "#ffffff", name)
      assert.ok(Math.abs(pair.score - 4.5375) < 0.0001, name)
      assert.equal(pair.status, "pass", name)
    }
  })
})
