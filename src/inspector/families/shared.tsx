import { lazy, Suspense, useMemo, useState, type ReactNode } from "react"
import {
  presetToken,
  requirePaintTarget,
  type PaintTarget,
} from "@themattic/theme"
import type { ComponentFamilySpec } from "../componentFamilies"
import {
  ChoiceField,
  StudioSection,
  StudioSubsection,
  TokenField,
} from "../StudioField"
import { paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"

export const MaterialPaint = lazy(() =>
  import("../MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)
export const ShadowEditor = lazy(() =>
  import("../ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)

export function FamilyMaterialSections({
  helpers,
  themeName,
  spec,
  shadowTitle = "Shadows",
  shadowOpen,
  onShadowOpenChange,
  paintTitle = "Material & Glass",
  renderGlass,
}: {
  helpers: InspectorHelpers
  themeName: string
  spec: ComponentFamilySpec
  shadowTitle?: string
  shadowOpen?: boolean
  onShadowOpenChange?: (open: boolean) => void
  paintTitle?: string
  renderGlass?: (paint: PaintTarget) => ReactNode
}) {
  const { actual, base, mode, edit, write, reset } = helpers
  const [paintTarget, setPaintTarget] = useState<PaintTarget>(() =>
    requirePaintTarget(spec.paint.defaultTarget)
  )

  const shadows = useMemo(
    () => shadowSummary(actual, spec.shadowKeys),
    [actual, spec.shadowKeys]
  )
  const paint = useMemo(
    () => paintSummary(actual, spec.paintSummaryKeys, spec.glassPrefixes),
    [actual, spec.paintSummaryKeys, spec.glassPrefixes]
  )

  return (
    <>
      <StudioSection
        title={shadowTitle}
        open={shadowOpen}
        onOpenChange={onShadowOpenChange}
        defaultOpen={shadowOpen === undefined ? false : undefined}
        optional
        badge={shadows.label}
        active={shadows.active}
      >
        <Suspense
          fallback={<small className="hint">Loading shadow editor…</small>}
        >
          <ShadowEditor
            key={`${themeName}-${spec.id}-shadows`}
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
        title={paintTitle}
        defaultOpen={false}
        optional
        badge={paint.label}
        active={paint.active}
      >
        <Suspense
          fallback={<small className="hint">Loading paint editor…</small>}
        >
          <MaterialPaint
            key={`${themeName}${mode}-${spec.id}-paint`}
            target={paintTarget}
            choose={setPaintTarget}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, paintTarget.key)}
            edit={edit}
            reset={reset(paintTarget.key)}
            selection={spec.paint}
          />
        </Suspense>
        {renderGlass?.(paintTarget)}
      </StudioSection>
    </>
  )
}

export function InlinePaintDisclosure({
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
  const target = requirePaintTarget(targetKey)
  const { actual, base, mode, edit, write, reset } = helpers
  const active = Boolean(
    actual[targetKey] &&
    actual[targetKey] !== "none" &&
    actual[targetKey] !== "initial"
  )
  const preset = presetToken(base, mode, targetKey)
  return (
    <StudioSubsection
      title={title}
      trailing={
        <span
          className={active ? "fold-badge fold-badge-active" : "fold-badge"}
        >
          {active ? "Active" : "Off"}
        </span>
      }
    >
      <Suspense
        fallback={<small className="hint">Loading paint editor…</small>}
      >
        <MaterialPaint
          key={themeName + mode + targetKey}
          target={target}
          mode={mode}
          write={write}
          tokens={actual}
          preset={preset}
          edit={edit}
          reset={reset(targetKey)}
          selection={{
            kind: "targets",
            targets: [targetKey],
            defaultTarget: targetKey,
          }}
          labelOverrides={
            labelOverride ? { [targetKey]: labelOverride } : undefined
          }
        />
      </Suspense>
    </StudioSubsection>
  )
}

export function FrameStyleControls({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { actual } = helpers
  const defaultFrameShape = actual["tm-finish-cut"] ? "cut" : "auto"
  const frameShape = actual["tm-frame-shape"] ?? defaultFrameShape
  const gradientFrame = Boolean(
    actual["tm-frame-image"] &&
    actual["tm-frame-image"] !== "none" &&
    actual["tm-frame-image"] !== "initial"
  )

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
