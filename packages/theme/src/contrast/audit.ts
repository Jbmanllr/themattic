import type { Rgb } from "culori"
import type { VarResolver } from "../color.ts"
import {
  clipped,
  compute,
  fitSrgb,
  formatDtcgRows,
  labels,
  matrix,
  roles,
  zones,
  type Plan,
  type Role,
  type Row,
  type Surface,
} from "../chroma.ts"
import { directTokens } from "../colorTheme.ts"
import { colorPairs, foregroundOf, titleOf } from "../model.ts"
import type { Mode, Tokens } from "../types.ts"
import {
  clamp,
  compositeBackdrop,
  createGeneratedResolver,
  createResolver,
  evaluateColors,
  generatedPairSpecs,
  hoverOverrideSpecs,
  isActiveToken,
  lchToRgb,
  resolveZoneDirectState,
  rgbToHex,
  summarizePairs,
  uiBorderPairs,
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

/**
 * Unified WCAG contrast audit for Tokens mode:
 * - 11 standard shadcn foreground/background pairs @ 4.5:1
 * - 2 Base Nova destructive pairs (10% light / 20% dark tint + 90% on card) @ 4.5:1
 * - Active tm-action-*-hover and tm-button-*-hover override pairs @ 4.5:1
 * - 5 UI border/focus pairs @ 3:1
 */
export function auditTokensMode(
  tokens: Tokens,
  mode: Mode
): TokensContrastAudit {
  const resolve = createResolver(tokens)
  const bgPage = resolve.key("background")
  const bgSidebar = compositeBackdrop([resolve.key("sidebar"), bgPage])
  const pairs: TokensContrastPairResult[] = []

  // 1. 11 standard shadcn foreground/background pairs @ 4.5:1
  for (const surfaceKey of colorPairs) {
    const fgKey = foregroundOf(surfaceKey)
    const fg = resolve.key(fgKey)
    const bg =
      surfaceKey === "background"
        ? bgPage
        : surfaceKey === "sidebar-primary" || surfaceKey === "sidebar-accent"
          ? compositeBackdrop([resolve.key(surfaceKey), bgSidebar])
          : compositeBackdrop([resolve.key(surfaceKey), bgPage])
    const evaluated = evaluateColors(fg, bg, 4.5)
    pairs.push({
      kind: "tokens",
      id: `tokens:${fgKey}`,
      label: `${titleOf(fgKey)} on ${titleOf(surfaceKey).toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken: fgKey,
      bgToken: surfaceKey,
      jump: { kind: "token", token: fgKey },
      ...evaluated,
    })
  }

  // 2. Two Base Nova destructive pairs @ 4.5:1
  const destructiveColor = resolve.key("destructive")
  const tintAlpha = mode === "dark" ? 0.2 : 0.1
  const tintedDestructiveBg =
    destructiveColor && bgPage
      ? compositeBackdrop([
          {
            ...destructiveColor,
            alpha: clamp((destructiveColor.alpha ?? 1) * tintAlpha),
          },
          bgPage,
        ])
      : undefined
  pairs.push({
    kind: "tokens",
    id: "tokens:destructive-tint",
    label:
      mode === "dark"
        ? "Destructive on 20% destructive tint"
        : "Destructive on 10% destructive tint",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "destructive",
    jump: { kind: "token", token: "destructive" },
    ...evaluateColors(destructiveColor, tintedDestructiveBg, 4.5),
  })

  const cardBg = compositeBackdrop([resolve.key("card"), bgPage])
  const destructiveAlertFg = destructiveColor
    ? {
        ...destructiveColor,
        alpha: clamp((destructiveColor.alpha ?? 1) * 0.9),
      }
    : undefined
  pairs.push({
    kind: "tokens",
    id: "tokens:destructive-alert",
    label: "Destructive (90%) on card",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "card",
    jump: { kind: "token", token: "destructive" },
    ...evaluateColors(destructiveAlertFg, cardBg, 4.5),
  })

  // 3. Active hover-override pairs @ 4.5:1
  for (const spec of hoverOverrideSpecs) {
    if (!isActiveToken(tokens, spec.bgToken)) continue
    const fgToken =
      spec.fgCandidates.find((k) => isActiveToken(tokens, k)) ??
      spec.fgCandidates[spec.fgCandidates.length - 1]
    const fg = resolve.key(fgToken)
    const hoverBg = compositeBackdrop([resolve.key(spec.bgToken), bgPage])
    pairs.push({
      kind: "tokens",
      id: `tokens:${spec.bgToken}`,
      label: `${titleOf(fgToken)} on ${spec.label.toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken,
      bgToken: spec.bgToken,
      jump: { kind: "token", token: spec.bgToken },
      ...evaluateColors(fg, hoverBg, 4.5),
    })
  }

  // 4. Five UI border/focus pairs @ 3:1
  for (const spec of uiBorderPairs) {
    const fg = resolve.key(spec.fgToken)
    const bg = spec.backdrop
      ? compositeBackdrop([resolve.key(spec.bgToken), bgPage])
      : bgPage
    pairs.push({
      kind: "tokens",
      id: spec.id,
      label: spec.label,
      category: "ui",
      target: 3,
      fgToken: spec.fgToken,
      bgToken: spec.bgToken,
      jump: { kind: "token", token: spec.fgToken },
      ...evaluateColors(fg, bg, 3),
    })
  }

  const counts = summarizePairs(pairs)
  return { mode, pairs, ...counts }
}

function evaluateSurfaceRow(
  row: Row,
  zone: Surface,
  zoneState?: ZoneDirectState
): SurfaceContrastSummary {
  const locked = zoneState?.locked
  const unresolved = zoneState?.unresolved
  const overrideRgb = zoneState?.overrideRgb

  const effectiveRgb: Partial<Record<Role, Rgb | undefined>> = {}
  for (const role of roles) {
    effectiveRgb[role] =
      locked && locked.has(role) ? overrideRgb?.[role] : lchToRgb(row[role])
  }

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
            fgHex: fgRgb ? rgbToHex(fgRgb) : null,
            bgHex: bgRgb ? rgbToHex(bgRgb) : null,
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
  plan: Plan,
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

/**
 * Unified WCAG contrast audit for Generated mode across all 7 Surfaces × 10 pairs
 * (70 pairs total: 7 text @ 4.5:1, 3 UI @ 3:1), honoring direct CSS overrides.
 */
export function auditGeneratedMode(
  plan: Plan,
  mode: Mode,
  edits: Tokens,
  resolvedModeTokens?: Tokens
): GeneratedContrastAudit {
  const rows = matrix(plan, mode)
  const direct = directTokens(edits)
  const resolve = createGeneratedResolver(
    plan,
    mode,
    direct,
    resolvedModeTokens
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
    mode,
    surfaces: bySurface,
    allPairs,
    totalPassed,
    totalFailed,
    totalUnknown,
  }
}

/**
 * Serialize a Generated `Plan` to W3C DTCG JSON alongside sRGB gamut clipping
 * and unified quantized WCAG contrast counts across all 7 Surfaces × 15 roles.
 */
export function summarizeDtcg(
  plan: Plan,
  mode: Mode,
  reduceChroma = false
): DtcgSummary {
  const rows = matrix(plan, mode)
  let clippedCount = 0
  let belowTarget = 0
  let unknownCount = 0

  const effectiveForZone = (zone: Surface): Row => {
    const rawRow = rows[zone]
    for (const role of roles) {
      if (clipped(rawRow[role])) clippedCount++
    }
    const effectiveRow: Row = reduceChroma
      ? {
          surface: fitSrgb(rawRow.surface),
          control: fitSrgb(rawRow.control),
          hover: fitSrgb(rawRow.hover),
          ink: fitSrgb(rawRow.ink),
          muted: fitSrgb(rawRow.muted),
          border: fitSrgb(rawRow.border),
          primary: fitSrgb(rawRow.primary),
          actionHover: fitSrgb(rawRow.actionHover),
          onPrimary: fitSrgb(rawRow.onPrimary),
          text: fitSrgb(rawRow.text),
          field: fitSrgb(rawRow.field),
          fieldEdge: fitSrgb(rawRow.fieldEdge),
          fieldHover: fitSrgb(rawRow.fieldHover),
          ring: fitSrgb(rawRow.ring),
          active: fitSrgb(rawRow.active),
        }
      : rawRow
    const summary = auditSurfaceRow(effectiveRow, zone)
    belowTarget += summary.failed
    unknownCount += summary.unknown
    return effectiveRow
  }

  const effectiveRows: Record<Surface, Row> = {
    page: effectiveForZone("page"),
    dialog: effectiveForZone("dialog"),
    menu: effectiveForZone("menu"),
    card: effectiveForZone("card"),
    sidebar: effectiveForZone("sidebar"),
    selected: effectiveForZone("selected"),
    tooltip: effectiveForZone("tooltip"),
  }

  return {
    data: formatDtcgRows(effectiveRows, false),
    tokenCount: zones.length * roles.length,
    clippedCount,
    belowTarget,
    unknownCount,
  }
}
