import { lazy, Suspense, useMemo, useState } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { paintTargetByKey } from "../paintResolve"
import { Picker } from "../Picker"
import { Segments } from "../StudioControls"

const MaterialPaint = lazy(() =>
  import("../MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)
const ShadowEditor = lazy(() =>
  import("../ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)
import { arc, glassScope, type PaintTarget } from "@themattic/theme"
import { suffix } from "../editor"
import {
  ChoiceField,
  LocalGlassControls,
  SharedGlassControls,
  StudioSection,
  TokenField,
} from "./StudioField"
import {
  familyOverrideMap,
  glassPrefixesForTargets,
  ornamentsSummary,
  paintSummary,
  shadowSummary,
} from "./summary"
import type { ComponentFamily, InspectorHelpers } from "./types"

const familyList: { id: ComponentFamily; label: string }[] = [
  { id: "buttons", label: "Buttons" },
  { id: "inputs", label: "Inputs & Selects" },
  { id: "cards", label: "Cards" },
  { id: "menus", label: "Menus & Dialogs" },
  { id: "segmented", label: "Segmented" },
  { id: "switches", label: "Switches & Sliders" },
]

const buttonShadowKeys = [
  "tm-button-primary-shadow",
  "tm-button-secondary-shadow",
  "tm-button-outline-shadow",
  "tm-button-destructive-shadow",
  "tm-pressed-shadow",
] as const

const buttonPaintFamilies = ["tm-primary-image", "tm-secondary-image"] as const
const buttonPaintSummaryKeys = [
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
] as const

const inputShadowKeys = ["tm-field-shadow", "tm-select-shadow"] as const
const inputPaintFamilies = ["tm-field-image"] as const
const inputPaintSummaryKeys = [
  "tm-field-image",
  "tm-input-image",
  "tm-textarea-image",
  "tm-input-group-image",
  "tm-select-image",
  "tm-native-select-image",
] as const

const cardShadowKeys = ["tm-card-shadow"] as const
const cardPaintKeys = ["tm-card-image"] as const

const menuShadowKeys = ["tm-menu-shadow", "tm-dialog-shadow"] as const
const menuPaintKeys = ["tm-menu-image", "tm-dialog-image"] as const

const segmentedShadowKeys = [
  "tm-segment-shadow",
  "tm-segment-rest-shadow",
  "tm-tab-shadow",
] as const
const segmentedPaintFamilies = ["tm-selected-image"] as const
const segmentedPaintSummaryKeys = [
  "tm-selected-image",
  "tm-selected-button-image",
  "tm-selected-toggle-image",
  "tm-selected-tab-image",
] as const

const switchShadowKeys = [
  "tm-switch-shadow",
  "tm-thumb-shadow",
  "tm-slider-shadow",
] as const
const switchPaintFamilies = [
  "tm-switch-image",
  "tm-thumb-image",
  "tm-range-image",
] as const
const switchPaintSummaryKeys = [
  "tm-switch-image",
  "tm-thumb-image",
  "tm-switch-thumb-image",
  "tm-slider-thumb-image",
  "tm-range-image",
  "tm-progress-image",
  "tm-slider-range-image",
] as const

function InlinePaintDisclosure({
  helpers,
  themeName,
  targetKey,
  title,
  labelOverride,
}: {
  helpers: InspectorHelpers
  themeName: string
  targetKey: string
  title: string
  labelOverride?: string
}) {
  const target = paintTargetByKey.get(targetKey)
  if (!target) return null
  const { actual, base, mode, edit, write, reset } = helpers
  const active = Boolean(actual[targetKey] && actual[targetKey] !== "none")
  const preset =
    (mode === "dark" ? base.dark[targetKey] : undefined) ??
    base.light[targetKey]
  return (
    <Collapsible defaultOpen={false} className="sub-disclosure">
      <CollapsibleTrigger
        render={<Button variant="ghost" size="sm" className="sub-trigger" />}
      >
        <ChevronRight data-icon="inline-start" />
        <span>{title}</span>
        <span
          className={active ? "fold-badge fold-badge-active" : "fold-badge"}
        >
          {active ? "Active" : "Off"}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="sub-fields">
          <Suspense
            fallback={<small className="hint">Loading paint editor…</small>}
          >
            <MaterialPaint
              key={themeName + mode + targetKey}
              target={target}
              choose={() => {}}
              mode={mode}
              write={write}
              tokens={actual}
              preset={preset}
              edit={edit}
              reset={reset(targetKey)}
              allowedTargets={[targetKey]}
              labelOverrides={
                labelOverride ? { [targetKey]: labelOverride } : undefined
              }
            />
          </Suspense>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function ComponentsTab({
  helpers,
  themeName,
  family,
  setFamily,
  buttonSize,
  setButtonSize,
  inputKind,
  setInputKind,
  selectSize,
  setSelectSize,
  cardsShadowOpen,
  setCardsShadowOpen,
}: {
  helpers: InspectorHelpers
  themeName: string
  family: ComponentFamily
  setFamily: (next: ComponentFamily) => void
  buttonSize: "xs" | "sm" | "default" | "lg"
  setButtonSize: (next: "xs" | "sm" | "default" | "lg") => void
  inputKind: "Input" | "Select"
  setInputKind: (next: "Input" | "Select") => void
  selectSize: "sm" | "default"
  setSelectSize: (next: "sm" | "default") => void
  cardsShadowOpen: boolean
  setCardsShadowOpen: (open: boolean) => void
}) {
  const { actual, base, edits, mode, edit, write, reset, activeToken } = helpers

  const [buttonPaint, setButtonPaint] = useState<PaintTarget>(() =>
    paintTargetByKey.get("tm-primary-image")!
  )
  const [inputPaint, setInputPaint] = useState<PaintTarget>(() =>
    paintTargetByKey.get("tm-field-image")!
  )
  const [menuPaint, setMenuPaint] = useState<PaintTarget>(() =>
    paintTargetByKey.get("tm-menu-image")!
  )
  const [segmentedPaint, setSegmentedPaint] = useState<PaintTarget>(() =>
    paintTargetByKey.get("tm-selected-image")!
  )
  const [switchPaint, setSwitchPaint] = useState<PaintTarget>(() =>
    paintTargetByKey.get("tm-switch-image")!
  )
  const [segmentScope, setSegmentScope] = useState("")

  const overrideDots = useMemo(
    () => familyOverrideMap(edits, mode),
    [edits, mode]
  )

  // Summaries for each family's optional subsections (memoized cleanly)
  const summaries = useMemo(() => {
    return {
      buttonShadows: shadowSummary(actual, buttonShadowKeys),
      buttonPaint: paintSummary(
        actual,
        buttonPaintSummaryKeys,
        glassPrefixesForTargets([
          "tm-button-secondary-image",
          "tm-button-outline-image",
        ])
      ),
      inputShadows: shadowSummary(actual, inputShadowKeys),
      inputPaint: paintSummary(
        actual,
        inputPaintSummaryKeys,
        glassPrefixesForTargets(inputPaintSummaryKeys)
      ),
      cardShadows: shadowSummary(actual, cardShadowKeys),
      cardPaint: paintSummary(actual, cardPaintKeys, ["tm-card-"]),
      cardOrnaments: ornamentsSummary(actual, "card"),
      menuShadows: shadowSummary(actual, menuShadowKeys),
      menuPaint: paintSummary(actual, menuPaintKeys, [
        "tm-menu-",
        "tm-dialog-",
      ]),
      dialogOrnaments: ornamentsSummary(actual, "dialog"),
      segmentedShadows: shadowSummary(actual, segmentedShadowKeys),
      segmentedPaint: paintSummary(actual, segmentedPaintSummaryKeys, [
        "tm-finish-",
      ]),
      switchShadows: shadowSummary(actual, switchShadowKeys),
      switchPaint: paintSummary(actual, switchPaintSummaryKeys),
    }
  }, [actual])

  const presetOf = (key: string) =>
    (mode === "dark" ? base.dark[key] : undefined) ?? base.light[key]

  // Button geometry tokens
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

  // Input / Select geometry tokens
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

  // Button glass resolution (supports Rest / Hover / Pressed states neatly)
  const buttonBaseTarget = buttonPaint.state
    ? (paintTargetByKey.get(buttonPaint.parent ?? "") ?? buttonPaint)
    : buttonPaint
  const buttonLocalGlass = glassScope(buttonBaseTarget)
  const secondaryGlass = glassScope(
    paintTargetByKey.get("tm-button-secondary-image")!
  )
  const outlineGlass = glassScope(
    paintTargetByKey.get("tm-button-outline-image")!
  )

  // Input glass resolution
  const inputLocalGlass = glassScope(inputPaint)

  // Card glass & frames
  const cardTarget = paintTargetByKey.get("tm-card-image")!
  const cardGlass = glassScope(cardTarget)!
  const defaultFrameShape = actual["tm-finish-cut"] ? "cut" : "auto"
  const frameShape = actual["tm-frame-shape"] ?? defaultFrameShape
  const cardFrameEnabled =
    (actual["tm-card-frame"] ?? actual["tm-finish-frame"]) === "block" ||
    (actual["tm-dialog-frame"] ?? actual["tm-finish-frame"]) === "block"
  const dialogFrameEnabled =
    (actual["tm-dialog-frame"] ?? actual["tm-finish-frame"]) === "block"
  const gradientFrame =
    Boolean(actual["tm-frame-image"]) && actual["tm-frame-image"] !== "none"

  // Menu / Dialog glass
  const menuLocalGlass = glassScope(menuPaint)

  return (
    <div className="components-tab">
      <div className="component-picker-bar">
        <ToggleGroup
          aria-label="Component family"
          className="component-grid"
          size="sm"
          value={[family]}
          onValueChange={([next]) => {
            if (
              next === "buttons" ||
              next === "inputs" ||
              next === "cards" ||
              next === "menus" ||
              next === "segmented" ||
              next === "switches"
            ) {
              setFamily(next)
            }
          }}
        >
          {familyList.map((item) => (
            <ToggleGroupItem
              key={item.id}
              value={item.id}
              className="component-pill"
            >
              <span>{item.label}</span>
              {overrideDots[item.id] && (
                <i className="override-dot" aria-label="Modified" />
              )}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {family === "buttons" && (
        <div className="inspector-sections" key="buttons">
          <StudioSection title="Size & Geometry" defaultOpen>
            <Segments
              label="Button size"
              items={["xs", "sm", "default", "lg"]}
              value={buttonSize}
              onChange={(next) => {
                if (
                  next === "xs" ||
                  next === "sm" ||
                  next === "default" ||
                  next === "lg"
                ) {
                  setButtonSize(next)
                }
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
              {([btnCorner, btnPadding, "tm-button-size"].includes(
                activeToken
              ) &&
                activeToken) ||
                btnHeight}
            </code>
          </StudioSection>

          <StudioSection
            title="Shadows"
            defaultOpen={false}
            optional
            badge={summaries.buttonShadows.label}
            active={summaries.buttonShadows.active}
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
                allowedTargets={buttonShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Material & Glass"
            defaultOpen={false}
            optional
            badge={summaries.buttonPaint.label}
            active={summaries.buttonPaint.active}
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
                preset={presetOf(buttonPaint.key)}
                edit={edit}
                reset={reset(buttonPaint.key)}
                allowedFamilies={buttonPaintFamilies}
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
            ) : buttonPaint.family === "tm-secondary-image" &&
              secondaryGlass &&
              outlineGlass ? (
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
      )}

      {family === "inputs" && (
        <div className="inspector-sections" key="inputs">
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
            badge={summaries.inputShadows.label}
            active={summaries.inputShadows.active}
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
                allowedTargets={inputShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Material & Glass"
            defaultOpen={false}
            optional
            badge={summaries.inputPaint.label}
            active={summaries.inputPaint.active}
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
                preset={presetOf(inputPaint.key)}
                edit={edit}
                reset={reset(inputPaint.key)}
                allowedFamilies={inputPaintFamilies}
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
                Select Input, Textarea, Input group, or Select above to adjust
                local glass, or edit Control glass in Foundations.
              </small>
            )}
          </StudioSection>
        </div>
      )}

      {family === "cards" && (
        <div className="inspector-sections" key="cards">
          <StudioSection title="Layout & Border" defaultOpen>
            <TokenField
              helpers={helpers}
              label="Card fill"
              token="tm-card-fill"
              fallback={actual.card}
              kind="color"
            />
            <TokenField
              helpers={helpers}
              label="Radius"
              token="tm-card-radius"
              kind="length"
              limit={40}
            />
            <TokenField
              helpers={helpers}
              label="Spacing"
              token="tm-card-space"
              fallback="calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps,4))"
              kind="length"
              limit={40}
            />
            <TokenField
              helpers={helpers}
              label="Small card"
              token="tm-card-space-sm"
              fallback="calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps-sm,3))"
              kind="length"
              limit={40}
            />
            <TokenField
              helpers={helpers}
              label="Border width"
              token="tm-card-width"
              fallback="1px"
              kind="length"
              limit={5}
            />
            <TokenField
              helpers={helpers}
              label="Border color"
              token="tm-card-border"
              fallback={actual.border}
              kind="color"
            />
          </StudioSection>

          <StudioSection
            title="Shadow"
            open={cardsShadowOpen}
            onOpenChange={setCardsShadowOpen}
            optional
            badge={summaries.cardShadows.label}
            active={summaries.cardShadows.active}
          >
            <Suspense
              fallback={<small className="hint">Loading shadow editor…</small>}
            >
              <ShadowEditor
                key={themeName + "-card-shadow"}
                tokens={actual}
                base={base}
                mode={mode}
                edit={edit}
                reset={reset}
                allowedTargets={cardShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Material & Glass"
            defaultOpen={false}
            optional
            badge={summaries.cardPaint.label}
            active={summaries.cardPaint.active}
          >
            <Suspense
              fallback={<small className="hint">Loading paint editor…</small>}
            >
              <MaterialPaint
                key={themeName + mode + "-card-paint"}
                target={cardTarget}
                choose={() => {}}
                mode={mode}
                write={write}
                tokens={actual}
                preset={presetOf(cardTarget.key)}
                edit={edit}
                reset={reset(cardTarget.key)}
                allowedTargets={cardPaintKeys}
              />
            </Suspense>
            <LocalGlassControls
              helpers={helpers}
              label="Card"
              prefix={cardGlass.prefix}
              base={cardGlass.base}
              frostValue={cardGlass.frost}
            />
          </StudioSection>

          <StudioSection
            title="Frames & Ornaments"
            defaultOpen={false}
            optional
            badge={summaries.cardOrnaments.label}
            active={summaries.cardOrnaments.active}
          >
            <ChoiceField
              helpers={helpers}
              label="Inset frame"
              token="tm-finish-frame"
              options={{ Off: "none", On: "block" }}
            />
            <ChoiceField
              helpers={helpers}
              label="Card frame"
              token="tm-card-frame"
              options={{ Inherit: "initial", On: "block", Off: "none" }}
              fallback="initial"
            />
            {cardFrameEnabled && (
              <FrameStyleControls
                helpers={helpers}
                themeName={themeName}
                frameShape={frameShape}
                defaultFrameShape={defaultFrameShape}
                gradientFrame={gradientFrame}
              />
            )}

            <div className="studio-subgroup">
              <ChoiceField
                helpers={helpers}
                label="Card edge"
                token="tm-card-rule"
                options={{
                  Off: "0px",
                  Top: "3px 0 0",
                  Left: "0 0 0 3px",
                  Bottom: "0 0 3px",
                }}
                fallback="0px"
              />
              <TokenField
                helpers={helpers}
                label="Line color"
                token="tm-finish-color"
                fallback="var(--primary)"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Title rule"
                token="tm-title-rule-height"
                fallback="0px"
                kind="length"
                limit={24}
              />
              <InlinePaintDisclosure
                helpers={helpers}
                themeName={themeName}
                targetKey="tm-title-rule-image"
                title="Title gradient"
              />
            </div>

            <div className="studio-subgroup">
              <b className="subgroup-title">Header art &amp; mask</b>
              <ChoiceField
                helpers={helpers}
                label="Header art"
                token="tm-action-image"
                options={{ Off: "none", Arc: arc }}
              />
              <InlinePaintDisclosure
                helpers={helpers}
                themeName={themeName}
                targetKey="tm-action-image"
                title="Header art layers"
                labelOverride="Header art"
              />
              {actual["tm-action-image"] &&
                actual["tm-action-image"] !== "none" && (
                  <>
                    <TokenField
                      helpers={helpers}
                      label="Art height"
                      token="tm-action-height"
                      fallback="100%"
                      kind="length"
                      limit={240}
                    />
                    <InlinePaintDisclosure
                      helpers={helpers}
                      themeName={themeName}
                      targetKey="tm-action-mask-image"
                      title="Header mask"
                      labelOverride="Header mask"
                    />
                  </>
                )}
            </div>
          </StudioSection>
        </div>
      )}

      {family === "menus" && (
        <div className="inspector-sections" key="menus">
          <StudioSection title="Geometry" defaultOpen>
            <TokenField
              helpers={helpers}
              label="Menu radius"
              token="tm-menu-radius"
              fallback={actual.radius || "var(--radius)"}
              kind="length"
              limit={36}
            />
            <TokenField
              helpers={helpers}
              label="Dialog radius"
              token="tm-dialog-radius"
              fallback="var(--radius-xl)"
              kind="length"
              limit={36}
            />
          </StudioSection>

          <StudioSection
            title="Shadows"
            defaultOpen={false}
            optional
            badge={summaries.menuShadows.label}
            active={summaries.menuShadows.active}
          >
            <Suspense
              fallback={<small className="hint">Loading shadow editor…</small>}
            >
              <ShadowEditor
                key={themeName + "-menu-shadows"}
                tokens={actual}
                base={base}
                mode={mode}
                edit={edit}
                reset={reset}
                allowedTargets={menuShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Material & Glass"
            defaultOpen={false}
            optional
            badge={summaries.menuPaint.label}
            active={summaries.menuPaint.active}
          >
            <Suspense
              fallback={<small className="hint">Loading paint editor…</small>}
            >
              <MaterialPaint
                key={themeName + mode + "-menu-paint"}
                target={menuPaint}
                choose={setMenuPaint}
                mode={mode}
                write={write}
                tokens={actual}
                preset={presetOf(menuPaint.key)}
                edit={edit}
                reset={reset(menuPaint.key)}
                allowedTargets={menuPaintKeys}
              />
            </Suspense>
            {menuLocalGlass && (
              <LocalGlassControls
                helpers={helpers}
                label={menuPaint.label}
                prefix={menuLocalGlass.prefix}
                base={menuLocalGlass.base}
                frostValue={menuLocalGlass.frost}
              />
            )}
          </StudioSection>

          <StudioSection
            title="Dialog Ornaments"
            defaultOpen={false}
            optional
            badge={summaries.dialogOrnaments.label}
            active={summaries.dialogOrnaments.active}
          >
            <ChoiceField
              helpers={helpers}
              label="Dialog frame"
              token="tm-dialog-frame"
              options={{ Inherit: "initial", On: "block", Off: "none" }}
              fallback="initial"
            />
            {dialogFrameEnabled && (
              <FrameStyleControls
                helpers={helpers}
                themeName={themeName}
                frameShape={frameShape}
                defaultFrameShape={defaultFrameShape}
                gradientFrame={gradientFrame}
              />
            )}
            <ChoiceField
              helpers={helpers}
              label="Dialog edge"
              token="tm-dialog-rule"
              options={{
                Off: "0px",
                Top: "4px 0 0",
                Left: "0 0 0 4px",
                Bottom: "0 0 4px",
              }}
              fallback="0px"
            />
            <TokenField
              helpers={helpers}
              label="Line color"
              token="tm-finish-color"
              fallback="var(--primary)"
              kind="color"
            />
          </StudioSection>
        </div>
      )}

      {family === "segmented" && (
        <div className="inspector-sections" key="segmented">
          <StudioSection title="Container & Selection" defaultOpen>
            <TokenField
              helpers={helpers}
              label="Group tint"
              token="tm-segment-fill"
              fallback="transparent"
              kind="color"
            />
            <TokenField
              helpers={helpers}
              label="Group inset"
              token="tm-segment-padding"
              fallback="0px"
              kind="length"
              limit={12}
            />
            <TokenField
              helpers={helpers}
              label="Button gap"
              token="tm-segment-gap"
              fallback="0px"
              kind="length"
              limit={12}
            />
            <TokenField
              helpers={helpers}
              label="Key cut"
              token="tm-segment-cut"
              fallback="0px"
              kind="length"
              limit={10}
            />
            <TokenField
              helpers={helpers}
              label="Highlight"
              token="tm-glint-color"
              fallback="var(--chart-2)"
              kind="color"
            />
            <div className="line">
              <Label htmlFor="selection-scope">Selection scope</Label>
              <Picker
                id="selection-scope"
                label="Selection scope"
                value={segmentScope}
                items={[
                  { value: "", label: "All three" },
                  { value: "button-", label: "ButtonGroup" },
                  { value: "toggle-", label: "ToggleGroup" },
                  { value: "tab-", label: "Tabs" },
                ]}
                onChange={setSegmentScope}
              />
            </div>
            <TokenField
              helpers={helpers}
              label="Selected fill"
              token={"tm-segment-" + segmentScope + "active-fill"}
              fallback={
                (segmentScope && actual["tm-segment-active-fill"]) ||
                actual["tm-button-secondary-pressed-fill"] ||
                "var(--primary)"
              }
              kind="color"
            />
            <TokenField
              helpers={helpers}
              label="Selected foreground"
              token={"tm-segment-" + segmentScope + "active-foreground"}
              fallback={
                (segmentScope && actual["tm-segment-active-foreground"]) ||
                actual["tm-button-secondary-pressed-foreground"] ||
                "var(--primary-foreground)"
              }
              kind="color"
            />
          </StudioSection>

          <StudioSection
            title="Shadows"
            defaultOpen={false}
            optional
            badge={summaries.segmentedShadows.label}
            active={summaries.segmentedShadows.active}
          >
            <Suspense
              fallback={<small className="hint">Loading shadow editor…</small>}
            >
              <ShadowEditor
                key={themeName + "-seg-shadows"}
                tokens={actual}
                base={base}
                mode={mode}
                edit={edit}
                reset={reset}
                allowedTargets={segmentedShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Material & Glass"
            defaultOpen={false}
            optional
            badge={summaries.segmentedPaint.label}
            active={summaries.segmentedPaint.active}
          >
            <Suspense
              fallback={<small className="hint">Loading paint editor…</small>}
            >
              <MaterialPaint
                key={themeName + mode + "-seg-paint"}
                target={segmentedPaint}
                choose={setSegmentedPaint}
                mode={mode}
                write={write}
                tokens={actual}
                preset={presetOf(segmentedPaint.key)}
                edit={edit}
                reset={reset(segmentedPaint.key)}
                allowedFamilies={segmentedPaintFamilies}
              />
            </Suspense>
            <div className="studio-subgroup">
              <small className="hint">
                Menus and segmented choices share this backdrop. Lower Tint
                opacity below 100% to see blur behind a solid fill.
              </small>
              <SharedGlassControls helpers={helpers} part="finish" />
            </div>
          </StudioSection>
        </div>
      )}

      {family === "switches" && (
        <div className="inspector-sections" key="switches">
          <StudioSection title="Colors" defaultOpen>
            <TokenField
              helpers={helpers}
              label="On fill"
              token="tm-switch-on-fill"
              fallback="var(--primary)"
              kind="color"
            />
            <TokenField
              helpers={helpers}
              label="Off fill"
              token="tm-switch-off-fill"
              fallback="var(--input)"
              kind="color"
            />
            <TokenField
              helpers={helpers}
              label="Thumb fill"
              token="tm-thumb-fill"
              fallback="var(--background)"
              kind="color"
            />
          </StudioSection>

          <StudioSection
            title="Shadows"
            defaultOpen={false}
            optional
            badge={summaries.switchShadows.label}
            active={summaries.switchShadows.active}
          >
            <Suspense
              fallback={<small className="hint">Loading shadow editor…</small>}
            >
              <ShadowEditor
                key={themeName + "-switch-shadows"}
                tokens={actual}
                base={base}
                mode={mode}
                edit={edit}
                reset={reset}
                allowedTargets={switchShadowKeys}
              />
            </Suspense>
          </StudioSection>

          <StudioSection
            title="Materials"
            defaultOpen={false}
            optional
            badge={summaries.switchPaint.label}
            active={summaries.switchPaint.active}
          >
            <Suspense
              fallback={<small className="hint">Loading paint editor…</small>}
            >
              <MaterialPaint
                key={themeName + mode + "-switch-paint"}
                target={switchPaint}
                choose={setSwitchPaint}
                mode={mode}
                write={write}
                tokens={actual}
                preset={presetOf(switchPaint.key)}
                edit={edit}
                reset={reset(switchPaint.key)}
                allowedFamilies={switchPaintFamilies}
              />
            </Suspense>
          </StudioSection>
        </div>
      )}
    </div>
  )
}

function FrameStyleControls({
  helpers,
  themeName,
  frameShape,
  defaultFrameShape,
  gradientFrame,
}: {
  helpers: InspectorHelpers
  themeName: string
  frameShape: string
  defaultFrameShape: string
  gradientFrame: boolean
}) {
  const { actual } = helpers
  return (
    <>
      <ChoiceField
        helpers={helpers}
        label="Frame shape"
        token="tm-frame-shape"
        options={{
          Auto: "auto",
          Square: "square",
          Rounded: "rounded",
          Cut: "cut",
        }}
        fallback={defaultFrameShape}
      />
      {frameShape === "auto" && (
        <small className="hint">
          Follows each panel’s radius minus the inset.
        </small>
      )}
      {frameShape === "rounded" && (
        <TokenField
          helpers={helpers}
          label="Frame radius"
          token="tm-frame-radius"
          fallback={actual.radius ?? "0px"}
          kind="length"
          limit={48}
        />
      )}
      {frameShape === "cut" && (
        <TokenField
          helpers={helpers}
          label="Corner cut"
          token="tm-finish-cut"
          fallback={actual["tm-finish-inset"] ?? "6px"}
          kind="length"
          limit={32}
        />
      )}
      <TokenField
        helpers={helpers}
        label="Inset"
        token="tm-finish-inset"
        fallback="6px"
        kind="length"
        limit={24}
      />
      <TokenField
        helpers={helpers}
        label="Stroke"
        token="tm-finish-width"
        fallback="1px"
        kind="length"
        limit={8}
      />
      {!gradientFrame && (
        <ChoiceField
          helpers={helpers}
          label="Stroke style"
          token="tm-frame-style"
          options={{
            Solid: "solid",
            Dashed: "dashed",
            Dotted: "dotted",
            Double: "double",
          }}
          fallback="solid"
        />
      )}
      {!gradientFrame && (
        <TokenField
          helpers={helpers}
          label="Frame color"
          token="tm-frame-color"
          fallback={actual["tm-finish-color"] ?? "var(--primary)"}
          kind="color"
        />
      )}
      <TokenField
        helpers={helpers}
        label="Opacity"
        token="tm-frame-opacity"
        fallback="100%"
        kind="length"
        limit={100}
      />
      {gradientFrame && (
        <small className="hint">
          The gradient paints a continuous line. Turn it off to use a stroke
          style.
        </small>
      )}
      <InlinePaintDisclosure
        helpers={helpers}
        themeName={themeName}
        targetKey="tm-frame-image"
        title="Frame gradient"
      />
    </>
  )
}
