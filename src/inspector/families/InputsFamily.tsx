import { Suspense, useMemo, useState } from "react"
import {
  glassScope,
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import { Segments } from "../../Segments"
import { suffix } from "../../editor"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { LocalGlassControls, StudioSection, TokenField } from "../StudioField"
import { paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { MaterialPaint, ShadowEditor } from "./shared"

const spec = COMPONENT_FAMILIES.inputs
const paintFamilies =
  spec.paint.kind === "families" ? spec.paint.families : undefined

export function InputsFamily({
  helpers,
  themeName,
  inputKind,
  setInputKind,
  selectSize,
  setSelectSize,
}: {
  helpers: InspectorHelpers
  themeName: string
  inputKind: "Input" | "Select"
  setInputKind: (next: "Input" | "Select") => void
  selectSize: "sm" | "default"
  setSelectSize: (next: "sm" | "default") => void
}) {
  const { actual, base, mode, edit, write, reset, activeToken } = helpers
  const [inputPaint, setInputPaint] = useState<PaintTarget>(() =>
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

  const fieldPart = inputKind === "Select" ? "select" : "input"
  const fieldUnit = inputKind === "Select" ? suffix(selectSize) : ""
  const fieldHeight = "tm-" + fieldPart + "-height" + fieldUnit
  const fieldCorner = "tm-" + fieldPart + "-radius" + fieldUnit
  const fieldPadding = "tm-" + fieldPart + "-padding" + fieldUnit
  const selectEndPadding = "tm-select-padding-end" + fieldUnit
  const fieldCornerFallback =
    inputKind === "Select"
      ? (selectSize === "sm"
          ? actual["tm-select-radius"] || actual["tm-select-base-radius-sm"]
          : "") ||
        actual["tm-select-base-radius"] ||
        actual["tm-control-radius"] ||
        "var(--tm-control-radius)"
      : actual["tm-control-radius"] || "var(--tm-control-radius)"
  const fieldPadFallback =
    inputKind === "Select"
      ? (selectSize === "sm"
          ? actual["tm-select-padding"] || actual["tm-select-base-padding-sm"]
          : "") ||
        actual["tm-select-base-padding"] ||
        actual["tm-field-padding"] ||
        "var(--tm-field-padding)"
      : actual["tm-field-padding"] || "var(--tm-field-padding)"
  const selectEndPadFallback =
    (selectSize === "sm"
      ? actual["tm-select-padding-end"] ||
        actual["tm-select-base-padding-end-sm"]
      : "") ||
    actual["tm-select-base-padding-end"] ||
    "calc(var(--tm-padding-x,var(--tm-spacing-x,var(--spacing))) * 2)"

  const inputLocalGlass = glassScope(inputPaint)

  return (
    <div className="inspector-sections">
      <StudioSection title="Size & Geometry" defaultOpen>
        <Segments
          label="Field component"
          items={["Input", "Select"]}
          value={inputKind}
          onChange={(next) => {
            if (next === "Input" || next === "Select") {
              setInputKind(next)
              setSelectSize("default")
            }
          }}
        />
        {inputKind === "Select" && (
          <Segments
            label="Select size"
            items={["sm", "default"]}
            value={selectSize}
            onChange={(next) => {
              if (next === "sm" || next === "default") setSelectSize(next)
            }}
          />
        )}
        <TokenField
          helpers={helpers}
          label="Height"
          token={fieldHeight}
          fallback={
            actual["tm-control-height" + fieldUnit] ??
            (fieldUnit
              ? "var(--tm-control-height" + fieldUnit + ")"
              : (actual["tm-" + fieldPart + "-base-height"] ??
                "var(--tm-control-base-height)"))
          }
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token={fieldCorner}
          fallback={fieldCornerFallback}
          kind="length"
          limit={32}
        />
        <TokenField
          helpers={helpers}
          label={inputKind === "Select" ? "Left padding" : "Padding"}
          token={fieldPadding}
          fallback={fieldPadFallback}
          kind="length"
          limit={40}
        />
        {inputKind === "Select" ? (
          <TokenField
            helpers={helpers}
            label="Right padding"
            token={selectEndPadding}
            fallback={selectEndPadFallback}
            kind="length"
            limit={40}
          />
        ) : (
          <TokenField
            helpers={helpers}
            label="Addon gap"
            token="tm-input-gap"
            fallback="calc(var(--tm-gap-x,var(--tm-spacing-x,var(--spacing))) * 1.5)"
            kind="length"
            limit={24}
          />
        )}
        <small className="hint">
          {inputKind === "Input"
            ? "Also used by textareas and input groups. ↗ follows shared controls."
            : selectSize === "default"
              ? "Each size has its own height. Small selects inherit radius and padding unless overridden."
              : "Only sm · ↗ follows the theme"}
        </small>
        <code className="hint">
          --
          {([
            fieldCorner,
            fieldPadding,
            inputKind === "Select" ? selectEndPadding : "tm-input-gap",
          ].includes(activeToken) &&
            activeToken) ||
            fieldHeight}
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
            key={themeName + "-input-shadows"}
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
            key={themeName + mode + "-input-paint"}
            target={inputPaint}
            choose={setInputPaint}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, inputPaint.key)}
            edit={edit}
            reset={reset(inputPaint.key)}
            allowedFamilies={paintFamilies}
          />
        </Suspense>
        {inputLocalGlass ? (
          <LocalGlassControls
            helpers={helpers}
            label={inputPaint.label}
            prefix={inputLocalGlass.prefix}
            base={inputLocalGlass.base}
            frostValue={inputLocalGlass.frost}
          />
        ) : (
          <small className="hint">
            Select Input, Textarea, Input group, or Select above to adjust local
            glass, or edit Control glass in Foundations.
          </small>
        )}
      </StudioSection>
    </div>
  )
}
