import {
  formatHex,
  formatHex8,
  formatRgb,
  modeHsl,
  modeHwb,
  modeLab,
  modeLch,
  modeLrgb,
  modeOklab,
  modeOklch,
  modeP3,
  modeRgb,
  modeXyz50,
  modeXyz65,
  parse,
  toGamut,
  useMode,
  type Color as CuloriColor,
  type Lch,
  type Oklch,
  type Rgb,
} from "culori/fn"
import type { Color, Tokens } from "./types.ts"

export type ColorInput = string | CuloriColor | Readonly<Color>

/**
 * Matches bare hex strings without a leading `#` (e.g. `"500"`, `"510"`,
 * `"deadbeef"`). `culori.parse` accepts these as hex colors even though they
 * are never valid CSS color literals (and collide with CSS font weights).
 */
const bareHexPattern = /^[0-9a-f]{3,8}$/i

/**
 * Matches CSS Color 4 missing alpha (`/ none)`), which `culori.parse` omits
 * as `alpha: undefined` instead of resolving to `0` per CSS Color 4 §4.4.
 */
const noneAlphaPattern = /\s*\/\s*none\s*\)$/i

// Register the CSS Color 4 spaces used by Themattic (plus linear sRGB for WCAG
// luminance) while omitting non-CSS spaces (cubehelix, din99o, yiq, okhsl, etc.)
// and the three rarely used wide-RGB CSS spaces (a98-rgb, prophoto-rgb, rec2020)
// to keep the eager Studio bundle lean.
const toRgb = useMode(modeRgb)
const toOklchConverter = useMode(modeOklch)
const toLchConverter = useMode(modeLch)
useMode(modeHsl)
useMode(modeHwb)
useMode(modeLab)
useMode(modeOklab)
useMode(modeP3)
useMode(modeLrgb)
useMode(modeXyz50)
useMode(modeXyz65)

export function toOklch(color: CuloriColor): Oklch {
  return color.mode === "oklch" ? color : toOklchConverter(color)
}

export function toLch(color: CuloriColor): Lch {
  return color.mode === "lch" ? color : toLchConverter(color)
}

const mapToSrgb = toGamut("rgb", "oklch")

export const OPAQUE_ALPHA = 1 - 1e-6

/**
 * `culori`'s `formatRgb`/`formatHsl` serialize alpha with `Math.round(a * 100) / 100`.
 * Omit alpha when it rounds to `1` at 2 decimals so opaque `rgb(...)`/`hsl(...)`
 * is emitted instead of `rgba(..., 1)`/`hsla(..., 1)`.
 */
export function hasTwoDecimalAlpha(alpha: number): boolean {
  return Math.round(clamp(alpha) * 100) < 100
}

export const clamp = (x: number, lo = 0, hi = 1): number =>
  Math.min(hi, Math.max(lo, x))

function clampRgb(raw: Rgb, alpha: number | undefined): Rgb {
  return {
    mode: "rgb",
    r: clamp(raw.r),
    g: clamp(raw.g),
    b: clamp(raw.b),
    alpha: clamp(alpha ?? 1),
  }
}

function isColorTuple(input: ColorInput): input is Readonly<Color> {
  return Array.isArray(input)
}

function normalizeColorInput(input: ColorInput): CuloriColor | undefined {
  if (typeof input === "string") return parseCssColor(input)
  if (isColorTuple(input)) {
    const [l, c, h, alpha] = input
    if (
      !Number.isFinite(l) ||
      !Number.isFinite(c) ||
      !Number.isFinite(h) ||
      !Number.isFinite(alpha)
    ) {
      return undefined
    }
    return { mode: "lch", l, c, h, alpha }
  }
  if (input.alpha !== undefined && !Number.isFinite(input.alpha)) {
    return undefined
  }
  return input
}

function rawRgbOf(parsed: CuloriColor): Rgb | undefined {
  const raw = parsed.mode === "rgb" ? parsed : toRgb(parsed)
  if (!raw) return undefined
  const r = raw.r ?? 0
  const g = raw.g ?? 0
  const b = raw.b ?? 0
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return undefined
  }
  return raw.r === r && raw.g === g && raw.b === b ? raw : { ...raw, r, g, b }
}

function isRawRgbOutOfGamut(rgb: Rgb): boolean {
  return (
    rgb.r < -1e-5 ||
    rgb.r > 1 + 1e-5 ||
    rgb.g < -1e-5 ||
    rgb.g > 1 + 1e-5 ||
    rgb.b < -1e-5 ||
    rgb.b > 1 + 1e-5
  )
}

export function isOutOfSrgbGamut(input: ColorInput): boolean {
  const parsed = normalizeColorInput(input)
  if (!parsed) return false
  const raw = rawRgbOf(parsed)
  return raw !== undefined && isRawRgbOutOfGamut(raw)
}

/**
 * Browser-painted sRGB on an sRGB output: channels outside `[0, 1]` are
 * clamped per channel rather than gamut-mapped.
 */
export function toPaintedSrgb(input: ColorInput): Rgb | undefined {
  const parsed = normalizeColorInput(input)
  if (!parsed) return undefined
  const raw = rawRgbOf(parsed)
  if (!raw) return undefined
  return clampRgb(raw, parsed.alpha)
}

/**
 * Single-pass painted sRGB conversion returning both the channel-clamped
 * `rgb` and whether the unclipped color lay outside sRGB gamut.
 */
export function toPaintedSrgbWithGamut(
  input: ColorInput
): { rgb: Rgb; outOfGamut: boolean } | undefined {
  const parsed = normalizeColorInput(input)
  if (!parsed) return undefined
  const raw = rawRgbOf(parsed)
  if (!raw) return undefined
  return {
    rgb: clampRgb(raw, parsed.alpha),
    outOfGamut: isRawRgbOutOfGamut(raw),
  }
}

/**
 * Exported sRGB conversion: guards OKLCH chroma-reduction gamut mapping
 * behind `isOutOfSrgbGamut` so in-gamut inputs skip binary search while
 * out-of-gamut colors map perceptually into sRGB.
 */
export function toExportedSrgb(
  input: ColorInput
): { rgb: Rgb; gamutMapped: boolean } | undefined {
  const parsed = normalizeColorInput(input)
  if (!parsed) return undefined
  const raw = rawRgbOf(parsed)
  if (!raw) return undefined
  const gamutMapped = isRawRgbOutOfGamut(raw)
  const srgb = gamutMapped ? mapToSrgb(parsed) : raw
  return {
    rgb: clampRgb(srgb, parsed.alpha),
    gamutMapped,
  }
}

export function parseCssColor(raw: string): CuloriColor | undefined {
  const trimmed = raw.trim()
  if (!trimmed || bareHexPattern.test(trimmed)) return undefined
  const lowered = trimmed.toLowerCase()
  // culori@4.0.2 throws a TypeError on CSS functions with dimension units (e.g. calc(1px), blur(10px)).
  try {
    const parsed = parse(lowered)
    if (!parsed) return undefined
    return noneAlphaPattern.test(lowered) ? { ...parsed, alpha: 0 } : parsed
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
  const roundedAlpha = +a.toFixed(4)
  return roundedAlpha < 1
    ? `oklch(${l} ${c} ${h} / ${roundedAlpha})`
    : `oklch(${l} ${c} ${h})`
}

/**
 * Format any valid color input into canonical CSS `oklch(L C H)` or
 * `oklch(L C H / A)` notation (4-decimal L/C/A, 2-decimal normalized hue in
 * `[0, 360)`, hue normalized to `0` when achromatic, alpha omitted when
 * opaque). Returns `undefined` for unparseable inputs or non-finite channels.
 */
export function formatOklch(input: ColorInput): string | undefined {
  const parsed = normalizeColorInput(input)
  if (!parsed) return undefined
  const ok = parsed.mode === "oklch" ? parsed : toOklch(parsed)
  if (!ok) return undefined
  const l = ok.l ?? 0
  const c = ok.c ?? 0
  const h = ok.h ?? 0
  if (!Number.isFinite(l) || !Number.isFinite(c) || !Number.isFinite(h)) {
    return undefined
  }
  return formatOklchChannels(l, c, h, ok.alpha)
}

/**
 * Format the browser-painted sRGB color as 6-digit hex when opaque (or when
 * `alpha: false` is passed for native `<input type="color">` controls), or
 * 8-digit hex when translucent. Returns `fallback` (default `"#808080"`) for
 * missing, bare-hex, unparseable, or non-finite inputs.
 */
export function formatPaintedHex(
  input: ColorInput | undefined,
  options?: { fallback?: string; alpha?: boolean }
): string {
  const fallback = options?.fallback ?? "#808080"
  if (input === undefined) return fallback
  const rgb = toPaintedSrgb(input)
  if (!rgb) return fallback
  const includeAlpha = options?.alpha ?? true
  if (includeAlpha && Math.round((rgb.alpha ?? 1) * 255) < 255) {
    return formatHex8(rgb) ?? fallback
  }
  return formatHex(rgb) ?? fallback
}

/**
 * Premultiplied-alpha sRGB mix of two browser-painted colors (clamped via
 * `toPaintedSrgb` before interpolation). Returns CSS `rgb(...)` / `rgba(...)`,
 * or `undefined` if either input is unparseable or `t` is non-finite.
 */
export function mixPaintedColors(
  a: ColorInput,
  b: ColorInput,
  t = 0.5
): string | undefined {
  if (!Number.isFinite(t)) return undefined
  const ca = toPaintedSrgb(a)
  const cb = toPaintedSrgb(b)
  if (!ca || !cb) return undefined
  const ratio = clamp(t)
  const aa = ca.alpha ?? 1
  const ab = cb.alpha ?? 1
  const alpha = aa * (1 - ratio) + ab * ratio
  const mixed: Rgb =
    alpha <= 0
      ? { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 }
      : {
          mode: "rgb",
          r: clamp((ca.r * aa * (1 - ratio) + cb.r * ab * ratio) / alpha),
          g: clamp((ca.g * aa * (1 - ratio) + cb.g * ab * ratio) / alpha),
          b: clamp((ca.b * aa * (1 - ratio) + cb.b * ab * ratio) / alpha),
          ...(hasTwoDecimalAlpha(alpha) ? { alpha } : {}),
        }
  return formatRgb(mixed)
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
  const la = oa.l ?? 0
  const ca = oa.c ?? 0
  const ha = oa.h ?? 0
  const aa = oa.alpha ?? 1
  if (![la, ca, ha, aa].every(Number.isFinite)) return false
  if (trimmedA === trimmedB) return true

  const pb = parseCssColor(trimmedB)
  if (!pb) return false

  const ob = pb.mode === "oklch" ? pb : toOklch(pb)
  const lb = ob.l ?? 0
  const cb = ob.c ?? 0
  const hb = ob.h ?? 0
  const ab = ob.alpha ?? 1
  if (![lb, cb, hb, ab].every(Number.isFinite)) return false
  if (
    Math.abs(la - lb) > 0.0005 ||
    Math.abs(ca - cb) > 0.0005 ||
    Math.abs(aa - ab) > 0.001
  ) {
    return false
  }
  if (ca <= 0.0005 && cb <= 0.0005) return true
  const dh = Math.abs(((((ha - hb + 180) % 360) + 360) % 360) - 180)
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
export function splitVarCall(expr: string): ParsedVarCall | undefined {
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

type VarResolverOptions<T> = {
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
