import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  paintTargetByKey,
  requirePaintTarget,
  type Theme,
} from "@themattic/theme"
import {
  COMPONENT_FAMILIES,
  COMPONENT_FAMILY_ORDER,
  SHADOW_TARGET_LABELS,
  SHARED_SHADOW_KEYS,
  SHARED_SHADOW_TARGETS,
  componentFamilyList,
  isComponentFamily,
  requireGlassScope,
} from "../../src/inspector/componentFamilies.ts"
import {
  componentFamilyTokens,
  familyOverrideMap,
  ornamentsSummary,
  paintSummary,
  shadowSummary,
} from "../../src/inspector/summary.ts"
import type { ComponentFamily } from "../../src/inspector/types.ts"

const EXPECTED_FAMILY_TOKENS: Record<ComponentFamily, readonly string[]> = {
  buttons: [
    "tm-button-height",
    "tm-button-height-xs",
    "tm-button-height-sm",
    "tm-button-height-lg",
    "tm-button-radius",
    "tm-button-radius-xs",
    "tm-button-radius-sm",
    "tm-button-radius-lg",
    "tm-button-padding",
    "tm-button-padding-xs",
    "tm-button-padding-sm",
    "tm-button-padding-lg",
    "tm-button-size",
    "tm-button-primary-shadow",
    "tm-button-secondary-shadow",
    "tm-button-outline-shadow",
    "tm-button-destructive-shadow",
    "tm-pressed-shadow",
    "tm-primary-image",
    "tm-button-primary-hover-image",
    "tm-button-primary-pressed-image",
    "tm-secondary-image",
    "tm-button-secondary-image",
    "tm-button-secondary-hover-image",
    "tm-button-secondary-pressed-image",
    "tm-button-outline-image",
    "tm-button-outline-hover-image",
    "tm-button-outline-pressed-image",
    "tm-button-secondary-filter",
    "tm-button-secondary-blur",
    "tm-button-secondary-opacity",
    "tm-button-outline-filter",
    "tm-button-outline-blur",
    "tm-button-outline-opacity",
  ],
  inputs: [
    "tm-input-height",
    "tm-input-radius",
    "tm-input-padding",
    "tm-input-gap",
    "tm-select-height",
    "tm-select-height-sm",
    "tm-select-radius",
    "tm-select-radius-sm",
    "tm-select-padding",
    "tm-select-padding-sm",
    "tm-select-padding-end",
    "tm-select-padding-end-sm",
    "tm-field-shadow",
    "tm-select-shadow",
    "tm-field-image",
    "tm-input-image",
    "tm-textarea-image",
    "tm-input-group-image",
    "tm-select-image",
    "tm-native-select-image",
    "tm-input-filter",
    "tm-input-blur",
    "tm-input-opacity",
    "tm-textarea-filter",
    "tm-textarea-blur",
    "tm-textarea-opacity",
    "tm-input-group-filter",
    "tm-input-group-blur",
    "tm-input-group-opacity",
    "tm-select-filter",
    "tm-select-blur",
    "tm-select-opacity",
    "tm-native-select-filter",
    "tm-native-select-blur",
    "tm-native-select-opacity",
  ],
  cards: [
    "tm-card-fill",
    "tm-card-radius",
    "tm-card-space",
    "tm-card-space-sm",
    "tm-card-width",
    "tm-card-border",
    "tm-card-shadow",
    "tm-card-image",
    "tm-card-filter",
    "tm-card-blur",
    "tm-card-opacity",
    "tm-finish-frame",
    "tm-card-frame",
    "tm-frame-shape",
    "tm-frame-radius",
    "tm-finish-cut",
    "tm-finish-inset",
    "tm-finish-width",
    "tm-frame-style",
    "tm-frame-color",
    "tm-frame-opacity",
    "tm-frame-image",
    "tm-card-rule",
    "tm-finish-color",
    "tm-title-rule-height",
    "tm-title-rule-image",
    "tm-action-image",
    "tm-action-height",
    "tm-action-mask-image",
  ],
  menus: [
    "tm-menu-radius",
    "tm-dialog-radius",
    "tm-menu-shadow",
    "tm-dialog-shadow",
    "tm-menu-image",
    "tm-dialog-image",
    "tm-menu-filter",
    "tm-menu-blur",
    "tm-menu-opacity",
    "tm-dialog-filter",
    "tm-dialog-blur",
    "tm-dialog-opacity",
    "tm-dialog-frame",
    "tm-dialog-rule",
    "tm-finish-color",
  ],
  segmented: [
    "tm-segment-fill",
    "tm-segment-padding",
    "tm-segment-gap",
    "tm-segment-cut",
    "tm-glint-color",
    "tm-segment-active-fill",
    "tm-segment-active-foreground",
    "tm-segment-button-active-fill",
    "tm-segment-button-active-foreground",
    "tm-segment-toggle-active-fill",
    "tm-segment-toggle-active-foreground",
    "tm-segment-tab-active-fill",
    "tm-segment-tab-active-foreground",
    "tm-segment-shadow",
    "tm-segment-rest-shadow",
    "tm-tab-shadow",
    "tm-selected-image",
    "tm-selected-button-image",
    "tm-selected-toggle-image",
    "tm-selected-tab-image",
    "tm-finish-filter",
    "tm-finish-blur",
    "tm-finish-opacity",
  ],
  switches: [
    "tm-switch-on-fill",
    "tm-switch-off-fill",
    "tm-thumb-fill",
    "tm-switch-shadow",
    "tm-thumb-shadow",
    "tm-slider-shadow",
    "tm-switch-image",
    "tm-thumb-image",
    "tm-switch-thumb-image",
    "tm-slider-thumb-image",
    "tm-range-image",
    "tm-progress-image",
    "tm-slider-range-image",
  ],
}

describe("componentFamilies registry & summary parity", () => {
  it("exposes all 6 families in canonical order with valid paint and shadow keys", () => {
    assert.deepEqual(COMPONENT_FAMILY_ORDER, [
      "buttons",
      "inputs",
      "cards",
      "menus",
      "segmented",
      "switches",
    ])
    assert.equal(componentFamilyList.length, 6)

    for (const familyId of COMPONENT_FAMILY_ORDER) {
      assert.equal(isComponentFamily(familyId), true)
      const spec = COMPONENT_FAMILIES[familyId]
      assert.equal(spec.id, familyId)
      assert.ok(spec.label.length > 0)
      assert.ok(spec.geometryTokens.length > 0)
      assert.ok(spec.shadowKeys.length > 0)
      assert.ok(spec.paintSummaryKeys.length > 0)
      assert.ok(
        paintTargetByKey.has(spec.paint.defaultTarget),
        `${familyId}: unknown default paint target ${spec.paint.defaultTarget}`
      )
      for (const paintKey of spec.paintSummaryKeys) {
        assert.ok(
          paintTargetByKey.has(paintKey),
          `${familyId}: unknown paint key ${paintKey}`
        )
      }
      for (const shadowKey of spec.shadowKeys) {
        assert.ok(
          Object.hasOwn(SHADOW_TARGET_LABELS, shadowKey),
          `${familyId}: missing shadow label for ${shadowKey}`
        )
      }
    }

    assert.equal(isComponentFamily("unknown"), false)
    assert.equal(isComponentFamily(undefined), false)
  })

  it("matches exact expected token lists and stays in 1:1 parity with summary.ts", () => {
    for (const familyId of COMPONENT_FAMILY_ORDER) {
      assert.deepEqual(
        COMPONENT_FAMILIES[familyId].allTokens,
        EXPECTED_FAMILY_TOKENS[familyId],
        `${familyId} allTokens mismatch`
      )
      assert.deepEqual(
        componentFamilyTokens[familyId],
        COMPONENT_FAMILIES[familyId].allTokens,
        `${familyId} summary.ts componentFamilyTokens parity mismatch`
      )
    }
  })

  it("unifies all 18 shadow target labels across shared and component families", () => {
    assert.deepEqual(SHARED_SHADOW_KEYS, [
      "tm-surface-shadow",
      "tm-control-shadow",
    ])
    assert.equal(Object.keys(SHARED_SHADOW_TARGETS).length, 2)
    assert.equal(Object.keys(SHADOW_TARGET_LABELS).length, 18)
    assert.equal(SHADOW_TARGET_LABELS["tm-card-shadow"], "Card")
    assert.equal(SHADOW_TARGET_LABELS["tm-surface-shadow"], "Shared panels")
    assert.equal(SHADOW_TARGET_LABELS["tm-control-shadow"], "Shared controls")
    assert.equal(
      SHADOW_TARGET_LABELS["tm-button-primary-shadow"],
      "Primary button"
    )
  })

  it("requireGlassScope succeeds on glass targets and throws fail-closed on non-glass targets", () => {
    const cardGlass = requireGlassScope(requirePaintTarget("tm-card-image"))
    assert.equal(cardGlass.prefix, "tm-card-")
    assert.equal(cardGlass.base, "tm-surface-")

    const secondaryGlass = requireGlassScope(
      requirePaintTarget("tm-button-secondary-image")
    )
    assert.equal(secondaryGlass.prefix, "tm-button-secondary-")
    assert.equal(secondaryGlass.base, "tm-control-")

    assert.throws(
      () => requireGlassScope(requirePaintTarget("tm-primary-image")),
      /does not define a glass scope/
    )
  })

  it("familyOverrideMap flips dots accurately from geometry, shadow, paint, glass, and ornament edits", () => {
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
  })

  it("computes shadow, paint, and ornaments summaries using family descriptors", () => {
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
      paintSummary(
        {
          "tm-card-image": "linear-gradient(180deg, #fff, #000)",
          "tm-card-opacity": "75%",
        },
        COMPONENT_FAMILIES.cards.paintSummaryKeys,
        COMPONENT_FAMILIES.cards.glassPrefixes
      ),
      { label: "Glass + Paint", active: true }
    )
    assert.deepEqual(
      ornamentsSummary(
        { "tm-card-frame": "block", "tm-card-rule": "3px 0 0" },
        "card"
      ),
      { label: "2 active", active: true }
    )
  })
})
