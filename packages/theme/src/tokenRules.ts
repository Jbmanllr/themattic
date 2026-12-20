import { z } from "zod"
import { roles, roleToKebab, zones } from "./chroma.ts"
import { parseCssColor } from "./color.ts"
import { colorKeys } from "./model.ts"
import { glassScope, paintTargets } from "./paintTargets.ts"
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

const colorKeySet: ReadonlySet<string> = new Set<string>(colorKeys)

export const STANDARD_NON_TM_KEYS: ReadonlySet<string> = new Set<string>([
  ...colorKeys,
  "font-sans",
  "font-serif",
  "font-mono",
  "radius",
  "radius-xs",
  "radius-sm",
  "radius-md",
  "radius-lg",
  "radius-xl",
  "radius-2xl",
  "radius-3xl",
  "radius-4xl",
  "spacing",
  "tracking-tighter",
  "tracking-tight",
  "tracking-normal",
  "tracking-wide",
  "tracking-wider",
  "tracking-widest",
  "text-xs",
  "text-xs--line-height",
  "text-sm",
  "text-sm--line-height",
  "text-base",
  "text-base--line-height",
  "text-lg",
  "text-lg--line-height",
  "text-xl",
  "text-xl--line-height",
  "text-2xl",
  "text-2xl--line-height",
  "text-3xl",
  "text-3xl--line-height",
  "text-4xl",
  "text-4xl--line-height",
  "shadow",
  "shadow-2xs",
  "shadow-xs",
  "shadow-sm",
  "shadow-md",
  "shadow-lg",
  "shadow-xl",
  "shadow-2xl",
  "shadow-color",
  "shadow-opacity",
  "shadow-blur",
  "shadow-spread",
  "shadow-x",
  "shadow-y",
  "shadow-offset-x",
  "shadow-offset-y",
])

const EXTRA_ZONE_ROLES = ["outline-edge"] as const
const DIRECT_ZONE_TOKENS = [
  "tm-zone-accent-foreground",
  "tm-zone-sidebar-accent-foreground",
] as const

const zoneNames = [...zones, "custom"] as const
const zoneRoleNames = [...roles.map(roleToKebab), ...EXTRA_ZONE_ROLES]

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

const GLASS_SUFFIXES = ["filter", "blur", "opacity"] as const

const paintTokenKeys: ReadonlySet<string> = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass
      ? [t.key, ...GLASS_SUFFIXES.map((part) => glass.prefix + part)]
      : [t.key]
  })
)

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
  return /^tm-(spacing|padding|gap)-[xy]$/.test(key)
}

export function isColorToken(key: string): boolean {
  return (
    colorKeySet.has(key) ||
    /^tm-zone-|-(?:hover|border|fill|foreground|primary|color|expanded)$|^tm-(?:outline-(?:base|edge|focus)|field-focus-edge)$/.test(
      key
    )
  )
}

export function needsMode(key: string): boolean {
  return (
    isColorToken(key) ||
    paintTokenKeys.has(key) ||
    /^tm-(?:frame-|finish-|(?:card|dialog)-(?:frame|rule)$|title-rule-|action-height$|page-period$)/.test(
      key
    ) ||
    /^(?:shadow(?:-2xs|-xs|-sm|-md|-lg|-xl|-2xl|-color|-opacity|-blur|-spread|-x|-y|-offset-x|-offset-y)?)$|-shadow$|^tm-(surface|control)-(opacity|filter|blur)$/.test(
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
  if (/^shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?$|^tm-.*-shadow$/.test(key)) {
    return "box-shadow"
  }
  if (key === "shadow-opacity") return "unitless-opacity"
  if (key === "shadow-blur") return "padding-left"
  if (/^shadow-(?:x|y|spread|offset-x|offset-y)$/.test(key)) {
    return "margin-left"
  }
  if (key === "tm-field-invalid-border" || key === "tm-field-focus-edge") {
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
  if (
    /^tracking-(?:tighter|tight|normal|wide|wider|widest)$|-tracking$/.test(key)
  ) {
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
    /^(?:radius(?:-(?:xs|sm|md|lg|xl|2xl|3xl|4xl))?|spacing)$|-(?:height|radius|padding(?:-end|-y)?|space|gap|width|thumb|inset|edge|svg|ring)(?:-(?:xs|sm|lg))?$/.test(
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

function isCssColorExpression(value: string): boolean {
  const lower = value.toLowerCase()
  if (
    lower === "transparent" ||
    lower === "currentcolor" ||
    lower === "initial" ||
    lower === "inherit"
  ) {
    return true
  }
  if (/(?:var|color-mix|light-dark)\s*\(/i.test(value)) return true
  return parseCssColor(value) !== undefined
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
  const fromField = options?.fromField ?? false
  const prop = propertyOf(key)

  if (
    /^tm-(?:finish|card|dialog)-frame$/.test(key) &&
    !/^(?:block|none|initial)$/.test(v)
  ) {
    return undefined
  }
  if (
    key === "tm-frame-shape" &&
    !/^(auto|square|rounded|cut|initial)$/.test(v)
  ) {
    return undefined
  }
  if (
    key === "tm-frame-style" &&
    !/^(solid|dashed|dotted|double|initial)$/.test(v)
  ) {
    return undefined
  }
  if (key === "tm-scale" || key === "tm-control-scale") {
    const global = key === "tm-scale"
    if (global && fromField && !v.endsWith("%")) v += "%"
    if (!/^\d*\.?\d+%?$/.test(v) || global !== v.endsWith("%")) return undefined
    const bounds = global ? SCALE_BOUNDS.page : SCALE_BOUNDS.control
    const percent = parseFloat(v) * (global ? 1 : 100)
    if (percent < bounds.min || percent > bounds.max) return undefined
    return v
  }
  if (isAxis(key)) {
    if (v === "initial") return v
    if (fromField && /^\d*\.?\d+$/.test(v)) v += "px"
    return /^\d*\.?\d+(px|rem)$/.test(v) && Number.isFinite(parseFloat(v))
      ? v
      : undefined
  }
  if (/^tm-card-steps(-sm)?$/.test(key)) {
    return /^\d*\.?\d+$/.test(v) ? v : undefined
  }
  if (/^initial$/i.test(v)) {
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
    if (/^(?:\d*\.)?\d+%$/.test(v)) {
      return parseFloat(v) <= 100 ? v : undefined
    }
    if (/^(?:\d*\.)?\d+$/.test(v)) {
      const num = parseFloat(v)
      return num >= 0 && num <= 1 ? v : undefined
    }
    return undefined
  }
  if (fromField && /^-?\d*\.?\d+$/.test(v)) {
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
  if (prop === "opacity" && !/^(?:\d*\.)?\d+%$/.test(v)) return undefined
  if (prop === "opacity" && parseFloat(v) > 100) return undefined
  if (
    (prop === "color" || prop === "border-color") &&
    !isCssColorExpression(v)
  ) {
    return undefined
  }
  if (prop && browserCheck && !browserCheck.supportsProperty(prop, v)) {
    return undefined
  }
  return v
}

export function isPlainRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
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
    for (const key of Object.keys(rawVars)) {
      if (key === "__proto__") {
        const desc = Object.getOwnPropertyDescriptor(rawVars, "__proto__")
        if (typeof desc?.value !== "string") {
          return {
            ok: false,
            kind: "schema",
            message: `Invalid theme: token "--__proto__" (${mode}) must be a string.`,
          }
        }
      }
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
