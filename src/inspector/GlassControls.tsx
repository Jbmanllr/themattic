import { frost, glass } from "@themattic/theme"
import { ChoiceField, TokenField } from "./StudioField"
import type { InspectorHelpers } from "./types"

export function LocalGlassControls({
  helpers,
  label,
  prefix,
  base,
  frostValue,
}: {
  helpers: InspectorHelpers
  label: string
  prefix: string
  base: string
  frostValue: string
}) {
  const { actual } = helpers
  const isFrosted = actual[prefix + "filter"]?.includes(
    "var(--" + prefix + "blur"
  )
  return (
    <div className="material-filter">
      <ChoiceField
        helpers={helpers}
        label={label + " glass"}
        token={prefix + "filter"}
        options={{
          Inherit: "initial",
          Off: "none",
          Frosted: frostValue,
        }}
        fallback="initial"
      />
      {isFrosted && (
        <TokenField
          helpers={helpers}
          label={label + " blur"}
          token={prefix + "blur"}
          fallback={actual[base + "blur"] ?? "13px"}
          kind="length"
          limit={40}
        />
      )}
      <TokenField
        helpers={helpers}
        label={label + " tint"}
        token={prefix + "opacity"}
        fallback={actual[base + "opacity"] ?? "100%"}
        kind="length"
        limit={100}
      />
      <small className="hint">
        Follows{" "}
        {base === "tm-finish-"
          ? "Segmented backdrop"
          : base === "tm-surface-"
            ? "Panel glass"
            : "Control glass"}
        . Choose Frosted to adjust local blur.
      </small>
    </div>
  )
}

const SHARED_GLASS_CONFIG = {
  surface: {
    glassLabel: "Panel glass",
    blurLabel: "Panel blur",
    tintLabel: "Panel tint",
    blurLimit: 40,
    frostValue: frost.surface,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter?.includes("var(--tm-surface-blur")),
  },
  control: {
    glassLabel: "Control glass",
    blurLabel: "Control blur",
    tintLabel: "Control tint",
    blurLimit: 40,
    frostValue: frost.control,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter?.includes("var(--tm-control-blur")),
  },
  finish: {
    glassLabel: "Backdrop",
    blurLabel: "Blur",
    tintLabel: "Tint opacity",
    blurLimit: 32,
    frostValue: glass,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter && filter !== "none" && filter !== "initial"),
  },
} as const

export function SharedGlassControls({
  helpers,
  part,
}: {
  helpers: InspectorHelpers
  part: keyof typeof SHARED_GLASS_CONFIG
}) {
  const { actual } = helpers
  const prefix = "tm-" + part + "-"
  const config = SHARED_GLASS_CONFIG[part]
  return (
    <div className="material-filter">
      <ChoiceField
        helpers={helpers}
        label={config.glassLabel}
        token={prefix + "filter"}
        options={{
          Off: "none",
          Frosted: config.frostValue,
        }}
      />
      {config.isFrosted(actual[prefix + "filter"]) && (
        <TokenField
          helpers={helpers}
          label={config.blurLabel}
          token={prefix + "blur"}
          fallback="13px"
          kind="length"
          limit={config.blurLimit}
        />
      )}
      <TokenField
        helpers={helpers}
        label={config.tintLabel}
        token={prefix + "opacity"}
        fallback="100%"
        kind="length"
        limit={100}
      />
    </div>
  )
}
