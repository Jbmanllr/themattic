import type { Rgb } from "culori"
import {
  formatPaintedHex,
  toExportedSrgb,
  toPaintedSrgb,
  type VarResolver,
} from "../color.ts"
import {
  compute,
  labels,
  matrix,
  roles,
  zones,
  type Role,
  type Row,
  type Surface,
  type SurfacePlan,
} from "../chroma.ts"
import { directTokens } from "../colorTheme.ts"
import type { Mode, Tokens } from "../types.ts"
import {
  buildTokensPairSpecs,
  compositeBackdrop,
  createGeneratedResolver,
  createResolver,
  directHasVarRef,
  evaluateColors,
  generatedPairSpecs,
  resolveZoneDirectState,
  scaleAlpha,
  summarizePairs,
  type ZoneDirectState,
} from "./resolve.ts"
import type {
  DtcgSummary,
  GeneratedContrastAudit,
  GeneratedContrastPairResult,
  SurfaceContrastSummary,
  TokensContrastAudit,
  TokensContrastPairResult,
} from "./types.ts"

export function auditTokensMode(
  tokens: Tokens,
  mode: Mode
): TokensContrastAudit {
  const resolve = createResolver(tokens)
  const pairs: TokensContrastPairResult[] = buildTokensPairSpecs(
    tokens,
    mode
  ).map((spec) => {
    const rawFg = resolve.key(spec.fgToken)
    const fg =
      rawFg && spec.fgAlphaScale !== undefined
        ? scaleAlpha(rawFg, spec.fgAlphaScale)
        : rawFg
    const bg = compositeBackdrop(
      spec.bgStack.map((token, idx) => {
        const layer = resolve.key(token)
        return layer && idx === 0 && spec.topBgAlphaScale !== undefined
          ? scaleAlpha(layer, spec.topBgAlphaScale)
          : layer
      })
    )
    return {
      kind: "tokens",
      id: spec.id,
      label: spec.label,
      category: spec.category,
      target: spec.target,
      fgToken: spec.fgToken,
      bgToken: spec.bgToken,
      jump: { kind: "token", token: spec.editToken },
      ...evaluateColors(fg, bg, spec.target),
    }
  })

  return { mode, pairs, ...summarizePairs(pairs) }
}

function evaluateSurfaceRgb(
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
              (effectiveRgb[bgRole].alpha ?? 1) < 1)))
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

function evaluateSurfaceRow(
  row: Row,
  zone: Surface,
  zoneState?: ZoneDirectState
): SurfaceContrastSummary {
  const locked = zoneState?.locked
  const overrideRgb = zoneState?.overrideRgb

  const effectiveRgb: Partial<Record<Role, Rgb | undefined>> = {}
  for (const role of roles) {
    effectiveRgb[role] =
      locked && locked.has(role)
        ? overrideRgb?.[role]
        : toPaintedSrgb(row[role])
  }

  return evaluateSurfaceRgb(effectiveRgb, zone, zoneState)
}

/**
 * Audit all 10 WCAG contrast pairs (7 text @ 4.5:1, 3 UI @ 3:1) for a single
 * computed Surface `Row` using canonical 8-bit quantized sRGB compositing.
 */
export function auditSurfaceRow(
  row: Row,
  zone: Surface = "page"
): SurfaceContrastSummary {
  return evaluateSurfaceRow(row, zone)
}

export function auditSingleSurface(
  plan: SurfacePlan,
  mode: Mode,
  zone: Surface,
  direct: Tokens,
  resolve: VarResolver<Rgb>,
  rowOverride?: Row
): SurfaceContrastSummary {
  const row = rowOverride ?? compute(plan, mode, zone)
  const zoneState = resolveZoneDirectState(zone, direct, resolve)
  return evaluateSurfaceRow(row, zone, zoneState)
}

export type GeneratedAuditContext = {
  audit: GeneratedContrastAudit
  rows: Record<Surface, Row>
  direct: Tokens
  needsCompile: boolean
  resolve: VarResolver<Rgb>
}

export function auditGeneratedModeWithContext(
  plan: SurfacePlan,
  mode: Mode,
  edits: Tokens,
  resolvedModeTokens?: Tokens
): GeneratedAuditContext {
  const rows = matrix(plan, mode)
  const direct = directTokens(edits)
  const needsCompile = directHasVarRef(direct)
  const resolve = createGeneratedResolver(
    plan,
    mode,
    direct,
    resolvedModeTokens,
    needsCompile
  )

  const summaryFor = (zone: Surface) =>
    auditSingleSurface(plan, mode, zone, direct, resolve, rows[zone])

  const bySurface: Record<Surface, SurfaceContrastSummary> = {
    page: summaryFor("page"),
    dialog: summaryFor("dialog"),
    menu: summaryFor("menu"),
    card: summaryFor("card"),
    sidebar: summaryFor("sidebar"),
    selected: summaryFor("selected"),
    tooltip: summaryFor("tooltip"),
  }

  const allPairs: GeneratedContrastPairResult[] = []
  let totalPassed = 0
  let totalFailed = 0
  let totalUnknown = 0

  for (const zone of zones) {
    const summary = bySurface[zone]
    allPairs.push(...summary.pairs)
    totalPassed += summary.passed
    totalFailed += summary.failed
    totalUnknown += summary.unknown
  }

  return {
    audit: {
      mode,
      surfaces: bySurface,
      allPairs,
      totalPassed,
      totalFailed,
      totalUnknown,
    },
    rows,
    direct,
    needsCompile,
    resolve,
  }
}

export function auditGeneratedMode(
  plan: SurfacePlan,
  mode: Mode,
  edits: Tokens,
  resolvedModeTokens?: Tokens
): GeneratedContrastAudit {
  return auditGeneratedModeWithContext(plan, mode, edits, resolvedModeTokens)
    .audit
}

type DtcgColorEntry = {
  $type: "color"
  $value: {
    colorSpace: "srgb"
    components: [number, number, number]
    alpha: number
    hex: string
  }
}

/**
 * Serialize a Generated `SurfacePlan` to W3C DTCG JSON alongside the count of tokens
 * gamut-mapped to sRGB and unified quantized WCAG contrast counts across all
 * 7 Surfaces × 15 roles from a single `toExportedSrgb` pass per Role. The
 * contrast counts read the sRGB colors the file contains, so an out-of-sRGB
 * color counts as it was gamut-mapped.
 */
export function summarizeDtcg(plan: SurfacePlan, mode: Mode): DtcgSummary {
  const rows = matrix(plan, mode)
  let gamutMappedCount = 0
  let belowTarget = 0
  let unknownCount = 0
  const groups: Record<string, Record<string, DtcgColorEntry>> = {}

  for (const zone of zones) {
    const row = rows[zone]
    const zoneRgb: Partial<Record<Role, Rgb | undefined>> = {}
    const group: Record<string, DtcgColorEntry> = {}

    for (const role of roles) {
      const value = row[role]
      const exported = toExportedSrgb(value)
      if (!exported) {
        zoneRgb[role] = undefined
        continue
      }
      const { rgb, gamutMapped } = exported
      if (gamutMapped) gamutMappedCount++
      zoneRgb[role] = rgb
      group[role] = {
        $type: "color",
        $value: {
          colorSpace: "srgb",
          components: [rgb.r, rgb.g, rgb.b],
          alpha: value[3],
          hex: formatPaintedHex(rgb, { alpha: false }),
        },
      }
    }

    groups[zone] = group
    const summary = evaluateSurfaceRgb(zoneRgb, zone)
    belowTarget += summary.failed
    unknownCount += summary.unknown
  }

  return {
    data: JSON.stringify(groups, null, 2),
    tokenCount: zones.length * roles.length,
    gamutMappedCount,
    belowTarget,
    unknownCount,
  }
}
