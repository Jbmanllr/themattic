import { useMemo } from "react"
import {
  diffPlanColors,
  matrix,
  type Mode,
  type PlanColorChange,
  type Row,
  type Surface,
  type SurfacePlan,
  type Tokens,
} from "@themattic/theme"
import {
  auditContrast,
  type ContrastAudit,
  type ContrastTarget,
  type GeneratedContrastAudit,
  type GeneratedContrastTarget,
  type TokensContrastAudit,
  type TokensContrastTarget,
} from "@themattic/theme/contrast"

const EMPTY_TOKENS: Tokens = {}

function sameAuditTarget(a: ContrastTarget, b: ContrastTarget): boolean {
  if (a === b) return true
  if (a.colorMode !== b.colorMode || a.mode !== b.mode) return false
  if (a.colorMode === "tokens" && b.colorMode === "tokens") {
    return a.resolvedTokens === b.resolvedTokens
  }
  if (a.colorMode === "generated" && b.colorMode === "generated") {
    return (
      a.plan === b.plan &&
      (a.edits ?? EMPTY_TOKENS) === (b.edits ?? EMPTY_TOKENS) &&
      a.resolvedTokens === b.resolvedTokens
    )
  }
  return false
}

export type ContrastAuditCache = {
  get(target: TokensContrastTarget): TokensContrastAudit
  get(target: GeneratedContrastTarget): GeneratedContrastAudit
  get(target: ContrastTarget): ContrastAudit
  clear(): void
}

/**
 * Single-run last-snapshot cache so simultaneously mounted lazy workbench
 * consumers (`FoundationsTab`, `ColorPanel`, `ColorDemo`, and both
 * `ContrastChecks` panels) evaluate `auditContrast` strictly once per Draft edit.
 */
export function createContrastAuditCache(
  runAudit: (target: ContrastTarget) => ContrastAudit = auditContrast
): ContrastAuditCache {
  let cached: {
    readonly target: ContrastTarget
    readonly audit: ContrastAudit
  } | null = null

  function get(target: TokensContrastTarget): TokensContrastAudit
  function get(target: GeneratedContrastTarget): GeneratedContrastAudit
  function get(target: ContrastTarget): ContrastAudit
  function get(target: ContrastTarget): ContrastAudit {
    if (cached && sameAuditTarget(cached.target, target)) {
      return cached.audit
    }
    const audit = runAudit(target)
    cached = { target, audit }
    return audit
  }

  return {
    get,
    clear() {
      cached = null
    },
  }
}

export type SurfaceMatrixCache = {
  get(plan: SurfacePlan, mode: Mode): Record<Surface, Row>
  clear(): void
}

/**
 * Single-run last-snapshot cache sharing `matrix(plan, mode)` between
 * `ColorDemo` and `ColorPanel` when both are mounted on `/colors`.
 */
export function createSurfaceMatrixCache(
  computeMatrix: (
    plan: SurfacePlan,
    mode: Mode
  ) => Record<Surface, Row> = matrix
): SurfaceMatrixCache {
  let cached: {
    readonly plan: SurfacePlan
    readonly mode: Mode
    readonly rows: Record<Surface, Row>
  } | null = null

  return {
    get(plan: SurfacePlan, mode: Mode): Record<Surface, Row> {
      if (cached && cached.plan === plan && cached.mode === mode) {
        return cached.rows
      }
      const rows = computeMatrix(plan, mode)
      cached = { plan, mode, rows }
      return rows
    },
    clear() {
      cached = null
    },
  }
}

const defaultAuditCache = createContrastAuditCache()
const defaultMatrixCache = createSurfaceMatrixCache()

export function useContrastAudit(
  target: TokensContrastTarget
): TokensContrastAudit
export function useContrastAudit(
  target: GeneratedContrastTarget
): GeneratedContrastAudit
export function useContrastAudit(target: ContrastTarget): ContrastAudit
export function useContrastAudit(target: ContrastTarget): ContrastAudit {
  return useMemo(() => defaultAuditCache.get(target), [target])
}

export function useSurfaceMatrix(
  plan: SurfacePlan,
  mode: Mode
): Record<Surface, Row> {
  return useMemo(() => defaultMatrixCache.get(plan, mode), [plan, mode])
}

export function countPlanContrastIssues(plan: SurfacePlan, mode: Mode): number {
  const audit = auditContrast({ colorMode: "generated", plan, mode })
  return audit.totalFailed + audit.totalUnknown
}

export function summarizeTransferContrast(
  before: SurfacePlan,
  after: SurfacePlan,
  mode: Mode
): {
  readonly changed: PlanColorChange[]
  readonly beforeIssues: number
  readonly afterIssues: number
} {
  return {
    changed: diffPlanColors(before, after, mode),
    beforeIssues: countPlanContrastIssues(before, mode),
    afterIssues: countPlanContrastIssues(after, mode),
  }
}
