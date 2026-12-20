import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { paintTargetByKey, requirePaintTarget } from "@themattic/theme"
import {
  COMPONENT_FAMILIES,
  componentFamilyList,
  isComponentFamily,
  requireGlassScope,
} from "../../src/inspector/componentFamilies.ts"

describe("componentFamilies registry invariants", () => {
  it("resolves every family paint target in @themattic/theme, shares frame ornament tokens, and guards family ids", () => {
    for (const spec of componentFamilyList) {
      assert.equal(isComponentFamily(spec.id), true)
      assert.ok(spec.paintSummaryKeys.length > 0)
      assert.ok(
        paintTargetByKey.has(spec.paint.defaultTarget),
        `${spec.id}: unknown default paint target ${spec.paint.defaultTarget}`
      )
      for (const paintKey of spec.paintSummaryKeys) {
        assert.ok(
          paintTargetByKey.has(paintKey),
          `${spec.id}: unknown paint key ${paintKey}`
        )
      }
    }

    // Both Cards and Menus render FrameStyleControls, so shared frame style
    // tokens must flip override indicators on both families.
    for (const frameToken of [
      "tm-frame-shape",
      "tm-frame-style",
      "tm-frame-color",
      "tm-frame-image",
    ]) {
      assert.ok(COMPONENT_FAMILIES.cards.allTokens.includes(frameToken))
      assert.ok(COMPONENT_FAMILIES.menus.allTokens.includes(frameToken))
    }

    assert.equal(isComponentFamily("unknown"), false)
    assert.equal(isComponentFamily("constructor"), false)
    assert.equal(isComponentFamily(undefined), false)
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
})
