import { converter, formatHex, formatHex8, type Rgb, type Lch } from "culori"
import { z } from "zod"
import {
  clamp,
  createVarResolver,
  isOutOfSrgbGamut,
  mapToSrgb,
  parseCssColor,
} from "./color.ts"
import type { Mode, Tokens } from "./types.ts"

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
export type Color = z.infer<typeof colorSchema>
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
export type Plan = z.infer<typeof shape>

export function getRule(
  p: Plan,
  zone: Surface | "all",
  key: Role
): Rule | undefined {
  return p.overrides[zone + "/" + key] ?? p.overrides["all/" + key]
}
export function setRule(
  p: Plan,
  zone: Surface | "all",
  key: Role,
  rule: Rule | undefined
): Plan {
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
const toLch = converter("lch"),
  toRgb = converter("rgb"),
  toOk = converter("oklch")
function native([l, c, h, alpha]: Color): Lch {
  return { mode: "lch", l, c, h, alpha }
}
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
export function oklch(c: Color) {
  const o = toOk(native(c))
  return (
    "oklch(" +
    round(o.l) +
    " " +
    round(o.c) +
    " " +
    round(o.c < 1e-6 ? 0 : (o.h ?? 0)) +
    (c[3] === 1 ? "" : " / " + c[3]) +
    ")"
  )
}
export function rgb(c: Color): Rgb {
  const { r, g, b } = toRgb(native(c))
  return {
    mode: "rgb",
    r: clamp(r),
    g: clamp(g),
    b: clamp(b),
    alpha: clamp(c[3]),
  }
}
export const hex = (c: Color) =>
  c[3] === 1 ? formatHex(rgb(c)) : formatHex8(rgb(c))
export function clipped(c: Color) {
  return isOutOfSrgbGamut(toRgb(native(c)))
}

// Default relationships also participate in the dependency graph. A token
// referencing hover from control would otherwise look acyclic on import.
export const parent: Record<Role, Origin> = {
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
function dependency(p: Plan, zone: Surface | "all", role: Role) {
  const rule = getRule(p, zone, role)
  return !rule ? parent[role] : rule.kind === "fixed" ? undefined : rule.from
}
export function roleDependsOn(
  p: Plan,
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
function cycle(p: Plan) {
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

export const difference = (a: Color, b: Color): Color => [
  round(a[0] - b[0]),
  round(a[1] - b[1]),
  round(wrap(a[2] - b[2] + 180) - 180),
  round(a[3] - b[3]),
]
export function seed(tokens: Tokens, mode: Mode, curve?: Curve): Plan {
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
  plan: Plan,
  tokens: Tokens,
  opposite: Tokens
): Plan {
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
  p: Plan,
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

export function matrix(p: Plan, mode: Mode): Record<Surface, Row> {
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
export function custom(p: Plan, mode: Mode, bg: Color): Tokens {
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

export function compile(p: Plan, mode: Mode): Tokens {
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

// The sRGB value an export writes. Colors outside sRGB are gamut-mapped in
// OKLCH (`mapToSrgb`), exactly as the CSS export maps them.
export function exportRgb(c: Color): Rgb {
  const lch = native(c)
  const raw = toRgb(lch)
  const srgb = isOutOfSrgbGamut(raw) ? mapToSrgb(lch) : raw
  return {
    mode: "rgb",
    r: clamp(srgb.r),
    g: clamp(srgb.g),
    b: clamp(srgb.b),
    alpha: clamp(c[3]),
  }
}

export function formatDtcgRows(rows: Record<Surface, Row>): string {
  const groups = Object.fromEntries(
    zones.map((zone) => [
      zone,
      Object.fromEntries(
        roles.map((key) => {
          const value = rows[zone][key]
          const { r, g, b } = exportRgb(value)
          return [
            key,
            {
              $type: "color",
              $value: {
                colorSpace: "srgb",
                components: [r, g, b],
                alpha: value[3],
                hex: formatHex({ mode: "rgb", r, g, b }),
              },
            },
          ]
        })
      ),
    ])
  )
  return JSON.stringify(groups, null, 2)
}
