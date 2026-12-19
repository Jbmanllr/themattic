import { Suspense, useMemo, useState } from "react"
import {
  glassScope,
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import {
  ChoiceField,
  LocalGlassControls,
  StudioSection,
  TokenField,
} from "../StudioField"
import { ornamentsSummary, paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { FrameStyleControls, MaterialPaint, ShadowEditor } from "./shared"

const spec = COMPONENT_FAMILIES.menus
const paintTargets =
  spec.paint.kind === "targets" ? spec.paint.targets : undefined

export function MenusFamily({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { actual, base, mode, edit, write, reset } = helpers
  const [menuPaint, setMenuPaint] = useState<PaintTarget>(() =>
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
  const ornaments = useMemo(() => ornamentsSummary(actual, "dialog"), [actual])

  const menuLocalGlass = glassScope(menuPaint)
  const dialogFrameEnabled =
    (actual["tm-dialog-frame"] ?? actual["tm-finish-frame"]) === "block"

  return (
    <div className="inspector-sections">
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
        badge={shadows.label}
        active={shadows.active}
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
            key={themeName + mode + "-menu-paint"}
            target={menuPaint}
            choose={setMenuPaint}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, menuPaint.key)}
            edit={edit}
            reset={reset(menuPaint.key)}
            allowedTargets={paintTargets}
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
    </div>
  )
}
