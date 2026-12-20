import { converter } from "culori"
import { z } from "zod"
import { clamp, createVarResolver, parseCssColor, sameColor } from "./color.ts"
import type { Color, Mode, Tokens } from "./types.ts"

export type { Color }

export const zones = [
  "page",
  "dialog",
  "menu",
  "card",
  "sidebar",
  "selected",
  "tooltip",
] as const
export type Surface = (typeof zones)[number]
export type DerivedSurface = Exclude<Surface, "page">
export const derivedZones: readonly DerivedSurface[] = zones.filter(
  (z): z is DerivedSurface => z !== "page"
)
export type PlanScope = Surface | "all"
export const surfaces: Record<Surface, string> = {
  page: "Page",
  dialog: "Dialog",
  menu: "Menu",
  card: "Card",
  sidebar: "Sidebar",
  selected: "Selection",
  tooltip: "Tooltip",
}
export const roles = [
  "surface",
  "control",
  "hover",
  "ink",
  "muted",
  "border",
  "primary",
  "actionHover",
  "onPrimary",
  "text",
  "field",
  "fieldEdge",
  "fieldHover",
  "ring",
  "active",
] as const
export type Role = (typeof roles)[number]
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
const originSchema = z.enum(["base", "accent", ...roles])
export type Origin = z.infer<typeof originSchema>
export const origins: Record<Origin, string> = {
  base: "Page base",
  accent: "Accent input",
  ...labels,
}
export const sources = (key: Role) =>
  originSchema.options.filter((k) => key !== k)

const n = (lo: number, hi: number) => z.number().min(lo).max(hi)
const colorSchema = z.tuple([n(0, 100), n(0, 150), n(0, 360), n(0, 1)])
const delta = z.tuple([n(-100, 100), n(-150, 150), n(-360, 360), n(-1, 1)])
export type Row = Record<Role, Color>
const ruleSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), value: colorSchema }),
  z.strictObject({
    kind: z.literal("relative"),
    from: originSchema,
    value: delta,
  }),
  z.strictObject({ kind: z.literal("token"), from: originSchema }),
])
export type Rule = z.infer<typeof ruleSchema>
const address = z.templateLiteral([
  z.enum(["all", ...zones]),
  "/",
  z.enum(roles).exclude(["surface"]),
])
// Source values for an authored palette are separate from user rules. This
// gives Auto an editable baseline and leaves the overrides list genuinely empty.
const referenceSchema = z.strictObject({
  page: z.record(z.enum(roles), colorSchema),
  opposite: z.record(z.enum(roles), colorSchema),
  surfaces: z.partialRecord(
    z.enum(zones),
    z.partialRecord(z.enum(roles), colorSchema)
  ),
})
type Reference = z.infer<typeof referenceSchema>
// A palette can supply calibrated L/C pairs for its automatic roles.
// Ink and muted set target lightness. Other pairs offset the parent.
const lc = z.tuple([n(-100, 100), n(-150, 150)])
const tones = z.strictObject({
  control: lc,
  hover: lc,
  ink: lc,
  muted: lc,
  border: lc,
  actionHover: lc,
  field: lc,
  fieldEdge: lc,
  fieldHover: lc,
  active: lc,
})
export const toneCurve = z.strictObject({ light: tones, dark: tones })
type Curve = z.infer<typeof toneCurve>
const shape = z.strictObject({
  curve: toneCurve.optional(),
  reference: referenceSchema.optional(),
  base: colorSchema,
  accent: colorSchema,
  contrast: n(50, 150),
  dialog: delta,
  menu: delta,
  card: delta,
  sidebar: delta,
  selected: delta,
  tooltip: delta,
  overrides: z.record(
    z.string().refine((k) => address.safeParse(k).success),
    ruleSchema
  ),
})
export type SurfacePlan = z.infer<typeof shape>

export function getScopedRule(
  p: SurfacePlan,
  scope: PlanScope,
  key: Role
): Rule | undefined {
  const k = scope + "/" + key
  return Object.hasOwn(p.overrides, k) ? p.overrides[k] : undefined
}
export function getRule(
  p: SurfacePlan,
  zone: PlanScope,
  key: Role
): Rule | undefined {
  return getScopedRule(p, zone, key) ?? getScopedRule(p, "all", key)
}
export function setRule(
  p: SurfacePlan,
  zone: Surface | "all",
  key: Role,
  rule: Rule | undefined
): SurfacePlan {
  const overrides = { ...p.overrides }
  const k = zone + "/" + key
  if (rule) overrides[k] = rule
  else delete overrides[k]
  return { ...p, overrides }
}
const clampChannel = (x: number, max = 1) => clamp(x, 0, max)
const round = (x: number) => +x.toFixed(6)
const wrap = (h: number) => ((h % 360) + 360) % 360
function offset([l, c, h, a]: Color, [dl, dc, dh, da]: Color): Color {
  return [
    round(clampChannel(l + dl, 100)),
    round(clampChannel(c + dc, 150)),
    round(wrap(h + dh)),
    round(clampChannel(a + da)),
  ]
}
const toLch = converter("lch")
export function fromCss(s: string): Color | undefined {
  const parsed = parseCssColor(s)
  if (!parsed) return undefined
  const p = toLch(parsed)
  if (!p || ![p.l, p.c, p.h ?? 0, p.alpha ?? 1].every(Number.isFinite)) return
  return [
    round(clampChannel(p.l, 100)),
    round(clampChannel(p.c, 150)),
    round(wrap(p.h ?? 0)),
    round(clampChannel(p.alpha ?? 1)),
  ]
}
export function cssVal([l, c, h, a]: Color) {
  return "lch(" + l + "% " + c + " " + h + (a === 1 ? "" : " / " + a) + ")"
}

// Default relationships also participate in the dependency graph. A token
// referencing hover from control would otherwise look acyclic on import.
const parent: Record<Role, Origin> = {
  surface: "base",
  control: "surface",
  hover: "control",
  ink: "surface",
  muted: "surface",
  border: "surface",
  primary: "accent",
  actionHover: "primary",
  onPrimary: "primary",
  text: "surface",
  field: "surface",
  fieldEdge: "surface",
  fieldHover: "fieldEdge",
  ring: "primary",
  active: "surface",
}
function dependency(p: SurfacePlan, zone: Surface | "all", role: Role) {
  const rule = getRule(p, zone, role)
  return !rule ? parent[role] : rule.kind === "fixed" ? undefined : rule.from
}
export function roleDependsOn(
  p: SurfacePlan,
  zone: Surface | "all",
  start: Role,
  target: Role
): boolean {
  const seen = new Set<Origin>()
  let cur: Origin | undefined = start
  while (cur && cur !== "base" && cur !== "accent" && !seen.has(cur)) {
    if (cur === target) return true
    seen.add(cur)
    cur = dependency(p, zone, cur)
  }
  return false
}
function cycle(p: SurfacePlan) {
  for (const zone of ["all", ...zones] as const) {
    const done = new Set<Role>()
    for (const key of roles) {
      const path = new Set<Role>()
      let k: Origin | undefined = key
      while (k && k !== "base" && k !== "accent" && !done.has(k)) {
        if (path.has(k)) return { zone, path: [...path, k] }
        path.add(k)
        k = dependency(p, zone, k)
      }
      for (const name of path) done.add(name)
    }
  }
}
export const planSchema = shape.superRefine((p, ctx) => {
  const error = cycle(p)
  if (error)
    ctx.addIssue({
      code: "custom",
      path: ["overrides"],
      message: error.zone + " cycle — " + error.path.join(" → "),
    })
})

const difference = (a: Color, b: Color): Color => [
  round(a[0] - b[0]),
  round(a[1] - b[1]),
  round(wrap(a[2] - b[2] + 180) - 180),
  round(a[3] - b[3]),
]
export function seed(tokens: Tokens, mode: Mode, curve?: Curve): SurfacePlan {
  const dark = mode === "dark"
  const resolver = createVarResolver<Color>(tokens, { parseLeaf: fromCss })
  const value = (key: string, fallback: Color): Color =>
    resolver.key(key) ?? fallback
  const base = value("background", [dark ? 0 : 100, 0, 0, 1])
  const accent = value(
    "primary",
    value("foreground", [dark ? 100 : 0, 0, 0, 1])
  )
  const card = value("card", base)
  const menu = value("popover", card)
  const dialog = value("tm-dialog-fill", menu)
  const sidebar = value("sidebar", base)
  const selected = value("accent", value("muted", base))
  return {
    ...(curve && { curve }),
    base,
    accent,
    contrast: 100,
    dialog: difference(dialog, base),
    menu: difference(menu, base),
    card: difference(card, base),
    sidebar: difference(sidebar, base),
    selected: difference(selected, base),
    tooltip: difference(value("tm-tooltip-fill", menu), base),
    overrides: {},
  }
}

function palette(tokens: Tokens) {
  function color(key: string) {
    const value = fromCss(tokens[key] || "")
    if (!value) throw Error("Missing authored color --" + key)
    return value
  }
  const page: Row = {
    surface: color("background"),
    control: color("secondary"),
    hover: color("tm-action-secondary-hover"),
    ink: color("secondary-foreground"),
    muted: color("muted-foreground"),
    border: color("border"),
    primary: color("primary"),
    actionHover: color("tm-action-primary-hover"),
    onPrimary: color("primary-foreground"),
    text: color("foreground"),
    field: color("tm-field-fill"),
    fieldEdge: color("input"),
    fieldHover: color("tm-field-hover-border"),
    ring: color("ring"),
    active: color("accent"),
  }
  const surfaces: Reference["surfaces"] = {
    card: { text: color("card-foreground") },
    menu: { text: color("popover-foreground") },
    selected: { text: color("accent-foreground") },
    sidebar: {
      text: color("sidebar-foreground"),
      border: color("sidebar-border"),
      ring: color("sidebar-ring"),
      primary: color("sidebar-primary"),
      onPrimary: color("sidebar-primary-foreground"),
      active: color("sidebar-accent"),
    },
    tooltip: { text: color("tm-tooltip-foreground") },
  }
  return { page, surfaces }
}
export function withPalette(
  plan: SurfacePlan,
  tokens: Tokens,
  opposite: Tokens
): SurfacePlan {
  const { page, surfaces } = palette(tokens)
  return {
    ...(plan.curve !== undefined && { curve: plan.curve }),
    reference: { page, opposite: palette(opposite).page, surfaces },
    base: plan.base,
    accent: plan.accent,
    contrast: plan.contrast,
    dialog: plan.dialog,
    menu: plan.menu,
    card: plan.card,
    sidebar: plan.sidebar,
    selected: plan.selected,
    tooltip: plan.tooltip,
    overrides: plan.overrides,
  }
}

// Preserve each direction's own distances, including inverted sidebars.
// Anchored ink remains steady across mild elevations. Fills pick up part
// of their host's tone. Hover follows the actual control, including edits.
function calibrated(
  ref: Reference,
  zone: Surface | "all",
  key: Role,
  source: Color,
  surface: Color,
  dark: boolean,
  gain: number
): Color {
  const inverse = dark !== ref.page.surface[0] < 50
  // Neutral roles on an inverted panel come from the same theme's other mode.
  const page = inverse ? ref.opposite : ref.page
  const local = zone === "all" ? undefined : ref.surfaces[zone]
  const aim = local?.[key] ?? page[key]
  const same = (a: Color, b: Color) => a.every((v, i) => v === b[i])
  const shift = (from: Color, to: Color) => {
    const [l, c, h, a] = difference(to, from)
    return offset(source, [l * gain, c, h, a])
  }
  if (key === "primary")
    return !local?.primary || same(aim, ref.page.primary) ? source : aim
  const brand = inverse && local?.primary ? ref.opposite : ref.page
  if (key === "actionHover") return shift(brand.primary, brand.actionHover)
  if (key === "onPrimary") {
    const primary = local?.primary ?? brand.primary
    return primary[0] > 60 === source[0] > 60
      ? (local?.onPrimary ?? brand.onPrimary)
      : derive(key, source, dark, gain)
  }
  if (key === "ring")
    return (!inverse || local?.primary) &&
      same(aim, local?.primary ?? page.primary)
      ? source
      : aim
  if (key === "hover") return shift(page.control, aim)
  if (key === "fieldHover") return shift(page.fieldEdge, aim)
  const distance = surface[0] - page.surface[0]
  const follow =
    !local?.[key] && (key === "control" || key === "field" || key === "active")
  const neutral = follow && aim[1] < 15
  const delta = difference(surface, page.surface)
  const tone = offset(aim, [
    (follow ? distance * 0.42 : 0) + (aim[0] - surface[0]) * (gain - 1),
    neutral ? delta[1] * 0.35 : 0,
    neutral && surface[1] > 2 ? delta[2] : 0,
    0,
  ])
  return tone
}

// The uncalibrated scale changes lightness only. Chroma and hue
// stay with the user's palette until a profile or a local rule changes them.
const neutralCurve: Curve = {
  light: {
    control: [-3, 0],
    hover: [-4, 0],
    ink: [20, 0],
    muted: [40, 0],
    border: [-8, 0],
    actionHover: [-6, 0],
    field: [2, 0],
    fieldEdge: [-12, 0],
    fieldHover: [-8, 0],
    active: [-3, 0],
  },
  dark: {
    control: [5, 0],
    hover: [5, 0],
    ink: [90, 0],
    muted: [65, 0],
    border: [8, 0],
    actionHover: [5, 0],
    field: [7, 0],
    fieldEdge: [16, 0],
    fieldHover: [6, 0],
    active: [15, 0],
  },
}
function derive(
  role: Role,
  color: Color,
  dark: boolean,
  gain: number,
  curve = neutralCurve
): Color {
  const profile = curve[dark ? "dark" : "light"]
  const step = (dl: number, dc: number) => offset(color, [gain * dl, dc, 0, 0])
  const ink = (lightness: number, chroma: number): Color => [
    round(clampChannel(color[0] + (lightness - color[0]) * gain, 100)),
    round(clampChannel(color[1] + chroma, 150)),
    color[2],
    1,
  ]
  switch (role) {
    case "surface":
    case "primary":
    case "ring":
      return color
    case "ink":
    case "muted":
      return ink(...profile[role])
    case "onPrimary":
      return color[0] > 60
        ? [8, 0, color[2], 1]
        : [100, Math.min(5, color[1]), color[2], 1]
    case "text":
      return dark ? ink(100, -150) : ink(color[0] * 0.1, -150)
    default:
      return step(...profile[role])
  }
}

export function compute(
  p: SurfacePlan,
  mode: Mode,
  zone: Surface | "all",
  background?: Color
): Row {
  const surface =
    background ??
    (zone === "page" || zone === "all" ? p.base : offset(p.base, p[zone]))
  // A dark sheet can contain a white card (and vice versa). Neutral roles
  // follow the local surface. Keep branded actions tied to the chosen mode.
  const dark = surface[0] < 50 || (surface[0] < 60 && mode === "dark")
  const cache = new Map<Origin, Color>([["surface", surface]])
  const stack = new Set<Origin>()
  function read(key: Origin): Color {
    const c = cache.get(key)
    if (c) return c
    if (key === "base" || key === "accent") return p[key]
    if (stack.has(key)) throw new Error("Color cycle in " + zone + "/" + key)
    stack.add(key)
    const rule = getRule(p, zone, key)
    const out =
      rule?.kind === "fixed"
        ? rule.value
        : rule?.kind === "relative"
          ? offset(read(rule.from), rule.value)
          : rule?.kind === "token"
            ? read(rule.from)
            : p.reference
              ? calibrated(
                  p.reference,
                  zone,
                  key,
                  read(parent[key]),
                  surface,
                  dark,
                  p.contrast / 100
                )
              : derive(
                  key,
                  read(parent[key]),
                  key === "actionHover" ? mode === "dark" : dark,
                  p.contrast / 100,
                  p.curve
                )
    stack.delete(key)
    cache.set(key, out)
    return out
  }
  return {
    surface,
    control: read("control"),
    hover: read("hover"),
    ink: read("ink"),
    muted: read("muted"),
    border: read("border"),
    primary: read("primary"),
    actionHover: read("actionHover"),
    onPrimary: read("onPrimary"),
    text: read("text"),
    field: read("field"),
    fieldEdge: read("fieldEdge"),
    fieldHover: read("fieldHover"),
    ring: read("ring"),
    active: read("active"),
  }
}

export function matrix(p: SurfacePlan, mode: Mode): Record<Surface, Row> {
  const row = (z: Surface) => compute(p, mode, z)
  return {
    page: row("page"),
    dialog: row("dialog"),
    menu: row("menu"),
    card: row("card"),
    sidebar: row("sidebar"),
    selected: row("selected"),
    tooltip: row("tooltip"),
  }
}

export function roleToKebab(role: Role): string {
  return role.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())
}

export function zoneKey(zone: Surface | "custom", key: Role): string {
  return "tm-zone-" + zone + "-" + roleToKebab(key)
}
function zoneTokens(zone: Surface | "custom", row: Row): Tokens {
  return Object.fromEntries(
    roles.map((key) => [zoneKey(zone, key), cssVal(row[key])])
  )
}
export function custom(p: SurfacePlan, mode: Mode, bg: Color): Tokens {
  return zoneTokens("custom", compute(p, mode, "all", bg))
}

export const pageCompiledKeys: Partial<Record<Role, string>> = {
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

const compiledSurfaceFillKeys: readonly [Surface, string][] = [
  ["dialog", "tm-dialog-fill"],
  ["menu", "popover"],
  ["card", "card"],
  ["sidebar", "sidebar"],
  ["tooltip", "tm-tooltip-fill"],
]

export function compile(p: SurfacePlan, mode: Mode): Tokens {
  const rows = matrix(p, mode)
  const tokens: Tokens = {}
  for (const [role, token] of Object.entries(pageCompiledKeys) as [
    Role,
    string,
  ][]) {
    tokens[token] = cssVal(rows.page[role])
  }
  for (const [zone, token] of compiledSurfaceFillKeys) {
    tokens[token] = cssVal(rows[zone].surface)
  }
  for (const zone of zones) Object.assign(tokens, zoneTokens(zone, rows[zone]))
  return tokens
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a === "number" && typeof b === "number") {
    return Number.isNaN(a) && Number.isNaN(b)
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameValue(item, b[i]))
    )
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined)
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined)
  if (keysA.length !== keysB.length) return false
  return keysA.every((k) => Object.hasOwn(b, k) && sameValue(a[k], b[k]))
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
    sameValue(a.overrides, b.overrides) &&
    sameValue(a.reference, b.reference)
  )
}

export function originColor(
  plan: SurfacePlan,
  row: Row,
  origin: Origin
): Color {
  return origin === "base" || origin === "accent" ? plan[origin] : row[origin]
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

function sameColorTuple(a: Color, b: Color): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]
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
