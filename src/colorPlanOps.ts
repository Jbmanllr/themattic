import {
  auditSurfaceRow,
  compute,
  cssVal,
  difference,
  getRule,
  labels,
  matrix,
  origins,
  parent,
  planSchema,
  roles,
  surfaces,
  zones,
  type Color,
  type Mode,
  type Origin,
  type Plan,
  type Role,
  type Row,
  type Rule,
  type Surface,
} from "@themattic/theme"

export const derivedZones = zones.filter((z) => z !== "page")

export type RuleKindChoice = "auto" | Rule["kind"]

export function isRuleKindChoice(value: string): value is RuleKindChoice {
  return (
    value === "auto" ||
    value === "fixed" ||
    value === "relative" ||
    value === "token"
  )
}

export function originColor(plan: Plan, row: Row, origin: Origin): Color {
  return origin === "base" || origin === "accent" ? plan[origin] : row[origin]
}

export type ResolvedOriginDelta = {
  effective: Rule | undefined
  origin: Origin | undefined
  originColor: Color | undefined
  delta: Color | undefined
}

export function resolveOriginAndDelta(
  plan: Plan,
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

export function switchRuleKind({
  plan,
  mode,
  zone,
  key,
  row,
  local,
  nextKind,
}: {
  plan: Plan
  mode: Mode
  zone: Surface
  key: Role
  row: Row
  local: boolean
  nextKind: RuleKindChoice
}): Rule | undefined {
  if (nextKind === "auto") return undefined
  const own = plan.overrides[zone + "/" + key]
  const scope = local ? zone : "all"
  const rule = plan.overrides[scope + "/" + key]
  const effective = getRule(plan, zone, key)
  // Keep an exception out of the initial value for an all-surfaces edit.
  const current = !local && own ? compute(plan, mode, "all", row.surface) : row
  const basis = local ? effective : rule
  const from = basis && basis.kind !== "fixed" ? basis.from : parent[key]
  switch (nextKind) {
    case "token":
      return { kind: "token", from }
    case "fixed":
      return { kind: "fixed", value: current[key] }
    case "relative":
      return {
        kind: "relative",
        from,
        value: difference(current[key], originColor(plan, current, from)),
      }
    default: {
      const _exhaustive: never = nextKind
      return _exhaustive
    }
  }
}

export type ColorPlanChange = {
  zone: Surface
  role: Role
  from: Color
  to: Color
}

export type ColorPlanDiff = {
  changed: ColorPlanChange[]
  beforeIssues: number
  afterIssues: number
}

function countContrastIssues(rows: Record<Surface, Row>): number {
  return zones.reduce((sum, zone) => {
    const summary = auditSurfaceRow(rows[zone], zone)
    return sum + summary.failed + summary.unknown
  }, 0)
}

export function diffColorPlans(
  before: Plan,
  after: Plan,
  mode: Mode
): ColorPlanDiff {
  const prior = matrix(before, mode)
  const next = matrix(after, mode)
  const changed: ColorPlanChange[] = zones.flatMap((zone) =>
    roles.flatMap((role) => {
      const from = prior[zone][role]
      const to = next[zone][role]
      return cssVal(from) === cssVal(to) ? [] : [{ zone, role, from, to }]
    })
  )
  return {
    changed,
    beforeIssues: countContrastIssues(prior),
    afterIssues: countContrastIssues(next),
  }
}

export function describeRule(rule: Rule | undefined): string {
  if (!rule) return "Inherited"
  if (rule.kind === "fixed") return cssVal(rule.value)
  return (
    origins[rule.from] +
    (rule.kind === "token" ? "" : " Δ " + rule.value.join(" "))
  )
}

export type TransferItem = {
  key: string
  label: string
  before: string
  after: string
}

export type TransferPlanResult = {
  items: TransferItem[]
  attempt: ReturnType<typeof planSchema.safeParse> | undefined
}

export function buildTransferPlan(
  source: Plan,
  target: Plan,
  picked: readonly string[]
): TransferPlanResult {
  const pickedSet = new Set(picked)
  const next: Plan = { ...target, overrides: { ...target.overrides } }
  const items: TransferItem[] = []
  for (const field of [
    "base",
    "accent",
    "contrast",
    ...derivedZones,
  ] as const) {
    const label =
      field === "base"
        ? "Base"
        : field === "accent"
          ? "Accent"
          : field === "contrast"
            ? "Contrast"
            : surfaces[field] + " offsets"
    const describeValue = (p: Plan) => {
      if (field === "contrast") return p[field] + "%"
      if (field === "base" || field === "accent") return cssVal(p[field])
      return "Δ " + p[field].join(" ")
    }
    const before = describeValue(target)
    const after = describeValue(source)
    if (before === after) continue
    items.push({ key: field, label, before, after })
    if (pickedSet.has(field)) {
      if (field === "contrast") next.contrast = source.contrast
      else next[field] = source[field]
    }
  }
  for (const zone of ["all", ...zones] as const) {
    for (const role of roles) {
      const key = zone + "/" + role
      const rule = source.overrides[key]
      if (!rule) continue
      const before = describeRule(target.overrides[key])
      const after = describeRule(rule)
      if (before === after) continue
      const label =
        labels[role] +
        " · " +
        (zone === "all" ? "All surfaces" : surfaces[zone])
      items.push({ key, label, before, after })
      if (pickedSet.has(key)) next.overrides[key] = rule
    }
  }
  const hasSelection = items.some((item) => pickedSet.has(item.key))
  return {
    items,
    attempt: hasSelection ? planSchema.safeParse(next) : undefined,
  }
}
