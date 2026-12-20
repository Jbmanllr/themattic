import {
  converter,
  formatHex,
  formatHex8,
  wcagContrast,
  type Rgb,
} from "culori"
import {
  clamp,
  createVarResolver,
  mapToSrgb,
  parseCssColor,
  type VarResolver,
} from "../color.ts"
import {
  compile,
  rgb as lchToRgb,
  roles,
  zoneKey,
  type Plan,
  type Role,
  type Surface,
} from "../chroma.ts"
import { colorPairs, foregroundOf, titleOf } from "../model.ts"
import type { Mode, Tokens } from "../types.ts"
import type {
  ContrastAffectedPair,
  ContrastCategory,
  ContrastPairResult,
  ContrastStatus,
} from "./types.ts"

export { clamp, lchToRgb }

const toRgb = converter("rgb")

const toByte = (x: number) => Math.round(clamp(x) * 255)

const quantizeChannel = (x: number) => toByte(x) / 255

function quantizeRgb(color: Rgb): Rgb {
  return {
    mode: "rgb",
    r: quantizeChannel(color.r),
    g: quantizeChannel(color.g),
    b: quantizeChannel(color.b),
    alpha: clamp(color.alpha ?? 1),
  }
}

/**
 * Source-over compositing in 8 bits: each color and each alpha is rounded to
 * 8 bits, then one rounded source-over. A stack composites bottom-up, every
 * level this way.
 *
 * An approximation, not an exact model of either engine: on a translucent
 * color Chromium and WebKit each round differently and paint up to 2 channel
 * steps apart from each other.
 */
function quantizedOver(front: Rgb, back: Rgb): Rgb {
  const af = toByte(front.alpha ?? 1)
  const backWeight = toByte(back.alpha ?? 1) * (255 - af)
  // Alpha out, in units of 1/255²: integer math leaves no rounding ties.
  const aOut = af * 255 + backWeight
  if (aOut <= 0) return { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 }
  const mix = (f: number, b: number) =>
    Math.round((toByte(f) * af * 255 + toByte(b) * backWeight) / aOut) / 255
  return {
    mode: "rgb",
    r: mix(front.r, back.r),
    g: mix(front.g, back.g),
    b: mix(front.b, back.b),
    alpha: aOut / (255 * 255),
  }
}

export function rgbToHex(color: Rgb): string {
  const q = quantizeRgb(color)
  return (q.alpha ?? 1) >= 1 - 1e-6 ? formatHex(q) : formatHex8(q)
}

export function scaleAlpha(color: Rgb, factor: number): Rgb {
  return {
    ...color,
    alpha: clamp((color.alpha ?? 1) * factor),
  }
}

function parseColorLeaf(
  expr: string,
  outOfSrgb: "clip" | "map"
): Rgb | undefined {
  const trimmed = expr.trim()
  if (!trimmed) return undefined
  const parsed = parseCssColor(trimmed)
  if (!parsed) return undefined
  const rawRgb = toRgb(parsed)
  if (
    !rawRgb ||
    !Number.isFinite(rawRgb.r) ||
    !Number.isFinite(rawRgb.g) ||
    !Number.isFinite(rawRgb.b)
  ) {
    return undefined
  }
  const srgb = outOfSrgb === "map" ? mapToSrgb(parsed) : rawRgb
  return {
    mode: "rgb",
    r: clamp(srgb.r),
    g: clamp(srgb.g),
    b: clamp(srgb.b),
    alpha: clamp(parsed.alpha ?? 1),
  }
}

/**
 * The sRGB color the browser paints for a standalone CSS color on an sRGB
 * output: Chromium and WebKit clip a color outside sRGB per channel, they do
 * not gamut-map it. The contrast audits and their solvers measure this color.
 */
export function parsePaintedColor(expr: string): Rgb | undefined {
  return parseColorLeaf(expr, "clip")
}

/**
 * The sRGB color an export writes for a standalone CSS color: outside sRGB it
 * is gamut-mapped in OKLCH (`mapToSrgb`). Only a caller that writes a color
 * reads this.
 */
export function parseMappedColor(expr: string): Rgb | undefined {
  return parseColorLeaf(expr, "map")
}

export function createResolver(tokens: Tokens): VarResolver<Rgb> {
  return createVarResolver<Rgb>(tokens, {
    parseLeaf: parsePaintedColor,
  })
}

export const EDIT_SLOT = Symbol("editToken")
export type ResolvedSlot = Rgb | typeof EDIT_SLOT | undefined

export function createEditAwareSlots(tokens: Tokens, editToken: string) {
  const resolver = createVarResolver<Rgb | typeof EDIT_SLOT>(tokens, {
    parseLeaf: parsePaintedColor,
    override: (key) =>
      key === editToken ? { hit: true, value: EDIT_SLOT } : undefined,
  })
  return (k: string): ResolvedSlot => resolver.key(k)
}

/**
 * Resolve a single CSS token key from a token map, following `var(--x)` alias
 * chains and returning the sRGB color the browser paints on an sRGB output, or
 * `undefined` if unresolvable.
 */
export function resolveTokenColor(
  tokens: Tokens,
  key: string
): Rgb | undefined {
  return createResolver(tokens).key(key)
}

export function compositeBackdrop(
  layers: (Rgb | undefined)[]
): Rgb | undefined {
  // layers ordered top-to-bottom (e.g. [card, background])
  let acc: Rgb | undefined
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    if (!layer) return undefined
    acc = acc ? quantizedOver(layer, acc) : quantizeRgb(layer)
  }
  return acc
}

function computeOpaqueContrast(
  fg: Rgb,
  bg: Rgb
): { score: number; renderedFg: Rgb; opaqueBg: Rgb } | undefined {
  const opaqueBg = quantizeRgb(bg)
  if ((opaqueBg.alpha ?? 1) < 1 - 1e-6) return undefined
  const renderedFg = quantizedOver(fg, opaqueBg)
  return { score: wcagContrast(renderedFg, opaqueBg), renderedFg, opaqueBg }
}

export function evaluateColors(
  fg: Rgb | undefined,
  bg: Rgb | undefined,
  target: number
): {
  score: number | null
  status: ContrastStatus
  fgHex: string | null
  bgHex: string | null
  note?: string
} {
  if (!fg || !bg) {
    return {
      score: null,
      status: "unknown",
      fgHex: fg ? rgbToHex(fg) : null,
      bgHex: bg ? rgbToHex(bg) : null,
      note: "Unresolvable color expression or missing token.",
    }
  }
  const computed = computeOpaqueContrast(fg, bg)
  if (!computed) {
    return {
      score: null,
      status: "unknown",
      fgHex: rgbToHex(fg),
      bgHex: rgbToHex(quantizeRgb(bg)),
      note: "Background is translucent over an unknown backdrop.",
    }
  }
  return {
    score: computed.score,
    status: computed.score >= target ? "pass" : "fail",
    fgHex: rgbToHex(computed.renderedFg),
    bgHex: rgbToHex(computed.opaqueBg),
  }
}

export function passesContrastNumeric(
  fg: Rgb | undefined,
  bg: Rgb | undefined,
  target: number,
  margin: number
): boolean {
  if (!fg || !bg) return false
  const computed = computeOpaqueContrast(fg, bg)
  return computed !== undefined && computed.score >= target - margin
}

function isActiveToken(tokens: Tokens, key: string): boolean {
  const v = tokens[key]?.trim()
  return Boolean(v && v.toLowerCase() !== "initial")
}

export function summarizePairs(pairs: readonly ContrastPairResult[]) {
  let passed = 0
  let failed = 0
  let unknown = 0
  for (const p of pairs) {
    if (p.status === "pass") passed++
    else if (p.status === "fail") failed++
    else unknown++
  }
  return { passed, failed, unknown }
}

export function diffAffectedPairs(
  before: readonly ContrastPairResult[],
  after: readonly ContrastPairResult[]
): ContrastAffectedPair[] {
  const beforeMap = new Map(before.map((p) => [p.id, p]))
  const affected: ContrastAffectedPair[] = []
  for (const next of after) {
    const prev = beforeMap.get(next.id)
    if (!prev) continue
    const scoreChanged =
      prev.score === null || next.score === null
        ? prev.score !== next.score
        : Math.abs(prev.score - next.score) >= 0.005
    if (prev.status !== next.status || scoreChanged) {
      affected.push({
        pairId: next.id,
        label: next.label,
        zone: next.kind === "generated" ? next.zone : undefined,
        target: next.target,
        beforeScore: prev.score,
        afterScore: next.score,
        beforeStatus: prev.status,
        afterStatus: next.status,
      })
    }
  }
  return affected
}

type HoverSpec = {
  bgToken: string
  label: string
  fgCandidates: readonly string[]
}

const hoverOverrideSpecs: readonly HoverSpec[] = [
  {
    bgToken: "tm-action-primary-hover",
    label: "Primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-button-primary-hover",
    label: "Button primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-action-secondary-hover",
    label: "Secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-button-secondary-hover",
    label: "Button secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-action-neutral-hover",
    label: "Neutral hover",
    fgCandidates: ["tm-action-neutral-hover-foreground", "foreground"],
  },
  {
    bgToken: "tm-button-outline-hover",
    label: "Outline hover",
    fgCandidates: [
      "tm-button-outline-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-button-ghost-hover",
    label: "Ghost hover",
    fgCandidates: [
      "tm-button-ghost-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-action-destructive-hover",
    label: "Destructive hover",
    fgCandidates: ["destructive"],
  },
  {
    bgToken: "tm-button-destructive-hover",
    label: "Button destructive hover",
    fgCandidates: ["destructive"],
  },
]

const uiBorderPairs: readonly {
  id: string
  fgToken: string
  bgToken: string
  backdrop?: string
  label: string
}[] = [
  {
    id: "tokens:border",
    fgToken: "border",
    bgToken: "background",
    label: "Border on background",
  },
  {
    id: "tokens:input",
    fgToken: "input",
    bgToken: "background",
    label: "Input on background",
  },
  {
    id: "tokens:ring",
    fgToken: "ring",
    bgToken: "background",
    label: "Ring on background",
  },
  {
    id: "tokens:sidebar-border",
    fgToken: "sidebar-border",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar border on sidebar",
  },
  {
    id: "tokens:sidebar-ring",
    fgToken: "sidebar-ring",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar ring on sidebar",
  },
]

export type TokensPairSpec = {
  id: string
  label: string
  category: ContrastCategory
  target: number
  fgToken: string
  bgToken: string
  editToken: string
  priority: number
  bgStack: readonly string[]
  fgAlphaScale?: number
  topBgAlphaScale?: number
}

export function buildTokensPairSpecs(
  tokens: Tokens,
  mode: Mode
): TokensPairSpec[] {
  const specs: TokensPairSpec[] = []

  for (const surfaceKey of colorPairs) {
    const fgKey = foregroundOf(surfaceKey)
    const bgStack =
      surfaceKey === "background"
        ? ["background"]
        : surfaceKey === "sidebar-primary" || surfaceKey === "sidebar-accent"
          ? [surfaceKey, "sidebar", "background"]
          : [surfaceKey, "background"]
    specs.push({
      id: `tokens:${fgKey}`,
      label: `${titleOf(fgKey)} on ${titleOf(surfaceKey).toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken: fgKey,
      bgToken: surfaceKey,
      editToken: fgKey,
      priority: 2,
      bgStack,
    })
  }

  const tintAlpha = mode === "dark" ? 0.2 : 0.1
  specs.push({
    id: "tokens:destructive-tint",
    label:
      mode === "dark"
        ? "Destructive on 20% destructive tint"
        : "Destructive on 10% destructive tint",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "destructive",
    editToken: "destructive",
    priority: 0,
    bgStack: ["destructive", "background"],
    topBgAlphaScale: tintAlpha,
  })
  specs.push({
    id: "tokens:destructive-alert",
    label: "Destructive (90%) on card",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "card",
    editToken: "destructive",
    priority: 1,
    bgStack: ["card", "background"],
    fgAlphaScale: 0.9,
  })

  for (const spec of hoverOverrideSpecs) {
    if (!isActiveToken(tokens, spec.bgToken)) continue
    const fgToken =
      spec.fgCandidates.find((k) => isActiveToken(tokens, k)) ??
      spec.fgCandidates[spec.fgCandidates.length - 1]
    specs.push({
      id: `tokens:${spec.bgToken}`,
      label: `${titleOf(fgToken)} on ${spec.label.toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken,
      bgToken: spec.bgToken,
      editToken: spec.bgToken,
      priority: 3,
      bgStack: [spec.bgToken, "background"],
    })
  }

  for (const spec of uiBorderPairs) {
    specs.push({
      id: spec.id,
      label: spec.label,
      category: "ui",
      target: 3,
      fgToken: spec.fgToken,
      bgToken: spec.bgToken,
      editToken: spec.fgToken,
      priority: 2,
      bgStack: spec.backdrop ? [spec.bgToken, spec.backdrop] : ["background"],
    })
  }

  return specs
}

export const generatedPairSpecs: readonly [
  Role,
  Role,
  number,
  ContrastCategory,
][] = [
  ["text", "surface", 4.5, "text"],
  ["muted", "surface", 4.5, "text"],
  ["text", "field", 4.5, "text"],
  ["ink", "control", 4.5, "text"],
  ["ink", "hover", 4.5, "text"],
  ["onPrimary", "primary", 4.5, "text"],
  ["onPrimary", "actionHover", 4.5, "text"],
  ["fieldEdge", "surface", 3, "ui"],
  ["fieldHover", "surface", 3, "ui"],
  ["ring", "surface", 3, "ui"],
]

const directRolePriorities: Partial<Record<Role, readonly string[]>> = {
  primary: ["tm-button-primary"],
  onPrimary: ["tm-button-foreground"],
  actionHover: ["tm-button-primary-hover", "tm-action-primary-hover"],
  control: ["tm-button-secondary-fill", "tm-action-secondary-fill"],
  hover: ["tm-button-secondary-hover", "tm-action-secondary-hover"],
  ink: ["tm-button-secondary-foreground"],
  field: ["tm-field-fill"],
  fieldEdge: ["tm-field-border"],
  fieldHover: ["tm-field-hover-border"],
}

export type ZoneDirectState = {
  locked: Set<Role>
  unresolved: Set<Role>
  overrideRgb: Partial<Record<Role, Rgb | undefined>>
}

export function findDirectOverrideKey(
  zone: Surface,
  role: Role,
  direct: Tokens
): string | undefined {
  for (const key of directRolePriorities[role] ?? []) {
    if (isActiveToken(direct, key)) return key
  }
  const zk = zoneKey(zone, role)
  return isActiveToken(direct, zk) ? zk : undefined
}

export function resolveZoneDirectState(
  zone: Surface,
  direct: Tokens,
  resolve: VarResolver<Rgb>
): ZoneDirectState {
  const locked = new Set<Role>()
  const unresolved = new Set<Role>()
  const overrideRgb: Partial<Record<Role, Rgb | undefined>> = {}

  for (const role of roles) {
    const overrideKey = findDirectOverrideKey(zone, role, direct)
    if (overrideKey) {
      locked.add(role)
      const parsed = resolve.expr(direct[overrideKey])
      if (parsed) {
        overrideRgb[role] = parsed
      } else {
        overrideRgb[role] = undefined
        unresolved.add(role)
      }
    }
  }

  return { locked, unresolved, overrideRgb }
}

export function directHasVarRef(direct: Tokens): boolean {
  for (const value of Object.values(direct)) {
    if (value && /\bvar\s*\(/i.test(value)) return true
  }
  return false
}

export function createGeneratedResolver(
  plan: Plan,
  mode: Mode,
  direct: Tokens,
  resolvedModeTokens?: Tokens,
  needsCompile = directHasVarRef(direct)
): VarResolver<Rgb> {
  if (!needsCompile) {
    return createResolver({
      ...(resolvedModeTokens ?? {}),
      ...direct,
    })
  }
  return createResolver({
    ...(resolvedModeTokens ?? {}),
    ...compile(plan, mode),
    ...direct,
  })
}
