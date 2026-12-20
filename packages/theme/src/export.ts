import { formatHex, formatHex8, formatHsl, formatRgb, type Rgb } from "culori"
import {
  formatOklch,
  formatPaintedHex,
  OPAQUE_ALPHA,
  parseCssColor,
  toExportedSrgb,
} from "./color.ts"
import { serializeThemeCss, type SurfacePlans } from "./colorTheme.ts"
import { evaluateSurfaceRgb } from "./contrast/evaluate.ts"
import type { Draft } from "./draft.ts"
import {
  PROJECT_FORMAT,
  PROJECT_SCHEMA_VERSION,
  type ProjectFile,
} from "./project.ts"
import { matrix, type SurfacePlan } from "./surfacePlan.ts"
import {
  roles,
  zoneOverrides,
  zoneRoles,
  zones,
  type Role,
  type Surface,
} from "./surfaceSpec.ts"
import {
  canHoldColorValue,
  isSafeCssValue,
  isValidTokenKey,
} from "./tokenRules.ts"
import { modes, type Mode, type Theme, type Tokens } from "./types.ts"

export const EXPORT_COLOR_FORMATS = ["oklch", "hex", "hsl", "rgb"] as const
export type ExportColorFormat = (typeof EXPORT_COLOR_FORMATS)[number]

export type ExportedCssFile<TFile extends string = string> = {
  readonly file: TFile
  readonly content: string
  readonly gamutMappedCount: number
}

export type ExportedDtcgFile = {
  readonly mode: Mode
  readonly file: "Light.tokens.json" | "Dark.tokens.json"
  readonly content: string
  readonly tokenCount: number
  readonly gamutMappedCount: number
  readonly belowTarget: number
  readonly unknownCount: number
}

export function formatExportColor(
  raw: string,
  format: ExportColorFormat
): {
  readonly value: string
  readonly gamutMapped: boolean
} {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.toLowerCase() === "transparent") {
    return { value: raw, gamutMapped: false }
  }

  const parsed = parseCssColor(trimmed)
  if (!parsed) return { value: raw, gamutMapped: false }

  if (format === "oklch") {
    const formatted = formatOklch(parsed)
    return formatted
      ? { value: formatted, gamutMapped: false }
      : { value: raw, gamutMapped: false }
  }

  const exported = toExportedSrgb(parsed)
  if (!exported) return { value: raw, gamutMapped: false }

  const { rgb, gamutMapped } = exported
  const alpha = rgb.alpha ?? 1
  const safeRgb: Rgb =
    alpha < OPAQUE_ALPHA ? rgb : { mode: "rgb", r: rgb.r, g: rgb.g, b: rgb.b }

  switch (format) {
    case "hex":
      return {
        value: alpha < OPAQUE_ALPHA ? formatHex8(safeRgb) : formatHex(safeRgb),
        gamutMapped,
      }
    case "hsl":
      return { value: formatHsl(safeRgb), gamutMapped }
    case "rgb":
      return { value: formatRgb(safeRgb), gamutMapped }
    default: {
      const _exhaustive: never = format
      return _exhaustive
    }
  }
}

/**
 * `--tm-*` tokens that only **Studio**'s own stylesheets read (the chart,
 * figure, and region motifs of its overview pages). A **Theme** and its
 * **Project** keep them; the theme sheet a consumer application imports
 * omits them.
 */
export const studioOnlyTokens: readonly string[] = [
  "tm-axis-border",
  "tm-axis-width",
  "tm-chart-alt-fill",
  "tm-chart-alt-opacity",
  "tm-chart-image",
  "tm-chart-radius",
  "tm-figure-color",
  "tm-figure-size",
  "tm-region-gap",
]

const studioOnlyTokenSet: ReadonlySet<string> = new Set(studioOnlyTokens)

/** A **Theme** without its `studioOnlyTokens`: what a consumer theme sheet holds. */
export function consumerTheme(theme: Theme): Theme {
  const consumed = (tokens: Tokens): Tokens =>
    Object.fromEntries(
      Object.entries(tokens).filter(([key]) => !studioOnlyTokenSet.has(key))
    )
  return { light: consumed(theme.light), dark: consumed(theme.dark) }
}

/**
 * The raw theme sheet a consumer application imports: **Core**'s packaged
 * **Preset** sheets (authored notation, zero color conversion). Omits
 * `studioOnlyTokens`, which nothing in **Core** reads.
 */
export function serializeConsumerThemeCss(theme: Theme): string {
  return serializeThemeCss(consumerTheme(theme))
}

/**
 * Serialize a lossless **Project** (`themattic.json`) snapshot from a **Draft**
 * independently of any resolved **Theme**, preserving offline recovery export.
 */
export function exportProjectFile(draft: Draft): string {
  const payload: ProjectFile = {
    format: PROJECT_FORMAT,
    version: PROJECT_SCHEMA_VERSION,
    draft,
  }
  return JSON.stringify(payload, null, 2)
}

function formatModeTokens(
  tokens: Tokens,
  format: ExportColorFormat
): { tokens: Tokens; gamutMappedCount: number } {
  const out: Tokens = {}
  let gamutMappedCount = 0
  for (const [k, v] of Object.entries(tokens)) {
    if (!isValidTokenKey(k) || !isSafeCssValue(v)) continue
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

function formatThemeColors(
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

const flattenedZoneTargets: Record<string, string> = Object.fromEntries(
  Object.entries(zoneOverrides).filter(
    ([key]) =>
      !key.startsWith("tm-") &&
      key !== "background" &&
      key !== "accent-foreground"
  )
)

function pickFlatToken(value: string | undefined): string | undefined {
  return value && value !== "initial" && !value.includes("var(--tm-")
    ? value
    : undefined
}

function flattenSurfaceTheme(
  theme: Theme,
  plans: SurfacePlans | null,
  surface: Surface
): Theme {
  const out: Theme = { light: {}, dark: {} }
  for (const m of modes) {
    const t = out[m]
    for (const [k, v] of Object.entries(theme[m])) {
      if (!k.startsWith("tm-") && !v.includes("var(--tm-")) t[k] = v
    }
    if (!plans) continue

    for (const [key, role] of Object.entries(zoneRoles)) {
      if (!key.startsWith("tm-")) {
        const value = pickFlatToken(theme[m]["tm-zone-" + surface + "-" + role])
        if (value) t[key] = value
      }
    }
    const surfaceBg = pickFlatToken(theme[m]["tm-zone-" + surface + "-surface"])
    if (surfaceBg) t.background = surfaceBg
    const accentFg =
      pickFlatToken(theme[m]["tm-zone-accent-foreground"]) ??
      pickFlatToken(theme[m]["tm-zone-" + surface + "-text"])
    if (accentFg) t["accent-foreground"] = accentFg
    for (const [key, source] of Object.entries(flattenedZoneTargets)) {
      const value =
        key === "sidebar-accent-foreground"
          ? (pickFlatToken(theme[m][source]) ??
            pickFlatToken(theme[m]["tm-zone-sidebar-text"]))
          : pickFlatToken(theme[m][source])
      if (value) t[key] = value
    }
  }
  return out
}

type DtcgColorEntry = {
  $type: "color"
  $value: {
    colorSpace: "srgb"
    components: [number, number, number]
    alpha: number
    hex: string
  }
}

type DtcgSummary = {
  data: string
  tokenCount: number
  gamutMappedCount: number
  belowTarget: number
  unknownCount: number
}

/**
 * Serialize a Generated `SurfacePlan` to W3C DTCG JSON alongside the count of tokens
 * gamut-mapped to sRGB and unified quantized WCAG contrast counts across all
 * 7 Surfaces × 15 roles from a single `toExportedSrgb` pass per Role. The
 * contrast counts read the sRGB colors the file contains, so an out-of-sRGB
 * color counts as it was gamut-mapped.
 */
function summarizeDtcg(plan: SurfacePlan, mode: Mode): DtcgSummary {
  const rows = matrix(plan, mode)
  let gamutMappedCount = 0
  let belowTarget = 0
  let unknownCount = 0
  const groups: Record<string, Record<string, DtcgColorEntry>> = {}

  for (const zone of zones) {
    const row = rows[zone]
    const zoneRgb: Partial<Record<Role, Rgb | undefined>> = {}
    const group: Record<string, DtcgColorEntry> = {}

    for (const role of roles) {
      const value = row[role]
      const exported = toExportedSrgb(value)
      if (!exported) {
        zoneRgb[role] = undefined
        continue
      }
      const { rgb, gamutMapped } = exported
      if (gamutMapped) gamutMappedCount++
      zoneRgb[role] = rgb
      group[role] = {
        $type: "color",
        $value: {
          colorSpace: "srgb",
          components: [rgb.r, rgb.g, rgb.b],
          alpha: value[3],
          hex: formatPaintedHex(rgb, { alpha: false }),
        },
      }
    }

    groups[zone] = group
    const summary = evaluateSurfaceRgb(zoneRgb, zone)
    belowTarget += summary.failed
    unknownCount += summary.unknown
  }

  return {
    data: JSON.stringify(groups, null, 2),
    tokenCount: zones.length * roles.length,
    gamutMappedCount,
    belowTarget,
    unknownCount,
  }
}

function buildDtcgFile(mode: Mode, plan: SurfacePlan): ExportedDtcgFile {
  const summary = summarizeDtcg(plan, mode)
  return {
    mode,
    file: mode === "dark" ? "Dark.tokens.json" : "Light.tokens.json",
    content: summary.data,
    tokenCount: summary.tokenCount,
    gamutMappedCount: summary.gamutMappedCount,
    belowTarget: summary.belowTarget,
    unknownCount: summary.unknownCount,
  }
}

export function exportThemeCss({
  theme,
  format,
}: {
  readonly theme: Theme
  readonly format: ExportColorFormat
}): ExportedCssFile<"theme.css"> {
  const formattedTheme = formatThemeColors(consumerTheme(theme), format)
  return {
    file: "theme.css",
    content: serializeThemeCss(formattedTheme.theme),
    gamutMappedCount: formattedTheme.gamutMappedCount,
  }
}

export function exportShadcnCss({
  theme,
  plans = null,
  format,
  surface = "page",
}: {
  readonly theme: Theme
  readonly plans?: SurfacePlans | null
  readonly format: ExportColorFormat
  readonly surface?: Surface
}): ExportedCssFile<"shadcn.css"> {
  const formattedShadcn = formatThemeColors(
    flattenSurfaceTheme(theme, plans, surface),
    format
  )
  return {
    file: "shadcn.css",
    content: serializeThemeCss(formattedShadcn.theme),
    gamutMappedCount: formattedShadcn.gamutMappedCount,
  }
}

export function exportDtcgFiles(
  plans: SurfacePlans | null
): Record<Mode, ExportedDtcgFile> | null {
  return plans
    ? {
        light: buildDtcgFile("light", plans.light),
        dark: buildDtcgFile("dark", plans.dark),
      }
    : null
}

export function exportThemeFiles({
  theme,
  plans = null,
  format,
  surface = "page",
}: {
  readonly theme: Theme
  readonly plans?: SurfacePlans | null
  readonly format: ExportColorFormat
  readonly surface?: Surface
}): {
  readonly themeCss: ExportedCssFile<"theme.css">
  readonly shadcnCss: ExportedCssFile<"shadcn.css">
  readonly dtcg: Record<Mode, ExportedDtcgFile> | null
} {
  return {
    themeCss: exportThemeCss({ theme, format }),
    shadcnCss: exportShadcnCss({ theme, plans, format, surface }),
    dtcg: exportDtcgFiles(plans),
  }
}
