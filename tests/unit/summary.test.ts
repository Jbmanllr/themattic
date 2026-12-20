import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { COMPONENT_FAMILIES } from "../../src/inspector/componentFamilies.ts"
import { familyOverrideMap, paintSummary } from "../../src/inspector/summary.ts"

describe("inspector summary", () => {
  it("paintSummary resolves var() references instead of counting unresolved or none aliases as 1 layer", () => {
    const cardKeys = COMPONENT_FAMILIES.cards.paintSummaryKeys
    const cardGlass = COMPONENT_FAMILIES.cards.glassPrefixes

    // Explicit var(--tm-surface-image) resolving to "none" must report Auto/inactive.
    assert.deepEqual(
      paintSummary(
        {
          "tm-card-image": "var(--tm-surface-image)",
          "tm-surface-image": "none",
        },
        cardKeys,
        cardGlass
      ),
      { label: "Auto", active: false }
    )

    // Explicit var(--tm-surface-image) when --tm-surface-image is unset must also report Auto/inactive.
    assert.deepEqual(
      paintSummary(
        {
          "tm-card-image": "var(--tm-surface-image)",
        },
        cardKeys,
        cardGlass
      ),
      { label: "Auto", active: false }
    )

    // Explicit var(--tm-surface-image) resolving to a 2-layer gradient counts the resolved layers.
    assert.deepEqual(
      paintSummary(
        {
          "tm-card-image": "var(--tm-surface-image)",
          "tm-surface-image":
            "linear-gradient(180deg, #fff, transparent), radial-gradient(#000, transparent)",
        },
        cardKeys,
        cardGlass
      ),
      { label: "2 layers", active: true }
    )

    // Explicit "none" on child overrides an active parent gradient.
    assert.deepEqual(
      paintSummary(
        {
          "tm-card-image": "none",
          "tm-surface-image": "linear-gradient(180deg, #fff, #000)",
        },
        cardKeys,
        cardGlass
      ),
      { label: "Auto", active: false }
    )

    // Unset child inherits parent gradient via resolvePaint.
    assert.deepEqual(
      paintSummary(
        {
          "tm-surface-image": "linear-gradient(180deg, #fff, #000)",
        },
        cardKeys,
        cardGlass
      ),
      { label: "1 layer", active: true }
    )
  })

  it("familyOverrideMap forwards darkOwned to activeEditedKeys", () => {
    const edits = {
      light: { "tm-button-radius": "6px" },
      dark: {},
    }
    const sourceDark = { "tm-button-radius": "10px" }
    assert.equal(familyOverrideMap(edits, "light", sourceDark).buttons, true)
    assert.equal(familyOverrideMap(edits, "dark", sourceDark).buttons, false)
  })
})
