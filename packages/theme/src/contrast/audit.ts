import type { Rgb } from "culori/fn"
import { toPaintedSrgb, type VarResolver } from "../color.ts"
import { directTokens } from "../colorTheme.ts"
import { compute, matrix, type Row, type SurfacePlan } from "../surfacePlan.ts"
import { roles, zones, type Role, type Surface } from "../surfaceSpec.ts"
import type { Mode, Tokens } from "../types.ts"
import {
  compositeBackdrop,
  evaluateColors,
  evaluateSurfaceRgb,
  summarizePairs,
  type ZoneDirectState,
} from "./evaluate.ts"
import {
  buildTokensPairSpecs,
  createGeneratedResolver,
  createResolver,
  directHasVarRef,
  resolveZoneDirectState,
  scaleAlpha,
} from "./resolve.ts"
import type {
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

  return { colorMode: "tokens", mode, pairs, ...summarizePairs(pairs) }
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

export function auditGeneratedModeWithContext(
  plan: SurfacePlan,
  mode: Mode,
  edits: Tokens,
  resolvedModeTokens?: Tokens
): {
  audit: GeneratedContrastAudit
  rows: Record<Surface, Row>
  direct: Tokens
  needsCompile: boolean
  resolve: VarResolver<Rgb>
} {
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
      colorMode: "generated",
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
