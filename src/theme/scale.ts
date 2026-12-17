import type { Theme, Tokens } from "./model"
import { decimal } from "./radius"

export const scale = { key: "themattic-scale", min: 80, max: 125 } as const

// Keep --spacing as the native step for heights and square sizes. CSS initial
// makes var(--themattic-spacing-x, var(--spacing)) follow the local step.
export const spacingX = "themattic-spacing-x"
export const followSpacing = "initial"
export const controlSize = "themattic-control-size"
const pairs = {
  spacing: { x: spacingX, y: "spacing" },
  padding: { x: "themattic-padding-x", y: "themattic-padding-y" },
  gap: { x: "themattic-gap-x", y: "themattic-gap-y" },
} as const
export type SpacingGroup = keyof typeof pairs
export type SpacingLinks = Record<`${SpacingGroup}Linked`, boolean>
export const overrides = {
  control: { [controlSize]: followSpacing },
  padding: {
    [pairs.padding.x]: followSpacing,
    [pairs.padding.y]: followSpacing,
  },
  gap: { [pairs.gap.x]: followSpacing, [pairs.gap.y]: followSpacing },
}
export const spacingDefaults = {
  [spacingX]: followSpacing,
  ...overrides.control,
  ...overrides.padding,
  ...overrides.gap,
}

// The native range and Base UI both round to the slider grid before a key
// press. Keep fractional presets on that grid, then step from their value.
const precision = 12
const increment = 0.01
export const spacing = {
  min: 0.15,
  max: 0.35,
  step: 1 / 10 ** precision,
  sliderValue: spacingSliderValue,
} as const

function spacingSliderValue(
  current: number,
  next: number,
  nudge: boolean
): number {
  if (next === spacing.min || next === spacing.max) return next
  const distance = next - current
  const steps = nudge ? Math.sign(distance) : Math.round(distance / increment)
  const value = Number((current + steps * increment).toFixed(precision))
  return Math.min(spacing.max, Math.max(spacing.min, value))
}

// Only older snapshots omit this preference. Explicit X meant independent.
export function spacingLink(theme: Theme, saved?: boolean) {
  return (
    saved ??
    (theme.light[spacingX] === followSpacing &&
      theme.dark[spacingX] === followSpacing)
  )
}

export function spacingLinks(
  theme: Theme,
  saved: Partial<SpacingLinks>
): SpacingLinks {
  return {
    spacingLinked: spacingLink(theme, saved.spacingLinked),
    paddingLinked: saved.paddingLinked ?? true,
    gapLinked: saved.gapLinked ?? true,
  }
}

export function spacingValues(tokens: Tokens, group: SpacingGroup) {
  const step = (key: string, fallback: number) =>
    tokens[key] === followSpacing ? fallback : parseFloat(tokens[key])
  const y = parseFloat(tokens.spacing)
  const x = step(spacingX, y)
  if (group === "spacing") return { x, y }
  return { x: step(pairs[group].x, x), y: step(pairs[group].y, y) }
}

export function spacingMovement(x: number, y: number) {
  return {
    min: spacing.min - Math.min(x, y),
    max: spacing.max - Math.max(x, y),
  }
}

export function changeSpacing(
  tokens: Tokens,
  group: SpacingGroup,
  axis: "x" | "y",
  value: number,
  linked: boolean
) {
  const current = spacingValues(tokens, group)
  let { x, y } = current
  if (linked) {
    // Limit the movement once, so hitting either end preserves the gap.
    const { min, max } = spacingMovement(x, y)
    if (min >= max) return tokens
    const delta = Math.min(max, Math.max(min, value - current[axis]))
    // Keep fractional preset steps without accumulating floating-point noise.
    x = Number((x + delta).toFixed(precision))
    y = Number((y + delta).toFixed(precision))
  } else if (axis === "x") {
    x = value
  } else {
    y = value
  }
  if (x === current.x && y === current.y) return tokens
  if (group !== "spacing") {
    // An untouched axis must keep inheriting, even if its sibling is pinned.
    const keys = pairs[group]
    return {
      ...tokens,
      [keys.x]: x === current.x ? tokens[keys.x] : decimal(x) + "rem",
      [keys.y]: y === current.y ? tokens[keys.y] : decimal(y) + "rem",
    }
  }
  return {
    ...tokens,
    spacing: decimal(y) + "rem",
    [spacingX]: linked && x === y ? followSpacing : decimal(x) + "rem",
  }
}

// Base Nova uses pixel tracks but spacing-based thumbs. Keep the 16/12 px
// thumbs inside those tracks, without affecting switches with custom tracks.
export function fixedTrackRule(scope = "") {
  const within = scope ? `:where(${scope}) ` : ""
  return `@layer themattic {
  ${within}:where([data-slot="switch"][class~="data-[size=default]:w-[32px]"][class~="data-[size=sm]:w-[24px]"] > [data-slot="switch-thumb"]) {
    --spacing: 4px;
  }
}`
}
