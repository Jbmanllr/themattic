import { converter, type Rgb } from "culori"
import {
  createVarResolver,
  isOutOfSrgbGamut,
  type VarResolver,
} from "../color.ts"
import {
  clipped,
  compile,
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
  zoneKey,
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
  directRolePriorities,
  isActiveToken,
  lchToRgb,
  parsePaintedColor,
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

const pageCompiledKeys: Partial<Record<Role, string>> = {
  surface: "background",
  text: "foreground",
  primary: "primary",
  onPrimary: "primary-foreground",
  control: "secondary",
  ink: "secondary-foreground",
  muted: "muted-foreground",
  border: "border",
  ring: "ring",
  active: "accent",
  fieldEdge: "input",
}

const pairSpecKey = (fgRole: Role, bgRole: Role) => `${fgRole}:${bgRole}`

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

function resolveZoneRoleRgb(
  row: Row,
  zoneState: ZoneDirectState,
  role: Role,
  dynamicOverrides?: DynamicRoleOverrides
): Rgb | undefined {
  const dynamicRole = dynamicOverrides?.[role]
  if (dynamicRole !== undefined) return lchToRgb(row[dynamicRole])
  return zoneState.locked.has(role)
    ? zoneState.overrideRgb[role]
    : lchToRgb(row[role])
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
        ? lchToRgb(editZoneRow[item.surfaceDynamicRole])
        : item.surfaceStatic
    const fgRgb =
      item.fgDynamicRole !== undefined
        ? lchToRgb(editZoneRow[item.fgDynamicRole])
        : item.fgStatic
    const bgRgb = item.bgIsSurface
      ? surfaceRgb
      : compositeBackdrop([
          item.bgDynamicRole !== undefined
            ? lchToRgb(editZoneRow[item.bgDynamicRole])
            : item.bgStatic,
          surfaceRgb,
        ])
    if (!passesContrastNumeric(fgRgb, bgRgb, item.target, 0)) return false
  }
  return true
}

function buildRoleGuards(
  plan: Plan,
  mode: Mode,
  editZone: Surface,
  editRole: Role,
  direct: Tokens,
  resolve: VarResolver<Rgb>,
  needsCompile: boolean,
  allSurfaces: Record<Surface, SurfaceContrastSummary>,
  zoneState: ZoneDirectState,
  baseSpecs: readonly PairSpec[],
  excludeSpecKeys?: ReadonlySet<string>,
  resolvedModeTokens?: Tokens
): {
  pairsToCheck: PairSpec[]
  dynamicOverrides: DynamicRoleOverrides | undefined
  crossZoneChecks: CrossZoneCheck[]
} {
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
  const isShadowed = (k: string) =>
    Object.hasOwn(direct, k) ||
    (resolvedModeTokens !== undefined && Object.hasOwn(resolvedModeTokens, k))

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
    {
      ...compile(plan, mode),
      ...(resolvedModeTokens ?? {}),
      ...direct,
    },
    {
      parseLeaf: parsePaintedColor,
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
      const overrideKey = [
        ...(directRolePriorities[role] ?? []),
        zoneKey(z, role),
      ].find((k) => isActiveToken(direct, k))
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
  plan: Plan,
  mode: Mode,
  zone: Surface,
  role: Role,
  zoneState: ZoneDirectState,
  pairsToCheck: readonly PairSpec[],
  baseRow?: Row,
  dynamicOverrides?: DynamicRoleOverrides,
  crossZoneChecks: readonly CrossZoneCheck[] = []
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
    }
  }
  return undefined
}

function solveGeneratedRoleInPlan(
  plan: Plan,
  mode: Mode,
  direct: Tokens,
  resolve: VarResolver<Rgb>,
  needsCompile: boolean,
  zone: Surface,
  fgRole: Role,
  allSurfaces: Record<Surface, SurfaceContrastSummary>,
  resolvedModeTokens?: Tokens,
  baseRow?: Row
): Plan | undefined {
  const row = baseRow ?? compute(plan, mode, zone)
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
    mode,
    zone,
    fgRole,
    direct,
    resolve,
    needsCompile,
    allSurfaces,
    zoneState,
    baseSpecs,
    undefined,
    resolvedModeTokens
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
      const liveResolve = needsCompile
        ? createGeneratedResolver(next, mode, direct, resolvedModeTokens, true)
        : resolve
      const liveZoneState = needsCompile
        ? resolveZoneDirectState(zone, direct, liveResolve)
        : zoneState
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
        mode,
        zone,
        bgRole,
        direct,
        liveResolve,
        needsCompile,
        allSurfaces,
        liveZoneState,
        [...completedSpecs, spec],
        excludeLater,
        resolvedModeTokens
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

    const verifyResolve = needsCompile
      ? createGeneratedResolver(next, mode, direct, resolvedModeTokens, true)
      : resolve
    const verifyRows = needsCompile ? matrix(next, mode) : undefined
    const verifiedZone = auditSingleSurface(
      next,
      mode,
      zone,
      direct,
      verifyResolve,
      verifyRows?.[zone]
    )
    const allBasePass = baseSpecs.every(
      ([fg, bg]) =>
        verifiedZone.pairs.find((p) => p.fgRole === fg && p.bgRole === bg)
          ?.status === "pass"
    )
    if (!allBasePass) continue

    const zoneClean = allSurfaces[zone].pairs.every(
      (prev, i) =>
        prev.status !== "pass" || verifiedZone.pairs[i].status === "pass"
    )
    if (!zoneClean) continue

    if (!needsCompile) return next

    const allZonesClean = zones.every((z) => {
      if (z === zone) return true
      const verifiedOther = auditSingleSurface(
        next,
        mode,
        z,
        direct,
        verifyResolve,
        verifyRows?.[z]
      )
      return allSurfaces[z].pairs.every(
        (prev, i) =>
          prev.status !== "pass" || verifiedOther.pairs[i].status === "pass"
      )
    })
    if (allZonesClean) return next
  }
  return undefined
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
  const needsCompile = directHasVarRef(direct)
  const resolve = createGeneratedResolver(
    plan,
    mode,
    direct,
    resolvedModeTokens,
    needsCompile
  )
  const nextPlan = solveGeneratedRoleInPlan(
    plan,
    mode,
    direct,
    resolve,
    needsCompile,
    targetPair.zone,
    targetPair.fgRole,
    beforeAudit.surfaces,
    resolvedModeTokens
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
  const latestSurfaces: Record<Surface, SurfaceContrastSummary> = {
    ...beforeAudit.surfaces,
  }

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

    const currentSurface = latestSurfaces[pair.zone]
    const stillFailing = currentSurface.pairs.some(
      (p) => p.fgRole === pair.fgRole && !p.pinned && p.status === "fail"
    )
    if (!stillFailing) continue

    const solved = solveGeneratedRoleInPlan(
      working,
      mode,
      direct,
      resolve,
      needsCompile,
      pair.zone,
      pair.fgRole,
      latestSurfaces,
      resolvedModeTokens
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
        const updatedRows = matrix(working, mode)
        for (const z of zones) {
          latestSurfaces[z] = auditSingleSurface(
            working,
            mode,
            z,
            direct,
            resolve,
            updatedRows[z]
          )
        }
      } else {
        latestSurfaces[pair.zone] = auditSingleSurface(
          working,
          mode,
          pair.zone,
          direct,
          resolve
        )
      }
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
