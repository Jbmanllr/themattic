import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Theme } from "@themattic/theme"
import { COMPONENT_FAMILIES } from "../../src/inspector/componentFamilies.ts"
import {
  familyOverrideMap,
  isFrameEnabled,
  ornamentsSummary,
  paintSummary,
  shadowSummary,
} from "../../src/inspector/summary.ts"

describe("inspector summary", () => {
  it("paintSummary resolves var() references instead of counting unresolved or none aliases as 1 layer", () => {
    const cardKeys = COMPONENT_FAMILIES.cards.paintSummaryKeys
    const cardGlass = COMPONENT_FAMILIES.cards.glassPrefixes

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

    assert.deepEqual(
      paintSummary(
        {
          "tm-card-image": "linear-gradient(180deg, #fff, #000)",
          "tm-card-opacity": "75%",
        },
        cardKeys,
        cardGlass
      ),
      { label: "Glass + Paint", active: true }
    )
  })

  it("summarizes shadows and ornaments accurately", () => {
    assert.deepEqual(shadowSummary({}, COMPONENT_FAMILIES.buttons.shadowKeys), {
      label: "Auto",
      active: false,
    })
    assert.deepEqual(
      shadowSummary(
        { "tm-card-shadow": "0px 2px 8px 0px rgb(0 0 0 / 20%)" },
        COMPONENT_FAMILIES.cards.shadowKeys
      ),
      { label: "1 layer", active: true }
    )
    assert.deepEqual(
      shadowSummary(
        { "tm-card-shadow": "inset 0 0 3px #f07" },
        COMPONENT_FAMILIES.cards.shadowKeys
      ),
      { label: "Custom", active: true }
    )
    assert.deepEqual(
      ornamentsSummary(
        { "tm-card-frame": "block", "tm-card-rule": "3px 0 0" },
        "card"
      ),
      { label: "2 active", active: true }
    )
  })

  it("familyOverrideMap tracks geometry, shadow, glass, and darkOwned overrides per mode", () => {
    const empty: Theme = { light: {}, dark: {} }
    assert.deepEqual(familyOverrideMap(empty, "light"), {
      buttons: false,
      inputs: false,
      cards: false,
      menus: false,
      segmented: false,
      switches: false,
    })

    const edits: Theme = {
      light: {
        "tm-button-radius-sm": "6px",
        "tm-select-blur": "8px",
        "tm-finish-opacity": "80%",
      },
      dark: {
        "tm-dialog-shadow": "0px 4px 12px 0px rgb(0 0 0 / 25%)",
      },
    }

    assert.deepEqual(familyOverrideMap(edits, "light"), {
      buttons: true,
      inputs: true,
      cards: false,
      menus: false,
      segmented: true,
      switches: false,
    })
    assert.deepEqual(familyOverrideMap(edits, "dark"), {
      buttons: true,
      inputs: false,
      cards: false,
      menus: true,
      segmented: false,
      switches: false,
    })

    const sourceDark = { "tm-button-radius-sm": "10px" }
    assert.equal(familyOverrideMap(edits, "dark", sourceDark).buttons, false)
    assert.equal(familyOverrideMap(edits, "light", sourceDark).buttons, true)
  })

  it('treats "initial" frame, rule, and art tokens as inherited or inactive in isFrameEnabled and ornamentsSummary', () => {
    assert.equal(
      isFrameEnabled(
        { "tm-card-frame": "initial", "tm-finish-frame": "block" },
        "card"
      ),
      true
    )
    assert.equal(
      isFrameEnabled(
        { "tm-dialog-frame": "initial", "tm-finish-frame": "block" },
        "dialog"
      ),
      true
    )
    assert.equal(
      isFrameEnabled(
        { "tm-card-frame": "none", "tm-finish-frame": "block" },
        "card"
      ),
      false
    )
    assert.deepEqual(
      ornamentsSummary(
        {
          "tm-card-frame": "initial",
          "tm-finish-frame": "block",
          "tm-card-rule": "initial",
          "tm-action-image": "initial",
        },
        "card"
      ),
      { label: "Frame", active: true }
    )
    assert.deepEqual(
      ornamentsSummary(
        {
          "tm-dialog-frame": "initial",
          "tm-finish-frame": "block",
          "tm-dialog-rule": "initial",
        },
        "dialog"
      ),
      { label: "Frame", active: true }
    )
    assert.deepEqual(
      ornamentsSummary(
        {
          "tm-card-frame": "initial",
          "tm-finish-frame": "none",
          "tm-card-rule": "initial",
          "tm-action-image": "initial",
        },
        "card"
      ),
      { label: "Off", active: false }
    )
  })

  it("treats zero border-width units as inactive while keeping multi-side non-zero edge rules active", () => {
    for (const zero of ["0", "0px", "0rem", "0em", "0 0 0 0", "0px 0rem"]) {
      assert.deepEqual(
        ornamentsSummary({ "tm-card-rule": zero }, "card"),
        { label: "Off", active: false },
        `expected "${zero}" card rule to be inactive`
      )
      assert.deepEqual(
        ornamentsSummary({ "tm-dialog-rule": zero }, "dialog"),
        { label: "Off", active: false },
        `expected "${zero}" dialog rule to be inactive`
      )
    }

    for (const active of ["3px 0 0", "0 0 0 3px", "0 0 3px", "0.125rem"]) {
      assert.deepEqual(
        ornamentsSummary({ "tm-card-rule": active }, "card"),
        { label: "Edge", active: true },
        `expected "${active}" card rule to be active`
      )
    }
  })
})
