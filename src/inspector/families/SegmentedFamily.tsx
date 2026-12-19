import { Suspense, useMemo, useState } from "react"
import { Label } from "@/components/ui/label"
import {
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import { Picker } from "../../Picker"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { SharedGlassControls, StudioSection, TokenField } from "../StudioField"
import { paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { MaterialPaint, ShadowEditor } from "./shared"

const spec = COMPONENT_FAMILIES.segmented
const paintFamilies =
  spec.paint.kind === "families" ? spec.paint.families : undefined

const SCOPE_ITEMS = [
  { value: "", label: "All three" },
  { value: "button-", label: "ButtonGroup" },
  { value: "toggle-", label: "ToggleGroup" },
  { value: "tab-", label: "Tabs" },
]

export function SegmentedFamily({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { actual, base, mode, edit, write, reset } = helpers
  const [segmentedPaint, setSegmentedPaint] = useState<PaintTarget>(() =>
    requirePaintTarget(spec.paint.defaultTarget)
  )
  const [segmentScope, setSegmentScope] = useState("")

  const shadows = useMemo(
    () => shadowSummary(actual, spec.shadowKeys),
    [actual]
  )
  const paint = useMemo(
    () => paintSummary(actual, spec.paintSummaryKeys, spec.glassPrefixes),
    [actual]
  )

  return (
    <div className="inspector-sections">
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
            items={SCOPE_ITEMS}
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
        badge={shadows.label}
        active={shadows.active}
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
            key={themeName + mode + "-seg-paint"}
            target={segmentedPaint}
            choose={setSegmentedPaint}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, segmentedPaint.key)}
            edit={edit}
            reset={reset(segmentedPaint.key)}
            allowedFamilies={paintFamilies}
          />
        </Suspense>
        <div className="studio-subgroup">
          <small className="hint">
            Menus and segmented choices share this backdrop. Lower Tint opacity
            below 100% to see blur behind a solid fill.
          </small>
          <SharedGlassControls helpers={helpers} part="finish" />
        </div>
      </StudioSection>
    </div>
  )
}
