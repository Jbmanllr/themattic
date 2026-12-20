import { Suspense, useMemo, useState } from "react"
import {
  bars,
  dots,
  gradientBars,
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import {
  SHARED_SHADOW_KEYS,
  type PaintSelectionSpec,
} from "./componentFamilies"
import { MaterialPaint, ShadowEditor } from "./families/shared"
import { SHARED_PAINT_KEYS, SHARED_PAINT_LABELS } from "./foundationTokens"
import { SharedGlassControls } from "./GlassControls"
import { ChoiceField, StudioSection, TokenField } from "./StudioField"
import { paintSummary, shadowSummary } from "./summary"
import type { InspectorHelpers } from "./types"

const SHARED_PAINT_SELECTION: PaintSelectionSpec = {
  kind: "targets",
  targets: SHARED_PAINT_KEYS,
  defaultTarget: "tm-surface-image",
}

function showControls(el: HTMLDivElement | null) {
  el?.scrollIntoView({ block: "start" })
}

export function MaterialsSection({
  helpers,
  themeName,
  open,
  onOpenChange,
  autoScroll,
}: {
  helpers: InspectorHelpers
  themeName: string
  open: boolean
  onOpenChange: (next: boolean) => void
  autoScroll: boolean
}) {
  const { actual, base, mode, edit, write, reset } = helpers
  const [sharedPaint, setSharedPaint] = useState<PaintTarget>(() =>
    requirePaintTarget("tm-surface-image")
  )

  const elevationSummary = useMemo(() => {
    const sh = shadowSummary(actual, SHARED_SHADOW_KEYS)
    const pt = paintSummary(actual, SHARED_PAINT_KEYS, [
      "tm-surface-",
      "tm-control-",
    ])
    if (pt.active) return pt
    return sh
  }, [actual])

  const presetPaint = presetToken(base, mode, sharedPaint.key)

  return (
    <StudioSection
      title="Materials & Elevation"
      open={open}
      onOpenChange={onOpenChange}
      badge={elevationSummary.label}
      active={elevationSummary.active}
      optional
      contentRef={autoScroll ? showControls : undefined}
    >
      <div className="studio-subgroup studio-subgroup-first">
        <b className="subgroup-title">Shared shadows</b>
        {open && (
          <Suspense
            fallback={<small className="hint">Loading shadow editor…</small>}
          >
            <ShadowEditor
              key={themeName + "-shared-shadows"}
              tokens={actual}
              base={base}
              mode={mode}
              edit={edit}
              reset={reset}
              allowedTargets={SHARED_SHADOW_KEYS}
            />
          </Suspense>
        )}
      </div>

      <div className="studio-subgroup">
        <b className="subgroup-title">Shared surfaces &amp; patterns</b>
        <ChoiceField
          helpers={helpers}
          label="Page texture"
          token="tm-page-image"
          options={{ Off: "none", Dots: dots }}
        />
        {actual["tm-page-image"] &&
          actual["tm-page-image"] !== "none" &&
          actual["tm-page-image"] !== "initial" && (
            <TokenField
              helpers={helpers}
              label="Texture repeat"
              token="tm-page-period"
              fallback="auto"
              kind="length"
              limit={64}
            />
          )}
        <ChoiceField
          helpers={helpers}
          label="Chart bars"
          token="tm-chart-image"
          options={{
            Solid: "none",
            Segments: bars,
            Gradient: gradientBars,
          }}
          fallback="none"
        />
        <small className="hint">
          Styles the Overview activity bars. Chart series colors live in Colors.
        </small>
        {open && (
          <Suspense
            fallback={<small className="hint">Loading paint editor…</small>}
          >
            <MaterialPaint
              key={themeName + mode + "-shared-paint"}
              target={sharedPaint}
              choose={setSharedPaint}
              mode={mode}
              write={write}
              tokens={actual}
              preset={presetPaint}
              edit={edit}
              reset={reset(sharedPaint.key)}
              selection={SHARED_PAINT_SELECTION}
              labelOverrides={SHARED_PAINT_LABELS}
            />
          </Suspense>
        )}
      </div>

      <div className="studio-subgroup">
        <b className="subgroup-title">Shared glass</b>
        <SharedGlassControls helpers={helpers} part="surface" />
        <SharedGlassControls helpers={helpers} part="control" />
        <small className="hint">
          Lower tint opacity below 100% to reveal frosted backdrops.
          Per-component overrides live in the Components tab.
        </small>
      </div>
    </StudioSection>
  )
}
