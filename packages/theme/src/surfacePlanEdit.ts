import { sameColor } from "./color.ts"
import {
  colorSchema,
  compile,
  compute,
  cssVal,
  difference,
  getRule,
  getScopedRule,
  matrix,
  originColor,
  parent,
  planSchema,
  sameColorTuple,
  setRule,
  type Row,
  type Rule,
  type SurfacePlan,
} from "./surfacePlan.ts"
import {
  derivedZones,
  roles,
  zones,
  type DerivedSurface,
  type Origin,
  type PlanScope,
  type Role,
  type Surface,
} from "./surfaceSpec.ts"
import type { Color, Mode, Tokens } from "./types.ts"

export const surfaces: Record<Surface, string> = {
  page: "Page",
  dialog: "Dialog",
  menu: "Menu",
  card: "Card",
  sidebar: "Sidebar",
  selected: "Selection",
  tooltip: "Tooltip",
}

export const labels: Record<Role, string> = {
  surface: "Surface",
  control: "Control",
  hover: "Control hover",
  ink: "Control foreground",
  muted: "Muted foreground",
  border: "Border",
  primary: "Primary",
  actionHover: "Primary hover",
  onPrimary: "Primary foreground",
  text: "Foreground",
  field: "Field",
  fieldEdge: "Field border",
  fieldHover: "Field border on hover",
  ring: "Ring",
  active: "Accent",
}

export const origins: Record<Origin, string> = {
  base: "Page base",
  accent: "Accent input",
  ...labels,
}

function sameRule(a: Rule | undefined, b: Rule | undefined): boolean {
  if (a === b) return true
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === "fixed" && b.kind === "fixed") {
    return sameColorTuple(a.value, b.value)
  }
  if (a.kind === "token" && b.kind === "token") {
    return a.from === b.from
  }
  if (a.kind === "relative" && b.kind === "relative") {
    return a.from === b.from && sameColorTuple(a.value, b.value)
  }
  return false
}

function sameOverrides(
  a: SurfacePlan["overrides"],
  b: SurfacePlan["overrides"]
): boolean {
  if (a === b) return true
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined)
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined)
  if (keysA.length !== keysB.length) return false
  return keysA.every((k) => Object.hasOwn(b, k) && sameRule(a[k], b[k]))
}

function sameRoleColorMap(
  a: Partial<Record<Role, Color>>,
  b: Partial<Record<Role, Color>>
): boolean {
  if (a === b) return true
  for (const role of roles) {
    const va = a[role]
    const vb = b[role]
    if (va === vb) continue
    if (!va || !vb || !sameColorTuple(va, vb)) return false
  }
  return true
}

function sameReference(
  a: SurfacePlan["reference"],
  b: SurfacePlan["reference"]
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (
    !sameRoleColorMap(a.page, b.page) ||
    !sameRoleColorMap(a.opposite, b.opposite)
  ) {
    return false
  }
  for (const zone of zones) {
    const za = a.surfaces[zone]
    const zb = b.surfaces[zone]
    if (za === zb) continue
    if (!za || !zb || !sameRoleColorMap(za, zb)) return false
  }
  return true
}

/**
 * Structural equality for two **Surface plans**, independent of plain
 * object key order and ignoring derived `curve` metadata.
 */
export function samePlan(a: SurfacePlan, b: SurfacePlan): boolean {
  if (a === b) return true
  return (
    a.contrast === b.contrast &&
    sameColorTuple(a.base, b.base) &&
    sameColorTuple(a.accent, b.accent) &&
    derivedZones.every((z) => sameColorTuple(a[z], b[z])) &&
    sameOverrides(a.overrides, b.overrides) &&
    sameReference(a.reference, b.reference)
  )
}

export type ResolvedOriginDelta = {
  effective: Rule | undefined
  origin: Origin | undefined
  originColor: Color | undefined
  delta: Color | undefined
}

export function resolveOriginAndDelta(
  plan: SurfacePlan,
  row: Row,
  zone: Surface,
  key: Role
): ResolvedOriginDelta {
  const effective = getRule(plan, zone, key)
  const origin =
    effective?.kind === "fixed" ? undefined : (effective?.from ?? parent[key])
  const baseColor = origin ? originColor(plan, row, origin) : undefined
  const delta = baseColor ? difference(row[key], baseColor) : undefined
  return { effective, origin, originColor: baseColor, delta }
}

export type PlanMutationResult =
  { ok: true; plan: SurfacePlan } | { ok: false; error: string }

export type RuleKindChoice = "auto" | Rule["kind"]

function validatePlanCandidate(candidate: SurfacePlan): PlanMutationResult {
  const checked = planSchema.safeParse(candidate)
  if (!checked.success) {
    return {
      ok: false,
      error: checked.error.issues[0]?.message ?? "Invalid surface plan.",
    }
  }
  return { ok: true, plan: checked.data }
}

export function updatePlanRule(
  plan: SurfacePlan,
  scope: PlanScope,
  role: Role,
  rule: Rule | undefined
): PlanMutationResult {
  return validatePlanCandidate(setRule(plan, scope, role, rule))
}

export function switchPlanRuleKind({
  plan,
  mode,
  zone,
  role,
  scope,
  nextKind,
  row,
}: {
  plan: SurfacePlan
  mode: Mode
  zone: Surface
  role: Role
  scope: PlanScope
  nextKind: RuleKindChoice
  row?: Row
}): PlanMutationResult {
  if (nextKind === "auto") {
    return updatePlanRule(plan, scope, role, undefined)
  }
  const local = scope !== "all"
  const targetZone = local ? scope : zone
  const effectiveRow =
    row && (scope === "all" || scope === zone)
      ? row
      : compute(plan, mode, targetZone)
  const own = getScopedRule(plan, targetZone, role)
  const scopedRule = getScopedRule(plan, scope, role)
  const effective = getRule(plan, targetZone, role)
  // Keep an exception out of the initial value for an all-surfaces edit.
  const current =
    !local && own
      ? compute(plan, mode, "all", effectiveRow.surface)
      : effectiveRow
  const basis = local ? effective : scopedRule
  const from = basis && basis.kind !== "fixed" ? basis.from : parent[role]
  let nextRule: Rule
  switch (nextKind) {
    case "token":
      nextRule = { kind: "token", from }
      break
    case "fixed":
      nextRule = { kind: "fixed", value: current[role] }
      break
    case "relative":
      nextRule = {
        kind: "relative",
        from,
        value: difference(current[role], originColor(plan, current, from)),
      }
      break
    default: {
      const _exhaustive: never = nextKind
      return _exhaustive
    }
  }
  return updatePlanRule(plan, scope, role, nextRule)
}

export function setSurfaceColor(
  plan: SurfacePlan,
  zone: Surface,
  color: Color
): PlanMutationResult {
  const parsedColor = colorSchema.safeParse(color)
  if (!parsedColor.success) {
    return {
      ok: false,
      error: parsedColor.error.issues[0]?.message ?? "Invalid surface color.",
    }
  }
  return validatePlanCandidate(
    zone === "page"
      ? { ...plan, base: parsedColor.data }
      : { ...plan, [zone]: difference(parsedColor.data, plan.base) }
  )
}

export function setSurfaceOffset(
  plan: SurfacePlan,
  zone: DerivedSurface,
  offset: Color
): PlanMutationResult {
  return validatePlanCandidate({ ...plan, [zone]: offset })
}

export function resetSurface(
  plan: SurfacePlan,
  initial: SurfacePlan,
  zone: Surface
): PlanMutationResult {
  return validatePlanCandidate(
    zone === "page"
      ? { ...plan, base: initial.base }
      : { ...plan, [zone]: initial[zone] }
  )
}

export function countPlanOverrides(
  plan: SurfacePlan,
  initial: SurfacePlan
): number {
  return (
    Object.keys(plan.overrides).length +
    derivedZones.filter((z) => !sameColorTuple(initial[z], plan[z])).length
  )
}

export function hasPlanOverride(
  plan: SurfacePlan,
  initial: SurfacePlan,
  zone: Surface,
  role: Role
): boolean {
  if (role === "surface") {
    return zone === "page"
      ? !sameColorTuple(plan.base, initial.base)
      : !sameColorTuple(plan[zone], initial[zone])
  }
  return getRule(plan, zone, role) !== undefined
}

export type PlanColorChange = {
  zone: Surface
  role: Role
  from: Color
  to: Color
}

export function diffMatrixRows(
  prior: Record<Surface, Row>,
  next: Record<Surface, Row>
): PlanColorChange[] {
  const changed: PlanColorChange[] = []
  for (const zone of zones) {
    for (const role of roles) {
      const from = prior[zone][role]
      const to = next[zone][role]
      if (cssVal(from) === cssVal(to)) continue
      changed.push({ zone, role, from, to })
    }
  }
  return changed
}

export function diffPlanColors(
  before: SurfacePlan,
  after: SurfacePlan,
  mode: Mode
): PlanColorChange[] {
  return diffMatrixRows(matrix(before, mode), matrix(after, mode))
}

export type PlanTransferDescriptor =
  | {
      kind: "base"
      key: "base"
      before: Color
      after: Color
    }
  | {
      kind: "accent"
      key: "accent"
      before: Color
      after: Color
    }
  | {
      kind: "contrast"
      key: "contrast"
      before: number
      after: number
    }
  | {
      kind: "surfaceOffset"
      key: DerivedSurface
      zone: DerivedSurface
      before: Color
      after: Color
    }
  | {
      kind: "rule"
      key: string
      scope: PlanScope
      role: Role
      before: Rule | undefined
      after: Rule
    }

export type PlanTransferResult = {
  items: PlanTransferDescriptor[]
  candidate: PlanMutationResult | undefined
}

export function planTransfer(
  source: SurfacePlan,
  target: SurfacePlan,
  picked: readonly string[]
): PlanTransferResult {
  const pickedSet = new Set(picked)
  const next: SurfacePlan = { ...target, overrides: { ...target.overrides } }
  const items: PlanTransferDescriptor[] = []

  if (!sameColorTuple(target.base, source.base)) {
    items.push({
      kind: "base",
      key: "base",
      before: target.base,
      after: source.base,
    })
    if (pickedSet.has("base")) next.base = source.base
  }

  if (!sameColorTuple(target.accent, source.accent)) {
    items.push({
      kind: "accent",
      key: "accent",
      before: target.accent,
      after: source.accent,
    })
    if (pickedSet.has("accent")) next.accent = source.accent
  }

  if (target.contrast !== source.contrast) {
    items.push({
      kind: "contrast",
      key: "contrast",
      before: target.contrast,
      after: source.contrast,
    })
    if (pickedSet.has("contrast")) next.contrast = source.contrast
  }

  for (const zone of derivedZones) {
    if (sameColorTuple(target[zone], source[zone])) continue
    items.push({
      kind: "surfaceOffset",
      key: zone,
      zone,
      before: target[zone],
      after: source[zone],
    })
    if (pickedSet.has(zone)) next[zone] = source[zone]
  }

  for (const scope of ["all", ...zones] as const) {
    for (const role of roles) {
      const rule = getScopedRule(source, scope, role)
      if (!rule) continue
      const existing = getScopedRule(target, scope, role)
      if (sameRule(existing, rule)) continue
      const key = scope + "/" + role
      items.push({
        kind: "rule",
        key,
        scope,
        role,
        before: existing,
        after: rule,
      })
      if (pickedSet.has(key)) next.overrides[key] = rule
    }
  }

  const hasSelection = items.some((item) => pickedSet.has(item.key))
  return {
    items,
    candidate: hasSelection ? validatePlanCandidate(next) : undefined,
  }
}

export type PlanTokenChange = {
  key: string
  before: string | undefined
  after: string
}

export function previewPlanTokenChanges(
  plan: SurfacePlan,
  mode: Mode,
  currentTokens: Readonly<Tokens>
): PlanTokenChange[] {
  const changes: PlanTokenChange[] = []
  for (const [key, after] of Object.entries(compile(plan, mode))) {
    if (key.startsWith("tm-")) continue
    const before = Object.hasOwn(currentTokens, key)
      ? currentTokens[key]
      : undefined
    if (!sameColor(before, after)) {
      changes.push({ key, before, after })
    }
  }
  return changes
}
