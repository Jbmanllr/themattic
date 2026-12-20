import { wcagContrast, type Rgb } from "culori"
import { clamp, formatPaintedHex, OPAQUE_ALPHA } from "../color.ts"
import { labels } from "../surfacePlanEdit.ts"
import type { Role, Surface } from "../surfaceSpec.ts"
import type {
  ContrastCategory,
  ContrastPairResult,
  ContrastStatus,
  GeneratedContrastPairResult,
  SurfaceContrastSummary,
} from "./types.ts"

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
export function quantizedOver(front: Rgb, back: Rgb): Rgb {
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
  if ((opaqueBg.alpha ?? 1) < OPAQUE_ALPHA) return undefined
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
      fgHex: fg ? formatPaintedHex(fg) : null,
      bgHex: bg ? formatPaintedHex(bg) : null,
      note: "Unresolvable color expression or missing token.",
    }
  }
  const computed = computeOpaqueContrast(fg, bg)
  if (!computed) {
    return {
      score: null,
      status: "unknown",
      fgHex: formatPaintedHex(fg),
      bgHex: formatPaintedHex(bg),
      note: "Background is translucent over an unknown backdrop.",
    }
  }
  return {
    score: computed.score,
    status: computed.score >= target ? "pass" : "fail",
    fgHex: formatPaintedHex(computed.renderedFg),
    bgHex: formatPaintedHex(computed.opaqueBg),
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

export type ZoneDirectState = {
  locked: Set<Role>
  unresolved: Set<Role>
  overrideRgb: Partial<Record<Role, Rgb | undefined>>
}

export function evaluateSurfaceRgb(
  effectiveRgb: Partial<Record<Role, Rgb | undefined>>,
  zone: Surface,
  zoneState?: ZoneDirectState
): SurfaceContrastSummary {
  const locked = zoneState?.locked
  const unresolved = zoneState?.unresolved

  const surfaceRgb = effectiveRgb.surface
  const surfacePairs: GeneratedContrastPairResult[] = []

  for (const [fgRole, bgRole, target, category] of generatedPairSpecs) {
    const fgRgb = effectiveRgb[fgRole]
    const bgRgb =
      bgRole === "surface"
        ? surfaceRgb
        : compositeBackdrop([effectiveRgb[bgRole], surfaceRgb])

    const pinned = locked
      ? locked.has(fgRole) ||
        locked.has(bgRole) ||
        (locked.has("surface") &&
          (bgRole === "surface" ||
            (effectiveRgb[bgRole] !== undefined &&
              (effectiveRgb[bgRole].alpha ?? 1) < OPAQUE_ALPHA)))
      : false

    const evaluated =
      unresolved &&
      (unresolved.has(fgRole) ||
        unresolved.has(bgRole) ||
        unresolved.has("surface"))
        ? {
            score: null,
            status: "unknown" as const,
            fgHex: fgRgb ? formatPaintedHex(fgRgb) : null,
            bgHex: bgRgb ? formatPaintedHex(bgRgb) : null,
            note: "Direct CSS override could not be resolved to a solid color.",
          }
        : evaluateColors(fgRgb, bgRgb, target)

    surfacePairs.push({
      kind: "generated",
      id: `generated:${zone}:${fgRole}:${bgRole}`,
      label: `${labels[fgRole]} on ${labels[bgRole].toLowerCase()}`,
      category,
      target,
      zone,
      fgRole,
      bgRole,
      jump: { kind: "surface", zone, role: fgRole },
      pinned,
      ...evaluated,
    })
  }

  const counts = summarizePairs(surfacePairs)
  return { zone, pairs: surfacePairs, ...counts }
}
