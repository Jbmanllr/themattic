import { off, layers } from "../shadows.ts"
import { parseLayers } from "../gradients.ts"
import {
  paintTargetByKey,
  resolvePaint,
  type Mode,
  type PaintTarget,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { activeEditedKeys } from "../editor.ts"
import {
  COMPONENT_FAMILIES,
  glassPrefixesForTargets,
} from "./componentFamilies.ts"
import type { ComponentFamily } from "./types.ts"

export const componentFamilyTokens: Record<ComponentFamily, readonly string[]> =
  {
    buttons: COMPONENT_FAMILIES.buttons.allTokens,
    inputs: COMPONENT_FAMILIES.inputs.allTokens,
    cards: COMPONENT_FAMILIES.cards.allTokens,
    menus: COMPONENT_FAMILIES.menus.allTokens,
    segmented: COMPONENT_FAMILIES.segmented.allTokens,
    switches: COMPONENT_FAMILIES.switches.allTokens,
  }

export { activeEditedKeys, glassPrefixesForTargets }

export function familyOverrideMap(
  edits: Theme,
  mode: Mode,
  darkOwned?: Readonly<Tokens>
): Record<ComponentFamily, boolean> {
  const active = activeEditedKeys(edits, mode, darkOwned)
  return {
    buttons: COMPONENT_FAMILIES.buttons.allTokens.some((k) => active.has(k)),
    inputs: COMPONENT_FAMILIES.inputs.allTokens.some((k) => active.has(k)),
    cards: COMPONENT_FAMILIES.cards.allTokens.some((k) => active.has(k)),
    menus: COMPONENT_FAMILIES.menus.allTokens.some((k) => active.has(k)),
    segmented: COMPONENT_FAMILIES.segmented.allTokens.some((k) =>
      active.has(k)
    ),
    switches: COMPONENT_FAMILIES.switches.allTokens.some((k) => active.has(k)),
  }
}

export function shadowSummary(
  tokens: Tokens,
  keys: readonly string[]
): { label: string; active: boolean } {
  let maxLayers = 0
  let hasCustom = false
  let hasNone = false
  let anyExplicit = false
  for (const key of keys) {
    const val = tokens[key]
    if (!val || val === "initial") continue
    anyExplicit = true
    if (val === off || val === "none") {
      hasNone = true
      continue
    }
    const parsed = layers(val)
    if (parsed && parsed.length > 0) {
      maxLayers = Math.max(maxLayers, parsed.length)
    } else if (!parsed) {
      hasCustom = true
    }
  }
  if (maxLayers > 0) {
    return {
      label: maxLayers === 1 ? "1 layer" : `${maxLayers} layers`,
      active: true,
    }
  }
  if (hasCustom) return { label: "Custom", active: true }
  if (hasNone && anyExplicit) return { label: "Off", active: false }
  return { label: "Auto", active: false }
}

export function paintSummary(
  tokens: Tokens,
  targetKeys: readonly string[],
  glassPrefixes: readonly string[] = []
): { label: string; active: boolean } {
  const hasGlass = glassPrefixes.some((prefix) => {
    const filter = tokens[prefix + "filter"]
    const opacity = tokens[prefix + "opacity"]
    return (
      (filter && filter !== "none" && filter !== "initial") ||
      (opacity && parseFloat(opacity) < 100)
    )
  })

  let maxLayers = 0
  let anyPaint = false
  for (const key of targetKeys) {
    const target: PaintTarget | undefined = paintTargetByKey.get(key)
    if (!target) continue
    const resolved = resolvePaint(target, tokens).value
    if (resolved && resolved !== "none" && resolved !== "initial") {
      const refMatch = /^var\(\s*--([a-z0-9-]+)\s*\)$/i.exec(resolved.trim())
      if (refMatch && paintTargetByKey.has(refMatch[1])) continue
      anyPaint = true
      const count = parseLayers(resolved).length
      if (count > maxLayers) maxLayers = count
    }
  }

  if (hasGlass && anyPaint) return { label: "Glass + Paint", active: true }
  if (hasGlass) return { label: "Glass", active: true }
  if (maxLayers > 0) {
    return {
      label: maxLayers === 1 ? "1 layer" : `${maxLayers} layers`,
      active: true,
    }
  }
  if (anyPaint) return { label: "Custom", active: true }
  return { label: "Auto", active: false }
}

export function ornamentsSummary(
  tokens: Tokens,
  kind: "card" | "dialog"
): { label: string; active: boolean } {
  const frameVal = tokens[`tm-${kind}-frame`] ?? tokens["tm-finish-frame"]
  const frameOn = frameVal === "block"
  const edgeVal = tokens[`tm-${kind}-rule`]
  const edgeOn = Boolean(edgeVal && edgeVal !== "0px" && edgeVal !== "none")
  if (kind === "card") {
    const titleOn = Boolean(
      tokens["tm-title-rule-height"] &&
      parseFloat(tokens["tm-title-rule-height"]) > 0
    )
    const artOn = Boolean(
      tokens["tm-action-image"] && tokens["tm-action-image"] !== "none"
    )
    const activeParts = [
      frameOn ? "Frame" : "",
      edgeOn ? "Edge" : "",
      titleOn ? "Rule" : "",
      artOn ? "Art" : "",
    ].filter(Boolean)
    if (activeParts.length === 0) return { label: "Off", active: false }
    if (activeParts.length === 1) return { label: activeParts[0], active: true }
    return { label: `${activeParts.length} active`, active: true }
  }
  const activeParts = [frameOn ? "Frame" : "", edgeOn ? "Edge" : ""].filter(
    Boolean
  )
  if (activeParts.length === 0) return { label: "Off", active: false }
  return { label: activeParts.join(" · "), active: true }
}
