import {
  activeEditedKeys,
  hasActiveGlass,
  paintTargetByKey,
  resolvePaint,
  type Mode,
  type PaintTarget,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { componentFamilyList } from "./componentFamilies.ts"
import { parseLayers } from "./gradients.ts"
import { layers, off } from "./shadows.ts"
import type { ComponentFamily } from "./types.ts"

export function familyOverrideMap(
  edits: Theme,
  mode: Mode,
  darkOwned?: Readonly<Tokens>
): Record<ComponentFamily, boolean> {
  const active = activeEditedKeys(edits, mode, darkOwned)
  const overrides = {} as Record<ComponentFamily, boolean>
  for (const spec of componentFamilyList) {
    overrides[spec.id] = spec.allTokens.some((k) => active.has(k))
  }
  return overrides
}

export function isFrameEnabled(
  tokens: Tokens,
  kind: "card" | "dialog"
): boolean {
  const own = tokens[`tm-${kind}-frame`]
  const effective = own && own !== "initial" ? own : tokens["tm-finish-frame"]
  return effective === "block"
}

export function shadowSummary(
  tokens: Tokens,
  keys: readonly string[]
): { label: string; active: boolean } {
  let maxLayers = 0
  let hasCustom = false
  let hasNone = false
  for (const key of keys) {
    const val = tokens[key]
    if (!val || val === "initial") continue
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
  if (hasNone) return { label: "Off", active: false }
  return { label: "Auto", active: false }
}

export function paintSummary(
  tokens: Tokens,
  targetKeys: readonly string[],
  glassPrefixes: readonly string[] = []
): { label: string; active: boolean } {
  const hasGlass = hasActiveGlass(tokens, glassPrefixes)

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

function hasActiveBorderWidth(raw: string | undefined): boolean {
  if (!raw) return false
  const trimmed = raw.trim()
  const lower = trimmed.toLowerCase()
  if (!lower || lower === "none" || lower === "initial") return false
  return trimmed.split(/\s+/).some((part) => {
    const n = parseFloat(part)
    return Number.isNaN(n) ? true : n > 0
  })
}

export function ornamentsSummary(
  tokens: Tokens,
  kind: "card" | "dialog"
): { label: string; active: boolean } {
  const frameOn = isFrameEnabled(tokens, kind)
  const edgeOn = hasActiveBorderWidth(tokens[`tm-${kind}-rule`])
  if (kind === "card") {
    const titleOn = Boolean(
      tokens["tm-title-rule-height"] &&
      parseFloat(tokens["tm-title-rule-height"]) > 0
    )
    const artVal = tokens["tm-action-image"]
    const artOn = Boolean(artVal && artVal !== "none" && artVal !== "initial")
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
