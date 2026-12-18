import {
  converter,
  clampChroma,
  formatHex,
  formatHex8,
  wcagContrast,
  type Rgb,
  type Lch,
} from "culori";
import { z } from "zod";
import type { Mode, Tokens } from "./editor";

export const zones = [
  "page",
  "dialog",
  "menu",
  "card",
  "sidebar",
  "selected",
  "tooltip",
] as const;
export type Surface = (typeof zones)[number];
export const surfaces: Record<Surface, string> = {
  page: "Page",
  dialog: "Dialog",
  menu: "Menu",
  card: "Card",
  sidebar: "Sidebar",
  selected: "Selection",
  tooltip: "Tooltip",
};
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
] as const;
export type Role = (typeof roles)[number];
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
};
const originSchema = z.enum(["base", "accent", ...roles]);
export type Origin = z.infer<typeof originSchema>;
export const origins: Record<Origin, string> = {
  base: "Page base",
  accent: "Accent input",
  ...labels,
};
export const sources = (key: Role) =>
  originSchema.options.filter((k) => key !== k);

const n = (lo: number, hi: number) => z.number().min(lo).max(hi);
const colorSchema = z.tuple([n(0, 100), n(0, 150), n(0, 360), n(0, 1)]);
const delta = z.tuple([n(-100, 100), n(-150, 150), n(-360, 360), n(-1, 1)]);
export type Color = z.infer<typeof colorSchema>;
export type Row = Record<Role, Color>;
const ruleSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), value: colorSchema }),
  z.strictObject({
    kind: z.literal("relative"),
    from: originSchema,
    value: delta,
  }),
  z.strictObject({ kind: z.literal("token"), from: originSchema }),
]);
export type Rule = z.infer<typeof ruleSchema>;
const address = z.templateLiteral([
  z.enum(["all", ...zones]),
  "/",
  z.enum(roles).exclude(["surface"]),
]);
// Source values for an authored palette are separate from user rules. This
// gives Auto an editable baseline and leaves the overrides list genuinely empty.
const referenceSchema = z.strictObject({
  page: z.record(z.enum(roles), colorSchema),
  opposite: z.record(z.enum(roles), colorSchema),
  surfaces: z.partialRecord(
    z.enum(zones),
    z.partialRecord(z.enum(roles), colorSchema),
  ),
});
type Reference = z.infer<typeof referenceSchema>;
// A palette can supply calibrated L/C pairs for its automatic roles.
// Ink and muted set target lightness. Other pairs offset the parent.
const lc = z.tuple([n(-100, 100), n(-150, 150)]);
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
});
export const toneCurve = z.strictObject({ light: tones, dark: tones });
type Curve = z.infer<typeof toneCurve>;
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
    ruleSchema,
  ),
});
export type Plan = z.infer<typeof shape>;

export function getRule(
  p: Plan,
  zone: Surface | "all",
  key: Role,
): Rule | undefined {
  return p.overrides[zone + "/" + key] ?? p.overrides["all/" + key];
}
export function setRule(
  p: Plan,
  zone: Surface | "all",
  key: Role,
  rule: Rule | undefined,
): Plan {
  const overrides = { ...p.overrides };
  const k = zone + "/" + key;
  if (rule) overrides[k] = rule;
  else delete overrides[k];
  return { ...p, overrides };
}
const clamp = (x: number, max = 1) => Math.min(max, Math.max(0, x));
const round = (x: number) => +x.toFixed(6);
const wrap = (h: number) => ((h % 360) + 360) % 360;
export function offset([l, c, h, a]: Color, [dl, dc, dh, da]: Color): Color {
  return [
    round(clamp(l + dl, 100)),
    round(clamp(c + dc, 150)),
    round(wrap(h + dh)),
    round(clamp(a + da)),
  ];
}
const toLch = converter("lch"),
  toRgb = converter("rgb"),
  toOk = converter("oklch");
function native([l, c, h, alpha]: Color): Lch {
  return { mode: "lch", l, c, h, alpha };
}
export function fromCss(s: string): Color | undefined {
  const p = toLch(s.trim());
  if (!p || ![p.l, p.c, p.h ?? 0, p.alpha ?? 1].every(Number.isFinite)) return;
  return [
    round(clamp(p.l, 100)),
    round(clamp(p.c, 150)),
    round(wrap(p.h ?? 0)),
    round(clamp(p.alpha ?? 1)),
  ];
}
export function cssVal([l, c, h, a]: Color) {
  return "lch(" + l + "% " + c + " " + h + (a === 1 ? "" : " / " + a) + ")";
}
export function oklch(c: Color) {
  const o = toOk(native(c));
  return (
    "oklch(" +
    round(o.l) +
    " " +
    round(o.c) +
    " " +
    round(o.c < 1e-6 ? 0 : (o.h ?? 0)) +
    (c[3] === 1 ? "" : " / " + c[3]) +
    ")"
  );
}
export function rgb(c: Color): Rgb {
  const { r, g, b } = toRgb(native(c));
  return { mode: "rgb", r: clamp(r), g: clamp(g), b: clamp(b), alpha: c[3] };
}
export const hex = (c: Color) =>
  c[3] === 1 ? formatHex(rgb(c)) : formatHex8(rgb(c));
export function clipped(c: Color) {
  const { r, g, b } = toRgb(native(c));
  return [r, g, b].some((v) => v < -0.00001 || v > 1.00001);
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
};
function dependency(p: Plan, zone: Surface | "all", role: Role) {
  const rule = getRule(p, zone, role);
  return !rule ? parent[role] : rule.kind === "fixed" ? undefined : rule.from;
}
function cycle(p: Plan) {
  for (const zone of ["all", ...zones] as const) {
    const done = new Set<Role>();
    for (const key of roles) {
      const path = new Set<Role>();
      let k: Origin | undefined = key;
      while (k && k !== "base" && k !== "accent" && !done.has(k)) {
        if (path.has(k)) return { zone, path: [...path, k] };
        path.add(k);
        k = dependency(p, zone, k);
      }
      for (const name of path) done.add(name);
    }
  }
}
export const planSchema = shape.superRefine((p, ctx) => {
  const error = cycle(p);
  if (error)
    ctx.addIssue({
      code: "custom",
      path: ["overrides"],
      message: error.zone + " cycle — " + error.path.join(" → "),
    });
});

export const difference = (a: Color, b: Color): Color => [
  round(a[0] - b[0]),
  round(a[1] - b[1]),
  round(wrap(a[2] - b[2] + 180) - 180),
  round(a[3] - b[3]),
];
export function seed(tokens: Tokens, mode: Mode, curve?: Curve): Plan {
  const dark = mode === "dark";
  function value(key: string, fallback: Color): Color {
    const visited = new Set<string>();
    let k = key;
    while (Object.hasOwn(tokens, k) && !visited.has(k)) {
      visited.add(k);
      const v = tokens[k]?.trim();
      if (!v) break;
      const alias = /^var\(--([\w-]+)\)$/.exec(v)?.[1];
      if (!alias) return fromCss(v) ?? fallback;
      k = alias;
    }
    return fallback;
  }
  const base = value("background", [dark ? 0 : 100, 0, 0, 1]);
  const accent = value(
    "primary",
    value("foreground", [dark ? 100 : 0, 0, 0, 1]),
  );
  const card = value("card", base);
  const menu = value("popover", card);
  const dialog = value("tm-dialog-fill", menu);
  const sidebar = value("sidebar", base);
  const selected = value("accent", value("muted", base));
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
  };
}

function palette(tokens: Tokens) {
  function color(key: string) {
    const value = fromCss(tokens[key] || "");
    if (!value) throw Error("Missing authored color --" + key);
    return value;
  }
  const page: Row = {
    surface: color("background"),
    control: color("secondary"),
    hover: color("tm-action-secondary-hover"),
    ink: color("secondary-foreground"),
    text: color("foreground"),
    muted: color("muted-foreground"),
    primary: color("primary"),
    actionHover: color("tm-action-primary-hover"),
    onPrimary: color("primary-foreground"),
    border: color("border"),
    ring: color("ring"),
    field: color("tm-field-fill"),
    fieldEdge: color("input"),
    fieldHover: color("tm-field-hover-border"),
    active: color("accent"),
  };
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
  };
  return { page, surfaces };
}
export function withPalette(
  plan: Plan,
  tokens: Tokens,
  opposite: Tokens,
): Plan {
  return {
    ...plan,
    reference: { ...palette(tokens), opposite: palette(opposite).page },
  };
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
  gain: number,
): Color {
  const inverse = dark !== ref.page.surface[0] < 50;
  // Neutral roles on an inverted panel come from the same theme's other mode.
  const page = inverse ? ref.opposite : ref.page;
  const local = zone === "all" ? undefined : ref.surfaces[zone];
  const aim = local?.[key] ?? page[key];
  const same = (a: Color, b: Color) => a.every((v, i) => v === b[i]);
  const shift = (from: Color, to: Color) => {
    const [l, c, h, a] = difference(to, from);
    return offset(source, [l * gain, c, h, a]);
  };
  if (key === "primary")
    return !local?.primary || same(aim, ref.page.primary) ? source : aim;
  const brand = inverse && local?.primary ? ref.opposite : ref.page;
  if (key === "actionHover") return shift(brand.primary, brand.actionHover);
  if (key === "onPrimary") {
    const primary = local?.primary ?? brand.primary;
    return primary[0] > 60 === source[0] > 60
      ? (local?.onPrimary ?? brand.onPrimary)
      : derive(key, source, dark, gain);
  }
  if (key === "ring")
    return (!inverse || local?.primary) &&
      same(aim, local?.primary ?? page.primary)
      ? source
      : aim;
  if (key === "hover") return shift(page.control, aim);
  if (key === "fieldHover") return shift(page.fieldEdge, aim);
  const distance = surface[0] - page.surface[0];
  const follow =
    !local?.[key] && (key === "control" || key === "field" || key === "active");
  const neutral = follow && aim[1] < 15;
  const delta = difference(surface, page.surface);
  const tone = offset(aim, [
    (follow ? distance * 0.42 : 0) + (aim[0] - surface[0]) * (gain - 1),
    neutral ? delta[1] * 0.35 : 0,
    neutral && surface[1] > 2 ? delta[2] : 0,
    0,
  ]);
  return tone;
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
};
function derive(
  role: Role,
  color: Color,
  dark: boolean,
  gain: number,
  curve = neutralCurve,
): Color {
  const profile = curve[dark ? "dark" : "light"];
  const step = (dl: number, dc: number) => offset(color, [gain * dl, dc, 0, 0]);
  const ink = (lightness: number, chroma: number): Color => [
    round(clamp(color[0] + (lightness - color[0]) * gain, 100)),
    round(clamp(color[1] + chroma, 150)),
    color[2],
    1,
  ];
  switch (role) {
    case "surface":
    case "primary":
    case "ring":
      return color;
    case "ink":
    case "muted":
      return ink(...profile[role]);
    case "onPrimary":
      return color[0] > 60
        ? [8, 0, color[2], 1]
        : [100, Math.min(5, color[1]), color[2], 1];
    case "text":
      return dark ? ink(100, -150) : ink(color[0] * 0.1, -150);
    default:
      return step(...profile[role]);
  }
}

export function compute(
  p: Plan,
  mode: Mode,
  zone: Surface | "all",
  background?: Color,
): Row {
  const surface =
    background ??
    (zone === "page" || zone === "all" ? p.base : offset(p.base, p[zone]));
  // A dark sheet can contain a white card (and vice versa). Neutral roles
  // follow the local surface. Keep branded actions tied to the chosen mode.
  const dark = surface[0] < 50 || (surface[0] < 60 && mode === "dark");
  const cache = new Map<Origin, Color>([["surface", surface]]);
  const stack = new Set<Origin>();
  function read(key: Origin): Color {
    const c = cache.get(key);
    if (c) return c;
    if (key === "base" || key === "accent") return p[key];
    if (stack.has(key)) throw new Error("Color cycle in " + zone + "/" + key);
    stack.add(key);
    const rule = getRule(p, zone, key);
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
                  p.contrast / 100,
                )
              : derive(
                  key,
                  read(parent[key]),
                  key === "actionHover" ? mode === "dark" : dark,
                  p.contrast / 100,
                  p.curve,
                );
    stack.delete(key);
    cache.set(key, out);
    return out;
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
  };
}

export function matrix(p: Plan, mode: Mode): Record<Surface, Row> {
  const row = (z: Surface) => compute(p, mode, z);
  return {
    page: row("page"),
    dialog: row("dialog"),
    menu: row("menu"),
    card: row("card"),
    sidebar: row("sidebar"),
    selected: row("selected"),
    tooltip: row("tooltip"),
  };
}

export function zoneKey(zone: Surface | "custom", key: Role) {
  return (
    "tm-zone-" +
    zone +
    "-" +
    key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())
  );
}
function zoneTokens(zone: Surface | "custom", row: Row): Tokens {
  return Object.fromEntries(
    roles.map((key) => [zoneKey(zone, key), cssVal(row[key])]),
  );
}
export function custom(p: Plan, mode: Mode, bg: Color): Tokens {
  return zoneTokens("custom", compute(p, mode, "all", bg));
}
export function compile(p: Plan, mode: Mode): Tokens {
  const rows = matrix(p, mode);
  const { page, card, dialog, menu, sidebar, tooltip } = rows;
  const tokens: Tokens = {
    background: cssVal(page.surface),
    foreground: cssVal(page.text),
    primary: cssVal(page.primary),
    "primary-foreground": cssVal(page.onPrimary),
    secondary: cssVal(page.control),
    "secondary-foreground": cssVal(page.ink),
    "muted-foreground": cssVal(page.muted),
    border: cssVal(page.border),
    ring: cssVal(page.ring),
    accent: cssVal(page.active),
    input: cssVal(page.fieldEdge),
    "tm-dialog-fill": cssVal(dialog.surface),
    popover: cssVal(menu.surface),
    card: cssVal(card.surface),
    sidebar: cssVal(sidebar.surface),
    "tm-tooltip-fill": cssVal(tooltip.surface),
  };
  for (const zone of zones) Object.assign(tokens, zoneTokens(zone, rows[zone]));
  return tokens;
}

// Reduce C at fixed L and H. At the endpoints only neutral black or white
// is displayable, and converting either back from RGB loses the original hue.
export function fitSrgb(color: Color): Color {
  const [l, , h, a] = color;
  if (l === 0 || l === 100) return [l, 0, h, a];
  if (!clipped(color)) return color;
  return [l, clampChroma(native(color), "lch", "rgb").c, h, a];
}

export function dtcg(p: Plan, mode: Mode, reduceChroma = false): string {
  const rows = matrix(p, mode);
  const groups = Object.fromEntries(
    zones.map((zone) => [
      zone,
      Object.fromEntries(
        roles.map((key) => {
          const value = rows[zone][key];
          const { r, g, b } = rgb(reduceChroma ? fitSrgb(value) : value);
          return [
            key,
            {
              $type: "color",
              $value: {
                colorSpace: "srgb",
                components: [r, g, b],
                alpha: rows[zone][key][3],
                hex: formatHex({ mode: "rgb", r, g, b }),
              },
            },
          ];
        }),
      ),
    ]),
  );
  return JSON.stringify(groups, null, 2);
}

export type Check = {
  fg: Role;
  bg: Role;
  score: number;
  target: number;
  unknown: boolean;
};
const pairs: [Role, Role, number][] = [
  ["text", "surface", 4.5],
  ["muted", "surface", 4.5],
  ["text", "field", 4.5],
  ["ink", "control", 4.5],
  ["ink", "hover", 4.5],
  ["onPrimary", "primary", 4.5],
  ["onPrimary", "actionHover", 4.5],
  ["fieldEdge", "surface", 3],
  ["fieldHover", "surface", 3],
  ["ring", "surface", 3],
];
// CSS source-over on encoded sRGB. WCAG then linearizes both rendered colors.
function over(front: Rgb, back: Rgb): Rgb {
  const a = front.alpha ?? 1;
  const b = (back.alpha ?? 1) * (1 - a);
  const alpha = a + b;
  if (!alpha) return back;
  const mix = (x: number, y: number) => (a * x + b * y) / alpha;
  return {
    mode: "rgb",
    alpha,
    r: mix(front.r, back.r),
    g: mix(front.g, back.g),
    b: mix(front.b, back.b),
  };
}
function evaluate(row: Row, [fg, bg, target]: [Role, Role, number]): Check {
  const fill =
    bg === "surface" ? rgb(row.surface) : over(rgb(row[bg]), rgb(row.surface));
  const unknown = (fill.alpha ?? 1) < 1;
  const score = unknown ? 1 : wcagContrast(over(rgb(row[fg]), fill), fill);
  return { fg, bg, score, target, unknown };
}
export function checks(row: Row): Check[] {
  return pairs.map((pair) => evaluate(row, pair));
}

// Explore both directions in small LCH steps. A dependent role can move at
// the same time, so always re-evaluate the actual candidate, not a swatch.
function adjust(
  p: Plan,
  mode: Mode,
  zone: Surface,
  key: Role,
  pass: (row: Row) => boolean,
) {
  const [l, c, h] = compute(p, mode, zone)[key];
  for (let i = 0; i <= 400; i++) {
    for (const lightness of i === 0 ? [l] : [l - i / 4, l + i / 4]) {
      if (lightness < -0.25 || lightness > 100.25) continue;
      const candidate: Color = [round(clamp(lightness, 100)), c, h, 1];
      if (clipped(candidate)) candidate[1] = 0;
      const next = setRule(p, zone, key, { kind: "fixed", value: candidate });
      if (pass(compute(next, mode, zone))) return next;
    }
  }
}
export function fixAA(
  p: Plan,
  mode: Mode,
  zone: Surface,
  fg: Role,
): Plan | undefined {
  const row = compute(p, mode, zone);
  const targets = pairs.filter(([key]) => key === fg);
  const pass = (r: Row) =>
    targets.every((pair) => evaluate(r, pair).score >= pair[2]);
  if (pass(row) || targets.some((pair) => evaluate(row, pair).unknown)) return;
  const ink = adjust(p, mode, zone, fg, pass);
  if (ink || fg !== "onPrimary") return ink;
  // One foreground cannot always pass against both action states. Keep an
  // opaque neutral label and adjust only the fills requiring local correction.
  const white = row.onPrimary[0] >= 50;
  let next = setRule(p, zone, fg, {
    kind: "fixed",
    value: [white ? 100 : 0, 0, row.onPrimary[2], 1],
  });
  for (const pair of targets) {
    const ok = (r: Row) => evaluate(r, pair).score >= pair[2];
    if (ok(compute(next, mode, zone))) continue;
    const fixed = adjust(next, mode, zone, pair[1], ok);
    if (!fixed) return;
    next = fixed;
  }
  return pass(compute(next, mode, zone)) ? next : undefined;
}
