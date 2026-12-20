import {
  converter,
  formatHex,
  formatHex8,
  formatHsl,
  formatRgb,
  type Rgb,
} from "culori"
import {
  colorKeys,
  consumerTheme,
  isOutOfSrgbGamut,
  isValidTokenKey,
  mapToSrgb,
  parseCssColor,
  serializeThemeCss,
  tryFormatOklch,
  type Theme,
  type Tokens,
} from "@themattic/theme"

export const EXPORT_COLOR_FORMATS = ["oklch", "hex", "hsl", "rgb"] as const
export type ExportColorFormat = (typeof EXPORT_COLOR_FORMATS)[number]

export const EXPORT_COLOR_FORMAT_LABELS: Record<ExportColorFormat, string> = {
  oklch: "OKLCH",
  hex: "HEX",
  hsl: "HSL",
  rgb: "RGB",
}

export const EXPORT_COLOR_FORMAT_ITEMS: string[] = EXPORT_COLOR_FORMATS.map(
  (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt]
)

export function parseExportColorFormatLabel(
  label: string
): ExportColorFormat | undefined {
  return EXPORT_COLOR_FORMATS.find(
    (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt] === label
  )
}

const toRgb = converter("rgb")

const untouchedKeywords = new Set([
  "transparent",
  "initial",
  "inherit",
  "unset",
  "revert",
  "currentcolor",
  "none",
  "auto",
])

const nonColorValuePattern =
  /(?:var|color-mix|light-dark|calc|min|max|clamp|url|blur|saturate|linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|repeating-conic-gradient)\s*\(/i

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))

function clampSrgb(rgb: Rgb, alpha: number): Rgb {
  return {
    mode: "rgb",
    r: clamp(rgb.r),
    g: clamp(rgb.g),
    b: clamp(rgb.b),
    ...(alpha < 1 - 1e-6 ? { alpha } : {}),
  }
}

export function formatColorValue(
  raw: string,
  format: ExportColorFormat
): { value: string; gamutMapped: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { value: raw, gamutMapped: false }
  if (
    untouchedKeywords.has(trimmed.toLowerCase()) ||
    nonColorValuePattern.test(trimmed)
  ) {
    return { value: raw, gamutMapped: false }
  }

  const parsed = parseCssColor(trimmed)
  if (!parsed) return { value: raw, gamutMapped: false }

  const alpha = clamp(parsed.alpha ?? 1)

  if (format === "oklch") {
    const formatted = tryFormatOklch(parsed)
    if (!formatted) return { value: raw, gamutMapped: false }
    return { value: formatted, gamutMapped: false }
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
  const safeRgb = clampSrgb(mappedRgb, alpha)

  switch (format) {
    case "hex":
      return {
        value: alpha < 1 - 1e-6 ? formatHex8(safeRgb) : formatHex(safeRgb),
        gamutMapped: outOfGamut,
      }
    case "hsl":
      return {
        value: formatHsl(safeRgb),
        gamutMapped: outOfGamut,
      }
    case "rgb":
      return {
        value: formatRgb(safeRgb),
        gamutMapped: outOfGamut,
      }
    default: {
      const _exhaustive: never = format
      return _exhaustive
    }
  }
}

const knownColorTokenKeys = new Set<string>([
  ...colorKeys,
  "sidebar-border",
  "sidebar-ring",
])

const explicitColorTokenPattern =
  /^(?:tm-zone-|tm-(?:outline-(?:base|edge|focus)|field-focus-edge)$)|-(?:hover|border|fill|foreground|primary|color|expanded)$/

const nonColorTokenPattern =
  /^(?:font-[a-z0-9-]+|radius(?:-(?:xs|sm|md|lg|xl|2xl|3xl|4xl))?|spacing|tracking-(?:tighter|tight|normal|wide|wider|widest)|text-[a-z0-9-]+|shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|opacity|blur|spread|x|y|offset-x|offset-y))?|tm-(?:duration|scale|control-scale|control-easing|button-press|button-clip|link-decoration|frame-(?:shape|style)|(?:finish|card|dialog)-frame|(?:card|dialog)-rule|outline-(?:tint|active)|layer-content|(?:spacing|padding|gap)-[xy]|page-period|card-bottom-factor|button-group-bottom|thumb(?:-sm)?|thumb-clip|slider-track-thickness))$|-(?:font|size|leading|tracking|weight|case|height|width|radius|padding(?:-y|-end)?|gap|space|inset|offset|blur|opacity|filter|image|shadow|steps|cut|seam|svg|ring|edge)(?:-(?:xs|sm|lg))?$/

function canHoldColorValue(key: string): boolean {
  return (
    knownColorTokenKeys.has(key) ||
    explicitColorTokenPattern.test(key) ||
    !nonColorTokenPattern.test(key)
  )
}

function formatModeTokens(
  tokens: Tokens,
  format: ExportColorFormat
): { tokens: Tokens; gamutMappedCount: number } {
  const out: Tokens = {}
  let gamutMappedCount = 0
  for (const [k, v] of Object.entries(tokens)) {
    if (!isValidTokenKey(k)) continue
    if (!canHoldColorValue(k)) {
      out[k] = v
      continue
    }
    const formatted = formatColorValue(v, format)
    out[k] = formatted.value
    if (formatted.gamutMapped) gamutMappedCount++
  }
  return { tokens: out, gamutMappedCount }
}

/**
 * Convert all standalone parseable CSS color tokens across a Theme in one pass,
 * applying perceptual `toGamut("rgb")` mapping for sRGB formats while leaving
 * `var(...)`, `transparent`, `initial`, `color-mix(...)`, shadows, and gradients
 * untouched, and stripping any internal `--_tm-*` or `--studio-*` keys.
 */
export function formatThemeColors(
  theme: Theme,
  format: ExportColorFormat
): { theme: Theme; gamutMappedCount: number } {
  const light = formatModeTokens(theme.light, format)
  const dark = formatModeTokens(theme.dark, format)
  return {
    theme: { light: light.tokens, dark: dark.tokens },
    gamutMappedCount: light.gamutMappedCount + dark.gamutMappedCount,
  }
}

/**
 * **Studio**'s `theme.css` export in one color format: the consumer theme
 * sheet and the count of the colors in it that were gamut-mapped to sRGB.
 * Tokens the sheet omits are dropped before the count.
 */
export function formatConsumerThemeCss(
  theme: Theme,
  format: ExportColorFormat
): { sheet: string; gamutMappedCount: number } {
  const formatted = formatThemeColors(consumerTheme(theme), format)
  return {
    sheet: serializeThemeCss(formatted.theme),
    gamutMappedCount: formatted.gamutMappedCount,
  }
}
