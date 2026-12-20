import { Suspense, useCallback, useMemo, useRef, useState } from "react"
import {
  bars,
  dots,
  gradientBars,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import {
  SHARED_SHADOW_KEYS,
  type PaintSelectionSpec,
} from "./componentFamilies"
import { SHARED_PAINT_KEYS, SHARED_PAINT_LABELS } from "./foundationTokens"
import { SharedGlassControls } from "./GlassControls"
import { MaterialPaint, ShadowEditor } from "./lazyMaterialEditors"
import { ChoiceField, StudioSection, TokenField } from "./StudioField"
import { paintSummary, shadowSummary } from "./summary"
import type { InspectorHelpers } from "./types"

const SHARED_PAINT_SELECTION: PaintSelectionSpec = {
  kind: "targets",
  targets: SHARED_PAINT_KEYS,
  defaultTarget: "tm-surface-image",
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
  const { actual, mode } = helpers
  const [sharedPaint, setSharedPaint] = useState<PaintTarget>(() =>
    requirePaintTarget("tm-surface-image")
  )
  const didAutoScrollRef = useRef(false)
  const scrollOnce = useCallback((el: HTMLDivElement | null) => {
    if (!el || didAutoScrollRef.current) return
    didAutoScrollRef.current = true
    el.scrollIntoView({ block: "start" })
  }, [])

  const elevationSummary = useMemo(() => {
    const sh = shadowSummary(actual, SHARED_SHADOW_KEYS)
    const pt = paintSummary(actual, SHARED_PAINT_KEYS, [
      "tm-surface-",
      "tm-control-",
    ])
    if (pt.active) return pt
    return sh
  }, [actual])

  return (
    <StudioSection
      title="Materials & Elevation"
      open={open}
      onOpenChange={onOpenChange}
      badge={elevationSummary.label}
      active={elevationSummary.active}
      optional
      contentRef={autoScroll ? scrollOnce : undefined}
    >
      <div className="studio-subgroup studio-subgroup-first">
        <b className="subgroup-title">Shared shadows</b>
        <Suspense
          fallback={<small className="hint">Loading shadow editor…</small>}
        >
          <ShadowEditor
            key={themeName + "-shared-shadows"}
            helpers={helpers}
            allowedTargets={SHARED_SHADOW_KEYS}
          />
        </Suspense>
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
        <Suspense
          fallback={<small className="hint">Loading paint editor…</small>}
        >
          <MaterialPaint
            key={themeName + mode + "-shared-paint"}
            helpers={helpers}
            target={sharedPaint}
            choose={setSharedPaint}
            selection={SHARED_PAINT_SELECTION}
            labelOverrides={SHARED_PAINT_LABELS}
          />
        </Suspense>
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
