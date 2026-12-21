import { useState } from "react"
import { glassScope } from "@themattic/theme"
import { Segments } from "../../shell/Segments"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { LocalGlassControls } from "../GlassControls"
import { StudioSection, TokenField } from "../StudioField"
import type { InspectorHelpers } from "../types"
import { FamilyMaterialSections } from "./shared"

const spec = COMPONENT_FAMILIES.inputs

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
  const { actual } = helpers
  const [activeToken, setActiveToken] = useState("")

  const fieldPart = inputKind === "Select" ? "select" : "input"
  const fieldUnit =
    inputKind === "Select" && selectSize !== "default" ? "-" + selectSize : ""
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

  return (
    <>
      <StudioSection title="Size & Geometry" defaultOpen>
        <Segments
          label="Field component"
          items={["Input", "Select"] as const}
          value={inputKind}
          onChange={(next) => {
            setInputKind(next)
            setSelectSize("default")
          }}
        />
        {inputKind === "Select" && (
          <Segments
            label="Select size"
            items={["sm", "default"] as const}
            value={selectSize}
            onChange={setSelectSize}
          />
        )}
        <TokenField
          helpers={helpers}
          label="Height"
          token={fieldHeight}
          onActivate={setActiveToken}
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
          onActivate={setActiveToken}
          fallback={fieldCornerFallback}
          kind="length"
          limit={32}
        />
        <TokenField
          helpers={helpers}
          label={inputKind === "Select" ? "Left padding" : "Padding"}
          token={fieldPadding}
          onActivate={setActiveToken}
          fallback={fieldPadFallback}
          kind="length"
          limit={40}
        />
        {inputKind === "Select" ? (
          <TokenField
            helpers={helpers}
            label="Right padding"
            token={selectEndPadding}
            onActivate={setActiveToken}
            fallback={selectEndPadFallback}
            kind="length"
            limit={40}
          />
        ) : (
          <TokenField
            helpers={helpers}
            label="Addon gap"
            token="tm-input-gap"
            onActivate={setActiveToken}
            fallback="calc(var(--tm-gap-x,var(--tm-spacing-x,var(--spacing))) * 1.5)"
            kind="length"
            limit={24}
            step={0.25}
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

      <FamilyMaterialSections
        helpers={helpers}
        themeName={themeName}
        spec={spec}
        renderGlass={(inputPaint) => {
          const inputLocalGlass = glassScope(inputPaint)
          return inputLocalGlass ? (
            <LocalGlassControls
              helpers={helpers}
              label={inputPaint.label}
              prefix={inputLocalGlass.prefix}
              base={inputLocalGlass.base}
              frostValue={inputLocalGlass.frost}
            />
          ) : (
            <small className="hint">
              Select Input, Textarea, Input group, or Select above to adjust
              local glass, or edit Control glass in Foundations.
            </small>
          )
        }}
      />
    </>
  )
}
