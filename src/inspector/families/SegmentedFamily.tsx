import { useState } from "react"
import { Label } from "@/components/ui/label"
import { Picker } from "@/components/Picker"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { SharedGlassControls } from "../GlassControls"
import { StudioSection, TokenField } from "../StudioField"
import type { InspectorHelpers } from "../types"
import { FamilyMaterialSections } from "./shared"

const spec = COMPONENT_FAMILIES.segmented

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
  const { actual } = helpers
  const [segmentScope, setSegmentScope] = useState("")

  return (
    <>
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

      <FamilyMaterialSections
        helpers={helpers}
        themeName={themeName}
        spec={spec}
        renderGlass={() => (
          <div className="studio-subgroup">
            <small className="hint">
              Menus and segmented choices share this backdrop. Lower Tint
              opacity below 100% to see blur behind a solid fill.
            </small>
            <SharedGlassControls helpers={helpers} part="finish" />
          </div>
        )}
      />
    </>
  )
}
