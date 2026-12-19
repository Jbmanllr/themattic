import { Suspense, useMemo, useState } from "react"
import {
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import { COMPONENT_FAMILIES } from "../componentFamilies"
import { StudioSection, TokenField } from "../StudioField"
import { paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import { MaterialPaint, ShadowEditor } from "./shared"

const spec = COMPONENT_FAMILIES.switches
const paintFamilies =
  spec.paint.kind === "families" ? spec.paint.families : undefined

export function SwitchesFamily({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { actual, base, mode, edit, write, reset } = helpers
  const [switchPaint, setSwitchPaint] = useState<PaintTarget>(() =>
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

  return (
    <div className="inspector-sections">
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
        badge={shadows.label}
        active={shadows.active}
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
            allowedTargets={spec.shadowKeys}
          />
        </Suspense>
      </StudioSection>

      <StudioSection
        title="Materials"
        defaultOpen={false}
        optional
        badge={paint.label}
        active={paint.active}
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
            preset={presetToken(base, mode, switchPaint.key)}
            edit={edit}
            reset={reset(switchPaint.key)}
            allowedFamilies={paintFamilies}
          />
        </Suspense>
      </StudioSection>
    </div>
  )
}
