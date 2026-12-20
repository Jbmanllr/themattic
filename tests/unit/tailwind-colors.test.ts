import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { describe, it } from "node:test"
import { formatPaintedHex, fromCss, parseCssColor } from "@themattic/theme"
import {
  findTailwindMatch,
  tailwindFamilies,
} from "../../src/inspector/tailwindColors.ts"

const require = createRequire(import.meta.url)

describe("Tailwind v4 color palette catalog", () => {
  it("matches every official Tailwind v4 color token in tailwindcss/theme.css", () => {
    const themeCss = readFileSync(
      require.resolve("tailwindcss/theme.css"),
      "utf8"
    )
    const official = new Map<string, string>()
    for (const m of themeCss.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) {
      official.set(`${m[1]}-${m[2]}`, m[3].trim())
    }
    official.set("white", "#ffffff")
    official.set("black", "#000000")

    const swatches = tailwindFamilies.flatMap((f) => f.swatches)
    assert.equal(swatches.length, official.size)

    for (const swatch of swatches) {
      assert.equal(
        swatch.oklch,
        official.get(swatch.name),
        `Exact Tailwind v4 OKLCH for ${swatch.name}`
      )
      const parsed = parseCssColor(swatch.oklch)
      assert.ok(parsed, `parseCssColor parses ${swatch.name}`)
      assert.equal(
        swatch.hex,
        formatPaintedHex(parsed, { alpha: false }),
        `hex matches ${swatch.name}`
      )
      assert.ok(fromCss(swatch.oklch), `chroma.fromCss parses ${swatch.name}`)
    }
  })

  it("resolves exact Tailwind matches and rejects translucent or invalid strings", () => {
    assert.equal(
      findTailwindMatch("oklch(63.7% 0.237 25.331)")?.name,
      "red-500"
    )
    assert.equal(findTailwindMatch("#fb2c36")?.name, "red-500")
    assert.equal(findTailwindMatch("#00bc7d")?.name, "emerald-500")
    assert.equal(findTailwindMatch("#000000")?.name, "black")
    assert.equal(findTailwindMatch("#ffffff")?.name, "white")
    assert.equal(findTailwindMatch("transparent"), undefined)
    assert.equal(findTailwindMatch("rgb(251 44 54 / 50%)"), undefined)
    assert.equal(findTailwindMatch("500"), undefined)
    assert.equal(findTailwindMatch("fff"), undefined)
    assert.equal(findTailwindMatch("000"), undefined)
    assert.equal(findTailwindMatch("fb2c36"), undefined)
  })
})
