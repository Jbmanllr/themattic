import { Suspense, useMemo, useState } from "react"
import {
  glassScope,
  paintTargetByKey,
  presetToken,
  requirePaintTarget,
  sizes,
  type ControlSize,
  type PaintTarget,
} from "@themattic/theme"
import { Segments } from "../../Segments"
import { suffix } from "../../editor"
import { COMPONENT_FAMILIES, requireGlassScope } from "../componentFamilies"
import { LocalGlassControls, StudioSection, TokenField } from "../StudioField"
import { paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { MaterialPaint, ShadowEditor } from "./shared"

const spec = COMPONENT_FAMILIES.buttons
const paintFamilies =
  spec.paint.kind === "families" ? spec.paint.families : undefined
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
  const { actual, base, mode, edit, write, reset, activeToken } = helpers
  const [buttonPaint, setButtonPaint] = useState<PaintTarget>(() =>
    requirePaintTarget(spec.paint.defaultTarget)
  )

  const shadows = useMemo(
    () => shadowSummary(actual, spec.shadowKeys),
    [actual]
  )
  const paint = useMemo(
    () => paintSummary(actual, spec.paintSummaryKeys, spec.glassPrefixes),
    [actual]
  )

  const btnUnit = suffix(buttonSize)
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

  const buttonBaseTarget = buttonPaint.state
    ? (paintTargetByKey.get(buttonPaint.parent ?? "") ?? buttonPaint)
    : buttonPaint
  const buttonLocalGlass = glassScope(buttonBaseTarget)

  return (
    <div className="inspector-sections">
      <StudioSection title="Size & Geometry" defaultOpen>
        <Segments
          label="Button size"
          items={sizes}
          value={buttonSize}
          onChange={(next) => {
            const match = sizes.find((s) => s === next)
            if (match) setButtonSize(match)
          }}
        />
        <TokenField
          helpers={helpers}
          label="Height"
          token={btnHeight}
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
          fallback={btnCornerFallback}
          kind="length"
          limit={32}
        />
        <TokenField
          helpers={helpers}
          label="Padding"
          token={btnPadding}
          fallback={btnPadFallback}
          kind="length"
          limit={40}
        />
        <TokenField
          helpers={helpers}
          label="Button font size"
          token="tm-button-size"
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

      <StudioSection
        title="Shadows"
        defaultOpen={false}
        optional
        badge={shadows.label}
        active={shadows.active}
      >
        <Suspense
          fallback={<small className="hint">Loading shadow editor…</small>}
        >
          <ShadowEditor
            key={themeName + "-btn-shadows"}
            tokens={actual}
            base={base}
            mode={mode}
            edit={edit}
            reset={reset}
            allowedTargets={spec.shadowKeys}
          />
        </Suspense>
      </StudioSection>

      <StudioSection
        title="Material & Glass"
        defaultOpen={false}
        optional
        badge={paint.label}
        active={paint.active}
      >
        <Suspense
          fallback={<small className="hint">Loading paint editor…</small>}
        >
          <MaterialPaint
            key={themeName + mode + "-btn-paint"}
            target={buttonPaint}
            choose={setButtonPaint}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, buttonPaint.key)}
            edit={edit}
            reset={reset(buttonPaint.key)}
            allowedFamilies={paintFamilies}
          />
        </Suspense>
        {buttonLocalGlass ? (
          <LocalGlassControls
            helpers={helpers}
            label={buttonBaseTarget.label}
            prefix={buttonLocalGlass.prefix}
            base={buttonLocalGlass.base}
            frostValue={buttonLocalGlass.frost}
          />
        ) : buttonPaint.family === "tm-secondary-image" ? (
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
        ) : null}
      </StudioSection>
    </div>
  )
}
