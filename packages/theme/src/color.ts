import {
  converter,
  formatHex,
  formatHex8,
  formatHsl,
  formatRgb,
  parse,
  toGamut,
  type Color as CuloriColor,
  type Rgb,
} from "culori"
import type { Tokens } from "./types.ts"

/**
 * Matches bare hex strings without a leading `#` (e.g. `"500"`, `"510"`,
 * `"deadbeef"`). `culori.parse` accepts these as hex colors even though they
 * are never valid CSS color literals (and collide with CSS font weights).
 */
const bareHexPattern = /^[0-9a-f]{3,8}$/i

const toRgb = converter("rgb")
const toOklch = converter("oklch")

export const mapToSrgb = toGamut("rgb", "oklch")

export const clamp = (x: number, lo = 0, hi = 1): number =>
  Math.min(hi, Math.max(lo, x))

export function isOutOfSrgbGamut(rgb: Rgb): boolean {
  return (
    rgb.r < -1e-5 ||
    rgb.r > 1 + 1e-5 ||
    rgb.g < -1e-5 ||
    rgb.g > 1 + 1e-5 ||
    rgb.b < -1e-5 ||
    rgb.b > 1 + 1e-5
  )
}

export function parseCssColor(raw: string): CuloriColor | undefined {
  const trimmed = raw.trim()
  if (!trimmed || bareHexPattern.test(trimmed)) return undefined
  // culori@4.0.2 throws a TypeError on CSS functions with dimension units (e.g. calc(1px), blur(10px)).
  try {
    return parse(trimmed)
  } catch {
    return undefined
  }
}

function formatOklchChannels(
  lRaw: number,
  cRaw: number,
  hRaw: number | undefined,
  alphaRaw: number | undefined
): string {
  const l = +clamp(lRaw).toFixed(4)
  const c = +Math.max(0, cRaw).toFixed(4)
  const finiteH = hRaw !== undefined && Number.isFinite(hRaw) ? hRaw : 0
  const wrappedH = +(((finiteH % 360) + 360) % 360).toFixed(2)
  const h = c < 1e-5 || wrappedH >= 360 ? 0 : wrappedH
  const a = clamp(
    alphaRaw !== undefined && Number.isFinite(alphaRaw) ? alphaRaw : 1
  )
  return a < 1 - 1e-6
    ? `oklch(${l} ${c} ${h} / ${+a.toFixed(4)})`
    : `oklch(${l} ${c} ${h})`
}

/**
 * Try to format any culori color into canonical CSS `oklch(...)` notation,
 * returning `undefined` when OKLCH lightness or chroma is non-finite
 * (for example CSS Color 4 `none` channels such as `oklch(none 0.1 200)`).
 */
function tryFormatOklch(color: CuloriColor): string | undefined {
  const ok = color.mode === "oklch" ? color : toOklch(color)
  if (!ok || !Number.isFinite(ok.l) || !Number.isFinite(ok.c)) {
    return undefined
  }
  return formatOklchChannels(ok.l, ok.c, ok.h, ok.alpha)
}

/**
 * Format any culori color into canonical CSS `oklch(L C H)` or
 * `oklch(L C H / A)` notation (4-decimal L/C/A, 2-decimal normalized hue in
 * `[0, 360)`, hue normalized to `0` when achromatic, alpha omitted when opaque).
 */
export function formatOklch(color: CuloriColor): string {
  const ok = color.mode === "oklch" ? color : toOklch(color)
  return formatOklchChannels(
    Number.isFinite(ok.l) ? ok.l : 0,
    Number.isFinite(ok.c) ? ok.c : 0,
    ok.h,
    ok.alpha
  )
}

export function formatHexSafe(
  rawOrColor: string | CuloriColor | undefined,
  fallback = "#808080"
): string {
  if (!rawOrColor) return fallback
  const color =
    typeof rawOrColor === "string" ? parseCssColor(rawOrColor) : rawOrColor
  if (!color) return fallback
  const rgb = color.mode === "rgb" ? color : toRgb(color)
  if (
    !rgb ||
    !Number.isFinite(rgb.r) ||
    !Number.isFinite(rgb.g) ||
    !Number.isFinite(rgb.b)
  ) {
    return fallback
  }
  return formatHex(rgb) ?? fallback
}

export const EXPORT_COLOR_FORMATS = ["oklch", "hex", "hsl", "rgb"] as const
export type ExportColorFormat = (typeof EXPORT_COLOR_FORMATS)[number]

export function formatExportColor(
  raw: string,
  format: ExportColorFormat
): { value: string; gamutMapped: boolean } {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.toLowerCase() === "transparent") {
    return { value: raw, gamutMapped: false }
  }

  const parsed = parseCssColor(trimmed)
  if (!parsed) return { value: raw, gamutMapped: false }

  const alpha = clamp(parsed.alpha ?? 1)

  if (format === "oklch") {
    const formatted = tryFormatOklch(parsed)
    return formatted
      ? { value: formatted, gamutMapped: false }
      : { value: raw, gamutMapped: false }
  }

  const rawRgb = toRgb(parsed)
  if (
    !rawRgb ||
    !Number.isFinite(rawRgb.r) ||
    !Number.isFinite(rawRgb.g) ||
    !Number.isFinite(rawRgb.b)
  ) {
    return { value: raw, gamutMapped: false }
  }

  const outOfGamut = isOutOfSrgbGamut(rawRgb)
  const mappedRgb = outOfGamut ? mapToSrgb(parsed) : rawRgb
  const safeRgb: Rgb = {
    mode: "rgb",
    r: clamp(mappedRgb.r),
    g: clamp(mappedRgb.g),
    b: clamp(mappedRgb.b),
    ...(alpha < 1 - 1e-6 ? { alpha } : {}),
  }

  switch (format) {
    case "hex":
      return {
        value: alpha < 1 - 1e-6 ? formatHex8(safeRgb) : formatHex(safeRgb),
        gamutMapped: outOfGamut,
      }
    case "hsl":
      return { value: formatHsl(safeRgb), gamutMapped: outOfGamut }
    case "rgb":
      return { value: formatRgb(safeRgb), gamutMapped: outOfGamut }
    default: {
      const _exhaustive: never = format
      return _exhaustive
    }
  }
}

/**
 * Perceptual OKLCH equality check between two CSS color strings.
 * Rejects missing, bare-hex, and unparseable values.
 */
export function sameColor(
  a: string | undefined,
  b: string | undefined
): boolean {
  if (!a || !b) return false
  const trimmedA = a.trim()
  const trimmedB = b.trim()
  const pa = parseCssColor(trimmedA)
  if (!pa) return false

  const oa = pa.mode === "oklch" ? pa : toOklch(pa)
  const la = oa.l
  const ca = oa.c
  const aa = oa.alpha ?? 1
  if (![la, ca, aa].every(Number.isFinite)) return false
  if (trimmedA === trimmedB) return true

  const pb = parseCssColor(trimmedB)
  if (!pb) return false

  const ob = pb.mode === "oklch" ? pb : toOklch(pb)
  const lb = ob.l
  const cb = ob.c
  const ab = ob.alpha ?? 1
  if (![lb, cb, ab].every(Number.isFinite)) return false
  if (
    Math.abs(la - lb) > 0.0005 ||
    Math.abs(ca - cb) > 0.0005 ||
    Math.abs(aa - ab) > 0.001
  ) {
    return false
  }
  if (ca <= 0.0005 && cb <= 0.0005) return true
  const dh = Math.abs(
    (((((oa.h ?? 0) - (ob.h ?? 0) + 180) % 360) + 360) % 360) - 180
  )
  return dh <= 0.1
}

type ParsedVarCall = {
  name: string
  fallback?: string
}

/**
 * Parse a standalone CSS `var(--name)` or `var(--name, fallback)` call,
 * preserving balanced nested parentheses in the fallback expression.
 */
function splitVarCall(expr: string): ParsedVarCall | undefined {
  const trimmed = expr.trim()
  if (!/^var\(/i.test(trimmed) || !trimmed.endsWith(")")) return undefined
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
    } else if (ch === "," && depth === 0 && comma === -1) {
      comma = i
    }
  }
  if (depth !== 0) return undefined

  const rawName = (comma === -1 ? inner : inner.slice(0, comma)).trim()
  if (!/^--[a-z0-9_-]+$/i.test(rawName)) return undefined
  const name = rawName.slice(2)
  const fallback = comma === -1 ? undefined : inner.slice(comma + 1).trim()
  return { name, fallback }
}

export type VarResolverOptions<T> = {
  /** Parse a non-`var()` leaf expression into `T`, or `undefined` if invalid. */
  parseLeaf: (expr: string) => T | undefined
  /**
   * Optional interceptor invoked before reading `tokens[key]`.
   * Return `{ hit: true, value }` to short-circuit resolution (e.g. an edit-aware slot).
   */
  override?: (key: string) => { hit: true; value: T } | undefined
  /** Optional observer invoked whenever a `var(--name)` alias is followed. */
  onAlias?: (name: string) => void
}

export type VarResolver<T> = {
  key: (key: string, initialStack?: Iterable<string>) => T | undefined
  expr: (
    expr: string | undefined,
    initialStack?: Iterable<string>
  ) => T | undefined
}

type ResolveOutcome<T> = {
  value: T | undefined
  cyclic: boolean
  aliases?: string[]
}

/**
 * Create a memoized, cycle-safe CSS `var()` resolver over `tokens`.
 * Uses `Object.hasOwn` to avoid prototype-chain lookups (e.g. `var(--constructor)`).
 */
export function createVarResolver<T>(
  tokens: Tokens,
  options: VarResolverOptions<T>
): VarResolver<T> {
  const { parseLeaf, override, onAlias } = options
  const cache = new Map<string, T | undefined>()

  function resolveExprInternal(
    expr: string | undefined,
    stack: Set<string>,
    cacheable: boolean
  ): ResolveOutcome<T> {
    if (!expr) return { value: undefined, cyclic: false }
    const trimmed = expr.trim()
    if (!trimmed) return { value: undefined, cyclic: false }
    const varCall = splitVarCall(trimmed)
    if (varCall) {
      const target = resolveKeyInternal(varCall.name, stack, cacheable)
      if (target.value !== undefined) return target
      if (varCall.fallback !== undefined) {
        const fb = resolveExprInternal(varCall.fallback, stack, cacheable)
        return {
          value: fb.value,
          cyclic: target.cyclic || fb.cyclic,
          aliases: fb.value !== undefined ? fb.aliases : undefined,
        }
      }
      return { value: undefined, cyclic: target.cyclic }
    }
    const leaf = parseLeaf(trimmed)
    return {
      value: leaf,
      cyclic: false,
      aliases: onAlias && leaf !== undefined ? [] : undefined,
    }
  }

  function resolveKeyInternal(
    key: string,
    stack: Set<string>,
    cacheable: boolean
  ): ResolveOutcome<T> {
    if (override) {
      const intercepted = override(key)
      if (intercepted) {
        return {
          value: intercepted.value,
          cyclic: false,
          aliases: onAlias ? [key] : undefined,
        }
      }
    }
    if (cacheable && !onAlias && cache.has(key)) {
      return { value: cache.get(key), cyclic: false }
    }
    if (stack.has(key)) return { value: undefined, cyclic: true }
    if (!Object.hasOwn(tokens, key)) return { value: undefined, cyclic: false }
    const raw = tokens[key]?.trim()
    if (!raw) return { value: undefined, cyclic: false }
    stack.add(key)
    const outcome = resolveExprInternal(raw, stack, cacheable)
    stack.delete(key)
    if (cacheable && !onAlias && !outcome.cyclic) {
      cache.set(key, outcome.value)
    }
    if (onAlias && outcome.value !== undefined) {
      return {
        value: outcome.value,
        cyclic: outcome.cyclic,
        aliases: [key, ...(outcome.aliases ?? [])],
      }
    }
    return { value: outcome.value, cyclic: outcome.cyclic }
  }

  function finalize(outcome: ResolveOutcome<T>): T | undefined {
    if (onAlias && outcome.value !== undefined && outcome.aliases) {
      for (const name of outcome.aliases) onAlias(name)
    }
    return outcome.value
  }

  return {
    key(k: string, initialStack?: Iterable<string>): T | undefined {
      return finalize(
        resolveKeyInternal(k, new Set(initialStack), initialStack === undefined)
      )
    },
    expr(
      e: string | undefined,
      initialStack?: Iterable<string>
    ): T | undefined {
      return finalize(
        resolveExprInternal(
          e,
          new Set(initialStack),
          initialStack === undefined
        )
      )
    },
  }
}

type RawVarExprOptions = Omit<VarResolverOptions<string>, "parseLeaf"> & {
  parseLeaf?: undefined
  initialStack?: Iterable<string>
}

type MappedVarExprOptions<T> = VarResolverOptions<T> & {
  initialStack?: Iterable<string>
}

/**
 * One-shot cycle-safe CSS `var()` expression resolver.
 * Without `parseLeaf`, returns the resolved leaf CSS string (or `undefined`).
 */
export function resolveVarExpr(
  expr: string | undefined,
  tokens: Tokens,
  options?: RawVarExprOptions
): string | undefined
export function resolveVarExpr<T>(
  expr: string | undefined,
  tokens: Tokens,
  options: MappedVarExprOptions<T>
): T | undefined
export function resolveVarExpr<T>(
  expr: string | undefined,
  tokens: Tokens,
  options?: RawVarExprOptions | MappedVarExprOptions<T>
): T | string | undefined {
  if (options?.parseLeaf) {
    return createVarResolver(tokens, options).expr(expr, options.initialStack)
  }
  return createVarResolver<string>(tokens, {
    parseLeaf: (raw) => raw,
    override: options?.override,
    onAlias: options?.onAlias,
  }).expr(expr, options?.initialStack)
}
