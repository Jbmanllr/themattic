import {
  converter,
  formatHex,
  formatHex8,
  parse,
  toGamut,
  wcagContrast,
  type Oklch,
  type Rgb,
} from "culori"
import {
  clipped,
  compile,
  compute,
  cssVal,
  hex as lchHex,
  labels,
  matrix,
  roles,
  setRule,
  surfaces,
  zoneKey,
  zones,
  type Color,
  type Plan,
  type Role,
  type Row,
  type Surface,
} from "./chroma.ts"
import { directTokens } from "./colorTheme.ts"
import { colorPairs, foregroundOf, titleOf } from "./model.ts"
import type { Mode, Tokens } from "./types.ts"

export type ContrastStatus = "pass" | "fail" | "unknown"
export type ContrastCategory = "text" | "ui"

export type ContrastJumpTarget =
  | { kind: "token"; token: string; group: string }
  | { kind: "surface"; zone: Surface; role: Role }

export type ContrastPairResult = {
  id: string
  label: string
  category: ContrastCategory
  target: number
  score: number | null
  status: ContrastStatus
  fgHex: string | null
  bgHex: string | null
  fgToken?: string
  bgToken?: string
  jump: ContrastJumpTarget
  pinned?: boolean
  note?: string
  zone?: Surface
  fgRole?: Role
  bgRole?: Role
}

export type TokensContrastAudit = {
  mode: Mode
  pairs: ContrastPairResult[]
  passed: number
  failed: number
  unknown: number
}

export type SurfaceContrastSummary = {
  zone: Surface
  pairs: ContrastPairResult[]
  passed: number
  failed: number
  unknown: number
}

export type GeneratedContrastAudit = {
  mode: Mode
  surfaces: Record<Surface, SurfaceContrastSummary>
  allPairs: ContrastPairResult[]
  totalPassed: number
  totalFailed: number
  totalUnknown: number
}

export type ContrastColorChange = {
  id: string
  label: string
  token?: string
  zone?: Surface
  role?: Role
  beforeCss: string
  afterCss: string
  beforeHex: string
  afterHex: string
}

export type ContrastAffectedPair = {
  pairId: string
  label: string
  zone?: Surface
  target: number
  beforeScore: number | null
  afterScore: number | null
  beforeStatus: ContrastStatus
  afterStatus: ContrastStatus
}

export type ContrastUnsolvedItem = {
  pairId: string
  label: string
  reason: string
}

export type TokensFixPreview =
  | {
      ok: true
      changes: ContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      edits: Tokens
    }
  | {
      ok: false
      reason: string
      unsolved: ContrastUnsolvedItem[]
    }

export type GeneratedFixPreview =
  | {
      ok: true
      changes: ContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      nextPlan: Plan
    }
  | {
      ok: false
      reason: string
      unsolved: ContrastUnsolvedItem[]
    }

const toRgb = converter("rgb")
const toOklch = converter("oklch")
const mapToSrgb = toGamut("rgb", "oklch")

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const quantizeChannel = (x: number) => Math.round(clamp(x) * 255) / 255

function quantizeRgb(color: Rgb): Rgb {
  return {
    mode: "rgb",
    r: quantizeChannel(color.r),
    g: quantizeChannel(color.g),
    b: quantizeChannel(color.b),
    alpha: clamp(color.alpha ?? 1),
  }
}

/**
 * 8-bit quantized sRGB source-over compositing.
 */
export function quantizedOver(front: Rgb, back: Rgb): Rgb {
  const af = clamp(front.alpha ?? 1)
  const ab = clamp(back.alpha ?? 1)
  const aOut = af + ab * (1 - af)
  if (aOut <= 0) return { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 }
  const mix = (f: number, b: number) =>
    quantizeChannel((af * clamp(f) + ab * (1 - af) * clamp(b)) / aOut)
  return {
    mode: "rgb",
    r: mix(front.r, back.r),
    g: mix(front.g, back.g),
    b: mix(front.b, back.b),
    alpha: aOut,
  }
}

function rgbToHex(color: Rgb): string {
  const q = quantizeRgb(color)
  return (q.alpha ?? 1) >= 1 - 1e-6 ? formatHex(q) : formatHex8(q)
}

function lchToRgb(color: Color): Rgb {
  const converted = toRgb({
    mode: "lch",
    l: color[0],
    c: color[1],
    h: color[2],
    alpha: color[3],
  })
  return {
    mode: "rgb",
    r: clamp(converted.r),
    g: clamp(converted.g),
    b: clamp(converted.b),
    alpha: clamp(color[3]),
  }
}

function splitVarCall(
  expr: string
): { name: string; fallback?: string } | undefined {
  const trimmed = expr.trim()
  if (!trimmed.startsWith("var(") || !trimmed.endsWith(")")) return undefined
  const inner = trimmed.slice(4, -1).trim()
  if (!inner.startsWith("--")) return undefined

  let depth = 0
  let comma = -1
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (ch === "(") depth++
    else if (ch === ")") {
      depth--
      if (depth < 0) return undefined
    } else if (ch === "," && depth === 0) {
      comma = i
      break
    }
  }
  if (depth !== 0) return undefined

  const rawName = (comma === -1 ? inner : inner.slice(0, comma)).trim()
  if (!/^--[a-z0-9_-]+$/i.test(rawName)) return undefined
  const name = rawName.slice(2)
  const fallback = comma === -1 ? undefined : inner.slice(comma + 1).trim()
  return { name, fallback }
}

const unresolvableKeywords = new Set([
  "initial",
  "inherit",
  "unset",
  "revert",
  "currentcolor",
  "none",
])

function parseStandaloneColor(expr: string): Rgb | undefined {
  const trimmed = expr.trim()
  if (!trimmed) return undefined
  const lower = trimmed.toLowerCase()
  if (unresolvableKeywords.has(lower)) return undefined
  if (lower === "transparent") {
    return { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 }
  }
  if (/(?:color-mix|light-dark|var|calc|gradient)\s*\(/i.test(trimmed)) {
    return undefined
  }
  const parsed = parse(trimmed)
  if (!parsed) return undefined
  const rawRgb = toRgb(parsed)
  if (
    !rawRgb ||
    !Number.isFinite(rawRgb.r) ||
    !Number.isFinite(rawRgb.g) ||
    !Number.isFinite(rawRgb.b)
  ) {
    return undefined
  }
  const mapped = mapToSrgb(parsed)
  return {
    mode: "rgb",
    r: clamp(mapped.r),
    g: clamp(mapped.g),
    b: clamp(mapped.b),
    alpha: clamp(parsed.alpha ?? 1),
  }
}

function createResolver(tokens: Tokens) {
  const cache = new Map<string, Rgb | null>()

  function resolveExpr(
    expr: string | undefined,
    stack: Set<string>
  ): Rgb | undefined {
    if (!expr) return undefined
    const trimmed = expr.trim()
    if (!trimmed) return undefined
    const varCall = splitVarCall(trimmed)
    if (varCall) {
      const target = resolveKey(varCall.name, stack)
      if (target) return target
      if (varCall.fallback) return resolveExpr(varCall.fallback, stack)
      return undefined
    }
    return parseStandaloneColor(trimmed)
  }

  function resolveKey(key: string, stack: Set<string>): Rgb | undefined {
    if (cache.has(key)) return cache.get(key) ?? undefined
    if (stack.has(key)) return undefined
    if (!Object.hasOwn(tokens, key)) return undefined
    stack.add(key)
    const value = resolveExpr(tokens[key], stack)
    stack.delete(key)
    cache.set(key, value ?? null)
    return value
  }

  return {
    key(k: string): Rgb | undefined {
      return resolveKey(k, new Set())
    },
    expr(e: string | undefined): Rgb | undefined {
      return resolveExpr(e, new Set())
    },
  }
}

/**
 * Resolve a single CSS token key from a token map, following `var(--x)` alias
 * chains and returning an sRGB color or `undefined` if unresolvable.
 */
export function resolveTokenColor(
  tokens: Tokens,
  key: string
): Rgb | undefined {
  return createResolver(tokens).key(key)
}

function compositeBackdrop(layers: (Rgb | undefined)[]): Rgb | undefined {
  // layers ordered top-to-bottom (e.g. [card, background])
  let acc: Rgb | undefined
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    if (!layer) return undefined
    acc = acc ? quantizedOver(layer, acc) : quantizeRgb(layer)
  }
  return acc
}

function evaluateColors(
  fg: Rgb | undefined,
  bg: Rgb | undefined,
  target: number
): {
  score: number | null
  status: ContrastStatus
  fgHex: string | null
  bgHex: string | null
  note?: string
} {
  if (!fg || !bg) {
    return {
      score: null,
      status: "unknown",
      fgHex: fg ? rgbToHex(fg) : null,
      bgHex: bg ? rgbToHex(bg) : null,
      note: "Unresolvable color expression or missing token.",
    }
  }
  const opaqueBg = quantizeRgb(bg)
  if ((opaqueBg.alpha ?? 1) < 1 - 1e-6) {
    return {
      score: null,
      status: "unknown",
      fgHex: rgbToHex(fg),
      bgHex: rgbToHex(opaqueBg),
      note: "Background is translucent over an unknown backdrop.",
    }
  }
  const renderedFg = quantizedOver(fg, opaqueBg)
  const score = wcagContrast(renderedFg, opaqueBg)
  return {
    score,
    status: score >= target ? "pass" : "fail",
    fgHex: rgbToHex(renderedFg),
    bgHex: rgbToHex(opaqueBg),
  }
}

function groupForToken(token: string): string {
  if (
    [
      "background",
      "foreground",
      "card",
      "card-foreground",
      "popover",
      "popover-foreground",
    ].includes(token)
  ) {
    return "Base"
  }
  if (["border", "input", "ring"].includes(token)) return "Borders & Inputs"
  if (token.startsWith("sidebar")) return "Sidebar"
  if (token.includes("-hover")) return "Hover overrides"
  return "Brand & States"
}

type HoverSpec = {
  bgToken: string
  label: string
  fgCandidates: readonly string[]
}

const hoverOverrideSpecs: readonly HoverSpec[] = [
  {
    bgToken: "tm-action-primary-hover",
    label: "Primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-button-primary-hover",
    label: "Button primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-action-secondary-hover",
    label: "Secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-button-secondary-hover",
    label: "Button secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-action-neutral-hover",
    label: "Neutral hover",
    fgCandidates: ["tm-action-neutral-hover-foreground", "foreground"],
  },
  {
    bgToken: "tm-button-outline-hover",
    label: "Outline hover",
    fgCandidates: [
      "tm-button-outline-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-button-ghost-hover",
    label: "Ghost hover",
    fgCandidates: [
      "tm-button-ghost-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-action-destructive-hover",
    label: "Destructive hover",
    fgCandidates: ["destructive"],
  },
  {
    bgToken: "tm-button-destructive-hover",
    label: "Button destructive hover",
    fgCandidates: ["destructive"],
  },
]

const uiBorderPairs: readonly {
  id: string
  fgToken: string
  bgToken: string
  backdrop?: string
  label: string
}[] = [
  {
    id: "tokens:border",
    fgToken: "border",
    bgToken: "background",
    label: "Border on background",
  },
  {
    id: "tokens:input",
    fgToken: "input",
    bgToken: "background",
    label: "Input on background",
  },
  {
    id: "tokens:ring",
    fgToken: "ring",
    bgToken: "background",
    label: "Ring on background",
  },
  {
    id: "tokens:sidebar-border",
    fgToken: "sidebar-border",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar border on sidebar",
  },
  {
    id: "tokens:sidebar-ring",
    fgToken: "sidebar-ring",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar ring on sidebar",
  },
]

function isActiveToken(tokens: Tokens, key: string): boolean {
  const v = tokens[key]?.trim()
  return Boolean(v && v.toLowerCase() !== "initial")
}

function summarizePairs(pairs: readonly ContrastPairResult[]) {
  let passed = 0
  let failed = 0
  let unknown = 0
  for (const p of pairs) {
    if (p.status === "pass") passed++
    else if (p.status === "fail") failed++
    else unknown++
  }
  return { passed, failed, unknown }
}

/**
 * Unified WCAG contrast audit for Tokens mode:
 * - 11 standard shadcn foreground/background pairs @ 4.5:1
 * - 2 Base Nova destructive pairs (10% light / 20% dark tint + 90% on card) @ 4.5:1
 * - Active tm-action-*-hover and tm-button-*-hover override pairs @ 4.5:1
 * - 5 UI border/focus pairs @ 3:1
 */
export function auditTokensMode(
  tokens: Tokens,
  mode: Mode
): TokensContrastAudit {
  const resolve = createResolver(tokens)
  const bgPage = resolve.key("background")
  const bgSidebar = compositeBackdrop([resolve.key("sidebar"), bgPage])
  const pairs: ContrastPairResult[] = []

  // 1. 11 standard shadcn foreground/background pairs @ 4.5:1
  for (const surfaceKey of colorPairs) {
    const fgKey = foregroundOf(surfaceKey)
    const fg = resolve.key(fgKey)
    const bg =
      surfaceKey === "background"
        ? bgPage
        : surfaceKey === "sidebar-primary" || surfaceKey === "sidebar-accent"
          ? compositeBackdrop([resolve.key(surfaceKey), bgSidebar])
          : compositeBackdrop([resolve.key(surfaceKey), bgPage])
    const evaluated = evaluateColors(fg, bg, 4.5)
    pairs.push({
      id: `tokens:${fgKey}`,
      label: `${titleOf(fgKey)} on ${titleOf(surfaceKey).toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken: fgKey,
      bgToken: surfaceKey,
      jump: { kind: "token", token: fgKey, group: groupForToken(fgKey) },
      ...evaluated,
    })
  }

  // 2. Two Base Nova destructive pairs @ 4.5:1
  const destructiveColor = resolve.key("destructive")
  const tintAlpha = mode === "dark" ? 0.2 : 0.1
  const tintedDestructiveBg =
    destructiveColor && bgPage
      ? compositeBackdrop([
          {
            ...destructiveColor,
            alpha: clamp((destructiveColor.alpha ?? 1) * tintAlpha),
          },
          bgPage,
        ])
      : undefined
  pairs.push({
    id: "tokens:destructive-tint",
    label:
      mode === "dark"
        ? "Destructive on 20% destructive tint"
        : "Destructive on 10% destructive tint",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "destructive",
    jump: { kind: "token", token: "destructive", group: "Brand & States" },
    ...evaluateColors(destructiveColor, tintedDestructiveBg, 4.5),
  })

  const cardBg = compositeBackdrop([resolve.key("card"), bgPage])
  const destructiveAlertFg = destructiveColor
    ? {
        ...destructiveColor,
        alpha: clamp((destructiveColor.alpha ?? 1) * 0.9),
      }
    : undefined
  pairs.push({
    id: "tokens:destructive-alert",
    label: "Destructive (90%) on card",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "card",
    jump: { kind: "token", token: "destructive", group: "Brand & States" },
    ...evaluateColors(destructiveAlertFg, cardBg, 4.5),
  })

  // 3. Active hover-override pairs @ 4.5:1
  for (const spec of hoverOverrideSpecs) {
    if (!isActiveToken(tokens, spec.bgToken)) continue
    const fgToken =
      spec.fgCandidates.find((k) => isActiveToken(tokens, k)) ??
      spec.fgCandidates[spec.fgCandidates.length - 1]
    const fg = resolve.key(fgToken)
    const hoverBg = compositeBackdrop([resolve.key(spec.bgToken), bgPage])
    pairs.push({
      id: `tokens:${spec.bgToken}`,
      label: `${titleOf(fgToken)} on ${spec.label.toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken,
      bgToken: spec.bgToken,
      jump: { kind: "token", token: spec.bgToken, group: "Hover overrides" },
      ...evaluateColors(fg, hoverBg, 4.5),
    })
  }

  // 4. Five UI border/focus pairs @ 3:1
  for (const spec of uiBorderPairs) {
    const fg = resolve.key(spec.fgToken)
    const bg = spec.backdrop
      ? compositeBackdrop([resolve.key(spec.bgToken), bgPage])
      : bgPage
    pairs.push({
      id: spec.id,
      label: spec.label,
      category: "ui",
      target: 3,
      fgToken: spec.fgToken,
      bgToken: spec.bgToken,
      jump: {
        kind: "token",
        token: spec.fgToken,
        group: groupForToken(spec.fgToken),
      },
      ...evaluateColors(fg, bg, 3),
    })
  }

  const counts = summarizePairs(pairs)
  return { mode, pairs, ...counts }
}

const generatedPairSpecs: readonly [Role, Role, number, ContrastCategory][] = [
  ["text", "surface", 4.5, "text"],
  ["muted", "surface", 4.5, "text"],
  ["text", "field", 4.5, "text"],
  ["ink", "control", 4.5, "text"],
  ["ink", "hover", 4.5, "text"],
  ["onPrimary", "primary", 4.5, "text"],
  ["onPrimary", "actionHover", 4.5, "text"],
  ["fieldEdge", "surface", 3, "ui"],
  ["fieldHover", "surface", 3, "ui"],
  ["ring", "surface", 3, "ui"],
]

const directRolePriorities: Partial<Record<Role, readonly string[]>> = {
  primary: ["tm-button-primary"],
  onPrimary: ["tm-button-foreground"],
  actionHover: ["tm-button-primary-hover", "tm-action-primary-hover"],
  control: ["tm-button-secondary-fill", "tm-action-secondary-fill"],
  hover: ["tm-button-secondary-hover", "tm-action-secondary-hover"],
  ink: ["tm-button-secondary-foreground"],
  field: ["tm-field-fill"],
  fieldEdge: ["tm-field-border"],
  fieldHover: ["tm-field-hover-border"],
}

function auditSingleSurface(
  plan: Plan,
  mode: Mode,
  zone: Surface,
  direct: Tokens,
  resolve: ReturnType<typeof createResolver>,
  rowOverride?: Row
): SurfaceContrastSummary {
  const row = rowOverride ?? compute(plan, mode, zone)
  const effectiveRgb: Partial<Record<Role, Rgb | undefined>> = {}
  const locked = new Set<Role>()
  const unresolved = new Set<Role>()

  for (const role of roles) {
    const overrideKey = [
      ...(directRolePriorities[role] ?? []),
      zoneKey(zone, role),
    ].find((k) => isActiveToken(direct, k))
    if (overrideKey) {
      locked.add(role)
      const parsed = resolve.expr(direct[overrideKey])
      if (parsed) {
        effectiveRgb[role] = parsed
      } else {
        effectiveRgb[role] = undefined
        unresolved.add(role)
      }
    } else {
      effectiveRgb[role] = lchToRgb(row[role])
    }
  }

  const surfaceRgb = effectiveRgb.surface
  const surfacePairs: ContrastPairResult[] = []

  for (const [fgRole, bgRole, target, category] of generatedPairSpecs) {
    const fgRgb = effectiveRgb[fgRole]
    const bgRgb =
      bgRole === "surface"
        ? surfaceRgb
        : compositeBackdrop([effectiveRgb[bgRole], surfaceRgb])

    const pinned =
      locked.has(fgRole) ||
      locked.has(bgRole) ||
      (locked.has("surface") &&
        (bgRole === "surface" ||
          (effectiveRgb[bgRole] !== undefined &&
            (effectiveRgb[bgRole].alpha ?? 1) < 1)))

    const evaluated =
      unresolved.has(fgRole) ||
      unresolved.has(bgRole) ||
      unresolved.has("surface")
        ? {
            score: null,
            status: "unknown" as const,
            fgHex: fgRgb ? rgbToHex(fgRgb) : null,
            bgHex: bgRgb ? rgbToHex(bgRgb) : null,
            note: "Direct CSS override could not be resolved to a solid color.",
          }
        : evaluateColors(fgRgb, bgRgb, target)

    surfacePairs.push({
      id: `generated:${zone}:${fgRole}:${bgRole}`,
      label: `${labels[fgRole]} on ${labels[bgRole].toLowerCase()}`,
      category,
      target,
      zone,
      fgRole,
      bgRole,
      jump: { kind: "surface", zone, role: fgRole },
      pinned,
      ...evaluated,
    })
  }

  const counts = summarizePairs(surfacePairs)
  return { zone, pairs: surfacePairs, ...counts }
}

/**
 * Unified WCAG contrast audit for Generated mode across all 7 Surfaces × 10 pairs
 * (70 pairs total: 7 text @ 4.5:1, 3 UI @ 3:1), honoring direct CSS overrides.
 */
export function auditGeneratedMode(
  plan: Plan,
  mode: Mode,
  edits: Tokens,
  resolvedModeTokens?: Tokens
): GeneratedContrastAudit {
  const rows = matrix(plan, mode)
  const direct = directTokens(edits)
  const tokenSpace: Tokens = {
    ...compile(plan, mode),
    ...(resolvedModeTokens ?? {}),
    ...direct,
  }
  const resolve = createResolver(tokenSpace)

  const bySurface = {} as Record<Surface, SurfaceContrastSummary>
  const allPairs: ContrastPairResult[] = []
  let totalPassed = 0
  let totalFailed = 0
  let totalUnknown = 0

  for (const zone of zones) {
    const summary = auditSingleSurface(
      plan,
      mode,
      zone,
      direct,
      resolve,
      rows[zone]
    )
    allPairs.push(...summary.pairs)
    totalPassed += summary.passed
    totalFailed += summary.failed
    totalUnknown += summary.unknown
    bySurface[zone] = summary
  }

  return {
    mode,
    surfaces: bySurface,
    allPairs,
    totalPassed,
    totalFailed,
    totalUnknown,
  }
}

function formatOklchColor(color: Oklch): string {
  const l = +clamp(color.l).toFixed(4)
  const c = +Math.max(0, color.c).toFixed(4)
  const h = c < 1e-5 ? 0 : +(((color.h ?? 0) % 360) + 360) % 360
  const hRounded = +h.toFixed(2)
  const a = clamp(color.alpha ?? 1)
  return a >= 1 - 1e-6
    ? `oklch(${l} ${c} ${hRounded})`
    : `oklch(${l} ${c} ${hRounded} / ${+a.toFixed(4)})`
}

function makeOklchCandidate(
  base: Oklch,
  lightness: number,
  alpha: number
): string {
  const raw: Oklch = {
    mode: "oklch",
    l: clamp(lightness),
    c: Math.max(0, base.c),
    h: base.h ?? 0,
    alpha: clamp(alpha),
  }
  const mappedRgb = mapToSrgb(raw)
  const backToOk = toOklch({
    mode: "rgb",
    r: clamp(mappedRgb.r),
    g: clamp(mappedRgb.g),
    b: clamp(mappedRgb.b),
    alpha: clamp(alpha),
  })
  return formatOklchColor({
    mode: "oklch",
    l: backToOk.l,
    c: backToOk.c,
    h: backToOk.c < 1e-5 ? 0 : (backToOk.h ?? base.h ?? 0),
    alpha: clamp(alpha),
  })
}

function diffAffectedPairs(
  before: readonly ContrastPairResult[],
  after: readonly ContrastPairResult[]
): ContrastAffectedPair[] {
  const beforeMap = new Map(before.map((p) => [p.id, p]))
  const affected: ContrastAffectedPair[] = []
  for (const next of after) {
    const prev = beforeMap.get(next.id)
    if (!prev) continue
    const scoreChanged =
      prev.score === null || next.score === null
        ? prev.score !== next.score
        : Math.abs(prev.score - next.score) >= 0.005
    if (prev.status !== next.status || scoreChanged) {
      affected.push({
        pairId: next.id,
        label: next.label,
        zone: next.zone,
        target: next.target,
        beforeScore: prev.score,
        afterScore: next.score,
        beforeStatus: prev.status,
        afterStatus: next.status,
      })
    }
  }
  return affected
}

function targetEditableTokenForPair(
  pair: ContrastPairResult
): string | undefined {
  if (pair.id.startsWith("tokens:tm-")) return pair.bgToken
  if (pair.id === "tokens:destructive-tint") return "destructive"
  if (pair.id === "tokens:destructive-alert") return "destructive"
  return pair.fgToken
}

function searchOklchLightness(
  tokens: Tokens,
  mode: Mode,
  editToken: string,
  check: (audit: TokensContrastAudit) => boolean,
  allowOpaqueFallback: boolean
): string | undefined {
  const resolved = resolveTokenColor(tokens, editToken)
  if (!resolved) return undefined
  const baseOk = toOklch(resolved)
  if (!baseOk || !Number.isFinite(baseOk.l)) return undefined

  const startL = clamp(baseOk.l)
  const originalAlpha = clamp(resolved.alpha ?? 1)
  const alphas =
    allowOpaqueFallback && originalAlpha < 1 - 1e-6
      ? [originalAlpha, 1]
      : [originalAlpha]

  for (const alpha of alphas) {
    // 400 steps of 0.0025 covers [0, 1] outward from startL for minimum |ΔL|
    for (let step = 1; step <= 400; step++) {
      const delta = step * 0.0025
      for (const candidateL of [startL - delta, startL + delta]) {
        if (candidateL < -0.0025 || candidateL > 1.0025) continue
        const css = makeOklchCandidate(baseOk, clamp(candidateL), alpha)
        const nextAudit = auditTokensMode({ ...tokens, [editToken]: css }, mode)
        if (check(nextAudit)) return css
      }
    }
    // Check neutral black/white endpoints as last resort at same alpha
    for (const extremeL of [0, 1]) {
      const css = formatOklchColor({
        mode: "oklch",
        l: extremeL,
        c: 0,
        h: 0,
        alpha,
      })
      const nextAudit = auditTokensMode({ ...tokens, [editToken]: css }, mode)
      if (check(nextAudit)) return css
    }
  }
  return undefined
}

function buildTokenChange(
  tokens: Tokens,
  token: string,
  afterCss: string
): ContrastColorChange {
  const beforeRgb = resolveTokenColor(tokens, token)
  const afterRgb = parseStandaloneColor(afterCss)
  return {
    id: `token:${token}`,
    label: `--${token}`,
    token,
    beforeCss: tokens[token] ?? "",
    afterCss,
    beforeHex: beforeRgb ? rgbToHex(beforeRgb) : "#808080",
    afterHex: afterRgb ? rgbToHex(afterRgb) : "#808080",
  }
}

/**
 * Compute a minimum-delta OKLCH lightness Fix preview for one Tokens-mode pair.
 */
export function solveTokensPairFix(
  tokens: Tokens,
  mode: Mode,
  pairId: string
): TokensFixPreview {
  const beforeAudit = auditTokensMode(tokens, mode)
  const targetPair = beforeAudit.pairs.find((p) => p.id === pairId)
  if (!targetPair) {
    return {
      ok: false,
      reason: "Selected contrast pair is not present in the active theme.",
      unsolved: [],
    }
  }
  if (targetPair.status === "pass") {
    return {
      ok: false,
      reason: "This pair already meets its WCAG contrast target.",
      unsolved: [],
    }
  }
  if (targetPair.status === "unknown") {
    return {
      ok: false,
      reason:
        targetPair.note ??
        "Color resolves to an expression or translucent backdrop that cannot be measured automatically.",
      unsolved: [
        {
          pairId: targetPair.id,
          label: targetPair.label,
          reason:
            targetPair.note ?? "Unresolvable color or translucent backdrop.",
        },
      ],
    }
  }

  const editToken = targetEditableTokenForPair(targetPair)
  if (!editToken) {
    return {
      ok: false,
      reason: "No editable token could be mapped for this pair.",
      unsolved: [
        {
          pairId: targetPair.id,
          label: targetPair.label,
          reason: "No editable token mapped.",
        },
      ],
    }
  }

  const previouslyPassing = new Set(
    beforeAudit.pairs.filter((p) => p.status === "pass").map((p) => p.id)
  )

  const passesWithoutRegressing = (next: TokensContrastAudit) => {
    const fixed = next.pairs.find((p) => p.id === pairId)
    if (!fixed || fixed.status !== "pass") return false
    for (const p of next.pairs) {
      if (previouslyPassing.has(p.id) && p.status !== "pass") return false
    }
    return true
  }

  const fixedCss = searchOklchLightness(
    tokens,
    mode,
    editToken,
    passesWithoutRegressing,
    true
  )

  if (fixedCss) {
    const edits: Tokens = { [editToken]: fixedCss }
    const afterAudit = auditTokensMode({ ...tokens, ...edits }, mode)
    return {
      ok: true,
      changes: [buildTokenChange(tokens, editToken, fixedCss)],
      affectedPairs: diffAffectedPairs(beforeAudit.pairs, afterAudit.pairs),
      unsolved: [],
      edits,
    }
  }

  // Fallback for destructive tint/alert: adjusting destructive may require
  // co-adjusting destructive-foreground to keep solid destructive buttons passing.
  if (editToken === "destructive") {
    const destructiveCss = searchOklchLightness(
      tokens,
      mode,
      "destructive",
      (next) => {
        const fixed = next.pairs.find((p) => p.id === pairId)
        if (!fixed || fixed.status !== "pass") return false
        for (const p of next.pairs) {
          if (
            p.id !== "tokens:destructive-foreground" &&
            previouslyPassing.has(p.id) &&
            p.status !== "pass"
          ) {
            return false
          }
        }
        return true
      },
      true
    )
    if (destructiveCss) {
      const midTokens = { ...tokens, destructive: destructiveCss }
      const midAudit = auditTokensMode(midTokens, mode)
      const fgPair = midAudit.pairs.find(
        (p) => p.id === "tokens:destructive-foreground"
      )
      const edits: Tokens = { destructive: destructiveCss }
      if (fgPair && fgPair.status === "fail") {
        const fgFix = searchOklchLightness(
          midTokens,
          mode,
          "destructive-foreground",
          (next) =>
            next.pairs.find((p) => p.id === "tokens:destructive-foreground")
              ?.status === "pass",
          true
        )
        if (fgFix) edits["destructive-foreground"] = fgFix
      }
      const afterAudit = auditTokensMode({ ...tokens, ...edits }, mode)
      const stillGood = afterAudit.pairs.find((p) => p.id === pairId)
      const fgStillGood = afterAudit.pairs.find(
        (p) => p.id === "tokens:destructive-foreground"
      )
      if (
        stillGood?.status === "pass" &&
        (!previouslyPassing.has("tokens:destructive-foreground") ||
          fgStillGood?.status === "pass")
      ) {
        return {
          ok: true,
          changes: Object.entries(edits).map(([k, v]) =>
            buildTokenChange(tokens, k, v)
          ),
          affectedPairs: diffAffectedPairs(beforeAudit.pairs, afterAudit.pairs),
          unsolved: [],
          edits,
        }
      }
    }
  }

  const reason = `No lightness adjustment for --${editToken} satisfies ${targetPair.target}:1 without regressing another passing pair. Adjust its paired background instead.`
  return {
    ok: false,
    reason,
    unsolved: [{ pairId: targetPair.id, label: targetPair.label, reason }],
  }
}

/**
 * Compute an atomic batch `Fix all` preview for every failing Tokens-mode pair.
 */
export function solveTokensFixAll(
  tokens: Tokens,
  mode: Mode
): TokensFixPreview {
  const beforeAudit = auditTokensMode(tokens, mode)
  const failing = beforeAudit.pairs.filter((p) => p.status === "fail")
  if (failing.length === 0) {
    return {
      ok: false,
      reason: "No failing contrast pairs to fix.",
      unsolved: [],
    }
  }

  // Order fixes so shared fills (destructive) run before destructive-foreground
  // and base foregrounds run before hover overrides.
  const priority = (pair: ContrastPairResult) => {
    if (pair.id === "tokens:destructive-tint") return 0
    if (pair.id === "tokens:destructive-alert") return 1
    if (pair.id.startsWith("tokens:tm-")) return 3
    return 2
  }
  const ordered = [...failing].sort((a, b) => priority(a) - priority(b))

  const working: Tokens = { ...tokens }
  const edits: Tokens = {}
  const unsolved: ContrastUnsolvedItem[] = []

  for (const pair of ordered) {
    const currentAudit = auditTokensMode(working, mode)
    const live = currentAudit.pairs.find((p) => p.id === pair.id)
    if (!live || live.status === "pass") continue
    const step = solveTokensPairFix(working, mode, pair.id)
    if (step.ok) {
      Object.assign(working, step.edits)
      Object.assign(edits, step.edits)
    } else {
      unsolved.push({
        pairId: pair.id,
        label: pair.label,
        reason: step.reason,
      })
    }
  }

  const editEntries = Object.entries(edits)
  if (editEntries.length === 0) {
    return {
      ok: false,
      reason:
        unsolved[0]?.reason ??
        "Could not automatically solve any failing contrast pairs.",
      unsolved,
    }
  }

  const afterAudit = auditTokensMode(working, mode)
  return {
    ok: true,
    changes: editEntries.map(([k, v]) => buildTokenChange(tokens, k, v)),
    affectedPairs: diffAffectedPairs(beforeAudit.pairs, afterAudit.pairs),
    unsolved,
    edits,
  }
}

function adjustGeneratedRole(
  plan: Plan,
  mode: Mode,
  zone: Surface,
  role: Role,
  pass: (candidatePlan: Plan) => boolean
): Plan | undefined {
  const [l, c, h] = compute(plan, mode, zone)[role]
  for (let i = 0; i <= 400; i++) {
    for (const lightness of i === 0 ? [l] : [l - i / 4, l + i / 4]) {
      if (lightness < -0.25 || lightness > 100.25) continue
      const candidate: Color = [+clamp(lightness, 0, 100).toFixed(6), c, h, 1]
      if (clipped(candidate)) candidate[1] = 0
      const next = setRule(plan, zone, role, {
        kind: "fixed",
        value: candidate,
      })
      if (pass(next)) return next
    }
  }
  return undefined
}

function solveGeneratedRoleInPlan(
  plan: Plan,
  mode: Mode,
  edits: Tokens,
  zone: Surface,
  fgRole: Role,
  resolvedModeTokens?: Tokens
): Plan | undefined {
  const direct = directTokens(edits)
  const tokenSpace: Tokens = {
    ...compile(plan, mode),
    ...(resolvedModeTokens ?? {}),
    ...direct,
  }
  const resolve = createResolver(tokenSpace)
  const targetRolePairs = generatedPairSpecs.filter(([fg]) => fg === fgRole)
  const allForRolePass = (candidatePlan: Plan) => {
    const surfacePairs = auditSingleSurface(
      candidatePlan,
      mode,
      zone,
      direct,
      resolve
    ).pairs
    return targetRolePairs.every(([, bgRole]) => {
      const found = surfacePairs.find(
        (p) => p.fgRole === fgRole && p.bgRole === bgRole
      )
      return found?.status === "pass"
    })
  }

  const directFix = adjustGeneratedRole(
    plan,
    mode,
    zone,
    fgRole,
    allForRolePass
  )
  if (directFix || fgRole !== "onPrimary") return directFix

  // For onPrimary, try anchoring opaque white/black label and nudging fills
  const row = compute(plan, mode, zone)
  const white = row.onPrimary[0] >= 50
  let next = setRule(plan, zone, "onPrimary", {
    kind: "fixed",
    value: [white ? 100 : 0, 0, row.onPrimary[2], 1],
  })
  for (const [, bgRole] of targetRolePairs) {
    const singlePass = (candidatePlan: Plan) => {
      const found = auditSingleSurface(
        candidatePlan,
        mode,
        zone,
        direct,
        resolve
      ).pairs.find((p) => p.fgRole === "onPrimary" && p.bgRole === bgRole)
      return found?.status === "pass"
    }
    if (singlePass(next)) continue
    const adjusted = adjustGeneratedRole(next, mode, zone, bgRole, singlePass)
    if (!adjusted) return undefined
    next = adjusted
  }
  return allForRolePass(next) ? next : undefined
}

function diffGeneratedChanges(
  before: Plan,
  after: Plan,
  mode: Mode
): ContrastColorChange[] {
  const prior = matrix(before, mode)
  const next = matrix(after, mode)
  const changes: ContrastColorChange[] = []
  for (const zone of zones) {
    for (const role of roles) {
      const from = prior[zone][role]
      const to = next[zone][role]
      if (cssVal(from) === cssVal(to)) continue
      changes.push({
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
  if (!targetPair || !targetPair.zone || !targetPair.fgRole) {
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

  const nextPlan = solveGeneratedRoleInPlan(
    plan,
    mode,
    edits,
    targetPair.zone,
    targetPair.fgRole,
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

  let working = plan
  const seenRoles = new Set<string>()
  const unsolved: ContrastUnsolvedItem[] = []

  for (const pair of failing) {
    if (!pair.zone || !pair.fgRole) continue
    const roleKey = `${pair.zone}/${pair.fgRole}`
    if (seenRoles.has(roleKey)) continue
    seenRoles.add(roleKey)

    if (pair.pinned) {
      unsolved.push({
        pairId: pair.id,
        label: `${surfaces[pair.zone]} · ${pair.label}`,
        reason: "Locked by a direct CSS override.",
      })
      continue
    }

    const current = auditGeneratedMode(working, mode, edits, resolvedModeTokens)
    const stillFailing = current.surfaces[pair.zone].pairs.some(
      (p) => p.fgRole === pair.fgRole && p.status === "fail"
    )
    if (!stillFailing) continue

    const solved = solveGeneratedRoleInPlan(
      working,
      mode,
      edits,
      pair.zone,
      pair.fgRole,
      resolvedModeTokens
    )
    if (solved) {
      working = solved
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
        "Could not automatically fix the failing contrast pairs.",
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

export function previewRowCheck(row: Row, fg: Role, bg: Role, target: number) {
  const surfaceRgb = lchToRgb(row.surface)
  const bgRgb =
    bg === "surface"
      ? surfaceRgb
      : compositeBackdrop([lchToRgb(row[bg]), surfaceRgb])
  return evaluateColors(lchToRgb(row[fg]), bgRgb, target)
}
