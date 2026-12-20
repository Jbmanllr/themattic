import {
  paintTargetByKey,
  paintTargets,
  resolvePaint,
  type PaintTarget,
  type Tokens,
} from "@themattic/theme"

export type PaintFinishPreset = {
  label: string
  value: string
}

export const finishes: PaintFinishPreset[] = [
  { label: "Off", value: "none" },
  {
    label: "Dome",
    value:
      "linear-gradient(155deg, rgb(255 255 255 / 29%), transparent 45%, rgb(0 0 0 / 12%))",
  },
  {
    label: "Well",
    value:
      "linear-gradient(170deg, rgb(0 0 0 / 15%), transparent 45%, rgb(255 255 255 / 18%))",
  },
  {
    label: "Gloss",
    value:
      "linear-gradient(180deg, rgb(255 255 255 / 30%), rgb(255 255 255 / 8%) 47%, transparent 49%)",
  },
  {
    label: "Grain",
    value:
      "repeating-linear-gradient(0deg, rgb(0 0 0 / 3%) 0px 1px, rgb(255 255 255 / 8%) 1px 2px)",
  },
]

export const paintFamilies = paintTargets.filter((t) => t.key === t.family)

// Representative fill only. Contextual colors still resolve in the live preview.
export function previewFill(
  target: PaintTarget,
  tokens: Tokens
): string | undefined {
  const family = target.family
  const primary = tokens.primary
  if (target.key === "tm-menu-image") return tokens.popover
  if (target.key === "tm-dialog-image")
    return tokens["tm-dialog-fill"] ?? tokens.popover
  if (target.key === "tm-slider-thumb-image")
    return tokens["tm-slider-fill"] ?? tokens.background
  if (target.state === "hover")
    return family === "tm-primary-image"
      ? (tokens["tm-button-primary-hover"] ??
          tokens["tm-zone-page-action-hover"] ??
          primary)
      : (tokens["tm-zone-page-hover"] ?? tokens.muted)
  switch (family) {
    case "tm-page-image":
    case "tm-canvas-image":
      return tokens.background
    case "tm-field-image":
      return (
        tokens["tm-field-fill"] ??
        tokens["tm-zone-page-field"] ??
        tokens.background
      )
    case "tm-secondary-image":
      return tokens["tm-zone-page-control"] ?? tokens.secondary
    case "tm-switch-image":
      return tokens["tm-switch-on-fill"] ?? primary
    case "tm-thumb-image":
      return tokens["tm-thumb-fill"] ?? tokens.background
    case "tm-selected-image":
      return tokens["tm-segment-active-fill"] ?? primary
    case "tm-primary-image":
    case "tm-range-image":
      return primary
    default:
      return tokens["tm-card-fill"] ?? tokens.card
  }
}

export function targetName(t: PaintTarget): string {
  const parent = t.parent && paintTargetByKey.get(t.parent)
  if (!t.state || !parent) return t.label
  return parent.label + (t.state === "hover" ? " · Hover" : " · Pressed")
}

export function targetScope(t: PaintTarget): "Default" | "Family" | undefined {
  if (t.key === "tm-material-image") return "Default"
  if (
    t.key === t.family &&
    !t.selector &&
    paintTargets.some((child) => child.parent === t.key)
  ) {
    return "Family"
  }
  return undefined
}

export type PaintInheritanceState = {
  source: PaintTarget
  value: string
  reference: string | undefined
  own: string | undefined
  inherited: boolean
  lighting: PaintFinishPreset | undefined
  description: string
}

export function resolvePaintState(
  target: PaintTarget,
  tokens: Tokens,
  preset?: string
): PaintInheritanceState {
  const { source, value, reference } = resolvePaint(target, tokens)
  const own = tokens[target.key]
  const inherited = source.key !== target.key
  const name = reference
    ? (paintTargetByKey.get(reference)?.label ?? "--" + reference)
    : source.label
  const lighting = finishes.find((f) => f.value === value)
  const description =
    inherited || reference
      ? tokens[source.key]
        ? "Follows " + name
        : "No gradient"
      : own === "none"
        ? "Paint off"
        : !own
          ? "No gradient"
          : own === preset
            ? "Theme default"
            : "Custom gradient"
  return {
    source,
    value,
    reference,
    own,
    inherited,
    lighting,
    description,
  }
}
