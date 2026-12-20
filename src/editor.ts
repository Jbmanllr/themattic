import {
  NO_SHADOW,
  colorKeys,
  dots,
  glassScope,
  isSafeCssValue,
  isValidTokenKey,
  paintTargets,
  parseCssColor,
  type DraftSource,
  type Mode,
  type Plan,
  type Theme,
  type Tokens,
} from "@themattic/theme"

export const IMPORTED_THEME_LABEL = "Imported"

/** Display name of what a **Draft** starts from: its **Preset**, or the imported **Theme**. */
export function draftThemeLabel(source: DraftSource): string {
  return source.kind === "preset" ? source.name : IMPORTED_THEME_LABEL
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
 * Structural equality for two **Surface** color plans, independent of plain
 * object key order and ignoring derived `curve` metadata.
 */
export function samePlan(a: Plan, b: Plan): boolean {
  const { curve: _a, ...restA } = a
  const { curve: _b, ...restB } = b
  return sameValue(restA, restB)
}

export const empty = (): Theme => ({ light: {}, dark: {} })
export const suffix = (s: string) => (s === "default" ? "" : "-" + s)

export const SPACING_GROUPS = ["spacing", "padding", "gap"] as const
export type SpacingGroup = (typeof SPACING_GROUPS)[number]
export type SpacingAxis = "x" | "y"

export function spacingAxisKey(group: SpacingGroup, axis: SpacingAxis): string {
  return `tm-${group}-${axis}`
}

export const SPACING_AXIS_KEYS: readonly string[] = SPACING_GROUPS.flatMap(
  (group) => [spacingAxisKey(group, "x"), spacingAxisKey(group, "y")]
)

export const SCALE_BOUNDS = {
  page: { min: 80, max: 125 },
  control: { min: 50, max: 150 },
} as const

const GLASS_SUFFIXES = ["filter", "blur", "opacity"] as const

export function glassTokenKeys(prefix: string): readonly string[] {
  return GLASS_SUFFIXES.map((part) => prefix + part)
}

const KNOWN_COLOR_TOKEN_KEYS: ReadonlySet<string> = new Set<string>([
  ...colorKeys,
  "sidebar-border",
  "sidebar-ring",
])

export const STANDARD_NON_TM_KEYS: ReadonlySet<string> = new Set<string>([
  ...KNOWN_COLOR_TOKEN_KEYS,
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    (typeof value === "object" || typeof value === "function") && value !== null
  )
}

function probeCssDeclaration(value: string): boolean {
  const doc: unknown = Reflect.get(globalThis, "document")
  if (!isRecord(doc) || typeof doc.createElement !== "function") return true
  const el: unknown = Reflect.apply(doc.createElement, doc, ["span"])
  if (!isRecord(el) || !isRecord(el.style)) return true
  const style = el.style
  if (typeof style.getPropertyValue !== "function") return true
  style.cssText = "--probe:" + value + ";--end:1"
  return (
    Reflect.apply(style.getPropertyValue, style, ["--end"]) === "1" &&
    Boolean(Reflect.apply(style.getPropertyValue, style, ["--probe"]))
  )
}

export function cssSupportsProperty(prop: string, value: string): boolean {
  const cssObj: unknown = Reflect.get(globalThis, "CSS")
  if (!isRecord(cssObj) || typeof cssObj.supports !== "function") return true
  return Boolean(Reflect.apply(cssObj.supports, cssObj, [prop, value]))
}

export function safe(value: string) {
  if (!isSafeCssValue(value)) return false
  if (!/['"()[\]]/.test(value)) return true
  return probeCssDeclaration(value)
}

export function isAxis(k: string) {
  return /^tm-(spacing|padding|gap)-[xy]$/.test(k)
}

const paints = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass ? [t.key, ...glassTokenKeys(glass.prefix)] : [t.key]
  })
)

function isGlassTint(k: string) {
  return (
    k.endsWith("-opacity") &&
    (paints.has(k) || /^tm-(control|surface|finish)-opacity$/.test(k))
  )
}

export function hasActiveGlass(
  tokens: Tokens,
  prefixes: readonly string[]
): boolean {
  return prefixes.some((prefix) => {
    const filter = tokens[prefix + "filter"]
    const opacity = tokens[prefix + "opacity"]
    return (
      (Boolean(filter) && filter !== "none" && filter !== "initial") ||
      (Boolean(opacity) && parseFloat(opacity) < 100)
    )
  })
}

export function hasActiveMaterial(tokens: Tokens): boolean {
  return Object.entries(tokens).some(
    ([k, v]) =>
      (k.endsWith("-image") && v !== "none") ||
      (isGlassTint(k) && parseFloat(v) < 100)
  )
}

export function needsMode(k: string) {
  return (
    isColorToken(k) ||
    paints.has(k) ||
    /^tm-(?:frame-|finish-|(?:card|dialog)-(?:frame|rule)$|title-rule-|action-height$|page-period$)/.test(
      k
    ) ||
    /^(?:shadow(?:-2xs|-xs|-sm|-md|-lg|-xl|-2xl|-color|-opacity|-blur|-spread|-x|-y|-offset-x|-offset-y)?)$|-shadow$|^tm-(surface|control)-(opacity|filter|blur)$/.test(
      k
    )
  )
}

export function activeEditedKeys(
  edits: Theme,
  mode: Mode,
  darkOwned?: Readonly<Tokens>
): Set<string> {
  if (mode === "light") return new Set(Object.keys(edits.light))
  return new Set([
    ...Object.keys(edits.light).filter(
      (k) => !needsMode(k) && !(darkOwned && Object.hasOwn(darkOwned, k))
    ),
    ...Object.keys(edits.dark),
  ])
}

export function isColorToken(k: string) {
  return (
    KNOWN_COLOR_TOKEN_KEYS.has(k) ||
    /^tm-zone-|-(?:hover|border|fill|foreground|primary|color|expanded)$|^tm-(?:outline-(?:base|edge|focus)|field-focus-edge)$/.test(
      k
    )
  )
}

function property(k: string) {
  if (k.endsWith("-image")) return "background-image"
  if (k.endsWith("-filter")) return "backdrop-filter"
  if (k === "tm-card-rule" || k === "tm-dialog-rule") return "border-width"
  if (
    /^tm-([a-z-]+-blur|finish-cut|segment-cut|segment-seam|page-period)$/.test(
      k
    )
  )
    return "padding-left"
  if (/^shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?$|^tm-.*-shadow$/.test(k))
    return "box-shadow"
  if (k === "shadow-opacity") return "unitless-opacity"
  if (k === "shadow-blur") return "padding-left"
  if (/^shadow-(?:x|y|spread|offset-x|offset-y)$/.test(k)) return "margin-left"
  if (k === "tm-field-invalid-border" || k === "tm-field-focus-edge")
    return "border-color"
  if (isColorToken(k)) return "color"
  if (/-opacity$|^tm-outline-(tint|active)$/.test(k)) return "opacity"
  if (/^tm-(dialog|popover|menu|tabs|tabs-vertical)-padding$/.test(k))
    return "padding"
  if (k.endsWith("-focus-offset")) return "outline-offset"
  if (k === "tm-button-press") return "translate"
  if (k === "tm-badge-height") return "height"
  if (k === "tm-link-decoration") return "text-decoration-line"
  if (k === "tm-button-clip") return "background-clip"
  if (/^font-[a-z0-9-]+$|^tm-(heading|action)-font$/.test(k))
    return "font-family"
  if (k === "tm-duration") return "transition-duration"
  if (k === "tm-control-easing") return "transition-timing-function"
  if (/-weight$/.test(k)) return "font-weight"
  if (
    /^tracking-(?:tighter|tight|normal|wide|wider|widest)$|-tracking$/.test(k)
  )
    return "letter-spacing"
  if (/-case$/.test(k)) return "text-transform"
  if (/--line-height$|-leading(?:-(?:xs|sm|lg))?$/.test(k)) return "line-height"
  if (/^text-[a-z0-9-]+$|-size(?:-(?:xs|sm|lg))?$/.test(k)) return "font-size"
  if (
    /^(?:radius(?:-(?:xs|sm|md|lg|xl|2xl|3xl|4xl))?|spacing)$|-(?:height|radius|padding(?:-end|-y)?|space|gap|width|thumb|inset|edge|svg|ring)(?:-(?:xs|sm|lg))?$/.test(
      k
    )
  )
    return "padding-left"
}

const structuralNonColorPattern =
  /^tm-(?:scale|control-scale|(?:finish|card|dialog)-frame|frame-(?:shape|style)|card-steps(?:-sm)?|layer-content|card-bottom-factor|button-group-bottom|thumb(?:-sm)?|thumb-clip|slider-track-thickness)$/

export function canHoldColorValue(key: string): boolean {
  if (isColorToken(key)) return true
  if (isAxis(key) || structuralNonColorPattern.test(key)) return false
  const prop = property(key)
  return prop === undefined || prop === "color" || prop === "border-color"
}

export function normalizeTokenChanges(
  changes: Record<string, string>,
  currentActual: Readonly<Tokens>
): Record<string, string> {
  if (
    !Object.hasOwn(changes, "tm-page-image") ||
    Object.hasOwn(changes, "tm-page-period")
  ) {
    return changes
  }
  const pageImage = changes["tm-page-image"]
  if (pageImage === "" || pageImage === "none") {
    return { ...changes, "tm-page-period": "" }
  }
  if (pageImage === dots && !currentActual["tm-page-period"]) {
    return { ...changes, "tm-page-period": "4px" }
  }
  return changes
}

function isCssColorExpression(v: string): boolean {
  const lower = v.toLowerCase()
  if (
    lower === "transparent" ||
    lower === "currentcolor" ||
    lower === "initial" ||
    lower === "inherit"
  ) {
    return true
  }
  if (/(?:var|color-mix|light-dark)\s*\(/i.test(v)) return true
  return parseCssColor(v) !== undefined
}

// Validation is shared by the inspector, CSS import and persisted drafts.
export function tokenValue(k: string, raw: string, fromField = false) {
  if (!isValidTokenKey(k) || !safe(raw)) return
  const prop = property(k)
  let v = raw.trim()
  if (
    /^tm-(?:finish|card|dialog)-frame$/.test(k) &&
    !/^(?:block|none|initial)$/.test(v)
  )
    return
  if (k === "tm-frame-shape" && !/^(auto|square|rounded|cut|initial)$/.test(v))
    return
  if (
    k === "tm-frame-style" &&
    !/^(solid|dashed|dotted|double|initial)$/.test(v)
  )
    return
  if (k === "tm-scale" || k === "tm-control-scale") {
    const global = k === "tm-scale"
    if (global && fromField && !v.endsWith("%")) v += "%"
    if (!/^\d*\.?\d+%?$/.test(v) || global !== v.endsWith("%")) return
    const bounds = global ? SCALE_BOUNDS.page : SCALE_BOUNDS.control
    const percent = parseFloat(v) * (global ? 1 : 100)
    if (percent < bounds.min || percent > bounds.max) return
    return v
  }
  if (isAxis(k)) {
    if (v === "initial") return v
    if (fromField && /^\d*\.?\d+$/.test(v)) v += "px"
    return /^\d*\.?\d+(px|rem)$/.test(v) && Number.isFinite(parseFloat(v))
      ? v
      : undefined
  }
  if (/^tm-card-steps(-sm)?$/.test(k))
    return /^\d*\.?\d+$/.test(v) ? v : undefined
  if (/^initial$/i.test(v)) {
    // These are the last value in a var() chain. A CSS-wide reset
    // would invalidate the whole property instead of restoring the preset.
    if (
      /^(radius|spacing|tm-control-(height(-xs|-sm|-lg)?|radius)|tm-(field|action)-padding|tm-focus-(opacity|width)|tm-(switch-(width|height)|thumb)(-sm)?)$/.test(
        k
      )
    )
      return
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
    return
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
    )
      v += "px"
  }
  if (prop === "opacity" && !/^(?:\d*\.)?\d+%$/.test(v)) return
  if (prop === "opacity" && parseFloat(v) > 100) return
  if ((prop === "color" || prop === "border-color") && !isCssColorExpression(v))
    return
  if (prop && !cssSupportsProperty(prop, v)) return
  return v
}
