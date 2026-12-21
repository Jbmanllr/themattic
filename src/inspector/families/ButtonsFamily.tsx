import { useState } from "react"
import {
  glassScope,
  paintTargetByKey,
  requirePaintTarget,
  sizes,
  type ControlSize,
} from "@themattic/theme"
import { Segments } from "../../shell/Segments"
import { COMPONENT_FAMILIES, requireGlassScope } from "../componentFamilies"
import { LocalGlassControls } from "../GlassControls"
import { StudioSection, TokenField } from "../StudioField"
import type { InspectorHelpers } from "../types"
import { FamilyMaterialSections } from "./shared"

const spec = COMPONENT_FAMILIES.buttons
const secondaryGlass = requireGlassScope(
  requirePaintTarget("tm-button-secondary-image")
)
const outlineGlass = requireGlassScope(
  requirePaintTarget("tm-button-outline-image")
)

export function ButtonsFamily({
  helpers,
  themeName,
  buttonSize,
  setButtonSize,
}: {
  helpers: InspectorHelpers
  themeName: string
  buttonSize: ControlSize
  setButtonSize: (next: ControlSize) => void
}) {
  const { actual } = helpers
  const [activeToken, setActiveToken] = useState("")

  const btnUnit = buttonSize === "default" ? "" : "-" + buttonSize
  const btnHeight = "tm-button-height" + btnUnit
  const btnCorner = "tm-button-radius" + btnUnit
  const btnPadding = "tm-button-padding" + btnUnit
  const btnCornerFallback =
    actual["tm-button-radius"] ||
    actual["tm-action-radius" + btnUnit] ||
    actual["tm-control-radius"] ||
    "var(--tm-control-radius)"
  const btnPadFallback =
    actual["tm-button-padding"] ||
    actual["tm-action-padding" + btnUnit] ||
    actual["tm-action-padding"] ||
    "var(--tm-action-padding)"

  return (
    <>
      <StudioSection title="Size & Geometry" defaultOpen>
        <Segments
          label="Button size"
          items={sizes}
          value={buttonSize}
          onChange={setButtonSize}
        />
        <TokenField
          helpers={helpers}
          label="Height"
          token={btnHeight}
          onActivate={setActiveToken}
          fallback={
            actual["tm-control-height" + btnUnit] ??
            (btnUnit
              ? "var(--tm-control-height" + btnUnit + ")"
              : (actual["tm-button-base-height"] ??
                "var(--tm-control-base-height)"))
          }
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token={btnCorner}
          onActivate={setActiveToken}
          fallback={btnCornerFallback}
          kind="length"
          limit={32}
        />
        <TokenField
          helpers={helpers}
          label="Padding"
          token={btnPadding}
          onActivate={setActiveToken}
          fallback={btnPadFallback}
          kind="length"
          limit={40}
        />
        <TokenField
          helpers={helpers}
          label="Button font size"
          token="tm-button-size"
          onActivate={setActiveToken}
          fallback={actual["tm-action-size"]}
          kind="length"
          limit={24}
        />
        <small className="hint">
          {buttonSize === "default"
            ? "Each size has its own height. Other sizes inherit radius and padding unless overridden."
            : "Only " + buttonSize + " · ↗ follows the theme"}
        </small>
        <code className="hint">
          --
          {([btnCorner, btnPadding, "tm-button-size"].includes(activeToken) &&
            activeToken) ||
            btnHeight}
        </code>
      </StudioSection>

      <FamilyMaterialSections
        helpers={helpers}
        themeName={themeName}
        spec={spec}
        renderGlass={(buttonPaint) => {
          const buttonBaseTarget = buttonPaint.state
            ? (paintTargetByKey.get(buttonPaint.parent ?? "") ?? buttonPaint)
            : buttonPaint
          const buttonLocalGlass = glassScope(buttonBaseTarget)
          if (buttonLocalGlass) {
            return (
              <LocalGlassControls
                helpers={helpers}
                label={buttonBaseTarget.label}
                prefix={buttonLocalGlass.prefix}
                base={buttonLocalGlass.base}
                frostValue={buttonLocalGlass.frost}
              />
            )
          }
          if (buttonPaint.family === "tm-secondary-image") {
            return (
              <div className="studio-subgroup">
                <LocalGlassControls
                  helpers={helpers}
                  label="Secondary"
                  prefix={secondaryGlass.prefix}
                  base={secondaryGlass.base}
                  frostValue={secondaryGlass.frost}
                />
                <LocalGlassControls
                  helpers={helpers}
                  label="Outline"
                  prefix={outlineGlass.prefix}
                  base={outlineGlass.base}
                  frostValue={outlineGlass.frost}
                />
              </div>
            )
          }
          return null
        }}
      />
    </>
  )
}
