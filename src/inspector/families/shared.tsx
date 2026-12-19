import { lazy, Suspense } from "react"
import { presetToken, requirePaintTarget } from "@themattic/theme"
import { ChoiceField, StudioSubsection, TokenField } from "../StudioField"
import type { InspectorHelpers } from "../types"

export const MaterialPaint = lazy(() =>
  import("../../MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)
export const ShadowEditor = lazy(() =>
  import("../../ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)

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
  const active = Boolean(actual[targetKey] && actual[targetKey] !== "none")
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
          choose={() => {}}
          mode={mode}
          write={write}
          tokens={actual}
          preset={preset}
          edit={edit}
          reset={reset(targetKey)}
          allowedTargets={[targetKey]}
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
  const gradientFrame =
    Boolean(actual["tm-frame-image"]) && actual["tm-frame-image"] !== "none"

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
