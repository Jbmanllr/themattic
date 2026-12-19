import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_PALETTE_VIEW_STORAGE_KEY,
  STUDIO_THEME_STORAGE_KEY,
  studioThemePrefSchema,
} from "../../src/storage.ts"

describe("Studio browser storage constants and preference schema", () => {
  it("exports canonical storage key names", () => {
    assert.equal(STUDIO_DRAFT_STORAGE_KEY, "themattic.studio.draft")
    assert.equal(STUDIO_DRAFT_RECOVERY_KEY, "themattic.studio.draft.recovery")
    assert.equal(STUDIO_THEME_STORAGE_KEY, "themattic.studio.theme")
    assert.equal(
      STUDIO_PALETTE_VIEW_STORAGE_KEY,
      "themattic.studio.paletteView"
    )
  })

  it("validates Studio chrome theme preference values", () => {
    assert.equal(studioThemePrefSchema.parse("light"), "light")
    assert.equal(studioThemePrefSchema.parse("dark"), "dark")
    assert.equal(studioThemePrefSchema.parse("match"), "match")
    assert.equal(studioThemePrefSchema.safeParse("system").success, false)
    assert.equal(studioThemePrefSchema.safeParse("").success, false)
    assert.equal(studioThemePrefSchema.safeParse(null).success, false)
  })
})
