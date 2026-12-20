import {
  EXPORT_COLOR_FORMATS,
  consumerTheme,
  formatExportColor,
  isValidTokenKey,
  serializeThemeCss,
  type ExportColorFormat,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { canHoldColorValue } from "./editor.ts"

export type { ExportColorFormat }

export const EXPORT_COLOR_FORMAT_LABELS = {
  oklch: "OKLCH",
  hex: "HEX",
  hsl: "HSL",
  rgb: "RGB",
} as const satisfies Record<ExportColorFormat, string>

export type ExportColorFormatLabel =
  (typeof EXPORT_COLOR_FORMAT_LABELS)[ExportColorFormat]

export const EXPORT_COLOR_FORMAT_ITEMS: readonly ExportColorFormatLabel[] =
  EXPORT_COLOR_FORMATS.map((fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt])

export function parseExportColorFormatLabel(
  label: string
): ExportColorFormat | undefined {
  return EXPORT_COLOR_FORMATS.find(
    (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt] === label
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
    const formatted = formatExportColor(v, format)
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
