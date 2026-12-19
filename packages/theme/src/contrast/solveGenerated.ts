import { converter, type Rgb } from "culori"
import { isOutOfSrgbGamut, type VarResolver } from "../color.ts"
import {
  clipped,
  compute,
  cssVal,
  getRule,
  hex as lchHex,
  labels,
  matrix,
  parent as chromaParent,
  roles,
  setRule,
  surfaces,
  zones,
  type Color,
  type Origin,
  type Plan,
  type Role,
  type Row,
  type Surface,
} from "../chroma.ts"
import { directTokens } from "../colorTheme.ts"
import type { Mode, Tokens } from "../types.ts"
import { auditGeneratedMode, auditSingleSurface } from "./audit.ts"
import {
  clamp,
  compositeBackdrop,
  createGeneratedResolver,
  diffAffectedPairs,
  directHasVarRef,
  lchToRgb,
  passesContrastNumeric,
  resolveZoneDirectState,
  type ZoneDirectState,
} from "./resolve.ts"
import type {
  ContrastUnsolvedItem,
  GeneratedContrastColorChange,
  GeneratedFixPreview,
  SurfaceContrastSummary,
} from "./types.ts"

const toRgb = converter("rgb")

function roleDependsOn(
  plan: Plan,
  zone: Surface,
  start: Role,
  target: Role
): boolean {
  const seen = new Set<Origin>()
  let cur: Origin | undefined = start
  while (cur && cur !== "base" && cur !== "accent" && !seen.has(cur)) {
    if (cur === target) return true
    seen.add(cur)
    const rule = getRule(plan, zone, cur)
    cur = !rule
      ? chromaParent[cur]
      : rule.kind === "fixed"
        ? undefined
        : rule.from
  }
  return false
}

function resolveCandidateColorAndRgb(
  lightness: number,
  c: number,
  h: number
): { candidate: Color; rgb: Rgb } {
  const l = +clamp(lightness, 0, 100).toFixed(6)
  const raw = toRgb({ mode: "lch", l, c, h, alpha: 1 })
  if (!isOutOfSrgbGamut(raw)) {
    return {
      candidate: [l, c, h, 1],
      rgb: {
        mode: "rgb",
        r: clamp(raw.r),
        g: clamp(raw.g),
        b: clamp(raw.b),
        alpha: 1,
      },
    }
  }
  const neutral: Color = [l, 0, h, 1]
  return { candidate: neutral, rgb: lchToRgb(neutral) }
}

function checkGeneratedRolePairsFast(
  row: Row,
  zoneState: ZoneDirectState,
  pairsToCheck: readonly (readonly [Role, Role, number])[]
): boolean {
  const { locked, unresolved, overrideRgb } = zoneState
  if (unresolved.has("surface")) return false
  const surfaceRgb = locked.has("surface")
    ? overrideRgb.surface
    : lchToRgb(row.surface)

  for (const [fgRole, bgRole, target] of pairsToCheck) {
    if (unresolved.has(fgRole) || unresolved.has(bgRole)) return false
    const fgRgb = locked.has(fgRole)
      ? overrideRgb[fgRole]
      : lchToRgb(row[fgRole])
    const bgRgb =
      bgRole === "surface"
        ? surfaceRgb
        : compositeBackdrop([
            locked.has(bgRole) ? overrideRgb[bgRole] : lchToRgb(row[bgRole]),
            surfaceRgb,
          ])
    if (!passesContrastNumeric(fgRgb, bgRgb, target, 0)) return false
  }
  return true
}

function adjustGeneratedRole(
  plan: Plan,
  mode: Mode,
  zone: Surface,
  role: Role,
  zoneState: ZoneDirectState,
  pairsToCheck: readonly (readonly [Role, Role, number])[],
  baseRow?: Row
): Plan | undefined {
  const row = baseRow ?? compute(plan, mode, zone)
  const [l, c, h] = row[role]

  // Check if any OTHER role participating in pairsToCheck depends on `role`.
  // When none does (the common case), all peer colors & backdrops stay constant
  // so we avoid re-running compute() across all 15 roles on every step.
  const peerRoles = new Set<Role>(["surface"])
  for (const [fgRole, bgRole] of pairsToCheck) {
    if (fgRole !== role) peerRoles.add(fgRole)
    if (bgRole !== role) peerRoles.add(bgRole)
  }
  let hasDependentPeer = false
  for (const peer of peerRoles) {
    if (peer !== role && roleDependsOn(plan, zone, peer, role)) {
      hasDependentPeer = true
      break
    }
  }

  if (!hasDependentPeer && !zoneState.locked.has(role)) {
    const { locked, unresolved, overrideRgb } = zoneState
    if (unresolved.has("surface")) return undefined
    const surfaceRgb = locked.has("surface")
      ? overrideRgb.surface
      : lchToRgb(row.surface)

    type StaticCheck =
      | { kind: "fg"; bg: Rgb | undefined; target: number }
      | { kind: "bg"; fg: Rgb | undefined; target: number }
      | { kind: "both"; target: number }
      | { kind: "static"; ok: boolean }

    const compiledChecks: StaticCheck[] = []
    for (const [fgRole, bgRole, target] of pairsToCheck) {
      if (unresolved.has(fgRole) || unresolved.has(bgRole)) return undefined
      const fgIsEdit = fgRole === role
      const bgIsEdit = bgRole === role
      if (fgIsEdit && bgIsEdit) {
        compiledChecks.push({ kind: "both", target })
      } else if (fgIsEdit) {
        const bgRgb =
          bgRole === "surface"
            ? surfaceRgb
            : compositeBackdrop([
                locked.has(bgRole)
                  ? overrideRgb[bgRole]
                  : lchToRgb(row[bgRole]),
                surfaceRgb,
              ])
        compiledChecks.push({ kind: "fg", bg: bgRgb, target })
      } else if (bgIsEdit) {
        const fgRgb = locked.has(fgRole)
          ? overrideRgb[fgRole]
          : lchToRgb(row[fgRole])
        compiledChecks.push({ kind: "bg", fg: fgRgb, target })
      } else {
        const fgRgb = locked.has(fgRole)
          ? overrideRgb[fgRole]
          : lchToRgb(row[fgRole])
        const bgRgb =
          bgRole === "surface"
            ? surfaceRgb
            : compositeBackdrop([
                locked.has(bgRole)
                  ? overrideRgb[bgRole]
                  : lchToRgb(row[bgRole]),
                surfaceRgb,
              ])
        if (!passesContrastNumeric(fgRgb, bgRgb, target, 0)) return undefined
        compiledChecks.push({ kind: "static", ok: true })
      }
    }

    for (let i = 0; i <= 400; i++) {
      for (const lightness of i === 0 ? [l] : [l - i / 4, l + i / 4]) {
        if (lightness < -0.25 || lightness > 100.25) continue
        const { candidate, rgb } = resolveCandidateColorAndRgb(lightness, c, h)
        let ok = true
        for (const item of compiledChecks) {
          if (item.kind === "fg") {
            if (!passesContrastNumeric(rgb, item.bg, item.target, 0)) {
              ok = false
              break
            }
          } else if (item.kind === "bg") {
            const bgRgb = compositeBackdrop([rgb, surfaceRgb])
            if (!passesContrastNumeric(item.fg, bgRgb, item.target, 0)) {
              ok = false
              break
            }
          } else if (item.kind === "both") {
            const bgRgb = compositeBackdrop([rgb, surfaceRgb])
            if (!passesContrastNumeric(rgb, bgRgb, item.target, 0)) {
              ok = false
              break
            }
          }
        }
        if (ok) {
          return setRule(plan, zone, role, {
            kind: "fixed",
            value: candidate,
          })
        }
      }
    }
    return undefined
  }

  const overrideKey = `${zone}/${role}`
  const scratchOverrides = { ...plan.overrides }
  const scratchPlan: Plan = { ...plan, overrides: scratchOverrides }
  for (let i = 0; i <= 400; i++) {
    for (const lightness of i === 0 ? [l] : [l - i / 4, l + i / 4]) {
      if (lightness < -0.25 || lightness > 100.25) continue
      const candidate: Color = [+clamp(lightness, 0, 100).toFixed(6), c, h, 1]
      if (clipped(candidate)) candidate[1] = 0
      const rule = { kind: "fixed" as const, value: candidate }
      scratchOverrides[overrideKey] = rule
      if (
        checkGeneratedRolePairsFast(
          compute(scratchPlan, mode, zone),
          zoneState,
          pairsToCheck
        )
      ) {
        return setRule(plan, zone, role, rule)
      }
    }
  }
  return undefined
}

function solveGeneratedRoleInPlan(
  plan: Plan,
  mode: Mode,
  direct: Tokens,
  resolve: VarResolver<Rgb>,
  zone: Surface,
  fgRole: Role,
  beforeSurface?: SurfaceContrastSummary,
  baseRow?: Row
): Plan | undefined {
  const row = baseRow ?? compute(plan, mode, zone)
  const surfaceSummary =
    beforeSurface ?? auditSingleSurface(plan, mode, zone, direct, resolve, row)
  const zoneState = resolveZoneDirectState(zone, direct, resolve)
  const rolePairs = surfaceSummary.pairs.filter((p) => p.fgRole === fgRole)
  // Require every unpinned pair of fgRole to pass, plus any pinned pair that
  // already passed (protecting against regressions without letting an already-
  // failing/unknown pinned override block fixing an unpinned sibling pair).
  const requiredSpecs = rolePairs
    .filter((p) => !p.pinned || p.status === "pass")
    .map((p): readonly [Role, Role, number] => [p.fgRole, p.bgRole, p.target])

  if (requiredSpecs.length === 0) return undefined

  const directFix = adjustGeneratedRole(
    plan,
    mode,
    zone,
    fgRole,
    zoneState,
    requiredSpecs,
    row
  )
  if (directFix || fgRole !== "onPrimary") return directFix

  // For onPrimary, try anchoring opaque white/black label and nudging fills
  const white = row.onPrimary[0] >= 50
  let next = setRule(plan, zone, "onPrimary", {
    kind: "fixed",
    value: [white ? 100 : 0, 0, row.onPrimary[2], 1],
  })
  for (const spec of requiredSpecs) {
    const [, bgRole] = spec
    const nextRow = compute(next, mode, zone)
    if (checkGeneratedRolePairsFast(nextRow, zoneState, [spec])) continue
    const adjusted = adjustGeneratedRole(
      next,
      mode,
      zone,
      bgRole,
      zoneState,
      [spec],
      nextRow
    )
    if (!adjusted) return undefined
    next = adjusted
  }
  return checkGeneratedRolePairsFast(
    compute(next, mode, zone),
    zoneState,
    requiredSpecs
  )
    ? next
    : undefined
}

function diffGeneratedChanges(
  before: Plan,
  after: Plan,
  mode: Mode
): GeneratedContrastColorChange[] {
  const prior = matrix(before, mode)
  const next = matrix(after, mode)
  const changes: GeneratedContrastColorChange[] = []
  for (const zone of zones) {
    for (const role of roles) {
      const from = prior[zone][role]
      const to = next[zone][role]
      if (cssVal(from) === cssVal(to)) continue
      changes.push({
        kind: "generated",
        id: `generated:${zone}/${role}`,
        label: `${surfaces[zone]} · ${labels[role]}`,
        zone,
        role,
        beforeCss: cssVal(from),
        afterCss: cssVal(to),
        beforeHex: lchHex(from),
        afterHex: lchHex(to),
      })
    }
  }
  return changes
}

/**
 * Compute a minimum-delta LCH lightness Fix preview for one Generated-mode pair.
 */
export function solveGeneratedPairFix(
  plan: Plan,
  mode: Mode,
  edits: Tokens,
  pairId: string,
  resolvedModeTokens?: Tokens
): GeneratedFixPreview {
  const beforeAudit = auditGeneratedMode(plan, mode, edits, resolvedModeTokens)
  const targetPair = beforeAudit.allPairs.find((p) => p.id === pairId)
  if (!targetPair) {
    return {
      ok: false,
      reason: "Selected contrast pair could not be found.",
      unsolved: [],
    }
  }
  if (targetPair.pinned) {
    const reason =
      "Locked by a direct CSS override. Reset the override to enable automatic fixes."
    return {
      ok: false,
      reason,
      unsolved: [{ pairId, label: targetPair.label, reason }],
    }
  }
  if (targetPair.status === "unknown") {
    const reason =
      targetPair.note ??
      "Backdrop is translucent or unresolvable and cannot be fixed automatically."
    return {
      ok: false,
      reason,
      unsolved: [{ pairId, label: targetPair.label, reason }],
    }
  }
  if (targetPair.status === "pass") {
    return {
      ok: false,
      reason: "This pair already meets its WCAG contrast target.",
      unsolved: [],
    }
  }

  const direct = directTokens(edits)
  const resolve = createGeneratedResolver(
    plan,
    mode,
    direct,
    resolvedModeTokens
  )
  const nextPlan = solveGeneratedRoleInPlan(
    plan,
    mode,
    direct,
    resolve,
    targetPair.zone,
    targetPair.fgRole,
    beforeAudit.surfaces[targetPair.zone]
  )
  if (!nextPlan) {
    const reason =
      "No lightness adjustment works for all paired states on this surface. Try adjusting the surface or fill color."
    return {
      ok: false,
      reason,
      unsolved: [{ pairId, label: targetPair.label, reason }],
    }
  }

  const afterAudit = auditGeneratedMode(
    nextPlan,
    mode,
    edits,
    resolvedModeTokens
  )
  return {
    ok: true,
    changes: diffGeneratedChanges(plan, nextPlan, mode),
    affectedPairs: diffAffectedPairs(beforeAudit.allPairs, afterAudit.allPairs),
    unsolved: [],
    nextPlan,
  }
}

/**
 * Compute an atomic batch `Fix all` preview for all failing unpinned pairs on
 * a surface (or across all 7 surfaces when `zone` is omitted).
 */
export function solveGeneratedFixAll(
  plan: Plan,
  mode: Mode,
  edits: Tokens,
  zone?: Surface,
  resolvedModeTokens?: Tokens
): GeneratedFixPreview {
  const beforeAudit = auditGeneratedMode(plan, mode, edits, resolvedModeTokens)
  const targetZones = zone ? [zone] : [...zones]
  const failing = targetZones.flatMap((z) =>
    beforeAudit.surfaces[z].pairs.filter((p) => p.status === "fail")
  )
  if (failing.length === 0) {
    return {
      ok: false,
      reason: "No failing contrast pairs to fix.",
      unsolved: [],
    }
  }

  const direct = directTokens(edits)
  const needsCompile = directHasVarRef(direct)
  let resolve = createGeneratedResolver(
    plan,
    mode,
    direct,
    resolvedModeTokens,
    needsCompile
  )

  let working = plan
  const seenRoles = new Set<string>()
  const unsolved: ContrastUnsolvedItem[] = []
  const latestSurface = new Map<Surface, SurfaceContrastSummary>(
    targetZones.map((z) => [z, beforeAudit.surfaces[z]])
  )

  for (const pair of failing) {
    if (pair.pinned) {
      unsolved.push({
        pairId: pair.id,
        label: `${surfaces[pair.zone]} · ${pair.label}`,
        reason: "Locked by a direct CSS override.",
      })
      continue
    }

    const roleKey = `${pair.zone}/${pair.fgRole}`
    if (seenRoles.has(roleKey)) continue
    seenRoles.add(roleKey)

    const currentSurface =
      latestSurface.get(pair.zone) ??
      auditSingleSurface(working, mode, pair.zone, direct, resolve)
    const stillFailing = currentSurface.pairs.some(
      (p) => p.fgRole === pair.fgRole && !p.pinned && p.status === "fail"
    )
    if (!stillFailing) continue

    const solved = solveGeneratedRoleInPlan(
      working,
      mode,
      direct,
      resolve,
      pair.zone,
      pair.fgRole,
      currentSurface
    )
    if (solved) {
      working = solved
      if (needsCompile) {
        resolve = createGeneratedResolver(
          working,
          mode,
          direct,
          resolvedModeTokens,
          true
        )
      }
      latestSurface.set(
        pair.zone,
        auditSingleSurface(working, mode, pair.zone, direct, resolve)
      )
    } else {
      unsolved.push({
        pairId: pair.id,
        label: `${surfaces[pair.zone]} · ${pair.label}`,
        reason:
          "No lightness adjustment works for all paired states on this surface.",
      })
    }
  }

  const changes = diffGeneratedChanges(plan, working, mode)
  if (changes.length === 0) {
    return {
      ok: false,
      reason:
        unsolved[0]?.reason ??
        "Could not automatically solve any failing contrast pairs.",
      unsolved,
    }
  }

  const afterAudit = auditGeneratedMode(
    working,
    mode,
    edits,
    resolvedModeTokens
  )
  return {
    ok: true,
    changes,
    affectedPairs: diffAffectedPairs(beforeAudit.allPairs, afterAudit.allPairs),
    unsolved,
    nextPlan: working,
  }
}
