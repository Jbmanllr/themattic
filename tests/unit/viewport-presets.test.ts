import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  QUICK_VIEWPORT_PRESETS,
  VIEWPORT_PRESETS,
  applyViewportPreset,
  matchViewportPreset,
} from "../../src/shell/viewportPresets.ts"

describe("viewportPresets", () => {
  it("matches presets by width only when height is unset", () => {
    const autoPreset = matchViewportPreset({}, VIEWPORT_PRESETS)
    assert.equal(autoPreset?.label, "Auto")

    const mobilePreset = matchViewportPreset(
      { width: 390 },
      QUICK_VIEWPORT_PRESETS
    )
    assert.equal(mobilePreset?.quickLabel, "Mobile")

    assert.equal(
      matchViewportPreset({ width: 390, height: 844 }, VIEWPORT_PRESETS),
      undefined
    )
    assert.equal(
      matchViewportPreset({ width: 640 }, QUICK_VIEWPORT_PRESETS),
      undefined
    )
    assert.equal(
      matchViewportPreset({ width: 640 }, VIEWPORT_PRESETS)?.label,
      "sm"
    )
  })

  it("applyViewportPreset clears height, preserves actualSize for fixed widths, and resets actualSize for Auto", () => {
    const auto = VIEWPORT_PRESETS[0]
    const xl = VIEWPORT_PRESETS.find((p) => p.label === "xl")
    assert.ok(xl)

    assert.deepEqual(
      applyViewportPreset(xl, { width: 390, height: 700, actualSize: true }),
      { width: 1280, actualSize: true }
    )
    assert.deepEqual(
      applyViewportPreset(xl, { width: 390, actualSize: false }),
      { width: 1280, actualSize: false }
    )
    assert.deepEqual(
      applyViewportPreset(auto, { width: 1280, height: 720, actualSize: true }),
      { width: undefined, actualSize: false }
    )
  })
})
