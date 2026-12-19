import {
  glassScope,
  paintTargetByKey,
  paintTargets,
  type PaintTarget,
} from "@themattic/theme"
import type { ComponentFamily } from "./types.ts"

export type GlassScope = NonNullable<ReturnType<typeof glassScope>>

export function requireGlassScope(target: PaintTarget): GlassScope {
  const scope = glassScope(target)
  if (!scope) {
    throw new Error(
      `Paint target "${target.key}" does not define a glass scope`
    )
  }
  return scope
}

export function glassPrefixesForTargets(
  targetKeys: readonly string[]
): string[] {
  const prefixes: string[] = []
  for (const key of targetKeys) {
    const target = paintTargetByKey.get(key)
    if (!target) continue
    const scope = glassScope(target)
    if (scope && !prefixes.includes(scope.prefix)) {
      prefixes.push(scope.prefix)
    }
  }
  return prefixes
}

export type PaintSelectionSpec =
  | {
      readonly kind: "families"
      readonly families: readonly string[]
      readonly defaultTarget: string
    }
  | {
      readonly kind: "targets"
      readonly targets: readonly string[]
      readonly defaultTarget: string
    }

type FamilyDefinition = {
  readonly id: ComponentFamily
  readonly label: string
  readonly geometryTokens: readonly string[]
  readonly shadowTargets: Readonly<Record<string, string>>
  readonly paint: PaintSelectionSpec
  readonly sharedGlassPrefixes?: readonly string[]
  readonly ornamentTokens?: readonly string[]
}

export type ComponentFamilySpec = {
  readonly id: ComponentFamily
  readonly label: string
  readonly geometryTokens: readonly string[]
  readonly shadowTargets: Readonly<Record<string, string>>
  readonly shadowKeys: readonly string[]
  readonly paint: PaintSelectionSpec
  readonly paintSummaryKeys: readonly string[]
  readonly glassPrefixes: readonly string[]
  readonly ornamentTokens: readonly string[]
  readonly allTokens: readonly string[]
}

const GLASS_SUFFIXES = ["filter", "blur", "opacity"] as const

function resolvePaintSummaryKeys(paint: PaintSelectionSpec): readonly string[] {
  if (paint.kind === "targets") {
    return paint.targets
  }
  return paintTargets
    .filter((target) => paint.families.includes(target.family))
    .map((target) => target.key)
}

function buildFamilySpec(def: FamilyDefinition): ComponentFamilySpec {
  const shadowKeys = Object.keys(def.shadowTargets)
  const paintSummaryKeys = resolvePaintSummaryKeys(def.paint)
  const derivedGlassPrefixes = glassPrefixesForTargets(paintSummaryKeys)
  const glassPrefixes = [
    ...derivedGlassPrefixes,
    ...(def.sharedGlassPrefixes ?? []).filter(
      (prefix) => !derivedGlassPrefixes.includes(prefix)
    ),
  ]
  const glassTokens = glassPrefixes.flatMap((prefix) =>
    GLASS_SUFFIXES.map((suffix) => prefix + suffix)
  )
  const ornamentTokens = def.ornamentTokens ?? []
  const allTokens = [
    ...new Set([
      ...def.geometryTokens,
      ...shadowKeys,
      ...paintSummaryKeys,
      ...glassTokens,
      ...ornamentTokens,
    ]),
  ]

  return {
    id: def.id,
    label: def.label,
    geometryTokens: def.geometryTokens,
    shadowTargets: def.shadowTargets,
    shadowKeys,
    paint: def.paint,
    paintSummaryKeys,
    glassPrefixes,
    ornamentTokens,
    allTokens,
  }
}

export const SHARED_SHADOW_TARGETS: Readonly<Record<string, string>> = {
  "tm-surface-shadow": "Shared panels",
  "tm-control-shadow": "Shared controls",
}

export const SHARED_SHADOW_KEYS: readonly string[] = Object.keys(
  SHARED_SHADOW_TARGETS
)

export const COMPONENT_FAMILY_ORDER: readonly ComponentFamily[] = [
  "buttons",
  "inputs",
  "cards",
  "menus",
  "segmented",
  "switches",
] as const

export const COMPONENT_FAMILIES: Readonly<
  Record<ComponentFamily, ComponentFamilySpec>
> = {
  buttons: buildFamilySpec({
    id: "buttons",
    label: "Buttons",
    geometryTokens: [
      "tm-button-height",
      "tm-button-height-xs",
      "tm-button-height-sm",
      "tm-button-height-lg",
      "tm-button-radius",
      "tm-button-radius-xs",
      "tm-button-radius-sm",
      "tm-button-radius-lg",
      "tm-button-padding",
      "tm-button-padding-xs",
      "tm-button-padding-sm",
      "tm-button-padding-lg",
      "tm-button-size",
    ],
    shadowTargets: {
      "tm-button-primary-shadow": "Primary button",
      "tm-button-secondary-shadow": "Secondary button",
      "tm-button-outline-shadow": "Outline button",
      "tm-button-destructive-shadow": "Destructive button",
      "tm-pressed-shadow": "Button press",
    },
    paint: {
      kind: "families",
      families: ["tm-primary-image", "tm-secondary-image"],
      defaultTarget: "tm-primary-image",
    },
  }),
  inputs: buildFamilySpec({
    id: "inputs",
    label: "Inputs & Selects",
    geometryTokens: [
      "tm-input-height",
      "tm-input-radius",
      "tm-input-padding",
      "tm-input-gap",
      "tm-select-height",
      "tm-select-height-sm",
      "tm-select-radius",
      "tm-select-radius-sm",
      "tm-select-padding",
      "tm-select-padding-sm",
      "tm-select-padding-end",
      "tm-select-padding-end-sm",
    ],
    shadowTargets: {
      "tm-field-shadow": "Fields",
      "tm-select-shadow": "Select",
    },
    paint: {
      kind: "families",
      families: ["tm-field-image"],
      defaultTarget: "tm-field-image",
    },
  }),
  cards: buildFamilySpec({
    id: "cards",
    label: "Cards",
    geometryTokens: [
      "tm-card-fill",
      "tm-card-radius",
      "tm-card-space",
      "tm-card-space-sm",
      "tm-card-width",
      "tm-card-border",
    ],
    shadowTargets: {
      "tm-card-shadow": "Card",
    },
    paint: {
      kind: "targets",
      targets: ["tm-card-image"],
      defaultTarget: "tm-card-image",
    },
    ornamentTokens: [
      "tm-finish-frame",
      "tm-card-frame",
      "tm-frame-shape",
      "tm-frame-radius",
      "tm-finish-cut",
      "tm-finish-inset",
      "tm-finish-width",
      "tm-frame-style",
      "tm-frame-color",
      "tm-frame-opacity",
      "tm-frame-image",
      "tm-card-rule",
      "tm-finish-color",
      "tm-title-rule-height",
      "tm-title-rule-image",
      "tm-action-image",
      "tm-action-height",
      "tm-action-mask-image",
    ],
  }),
  menus: buildFamilySpec({
    id: "menus",
    label: "Menus & Dialogs",
    geometryTokens: ["tm-menu-radius", "tm-dialog-radius"],
    shadowTargets: {
      "tm-menu-shadow": "Menu",
      "tm-dialog-shadow": "Dialog",
    },
    paint: {
      kind: "targets",
      targets: ["tm-menu-image", "tm-dialog-image"],
      defaultTarget: "tm-menu-image",
    },
    ornamentTokens: ["tm-dialog-frame", "tm-dialog-rule", "tm-finish-color"],
  }),
  segmented: buildFamilySpec({
    id: "segmented",
    label: "Segmented",
    geometryTokens: [
      "tm-segment-fill",
      "tm-segment-padding",
      "tm-segment-gap",
      "tm-segment-cut",
      "tm-glint-color",
      "tm-segment-active-fill",
      "tm-segment-active-foreground",
      "tm-segment-button-active-fill",
      "tm-segment-button-active-foreground",
      "tm-segment-toggle-active-fill",
      "tm-segment-toggle-active-foreground",
      "tm-segment-tab-active-fill",
      "tm-segment-tab-active-foreground",
    ],
    shadowTargets: {
      "tm-segment-shadow": "Grouped choices",
      "tm-segment-rest-shadow": "Resting choices",
      "tm-tab-shadow": "Active tab",
    },
    paint: {
      kind: "families",
      families: ["tm-selected-image"],
      defaultTarget: "tm-selected-image",
    },
    sharedGlassPrefixes: ["tm-finish-"],
  }),
  switches: buildFamilySpec({
    id: "switches",
    label: "Switches & Sliders",
    geometryTokens: [
      "tm-switch-on-fill",
      "tm-switch-off-fill",
      "tm-thumb-fill",
    ],
    shadowTargets: {
      "tm-switch-shadow": "Switch track",
      "tm-thumb-shadow": "Switch thumb",
      "tm-slider-shadow": "Slider thumb",
    },
    paint: {
      kind: "families",
      families: ["tm-switch-image", "tm-thumb-image", "tm-range-image"],
      defaultTarget: "tm-switch-image",
    },
  }),
}

export const componentFamilyList: readonly ComponentFamilySpec[] =
  COMPONENT_FAMILY_ORDER.map((id) => COMPONENT_FAMILIES[id])

export function isComponentFamily(value: unknown): value is ComponentFamily {
  return typeof value === "string" && Object.hasOwn(COMPONENT_FAMILIES, value)
}

export const SHADOW_TARGET_LABELS: Readonly<Record<string, string>> =
  Object.fromEntries([
    ...Object.entries(SHARED_SHADOW_TARGETS),
    ...componentFamilyList.flatMap((spec) =>
      Object.entries(spec.shadowTargets)
    ),
  ])
