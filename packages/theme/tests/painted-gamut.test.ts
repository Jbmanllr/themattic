import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { auditSurfaceRow, matrix, seed } from "../src/index.ts"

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
