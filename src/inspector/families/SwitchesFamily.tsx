import { COMPONENT_FAMILIES } from "../componentFamilies"
import { StudioSection, TokenField } from "../StudioField"
import type { InspectorHelpers } from "../types"
import { FamilyMaterialSections } from "./shared"

const spec = COMPONENT_FAMILIES.switches

export function SwitchesFamily({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  return (
    <>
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

      <FamilyMaterialSections
        helpers={helpers}
        themeName={themeName}
        spec={spec}
        paintTitle="Materials"
      />
    </>
  )
}
