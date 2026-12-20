import { useMemo } from "react"
import type { SpacingGroup } from "@themattic/theme"
import {
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import { ColorsSection } from "./ColorsSection"
import { MaterialsSection } from "./MaterialsSection"
import { Percent, Spacing, type Links } from "./Sizing"
import { StudioSection, TokenField } from "./StudioField"
import type { InspectorHelpers } from "./types"
import { TypographySection } from "./TypographySection"

export function FoundationsTab({
  helpers,
  themeName,
  links,
  onLinkChange,
  typefaces,
}: {
  helpers: InspectorHelpers
  themeName: string
  links: Links
  onLinkChange: (group: SpacingGroup, value: boolean) => void
  typefaces: readonly string[]
}) {
  const { actual, pixels, write, reset } = helpers
  const navigation = useWorkspaceNavigation()
  const section = useWorkspaceSelector(navigation, (s) => s.foundationSection)
  const setSection = navigation.setFoundationSection

  const sizing = useMemo(
    () => ({ tokens: actual, pixels, reset, write }),
    [actual, pixels, reset, write]
  )

  return (
    <div>
      <ColorsSection
        helpers={helpers}
        open={section === "colors"}
        onOpenChange={(next) => setSection(next ? "colors" : "")}
      />

      <StudioSection
        title="Scale & Radius"
        open={section === "scale"}
        onOpenChange={(next) => setSection(next ? "scale" : "")}
        badge={actual["tm-scale"] ?? "100%"}
        active={Boolean(actual["tm-scale"] && actual["tm-scale"] !== "100%")}
      >
        <Percent {...sizing} />
        <Spacing
          key={themeName}
          {...sizing}
          links={links}
          link={onLinkChange}
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token="radius"
          fallback="0.625rem"
          kind="length"
          limit={32}
        />
        <small className="hint">
          Radius links preset corners to the scale. Component edits take
          priority. Reset restores preset shapes.
        </small>

        <div className="studio-subgroup">
          <div className="subgroup-head">
            <b>Shared controls</b>
            <small className="hint">
              Buttons, Inputs, and Selects inherit height, radius, and padding
              from these defaults unless overridden.
            </small>
          </div>
          <Percent control {...sizing} />
          <TokenField
            helpers={helpers}
            label="Base height"
            token="tm-control-height"
            fallback={
              actual["tm-control-base-height"] ??
              "var(--tm-control-base-height)"
            }
            kind="length"
            limit={64}
          />
          <TokenField
            helpers={helpers}
            label="Base radius"
            token="tm-control-radius"
            fallback="var(--radius)"
            kind="length"
            limit={32}
          />
          <TokenField
            helpers={helpers}
            label="Action padding"
            token="tm-action-padding"
            fallback="calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * 2.5)"
            kind="length"
            limit={40}
          />
          <TokenField
            helpers={helpers}
            label="Field padding"
            token="tm-field-padding"
            fallback="calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * 2.5)"
            kind="length"
            limit={40}
          />
        </div>
      </StudioSection>

      <TypographySection
        helpers={helpers}
        typefaces={typefaces}
        open={section === "typography"}
        onOpenChange={(next) => setSection(next ? "typography" : "")}
      />

      <MaterialsSection
        helpers={helpers}
        themeName={themeName}
        open={section === "materials"}
        onOpenChange={(next) => setSection(next ? "materials" : "")}
        autoScroll={navigation.initialOpenMaterials}
      />

      <StudioSection
        title="Focus"
        open={section === "focus"}
        onOpenChange={(next) => setSection(next ? "focus" : "")}
      >
        <TokenField helpers={helpers} label="Ring" token="ring" kind="color" />
        <TokenField
          helpers={helpers}
          label="Focus width"
          token="tm-focus-width"
          fallback="3px"
          kind="length"
          limit={8}
        />
        <TokenField
          helpers={helpers}
          label="Focus opacity"
          token="tm-focus-opacity"
          fallback="50%"
          kind="length"
          limit={100}
        />
        <p>Press Tab in the preview to inspect keyboard focus.</p>
      </StudioSection>
    </div>
  )
}
