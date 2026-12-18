import {
  converter,
  formatHex,
  formatHex8,
  formatHsl,
  formatRgb,
  parse,
  toGamut,
  type Rgb,
} from "culori"
import { isValidTokenKey, type Theme, type Tokens } from "@themattic/theme"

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
const toOklch = converter("oklch")
const mapToSrgb = toGamut("rgb", "oklch")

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

// culori.parse accepts bare hex strings without a leading `#` (e.g. "500", "510",
// "1000"), which are valid CSS font weights / numbers and never valid CSS colors.
const bareHexPattern = /^[0-9a-f]{3,8}$/i

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))

function isOutOfSrgbGamut(rgb: Rgb): boolean {
  return (
    rgb.r < -1e-5 ||
    rgb.r > 1 + 1e-5 ||
    rgb.g < -1e-5 ||
    rgb.g > 1 + 1e-5 ||
    rgb.b < -1e-5 ||
    rgb.b > 1 + 1e-5
  )
}

function clampSrgb(rgb: Rgb, alpha: number): Rgb {
  return {
    mode: "rgb",
    r: clamp(rgb.r),
    g: clamp(rgb.g),
    b: clamp(rgb.b),
    ...(alpha < 1 - 1e-6 ? { alpha } : {}),
  }
}

function formatOklchString(
  l: number,
  c: number,
  h: number | undefined,
  alpha: number
): string {
  const lOut = +clamp(l).toFixed(4)
  const cOut = +Math.max(0, c).toFixed(4)
  const hOut = cOut < 1e-5 ? 0 : +((((h ?? 0) % 360) + 360) % 360).toFixed(2)
  return alpha < 1 - 1e-6
    ? `oklch(${lOut} ${cOut} ${hOut} / ${+clamp(alpha).toFixed(4)})`
    : `oklch(${lOut} ${cOut} ${hOut})`
}

export function formatColorValue(
  raw: string,
  format: ExportColorFormat
): { value: string; gamutMapped: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { value: raw, gamutMapped: false }
  if (
    untouchedKeywords.has(trimmed.toLowerCase()) ||
    nonColorValuePattern.test(trimmed) ||
    bareHexPattern.test(trimmed)
  ) {
    return { value: raw, gamutMapped: false }
  }

  const parsed = parse(trimmed)
  if (!parsed) return { value: raw, gamutMapped: false }

  const alpha = clamp(parsed.alpha ?? 1)

  if (format === "oklch") {
    const ok = toOklch(parsed)
    if (!ok || !Number.isFinite(ok.l) || !Number.isFinite(ok.c)) {
      return { value: raw, gamutMapped: false }
    }
    return {
      value: formatOklchString(ok.l, ok.c, ok.h, alpha),
      gamutMapped: false,
    }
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

function formatModeTokens(
  tokens: Tokens,
  format: ExportColorFormat
): { tokens: Tokens; gamutMappedCount: number } {
  const out: Tokens = {}
  let gamutMappedCount = 0
  for (const [k, v] of Object.entries(tokens)) {
    if (!isValidTokenKey(k)) continue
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
