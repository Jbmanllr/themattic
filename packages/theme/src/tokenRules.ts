import { z } from "zod"
import { parseCssColor, splitVarCall } from "./color.ts"
import { colorKeys } from "./model.ts"
import { glassScope, glassTokenKeys, paintTargets } from "./paintTargets.ts"
import { getOwnProtoEntry, isPlainRecord } from "./protoGuard.ts"
import { DIRECT_ZONE_TOKENS, zoneRoleNames, zones } from "./surfaceSpec.ts"
import {
  modes,
  NO_SHADOW,
  type Mode,
  type Theme,
  type Tokens,
} from "./types.ts"

const tokensSchema = z.record(z.string(), z.string())

export const themeSchema = z.strictObject({
  light: tokensSchema,
  dark: tokensSchema,
})

export const SCALE_BOUNDS = {
  page: { min: 80, max: 125 },
  control: { min: 50, max: 150 },
} as const

export const SPACING_GROUPS = ["spacing", "padding", "gap"] as const
export type SpacingGroup = (typeof SPACING_GROUPS)[number]
export type SpacingAxis = "x" | "y"

export function spacingAxisKey(group: SpacingGroup, axis: SpacingAxis): string {
  return `tm-${group}-${axis}`
}

export const SPACING_AXIS_KEYS: readonly string[] = SPACING_GROUPS.flatMap(
  (group) => [spacingAxisKey(group, "x"), spacingAxisKey(group, "y")]
)

const spacingAxisKeySet: ReadonlySet<string> = new Set(SPACING_AXIS_KEYS)

const RADIUS_KEYS = [
  "radius",
  "radius-xs",
  "radius-sm",
  "radius-md",
  "radius-lg",
  "radius-xl",
  "radius-2xl",
  "radius-3xl",
  "radius-4xl",
] as const

const TRACKING_KEYS = [
  "tracking-tighter",
  "tracking-tight",
  "tracking-normal",
  "tracking-wide",
  "tracking-wider",
  "tracking-widest",
] as const

const TEXT_SCALES = [
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
] as const

const TEXT_KEYS = TEXT_SCALES.flatMap((scale) => [
  `text-${scale}`,
  `text-${scale}--line-height`,
])

const SHADOW_BOX_KEYS = [
  "shadow",
  "shadow-2xs",
  "shadow-xs",
  "shadow-sm",
  "shadow-md",
  "shadow-lg",
  "shadow-xl",
  "shadow-2xl",
] as const

const SHADOW_OFFSET_KEYS = [
  "shadow-x",
  "shadow-y",
  "shadow-spread",
  "shadow-offset-x",
  "shadow-offset-y",
] as const

const SHADOW_KEYS = [
  ...SHADOW_BOX_KEYS,
  "shadow-color",
  "shadow-opacity",
  "shadow-blur",
  ...SHADOW_OFFSET_KEYS,
] as const

const colorKeySet: ReadonlySet<string> = new Set<string>(colorKeys)
const radiusKeySet: ReadonlySet<string> = new Set<string>(RADIUS_KEYS)
const trackingKeySet: ReadonlySet<string> = new Set<string>(TRACKING_KEYS)
const shadowBoxKeySet: ReadonlySet<string> = new Set<string>(SHADOW_BOX_KEYS)
const shadowOffsetKeySet: ReadonlySet<string> = new Set<string>(
  SHADOW_OFFSET_KEYS
)
const shadowKeySet: ReadonlySet<string> = new Set<string>(SHADOW_KEYS)

export const STANDARD_NON_TM_KEYS: ReadonlySet<string> = new Set<string>([
  ...colorKeys,
  "font-sans",
  "font-serif",
  "font-mono",
  ...RADIUS_KEYS,
  "spacing",
  ...TRACKING_KEYS,
  ...TEXT_KEYS,
  ...SHADOW_KEYS,
])

const zoneNames = [...zones, "custom"] as const

export const zoneTokenKeys: readonly string[] = [
  ...zoneNames.flatMap((zone) =>
    zoneRoleNames.map((role) => `tm-zone-${zone}-${role}`)
  ),
  ...DIRECT_ZONE_TOKENS,
]

const zoneTokenKeySet: ReadonlySet<string> = new Set(zoneTokenKeys)

export function isZoneToken(key: string): boolean {
  return zoneTokenKeySet.has(key)
}

const paintTokenKeys: ReadonlySet<string> = new Set([
  ...paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass ? [t.key, ...glassTokenKeys(glass.prefix)] : [t.key]
  }),
  ...glassTokenKeys("tm-surface-"),
  ...glassTokenKeys("tm-control-"),
])

const FORBIDDEN_TOKEN_KEYS = new Set(["constructor", "prototype"])

export function isValidTokenKey(key: string): boolean {
  return (
    !FORBIDDEN_TOKEN_KEYS.has(key) &&
    /^[a-z0-9-]+$/.test(key) &&
    !key.startsWith("studio-")
  )
}

export type CssBrowserCheck = {
  readonly probeDeclaration: (value: string) => boolean
  readonly supportsProperty: (prop: string, value: string) => boolean
}

const DELIMITER_PROBE_RE = /['"()[\]]/

/**
 * Safe CSS declaration value check (zero DOM globals).
 * Rejects declaration breaks, blocks, at-rules, comments, `url()`,
 * `image-set()`, `src()`, `expression()`, `!important`, escapes, control
 * characters, and unbalanced quotes/brackets/parentheses that could leak into
 * following declarations. When `browserCheck` is provided, values containing
 * quotes, parentheses, or brackets are also probed via `probeDeclaration`.
 */
export function isSafeCssValue(
  raw: string,
  browserCheck?: Pick<CssBrowserCheck, "probeDeclaration">
): boolean {
  const value = raw.trim()
  if (!value) return false
  if (
    /[;{}@<>!\\]|(?:url|image-set|src|expression)\s*\(|javascript\s*:|\/\*|\*\//i.test(
      value
    )
  ) {
    return false
  }
  const stack: ("(" | "[")[] = []
  let quote: '"' | "'" | null = null
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if ((code <= 0x1f && code !== 0x09) || code === 0x7f) return false
    const ch = value[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === "(" || ch === "[") {
      stack.push(ch)
    } else if (ch === ")") {
      if (stack.pop() !== "(") return false
    } else if (ch === "]") {
      if (stack.pop() !== "[") return false
    }
  }
  if (quote !== null || stack.length !== 0) return false
  if (
    browserCheck &&
    DELIMITER_PROBE_RE.test(value) &&
    !browserCheck.probeDeclaration(value)
  ) {
    return false
  }
  return true
}

export function isAxis(key: string): boolean {
  return spacingAxisKeySet.has(key)
}

export function isColorToken(key: string): boolean {
  return (
    colorKeySet.has(key) ||
    /^tm-zone-|-(?:hover|border|fill|foreground|primary|color|expanded)$|^tm-(?:outline-(?:base|edge|focus)|field-focus-edge)$/.test(
      key
    )
  )
}

function needsMode(key: string): boolean {
  return (
    isColorToken(key) ||
    paintTokenKeys.has(key) ||
    shadowKeySet.has(key) ||
    key.endsWith("-shadow") ||
    /^tm-(?:frame-|finish-|(?:card|dialog)-(?:frame|rule)$|title-rule-|action-height$|page-period$)/.test(
      key
    )
  )
}

/**
 * Single canonical token mode-ownership rule: a token belongs to the active
 * mode (rather than being shared in `light`) when it inherently varies by mode
 * (`needsMode`), when the base/source dark map defines it, or when an explicit
 * dark edit currently owns it (such as a dark-only CSS merge on a shared token).
 */
export function isTokenModeOwned(
  key: string,
  sourceDark?: Readonly<Tokens>,
  editsDark?: Readonly<Tokens>
): boolean {
  return (
    needsMode(key) ||
    Boolean(sourceDark && Object.hasOwn(sourceDark, key)) ||
    Boolean(editsDark && Object.hasOwn(editsDark, key))
  )
}

function propertyOf(key: string): string | undefined {
  if (key.endsWith("-image")) return "background-image"
  if (key.endsWith("-filter")) return "backdrop-filter"
  if (key === "tm-card-rule" || key === "tm-dialog-rule") return "border-width"
  if (
    /^tm-([a-z-]+-blur|finish-cut|segment-cut|segment-seam|page-period)$/.test(
      key
    )
  ) {
    return "padding-left"
  }
  if (shadowBoxKeySet.has(key) || /^tm-.*-shadow$/.test(key)) {
    return "box-shadow"
  }
  if (key === "shadow-opacity") return "unitless-opacity"
  if (key === "shadow-blur") return "padding-left"
  if (shadowOffsetKeySet.has(key)) {
    return "margin-left"
  }
  if (key === "tm-chart-alt-fill") return "background"
  if (
    key === "tm-field-invalid-border" ||
    key === "tm-field-focus-edge" ||
    key === "tm-tab-active-border" ||
    key === "tm-tab-rest-border"
  ) {
    return "border-color"
  }
  if (isColorToken(key)) return "color"
  if (/-opacity$|^tm-outline-(tint|active)$/.test(key)) return "opacity"
  if (/^tm-(dialog|popover|menu|tabs|tabs-vertical)-padding$/.test(key)) {
    return "padding"
  }
  if (key.endsWith("-focus-offset")) return "outline-offset"
  if (key === "tm-button-press") return "translate"
  if (key === "tm-badge-height") return "height"
  if (key === "tm-link-decoration") return "text-decoration-line"
  if (key === "tm-button-clip") return "background-clip"
  if (/^font-[a-z0-9-]+$|^tm-(heading|action)-font$/.test(key)) {
    return "font-family"
  }
  if (key === "tm-duration") return "transition-duration"
  if (key === "tm-control-easing") return "transition-timing-function"
  if (/-weight$/.test(key)) return "font-weight"
  if (trackingKeySet.has(key) || key.endsWith("-tracking")) {
    return "letter-spacing"
  }
  if (/-case$/.test(key)) return "text-transform"
  if (/--line-height$|-leading(?:-(?:xs|sm|lg))?$/.test(key)) {
    return "line-height"
  }
  if (/^text-[a-z0-9-]+$|-size(?:-(?:xs|sm|lg))?$/.test(key)) {
    return "font-size"
  }
  if (
    radiusKeySet.has(key) ||
    key === "spacing" ||
    /-(?:height|radius|padding(?:-end|-y)?|space|gap|width|thumb|inset|edge|svg|ring)(?:-(?:xs|sm|lg))?$/.test(
      key
    )
  ) {
    return "padding-left"
  }
  return undefined
}

const structuralNonColorPattern =
  /^tm-(?:scale|control-scale|(?:finish|card|dialog)-frame|frame-(?:shape|style)|card-steps(?:-sm)?|layer-content|card-bottom-factor|button-group-bottom|thumb(?:-sm)?|thumb-clip|slider-track-thickness)$/

export function canHoldColorValue(key: string): boolean {
  if (isColorToken(key)) return true
  if (isAxis(key) || structuralNonColorPattern.test(key)) return false
  const prop = propertyOf(key)
  return prop === undefined || prop === "color" || prop === "border-color"
}

/**
 * Match concrete CSS color literals (hex, rgb/rgba, hsl/hsla, lch, oklch, lab,
 * oklab, hwb, `color(...)`, and CSS named colors) while excluding `"transparent"`,
 * `var(...)`, `color-mix(...)`, `currentcolor`, `initial`, and `inherit`.
 */
export function isLiteralCssColor(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || trimmed.toLowerCase() === "transparent") return false
  return parseCssColor(trimmed) !== undefined
}

const UNSIGNED_NUMBER_RE = /^(?:\d+(?:\.\d+)?|\.\d+)$/
const SIGNED_NUMBER_RE = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/
const UNSIGNED_PERCENT_RE = /^(?:\d+(?:\.\d+)?|\.\d+)%$/
const SCALE_VALUE_RE = /^(?:\d+(?:\.\d+)?|\.\d+)%?$/
const AXIS_LENGTH_RE = /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem)$/

const CSS_COLOR_FUNCTIONS = new Set([
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "color",
])

const CSS_LEGACY_COMMA_COLOR_FUNCTIONS = new Set(["rgb", "rgba", "hsl", "hsla"])
const CSS_HUE_ANGLE_COLOR_FUNCTIONS = new Set([
  "hsl",
  "hsla",
  "hwb",
  "lch",
  "oklch",
])

const CSS_PREDEFINED_RGB_SPACES = new Set([
  "srgb",
  "srgb-linear",
  "display-p3",
  "display-p3-linear",
  "a98-rgb",
  "prophoto-rgb",
  "rec2020",
])

const CSS_PREDEFINED_XYZ_SPACES = new Set(["xyz", "xyz-d50", "xyz-d65"])

const CSS_MATH_FUNCTIONS = new Set([
  "calc",
  "min",
  "max",
  "clamp",
  "round",
  "mod",
  "rem",
  "abs",
  "sign",
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "atan2",
  "pow",
  "sqrt",
  "hypot",
  "log",
  "exp",
])

const CSS_MATH_KEYWORDS = new Set([
  "pi",
  "e",
  "infinity",
  "-infinity",
  "nan",
  "nearest",
  "up",
  "down",
  "to-zero",
])

const CSS_COLOR_MIX_METHOD_RE =
  /^in\s+[a-z0-9-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?$/i

const RGB_CHANNELS = new Set(["r", "g", "b", "alpha"])
const XYZ_CHANNELS = new Set(["x", "y", "z", "alpha"])
const ALL_COLOR_SPACE_CHANNELS = new Set([
  "r",
  "g",
  "b",
  "x",
  "y",
  "z",
  "alpha",
])

const RELATIVE_CHANNELS_BY_FN: Readonly<Record<string, ReadonlySet<string>>> = {
  rgb: RGB_CHANNELS,
  rgba: RGB_CHANNELS,
  hsl: new Set(["h", "s", "l", "alpha"]),
  hsla: new Set(["h", "s", "l", "alpha"]),
  hwb: new Set(["h", "w", "b", "alpha"]),
  lab: new Set(["l", "a", "b", "alpha"]),
  lch: new Set(["l", "c", "h", "alpha"]),
  oklab: new Set(["l", "a", "b", "alpha"]),
  oklch: new Set(["l", "c", "h", "alpha"]),
}

const CSS_NUMBER_OR_PERCENT_RE =
  /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?%?$/i
const CSS_ANGLE_RE =
  /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?(?:deg|rad|grad|turn)$/i
const CSS_MATH_NUMERIC_RE =
  /^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?(?:%|deg|rad|grad|turn)?$/i

const MAX_COLOR_EXPR_DEPTH = 16

function mapClosingParens(expr: string): Map<number, number> | undefined {
  const closeOf = new Map<number, number>()
  const stack: number[] = []
  let quote: '"' | "'" | null = null
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === "(") {
      stack.push(i)
    } else if (ch === ")") {
      const open = stack.pop()
      if (open === undefined) return undefined
      closeOf.set(open, i)
    }
  }
  if (quote !== null || stack.length !== 0) return undefined
  return closeOf
}

function hasValidVarCalls(expr: string): boolean {
  const closeOf = mapClosingParens(expr)
  if (!closeOf) return false

  let quote: '"' | "'" | null = null
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch !== "(") continue
    let nameStart = i
    while (nameStart > 0 && /[a-z0-9_-]/i.test(expr[nameStart - 1])) {
      nameStart--
    }
    if (expr.slice(nameStart, i).toLowerCase() !== "var") continue
    const closeIdx = closeOf.get(i)
    if (closeIdx === undefined) return false
    if (splitVarCall(expr.slice(nameStart, closeIdx + 1)) === undefined) {
      return false
    }
  }
  return true
}

function extractSingleFunctionCall(
  value: string
): { name: string; inner: string } | undefined {
  const openIdx = value.indexOf("(")
  if (openIdx <= 0 || !value.endsWith(")")) return undefined
  const name = value.slice(0, openIdx).toLowerCase()
  if (!/^[a-z][a-z0-9-]*$/.test(name)) return undefined
  let depth = 0
  for (let i = openIdx; i < value.length; i++) {
    const ch = value[i]
    if (ch === "(") {
      depth++
    } else if (ch === ")") {
      depth--
      if (depth < 0) return undefined
      if (depth === 0 && i !== value.length - 1) return undefined
    }
  }
  if (depth !== 0) return undefined
  return { name, inner: value.slice(openIdx + 1, -1).trim() }
}

function splitTopLevelCommas(value: string): string[] | undefined {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (ch === "(") {
      depth++
    } else if (ch === ")") {
      depth--
      if (depth < 0) return undefined
    } else if (ch === "," && depth === 0) {
      parts.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  if (depth !== 0) return undefined
  parts.push(value.slice(start).trim())
  return parts
}

function tokenizeColorArgs(inner: string): string[] | undefined {
  const tokens: string[] = []
  let depth = 0
  let start = -1
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (ch === "(") {
      if (start === -1) start = i
      depth++
    } else if (ch === ")") {
      depth--
      if (depth < 0) return undefined
    } else if (depth === 0 && (ch === "," || ch === "/")) {
      if (start !== -1) {
        tokens.push(inner.slice(start, i))
        start = -1
      }
      tokens.push(ch)
    } else if (depth === 0 && /\s/.test(ch)) {
      if (start !== -1) {
        tokens.push(inner.slice(start, i))
        start = -1
      }
    } else if (start === -1) {
      start = i
    }
  }
  if (depth !== 0) return undefined
  if (start !== -1) tokens.push(inner.slice(start))
  return tokens
}

function isValidMathExpr(
  inner: string,
  allowedKeywords: ReadonlySet<string> | undefined,
  depth: number
): boolean {
  if (!inner || depth > MAX_COLOR_EXPR_DEPTH) return false
  const closeOf = mapClosingParens(inner)
  if (!closeOf) return false

  let i = 0
  while (i < inner.length) {
    const ch = inner[i]
    if (
      ch === " " ||
      ch === "\t" ||
      ch === "\n" ||
      ch === "\r" ||
      ch === "+" ||
      ch === "*" ||
      ch === "/" ||
      ch === "," ||
      ch === "(" ||
      ch === ")"
    ) {
      i++
      continue
    }
    if (ch === "-") {
      const next = inner[i + 1]
      if (next !== undefined && /[a-z_-]/i.test(next)) {
        const start = i
        i++
        while (i < inner.length && /[a-z0-9_-]/i.test(inner[i])) i++
        if (inner[i] === "(") return false
        if (inner.slice(start, i).toLowerCase() !== "-infinity") return false
        continue
      }
      i++
      continue
    }
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      const start = i
      while (
        i < inner.length &&
        ((inner[i] >= "0" && inner[i] <= "9") || inner[i] === ".")
      ) {
        i++
      }
      if (inner[i] === "e" || inner[i] === "E") {
        let expEnd = i + 1
        if (inner[expEnd] === "+" || inner[expEnd] === "-") expEnd++
        const digitStart = expEnd
        while (
          expEnd < inner.length &&
          inner[expEnd] >= "0" &&
          inner[expEnd] <= "9"
        ) {
          expEnd++
        }
        if (expEnd > digitStart) i = expEnd
      }
      if (inner[i] === "%") {
        i++
      } else if (i < inner.length && /[a-z_-]/i.test(inner[i])) {
        while (i < inner.length && /[a-z0-9_-]/i.test(inner[i])) i++
      }
      if (!CSS_MATH_NUMERIC_RE.test(inner.slice(start, i))) return false
      continue
    }
    if (/[a-z_]/i.test(ch)) {
      const start = i
      while (i < inner.length && /[a-z0-9_-]/i.test(inner[i])) i++
      const identLower = inner.slice(start, i).toLowerCase()
      if (inner[i] === "(") {
        const closeIdx = closeOf.get(i)
        if (closeIdx === undefined) return false
        if (identLower === "var") {
          if (splitVarCall(inner.slice(start, closeIdx + 1)) === undefined) {
            return false
          }
          i = closeIdx + 1
          continue
        }
        if (!CSS_MATH_FUNCTIONS.has(identLower)) return false
        const subInner = inner.slice(i + 1, closeIdx).trim()
        if (!isValidMathExpr(subInner, allowedKeywords, depth + 1)) return false
        i = closeIdx + 1
        continue
      }
      if (
        !CSS_MATH_KEYWORDS.has(identLower) &&
        !allowedKeywords?.has(identLower)
      ) {
        return false
      }
      continue
    }
    return false
  }
  return true
}

function isColorChannelToken(
  token: string,
  options: {
    readonly allowAngle: boolean
    readonly allowedKeywords?: ReadonlySet<string>
    readonly depth: number
  }
): boolean {
  const lower = token.toLowerCase()
  if (lower === "none") return true
  if (options.allowedKeywords?.has(lower)) return true
  if (CSS_NUMBER_OR_PERCENT_RE.test(token)) return true
  if (options.allowAngle && CSS_ANGLE_RE.test(token)) return true
  if (splitVarCall(token) !== undefined) return true
  const call = extractSingleFunctionCall(token)
  if (!call || !call.inner || !CSS_MATH_FUNCTIONS.has(call.name)) return false
  return isValidMathExpr(call.inner, options.allowedKeywords, options.depth + 1)
}

function resolveColorSpaceChannels(
  token: string
): ReadonlySet<string> | undefined {
  const lower = token.toLowerCase()
  if (CSS_PREDEFINED_RGB_SPACES.has(lower)) return RGB_CHANNELS
  if (CSS_PREDEFINED_XYZ_SPACES.has(lower)) return XYZ_CHANNELS
  if (splitVarCall(token) !== undefined) return ALL_COLOR_SPACE_CHANNELS
  return undefined
}

function isColorMixPercent(token: string, depth: number): boolean {
  if (token.endsWith("%") && CSS_NUMBER_OR_PERCENT_RE.test(token)) return true
  if (splitVarCall(token) !== undefined) return true
  const call = extractSingleFunctionCall(token)
  if (!call || !call.inner || !CSS_MATH_FUNCTIONS.has(call.name)) return false
  return isValidMathExpr(call.inner, undefined, depth + 1)
}

function isColorMixStop(stop: string, depth: number): boolean {
  const parts = splitTopLevelWhitespace(stop)
  if (!parts || parts.length === 0 || parts.length > 2) return false
  if (parts.length === 1) return isCssColorComponent(parts[0], depth + 1)
  return (
    (isCssColorComponent(parts[0], depth + 1) &&
      isColorMixPercent(parts[1], depth + 1)) ||
    (isColorMixPercent(parts[0], depth + 1) &&
      isCssColorComponent(parts[1], depth + 1))
  )
}

function isColorMixExpression(inner: string, depth: number): boolean {
  const parts = splitTopLevelCommas(inner)
  if (!parts || parts.length === 0 || parts.some((part) => !part)) return false
  if (parts.length === 1) return splitVarCall(parts[0]) !== undefined
  if (parts.length > 3) return false
  const method = parts[0]
  const validMethod =
    CSS_COLOR_MIX_METHOD_RE.test(method) || splitVarCall(method) !== undefined
  if (!validMethod) return false
  if (parts.length === 2) return splitVarCall(parts[1]) !== undefined
  return (
    isColorMixStop(parts[1], depth + 1) && isColorMixStop(parts[2], depth + 1)
  )
}

function isFunctionalColorCall(
  name: string,
  inner: string,
  depth: number
): boolean {
  const tokens = tokenizeColorArgs(inner)
  if (!tokens || tokens.length === 0) return false
  const allowAngle = CSS_HUE_ANGLE_COLOR_FUNCTIONS.has(name)

  if (tokens.includes(",")) {
    if (!CSS_LEGACY_COMMA_COLOR_FUNCTIONS.has(name)) return false
    if (tokens.includes("/")) return false
    const args: string[] = []
    for (let i = 0; i < tokens.length; i++) {
      if (i % 2 === 1) {
        if (tokens[i] !== ",") return false
      } else {
        if (tokens[i] === ",") return false
        args.push(tokens[i])
      }
    }
    if (tokens.length % 2 === 0) return false
    const hasVar = args.some((arg) => splitVarCall(arg) !== undefined)
    if (
      hasVar
        ? args.length < 1 || args.length > 4
        : args.length < 3 || args.length > 4
    ) {
      return false
    }
    return args.every((arg) =>
      isColorChannelToken(arg, { allowAngle, depth: depth + 1 })
    )
  }

  let slashIdx = -1
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "/") {
      if (slashIdx !== -1) return false
      slashIdx = i
    }
  }
  const mainTokens = slashIdx === -1 ? tokens : tokens.slice(0, slashIdx)
  const alphaTokens = slashIdx === -1 ? [] : tokens.slice(slashIdx + 1)
  if (mainTokens.length === 0) return false
  if (slashIdx !== -1 && alphaTokens.length !== 1) return false

  let pos = 0
  let isRelative = false
  let channelKeywords: ReadonlySet<string> | undefined

  if (name === "color") {
    if (mainTokens[0]?.toLowerCase() === "from") {
      if (mainTokens.length < 3) return false
      if (!isCssColorComponent(mainTokens[1], depth + 1)) return false
      channelKeywords = resolveColorSpaceChannels(mainTokens[2])
      if (!channelKeywords) return false
      isRelative = true
      pos = 3
    } else if (
      mainTokens.length >= 3 &&
      mainTokens[1]?.toLowerCase() === "from"
    ) {
      channelKeywords = resolveColorSpaceChannels(mainTokens[0])
      if (!channelKeywords) return false
      if (!isCssColorComponent(mainTokens[2], depth + 1)) return false
      isRelative = true
      pos = 3
    } else if (
      mainTokens.length === 1 &&
      splitVarCall(mainTokens[0]) !== undefined
    ) {
      return (
        alphaTokens.length === 0 ||
        isColorChannelToken(alphaTokens[0], {
          allowAngle: false,
          depth: depth + 1,
        })
      )
    } else {
      channelKeywords = resolveColorSpaceChannels(mainTokens[0])
      if (!channelKeywords) return false
      pos = 1
    }
  } else if (mainTokens[0]?.toLowerCase() === "from") {
    if (mainTokens.length < 2) return false
    if (!isCssColorComponent(mainTokens[1], depth + 1)) return false
    isRelative = true
    channelKeywords = RELATIVE_CHANNELS_BY_FN[name]
    pos = 2
  }

  const channels = mainTokens.slice(pos)
  if (channels.length === 0) return false
  const hasVarChannel = channels.some((tok) => splitVarCall(tok) !== undefined)
  if (hasVarChannel ? channels.length > 3 : channels.length !== 3) return false

  const allowedKeywords = isRelative ? channelKeywords : undefined
  if (
    !channels.every((tok) =>
      isColorChannelToken(tok, {
        allowAngle,
        allowedKeywords,
        depth: depth + 1,
      })
    )
  ) {
    return false
  }
  if (
    alphaTokens.length === 1 &&
    !isColorChannelToken(alphaTokens[0], {
      allowAngle: false,
      allowedKeywords,
      depth: depth + 1,
    })
  ) {
    return false
  }
  return true
}

function isCssColorComponent(value: string, depth = 0): boolean {
  if (depth > MAX_COLOR_EXPR_DEPTH) return false
  const trimmed = value.trim()
  if (!trimmed) return false
  const lower = trimmed.toLowerCase()
  if (lower === "transparent" || lower === "currentcolor") return true
  if (parseCssColor(trimmed) !== undefined) return true
  if (depth === 0 && !hasValidVarCalls(trimmed)) return false
  if (splitVarCall(trimmed) !== undefined) return true
  const call = extractSingleFunctionCall(trimmed)
  if (!call || !call.inner) return false
  if (call.name === "color-mix") return isColorMixExpression(call.inner, depth)
  if (call.name === "light-dark") {
    const parts = splitTopLevelCommas(call.inner)
    if (!parts) return false
    if (parts.length === 1) return splitVarCall(parts[0]) !== undefined
    return (
      parts.length === 2 &&
      parts.every((part) => isCssColorComponent(part, depth + 1))
    )
  }
  return (
    CSS_COLOR_FUNCTIONS.has(call.name) &&
    isFunctionalColorCall(call.name, call.inner, depth)
  )
}

function isCssColorExpression(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  const lower = trimmed.toLowerCase()
  if (lower === "initial" || lower === "inherit") return true
  return isCssColorComponent(trimmed)
}

function splitTopLevelWhitespace(value: string): string[] | undefined {
  const parts: string[] = []
  let depth = 0
  let start = -1
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (ch === "(") {
      if (start === -1) start = i
      depth++
    } else if (ch === ")") {
      depth--
      if (depth < 0) return undefined
    } else if (/\s/.test(ch) && depth === 0) {
      if (start !== -1) {
        parts.push(value.slice(start, i))
        start = -1
      }
    } else if (start === -1) {
      start = i
    }
  }
  if (depth !== 0) return undefined
  if (start !== -1) parts.push(value.slice(start))
  return parts
}

function isBorderColorExpression(value: string): boolean {
  if (isCssColorExpression(value)) return true
  const parts = splitTopLevelWhitespace(value)
  return (
    parts !== undefined &&
    parts.length >= 2 &&
    parts.length <= 4 &&
    parts.every((part) => isCssColorComponent(part))
  )
}

export type ValidateTokenOptions = {
  readonly fromField?: boolean
  readonly browserCheck?: CssBrowserCheck
}

/**
 * Pure semantic CSS token value validation with optional browser capability
 * probing via `CssBrowserCheck`. Shared across Inspector edits, CSS imports,
 * Project files, and stored Draft recovery.
 */
export function validateTokenValue(
  key: string,
  raw: string,
  options?: ValidateTokenOptions
): string | undefined {
  const browserCheck = options?.browserCheck
  if (!isValidTokenKey(key) || !isSafeCssValue(raw, browserCheck)) {
    return undefined
  }
  let v = raw.trim()
  const isInitial = /^initial$/i.test(v)
  const fromField = options?.fromField ?? false
  const prop = propertyOf(key)

  if (/^tm-(?:finish|card|dialog)-frame$/.test(key)) {
    if (isInitial) return "initial"
    return /^(?:block|none)$/.test(v) ? v : undefined
  }
  if (key === "tm-frame-shape") {
    if (isInitial) return "initial"
    return /^(?:auto|square|rounded|cut)$/.test(v) ? v : undefined
  }
  if (key === "tm-frame-style") {
    if (isInitial) return "initial"
    return /^(?:solid|dashed|dotted|double)$/.test(v) ? v : undefined
  }
  if (key === "tm-scale" || key === "tm-control-scale") {
    const global = key === "tm-scale"
    if (global && fromField && !v.endsWith("%")) v += "%"
    if (!SCALE_VALUE_RE.test(v) || global !== v.endsWith("%")) return undefined
    const bounds = global ? SCALE_BOUNDS.page : SCALE_BOUNDS.control
    const percent = parseFloat(v) * (global ? 1 : 100)
    if (percent < bounds.min || percent > bounds.max) return undefined
    return v
  }
  if (isAxis(key)) {
    if (isInitial) return "initial"
    if (fromField && UNSIGNED_NUMBER_RE.test(v)) v += "px"
    return AXIS_LENGTH_RE.test(v) && Number.isFinite(parseFloat(v))
      ? v
      : undefined
  }
  if (/^tm-card-steps(-sm)?$/.test(key)) {
    return UNSIGNED_NUMBER_RE.test(v) ? v : undefined
  }
  if (isInitial) {
    // These are the last value in a var() chain. A CSS-wide reset
    // would invalidate the whole property instead of restoring the preset.
    if (
      /^(radius|spacing|tm-control-(height(-xs|-sm|-lg)?|radius)|tm-(field|action)-padding|tm-focus-(opacity|width)|tm-(switch-(width|height)|thumb)(-sm)?)$/.test(
        key
      )
    ) {
      return undefined
    }
    return "initial"
  }
  if (prop === "box-shadow" && /^none$/i.test(v)) return NO_SHADOW
  if (prop === "unitless-opacity") {
    if (UNSIGNED_PERCENT_RE.test(v)) {
      return parseFloat(v) <= 100 ? v : undefined
    }
    if (UNSIGNED_NUMBER_RE.test(v)) {
      const num = parseFloat(v)
      return num >= 0 && num <= 1 ? v : undefined
    }
    return undefined
  }
  if (fromField && SIGNED_NUMBER_RE.test(v)) {
    if (prop === "opacity" && !v.startsWith("-")) v += "%"
    else if (
      prop === "margin-left" ||
      prop === "letter-spacing" ||
      (!v.startsWith("-") &&
        (prop === "padding" ||
          prop === "padding-left" ||
          prop === "height" ||
          prop === "font-size"))
    ) {
      v += "px"
    }
  }
  if (prop === "opacity" && !UNSIGNED_PERCENT_RE.test(v)) return undefined
  if (prop === "opacity" && parseFloat(v) > 100) return undefined
  if (prop === "color" && !isCssColorExpression(v)) {
    return undefined
  }
  if (prop === "border-color" && !isBorderColorExpression(v)) {
    return undefined
  }
  if (prop && browserCheck && !browserCheck.supportsProperty(prop, v)) {
    return undefined
  }
  return v
}

export type ValidateThemeFailure =
  | {
      readonly ok: false
      readonly kind: "schema"
      readonly message: string
    }
  | {
      readonly ok: false
      readonly kind: "invalid-key"
      readonly mode: Mode
      readonly key: string
      readonly message: string
    }
  | {
      readonly ok: false
      readonly kind: "unsafe-value"
      readonly mode: Mode
      readonly key: string
      readonly value: string
      readonly message: string
    }

export type ValidateThemeResult =
  { readonly ok: true; readonly theme: Theme } | ValidateThemeFailure

/**
 * Validate a raw light/dark **Theme** object, checking strict schema shape,
 * raw own keys (catching own `__proto__` before Zod's `z.record` strips it),
 * `isValidTokenKey`, and `isSafeCssValue`.
 */
export function validateTheme(raw: unknown): ValidateThemeResult {
  if (!isPlainRecord(raw)) {
    return {
      ok: false,
      kind: "schema",
      message: "Invalid theme: expected an object with light and dark maps.",
    }
  }
  const parsed = themeSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      kind: "schema",
      message: parsed.error.message,
    }
  }
  // Inspect raw own keys because Zod's z.record silently strips own "__proto__"
  // keys rather than forwarding them into parsed.data.
  for (const mode of modes) {
    const rawVars = raw[mode]
    if (!isPlainRecord(rawVars)) {
      return {
        ok: false,
        kind: "schema",
        message: `Invalid theme: expected "${mode}" to be a token map.`,
      }
    }
    const protoEntry = getOwnProtoEntry(rawVars)
    if (protoEntry.present && typeof protoEntry.value !== "string") {
      return {
        ok: false,
        kind: "schema",
        message: `Invalid theme: token "--__proto__" (${mode}) must be a string.`,
      }
    }
    for (const key of Object.keys(rawVars)) {
      if (!isValidTokenKey(key)) {
        return {
          ok: false,
          kind: "invalid-key",
          mode,
          key,
          message: `Invalid token key "--${key}" (${mode})`,
        }
      }
    }
  }
  for (const mode of modes) {
    for (const [key, value] of Object.entries(parsed.data[mode])) {
      if (!isSafeCssValue(value)) {
        return {
          ok: false,
          kind: "unsafe-value",
          mode,
          key,
          value,
          message: `Unsafe CSS value for "--${key}" (${mode}): ${JSON.stringify(value)}`,
        }
      }
    }
  }
  return { ok: true, theme: parsed.data }
}
