import type { Rgb } from "culori/fn"
import {
  clamp,
  createVarResolver,
  formatPaintedHex,
  toPaintedSrgb,
  toPaintedSrgbWithGamut,
  type VarResolver,
} from "../color.ts"
import {
  compute,
  cssVal,
  matrix,
  roleDependsOn,
  setRule,
  type Row,
  type SurfacePlan,
} from "../surfacePlan.ts"
import { diffMatrixRows } from "../surfacePlanEdit.ts"
import {
  labels,
  pageCompiledKeys,
  roles,
  surfaces,
  zoneKey,
  zones,
  type Role,
  type Surface,
} from "../surfaceSpec.ts"
import type { Color, Mode, Tokens } from "../types.ts"
import {
  auditGeneratedMode,
  auditGeneratedModeWithContext,
  auditSingleSurface,
} from "./audit.ts"
import {
  compositeBackdrop,
  passesContrastNumeric,
  type ZoneDirectState,
} from "./evaluate.ts"
import {
  createGeneratedResolver,
  diffAffectedPairs,
  findDirectOverrideKey,
  mergeGeneratedTokens,
  resolveZoneDirectState,
} from "./resolve.ts"
import type {
  ContrastUnsolvedItem,
  GeneratedContrastColorChange,
  GeneratedContrastFixResult,
  SurfaceContrastSummary,
} from "./types.ts"

type GeneratedEnv = {
  readonly mode: Mode
  readonly direct: Tokens
  readonly needsCompile: boolean
  readonly resolvedModeTokens?: Tokens
}

function refreshGenerated(
  env: GeneratedEnv,
  plan: SurfacePlan,
  prevResolve: VarResolver<Rgb>
) {
  const resolve = env.needsCompile
    ? createGeneratedResolver(
        plan,
        env.mode,
        env.direct,
        env.resolvedModeTokens,
        true
      )
    : prevResolve
  let cachedRows: Record<Surface, Row> | undefined
  const rowFor = (z: Surface): Row | undefined => {
    if (!env.needsCompile) return undefined
    cachedRows ??= matrix(plan, env.mode)
    return cachedRows[z]
  }
  const auditZone = (z: Surface): SurfaceContrastSummary =>
    auditSingleSurface(plan, env.mode, z, env.direct, resolve, rowFor(z))

  return {
    resolve,
    zoneState(zone: Surface, fallback: ZoneDirectState): ZoneDirectState {
      return env.needsCompile
        ? resolveZoneDirectState(zone, env.direct, resolve)
        : fallback
    },
    auditZone,
    affectedZones(editedZone: Surface): readonly Surface[] {
      return env.needsCompile ? zones : [editedZone]
    },
  }
}

type PairSpec = readonly [fgRole: Role, bgRole: Role, target: number]
type DynamicRoleOverrides = Partial<Record<Role, Role>>

type CrossZoneCheck = {
  target: number
  fgStatic: Rgb | undefined
  fgDynamicRole: Role | undefined
  bgStatic: Rgb | undefined
  bgDynamicRole: Role | undefined
  surfaceStatic: Rgb | undefined
  surfaceDynamicRole: Role | undefined
  bgIsSurface: boolean
}

const pairSpecKey = (fgRole: Role, bgRole: Role) => `${fgRole}:${bgRole}`

function findOutwardLightness<T>(
  startL: number,
  tryLightness: (lightness: number) => T | undefined
): T | undefined {
  for (let i = 0; i <= 400; i++) {
    for (const lightness of i === 0
      ? [startL]
      : [startL - i / 4, startL + i / 4]) {
      if (lightness < -0.25 || lightness > 100.25) continue
      const match = tryLightness(lightness)
      if (match !== undefined) return match
    }
  }
  return undefined
}

function resolveCandidateColor(
  lightness: number,
  c: number,
  h: number
): { candidate: Color; rgb: Rgb | undefined } {
  const l = +clamp(lightness, 0, 100).toFixed(6)
  const candidate: Color = [l, c, h, 1]
  const painted = toPaintedSrgbWithGamut(candidate)
  if (painted && !painted.outOfGamut) {
    return { candidate, rgb: painted.rgb }
  }
  return { candidate: [l, 0, h, 1], rgb: undefined }
}

function resolveCandidateColorAndRgb(
  lightness: number,
  c: number,
  h: number
): { candidate: Color; rgb: Rgb | undefined } {
  const { candidate, rgb } = resolveCandidateColor(lightness, c, h)
  return { candidate, rgb: rgb ?? toPaintedSrgb(candidate) }
}

function resolveZoneRoleRgb(
  row: Row,
  zoneState: ZoneDirectState,
  role: Role,
  dynamicOverrides?: DynamicRoleOverrides
): Rgb | undefined {
  const dynamicRole = dynamicOverrides?.[role]
  if (dynamicRole !== undefined) return toPaintedSrgb(row[dynamicRole])
  return zoneState.locked.has(role)
    ? zoneState.overrideRgb[role]
    : toPaintedSrgb(row[role])
}

function checkGeneratedRolePairsFast(
  row: Row,
  zoneState: ZoneDirectState,
  pairsToCheck: readonly PairSpec[],
  dynamicOverrides?: DynamicRoleOverrides
): boolean {
  const { unresolved } = zoneState
  if (dynamicOverrides?.surface === undefined && unresolved.has("surface")) {
    return false
  }
  const surfaceRgb = resolveZoneRoleRgb(
    row,
    zoneState,
    "surface",
    dynamicOverrides
  )

  for (const [fgRole, bgRole, target] of pairsToCheck) {
    if (
      (dynamicOverrides?.[fgRole] === undefined && unresolved.has(fgRole)) ||
      (dynamicOverrides?.[bgRole] === undefined && unresolved.has(bgRole))
    ) {
      return false
    }
    const fgRgb = resolveZoneRoleRgb(row, zoneState, fgRole, dynamicOverrides)
    const bgRgb =
      bgRole === "surface"
        ? surfaceRgb
        : compositeBackdrop([
            resolveZoneRoleRgb(row, zoneState, bgRole, dynamicOverrides),
            surfaceRgb,
          ])
    if (!passesContrastNumeric(fgRgb, bgRgb, target, 0)) return false
  }
  return true
}

function checkCrossZonePairs(
  editZoneRow: Row,
  checks: readonly CrossZoneCheck[]
): boolean {
  for (const item of checks) {
    const surfaceRgb =
      item.surfaceDynamicRole !== undefined
        ? toPaintedSrgb(editZoneRow[item.surfaceDynamicRole])
        : item.surfaceStatic
    const fgRgb =
      item.fgDynamicRole !== undefined
        ? toPaintedSrgb(editZoneRow[item.fgDynamicRole])
        : item.fgStatic
    const bgRgb = item.bgIsSurface
      ? surfaceRgb
      : compositeBackdrop([
          item.bgDynamicRole !== undefined
            ? toPaintedSrgb(editZoneRow[item.bgDynamicRole])
            : item.bgStatic,
          surfaceRgb,
        ])
    if (!passesContrastNumeric(fgRgb, bgRgb, item.target, 0)) return false
  }
  return true
}

function buildRoleGuards(
  plan: SurfacePlan,
  env: GeneratedEnv,
  editZone: Surface,
  editRole: Role,
  resolve: VarResolver<Rgb>,
  allSurfaces: Record<Surface, SurfaceContrastSummary>,
  zoneState: ZoneDirectState,
  baseSpecs: readonly PairSpec[],
  excludeSpecKeys?: ReadonlySet<string>
): {
  pairsToCheck: PairSpec[]
  dynamicOverrides: DynamicRoleOverrides | undefined
  crossZoneChecks: CrossZoneCheck[]
} {
  const { mode, direct, needsCompile, resolvedModeTokens } = env
  const pairsToCheck: PairSpec[] = [...baseSpecs]
  const seenSpecKeys = new Set(baseSpecs.map(([fg, bg]) => pairSpecKey(fg, bg)))

  // Guard every previously passing pair on the edited surface whose fg or bg
  // depends on editRole through the plan (default parent or custom override).
  for (const pair of allSurfaces[editZone].pairs) {
    if (pair.status !== "pass") continue
    const key = pairSpecKey(pair.fgRole, pair.bgRole)
    if (seenSpecKeys.has(key) || excludeSpecKeys?.has(key)) continue
    const fgDepends =
      !zoneState.locked.has(pair.fgRole) &&
      roleDependsOn(plan, editZone, pair.fgRole, editRole)
    const bgDepends =
      !zoneState.locked.has(pair.bgRole) &&
      roleDependsOn(plan, editZone, pair.bgRole, editRole)
    if (fgDepends || bgDepends) {
      seenSpecKeys.add(key)
      pairsToCheck.push([pair.fgRole, pair.bgRole, pair.target])
    }
  }

  if (!needsCompile) {
    return {
      pairsToCheck,
      dynamicOverrides: undefined,
      crossZoneChecks: [],
    }
  }

  // When direct edits use var(), trace compiled keys of editZone affected by
  // editRole across all 7 surfaces (both same-zone and cross-zone overrides).
  const keyToRole = new Map<string, Role>()
  const isShadowed = (k: string) => Object.hasOwn(direct, k)

  for (const role of roles) {
    if (!roleDependsOn(plan, editZone, role, editRole)) continue
    const zk = zoneKey(editZone, role)
    if (!isShadowed(zk)) keyToRole.set(zk, role)
    if (editZone === "page") {
      const pk = pageCompiledKeys[role]
      if (pk && !isShadowed(pk)) keyToRole.set(pk, role)
    }
  }

  if (keyToRole.size === 0) {
    return {
      pairsToCheck,
      dynamicOverrides: undefined,
      crossZoneChecks: [],
    }
  }

  const slotResolver = createVarResolver<Rgb | Role>(
    mergeGeneratedTokens(plan, mode, direct, resolvedModeTokens, true),
    {
      parseLeaf: toPaintedSrgb,
      override: (k) => {
        const mapped = keyToRole.get(k)
        return mapped ? { hit: true, value: mapped } : undefined
      },
    }
  )

  let dynamicOverrides: DynamicRoleOverrides | undefined
  const crossZoneChecks: CrossZoneCheck[] = []

  for (const z of zones) {
    const zoneDyn: DynamicRoleOverrides = {}
    let hasZoneDyn = false
    for (const role of roles) {
      const overrideKey = findDirectOverrideKey(z, role, direct)
      if (!overrideKey) continue
      const resolvedSlot = slotResolver.expr(direct[overrideKey])
      if (typeof resolvedSlot === "string") {
        zoneDyn[role] = resolvedSlot
        hasZoneDyn = true
      }
    }
    if (!hasZoneDyn) continue

    if (z === editZone) {
      dynamicOverrides = zoneDyn
      for (const pair of allSurfaces[editZone].pairs) {
        if (pair.status !== "pass") continue
        const key = pairSpecKey(pair.fgRole, pair.bgRole)
        if (seenSpecKeys.has(key) || excludeSpecKeys?.has(key)) continue
        if (
          zoneDyn[pair.fgRole] !== undefined ||
          zoneDyn[pair.bgRole] !== undefined ||
          zoneDyn.surface !== undefined
        ) {
          seenSpecKeys.add(key)
          pairsToCheck.push([pair.fgRole, pair.bgRole, pair.target])
        }
      }
    } else {
      const otherRow = compute(plan, mode, z)
      const otherState = resolveZoneDirectState(z, direct, resolve)
      for (const pair of allSurfaces[z].pairs) {
        if (pair.status !== "pass") continue
        const fgDynamicRole = zoneDyn[pair.fgRole]
        const bgDynamicRole = zoneDyn[pair.bgRole]
        const surfaceDynamicRole = zoneDyn.surface
        if (
          fgDynamicRole === undefined &&
          bgDynamicRole === undefined &&
          surfaceDynamicRole === undefined
        ) {
          continue
        }
        crossZoneChecks.push({
          target: pair.target,
          fgStatic:
            fgDynamicRole === undefined
              ? resolveZoneRoleRgb(otherRow, otherState, pair.fgRole)
              : undefined,
          fgDynamicRole,
          bgStatic:
            pair.bgRole !== "surface" && bgDynamicRole === undefined
              ? resolveZoneRoleRgb(otherRow, otherState, pair.bgRole)
              : undefined,
          bgDynamicRole: pair.bgRole === "surface" ? undefined : bgDynamicRole,
          surfaceStatic:
            surfaceDynamicRole === undefined
              ? resolveZoneRoleRgb(otherRow, otherState, "surface")
              : undefined,
          surfaceDynamicRole,
          bgIsSurface: pair.bgRole === "surface",
        })
      }
    }
  }

  return { pairsToCheck, dynamicOverrides, crossZoneChecks }
}

function adjustGeneratedRole(
  plan: SurfacePlan,
  mode: Mode,
  zone: Surface,
  role: Role,
  zoneState: ZoneDirectState,
  pairsToCheck: readonly PairSpec[],
  baseRow?: Row,
  dynamicOverrides?: DynamicRoleOverrides,
  crossZoneChecks: readonly CrossZoneCheck[] = []
): SurfacePlan | undefined {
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

  if (
    !hasDependentPeer &&
    !zoneState.locked.has(role) &&
    !dynamicOverrides &&
    crossZoneChecks.length === 0
  ) {
    const { locked, unresolved, overrideRgb } = zoneState
    if (unresolved.has("surface")) return undefined
    const surfaceRgb = locked.has("surface")
      ? overrideRgb.surface
      : toPaintedSrgb(row.surface)

    type StaticCheck =
      | { kind: "fg"; bg: Rgb | undefined; target: number }
      | { kind: "bg"; fg: Rgb | undefined; target: number }
      | { kind: "both"; target: number }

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
                  : toPaintedSrgb(row[bgRole]),
                surfaceRgb,
              ])
        compiledChecks.push({ kind: "fg", bg: bgRgb, target })
      } else if (bgIsEdit) {
        const fgRgb = locked.has(fgRole)
          ? overrideRgb[fgRole]
          : toPaintedSrgb(row[fgRole])
        compiledChecks.push({ kind: "bg", fg: fgRgb, target })
      } else {
        const fgRgb = locked.has(fgRole)
          ? overrideRgb[fgRole]
          : toPaintedSrgb(row[fgRole])
        const bgRgb =
          bgRole === "surface"
            ? surfaceRgb
            : compositeBackdrop([
                locked.has(bgRole)
                  ? overrideRgb[bgRole]
                  : toPaintedSrgb(row[bgRole]),
                surfaceRgb,
              ])
        if (!passesContrastNumeric(fgRgb, bgRgb, target, 0)) return undefined
      }
    }

    return findOutwardLightness(l, (lightness) => {
      const { candidate, rgb } = resolveCandidateColorAndRgb(lightness, c, h)
      for (const item of compiledChecks) {
        if (item.kind === "fg") {
          if (!passesContrastNumeric(rgb, item.bg, item.target, 0)) {
            return undefined
          }
        } else if (item.kind === "bg") {
          const bgRgb = compositeBackdrop([rgb, surfaceRgb])
          if (!passesContrastNumeric(item.fg, bgRgb, item.target, 0)) {
            return undefined
          }
        } else {
          const bgRgb = compositeBackdrop([rgb, surfaceRgb])
          if (!passesContrastNumeric(rgb, bgRgb, item.target, 0)) {
            return undefined
          }
        }
      }
      return setRule(plan, zone, role, { kind: "fixed", value: candidate })
    })
  }

  const overrideKey = `${zone}/${role}`
  const scratchOverrides = { ...plan.overrides }
  const scratchPlan: SurfacePlan = { ...plan, overrides: scratchOverrides }
  return findOutwardLightness(l, (lightness) => {
    const { candidate } = resolveCandidateColor(lightness, c, h)
    const rule = { kind: "fixed" as const, value: candidate }
    scratchOverrides[overrideKey] = rule
    const candidateRow = compute(scratchPlan, mode, zone)
    if (
      checkGeneratedRolePairsFast(
        candidateRow,
        zoneState,
        pairsToCheck,
        dynamicOverrides
      ) &&
      checkCrossZonePairs(candidateRow, crossZoneChecks)
    ) {
      return setRule(plan, zone, role, rule)
    }
    return undefined
  })
}

function solveGeneratedRoleInPlan(
  plan: SurfacePlan,
  env: GeneratedEnv,
  resolve: VarResolver<Rgb>,
  zone: Surface,
  fgRole: Role,
  allSurfaces: Record<Surface, SurfaceContrastSummary>
): SurfacePlan | undefined {
  const { mode, direct } = env
  const row = compute(plan, mode, zone)
  const surfaceSummary = allSurfaces[zone]
  const zoneState = resolveZoneDirectState(zone, direct, resolve)
  const rolePairs = surfaceSummary.pairs.filter((p) => p.fgRole === fgRole)
  // Require every unpinned pair of fgRole to pass, plus any pinned pair that
  // already passed (protecting against regressions without letting an already-
  // failing/unknown pinned override block fixing an unpinned sibling pair).
  const baseSpecs: PairSpec[] = rolePairs
    .filter((p) => !p.pinned || p.status === "pass")
    .map((p): PairSpec => [p.fgRole, p.bgRole, p.target])

  if (baseSpecs.length === 0) return undefined

  const directGuards = buildRoleGuards(
    plan,
    env,
    zone,
    fgRole,
    resolve,
    allSurfaces,
    zoneState,
    baseSpecs
  )
  const directFix = adjustGeneratedRole(
    plan,
    mode,
    zone,
    fgRole,
    zoneState,
    directGuards.pairsToCheck,
    row,
    directGuards.dynamicOverrides,
    directGuards.crossZoneChecks
  )
  if (directFix || fgRole !== "onPrimary") return directFix

  // For onPrimary, try anchoring opaque white/black label (preferred pole
  // first, then the opposite pole if preserving dependent pairs like
  // ring:surface requires it) and nudging fills.
  const preferWhite = row.onPrimary[0] >= 50
  for (const white of [preferWhite, !preferWhite]) {
    let next = setRule(plan, zone, "onPrimary", {
      kind: "fixed",
      value: [white ? 100 : 0, 0, row.onPrimary[2], 1],
    })
    let failed = false
    const completedSpecs: PairSpec[] = []

    for (let idx = 0; idx < baseSpecs.length; idx++) {
      const spec = baseSpecs[idx]
      const [, bgRole] = spec
      const live = refreshGenerated(env, next, resolve)
      const liveResolve = live.resolve
      const liveZoneState = live.zoneState(zone, zoneState)
      const nextRow = compute(next, mode, zone)
      if (checkGeneratedRolePairsFast(nextRow, liveZoneState, [spec])) {
        completedSpecs.push(spec)
        continue
      }
      if (liveZoneState.locked.has(bgRole)) {
        failed = true
        break
      }

      const excludeLater = new Set<string>()
      for (let j = idx + 1; j < baseSpecs.length; j++) {
        const [laterFg, laterBg] = baseSpecs[j]
        if (!liveZoneState.locked.has(laterBg)) {
          excludeLater.add(pairSpecKey(laterFg, laterBg))
        }
      }

      const fillGuards = buildRoleGuards(
        next,
        env,
        zone,
        bgRole,
        liveResolve,
        allSurfaces,
        liveZoneState,
        [...completedSpecs, spec],
        excludeLater
      )
      const adjusted = adjustGeneratedRole(
        next,
        mode,
        zone,
        bgRole,
        liveZoneState,
        fillGuards.pairsToCheck,
        nextRow,
        fillGuards.dynamicOverrides,
        fillGuards.crossZoneChecks
      )
      if (!adjusted) {
        failed = true
        break
      }
      next = adjusted
      completedSpecs.push(spec)
    }

    if (failed) continue

    const verify = refreshGenerated(env, next, resolve)
    const verifiedZone = verify.auditZone(zone)
    const allBasePass = baseSpecs.every(
      ([fg, bg]) =>
        verifiedZone.pairs.find((p) => p.fgRole === fg && p.bgRole === bg)
          ?.status === "pass"
    )
    if (!allBasePass) continue

    const isSurfaceClean = (z: Surface, verified: SurfaceContrastSummary) =>
      allSurfaces[z].pairs.every(
        (prev, i) =>
          prev.status !== "pass" || verified.pairs[i].status === "pass"
      )
    if (!isSurfaceClean(zone, verifiedZone)) continue

    const allZonesClean = verify
      .affectedZones(zone)
      .every((z) => z === zone || isSurfaceClean(z, verify.auditZone(z)))
    if (allZonesClean) return next
  }
  return undefined
}

function diffGeneratedChanges(
  prior: Record<Surface, Row>,
  after: SurfacePlan,
  mode: Mode
): GeneratedContrastColorChange[] {
  return diffMatrixRows(prior, matrix(after, mode)).map(
    ({ zone, role, from, to }) => ({
      kind: "generated",
      id: `generated:${zone}/${role}`,
      label: `${surfaces[zone]} · ${labels[role]}`,
      zone,
      role,
      beforeCss: cssVal(from),
      afterCss: cssVal(to),
      beforeHex: formatPaintedHex(from),
      afterHex: formatPaintedHex(to),
    })
  )
}

export function solveGeneratedPairFix(
  plan: SurfacePlan,
  mode: Mode,
  edits: Tokens,
  pairId: string,
  resolvedModeTokens?: Tokens
): GeneratedContrastFixResult {
  const {
    audit: beforeAudit,
    rows: beforeRows,
    direct,
    needsCompile,
    resolve,
  } = auditGeneratedModeWithContext(plan, mode, edits, resolvedModeTokens)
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

  const env: GeneratedEnv = { mode, direct, needsCompile, resolvedModeTokens }
  const nextPlan = solveGeneratedRoleInPlan(
    plan,
    env,
    resolve,
    targetPair.zone,
    targetPair.fgRole,
    beforeAudit.surfaces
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
    colorMode: "generated",
    patch: { colorMode: "generated", mode, plan: nextPlan },
    changes: diffGeneratedChanges(beforeRows, nextPlan, mode),
    affectedPairs: diffAffectedPairs(beforeAudit.allPairs, afterAudit.allPairs),
    unsolved: [],
    focusRole: targetPair.fgRole,
  }
}

export function solveGeneratedFixAll(
  plan: SurfacePlan,
  mode: Mode,
  edits: Tokens,
  zone?: Surface,
  resolvedModeTokens?: Tokens
): GeneratedContrastFixResult {
  const {
    audit: beforeAudit,
    rows: beforeRows,
    direct,
    needsCompile,
    resolve: initialResolve,
  } = auditGeneratedModeWithContext(plan, mode, edits, resolvedModeTokens)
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

  const env: GeneratedEnv = { mode, direct, needsCompile, resolvedModeTokens }
  let resolve = initialResolve
  let working = plan
  const seenRoles = new Set<string>()
  const unsolved: ContrastUnsolvedItem[] = []
  const unsolvedIds = new Set<string>()
  const pushUnsolved = (item: ContrastUnsolvedItem) => {
    if (unsolvedIds.has(item.pairId)) return
    unsolvedIds.add(item.pairId)
    unsolved.push(item)
  }
  const latestSurfaces: Record<Surface, SurfaceContrastSummary> = {
    ...beforeAudit.surfaces,
  }

  for (const pair of failing) {
    if (pair.pinned) {
      pushUnsolved({
        pairId: pair.id,
        label: `${surfaces[pair.zone]} · ${pair.label}`,
        reason: "Locked by a direct CSS override.",
      })
      continue
    }

    const roleKey = `${pair.zone}/${pair.fgRole}`
    if (seenRoles.has(roleKey)) continue
    seenRoles.add(roleKey)

    const currentSurface = latestSurfaces[pair.zone]
    const stillFailingPairs = currentSurface.pairs.filter(
      (p) => p.fgRole === pair.fgRole && !p.pinned && p.status === "fail"
    )
    if (stillFailingPairs.length === 0) continue

    const solved = solveGeneratedRoleInPlan(
      working,
      env,
      resolve,
      pair.zone,
      pair.fgRole,
      latestSurfaces
    )
    if (solved) {
      working = solved
      const refreshed = refreshGenerated(env, working, resolve)
      resolve = refreshed.resolve
      for (const z of refreshed.affectedZones(pair.zone)) {
        latestSurfaces[z] = refreshed.auditZone(z)
      }
    } else {
      for (const sibling of stillFailingPairs) {
        pushUnsolved({
          pairId: sibling.id,
          label: `${surfaces[sibling.zone]} · ${sibling.label}`,
          reason:
            "No lightness adjustment works for all paired states on this surface.",
        })
      }
    }
  }

  const changes = diffGeneratedChanges(beforeRows, working, mode)
  if (changes.length === 0) {
    return {
      ok: false,
      reason:
        unsolved[0]?.reason ??
        "Could not automatically solve any failing contrast pairs.",
      unsolved,
    }
  }

  const afterPairs = zones.flatMap((z) => latestSurfaces[z].pairs)
  return {
    ok: true,
    colorMode: "generated",
    patch: { colorMode: "generated", mode, plan: working },
    changes,
    affectedPairs: diffAffectedPairs(beforeAudit.allPairs, afterPairs),
    unsolved,
  }
}
