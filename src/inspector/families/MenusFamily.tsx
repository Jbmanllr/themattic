import { useMemo } from "react"
import { glassScope } from "@themattic/theme"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { LocalGlassControls } from "../GlassControls"
import { ChoiceField, StudioSection, TokenField } from "../StudioField"
import { isFrameEnabled, ornamentsSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { FamilyMaterialSections, FrameStyleControls } from "./shared"

const spec = COMPONENT_FAMILIES.menus

export function MenusFamily({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { actual } = helpers
  const ornaments = useMemo(() => ornamentsSummary(actual, "dialog"), [actual])

  const dialogFrameEnabled = isFrameEnabled(actual, "dialog")

  return (
    <>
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

      <FamilyMaterialSections
        helpers={helpers}
        themeName={themeName}
        spec={spec}
        renderGlass={(menuPaint) => {
          const menuLocalGlass = glassScope(menuPaint)
          return menuLocalGlass ? (
            <LocalGlassControls
              helpers={helpers}
              label={menuPaint.label}
              prefix={menuLocalGlass.prefix}
              base={menuLocalGlass.base}
              frostValue={menuLocalGlass.frost}
            />
          ) : null
        }}
      />

      <StudioSection
        title="Dialog Ornaments"
        defaultOpen={false}
        optional
        badge={ornaments.label}
        active={ornaments.active}
      >
        <ChoiceField
          helpers={helpers}
          label="Dialog frame"
          token="tm-dialog-frame"
          options={{ Inherit: "initial", On: "block", Off: "none" }}
          fallback="initial"
        />
        {dialogFrameEnabled && (
          <FrameStyleControls helpers={helpers} themeName={themeName} />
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
    </>
  )
}
