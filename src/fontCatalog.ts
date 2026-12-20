export const FONT_TOKEN_KEYS = [
  "font-sans",
  "font-serif",
  "font-mono",
  "tm-heading-font",
  "tm-action-font",
] as const

type FontCatalogEntry<Id extends string = string> = {
  readonly id: Id
  readonly label: string
  readonly match: RegExp
  readonly pkg: string
  readonly imports: readonly string[]
  readonly stack: string
}

function variableFont<Id extends string>(
  id: Id,
  label: string,
  fallback = "sans-serif"
): FontCatalogEntry<Id> {
  const pkg = `@fontsource-variable/${id}`
  return {
    id,
    label,
    match: new RegExp(
      `^${label.replace(/\s+/g, "\\s+")}(?:\\s+variable)?$`,
      "i"
    ),
    pkg,
    imports: [`@import "${pkg}";`],
    stack: `"${label} Variable", ${fallback}`,
  }
}

function staticFont<Id extends string>(
  id: Id,
  label: string,
  weights: readonly number[] = [400, 500, 600, 700],
  fallback = "sans-serif"
): FontCatalogEntry<Id> {
  const pkg = `@fontsource/${id}`
  return {
    id,
    label,
    match: new RegExp(`^${label.replace(/\s+/g, "\\s+")}$`, "i"),
    pkg,
    imports: weights.map((w) => `@import "${pkg}/${w}.css";`),
    stack: `"${label}", ${fallback}`,
  }
}

const interFont = variableFont("inter", "Inter")
const geistFont = variableFont("geist", "Geist")
const jetbrainsMonoFont = variableFont(
  "jetbrains-mono",
  "JetBrains Mono",
  "monospace"
)
const sourceSerif4Font = variableFont(
  "source-serif-4",
  "Source Serif 4",
  "serif"
)

const newsreaderFont = variableFont(
  "newsreader",
  "Newsreader",
  "Georgia, serif"
)
const ibmPlexMonoFont = staticFont(
  "ibm-plex-mono",
  "IBM Plex Mono",
  undefined,
  "monospace"
)

const baseFontCatalog = [
  interFont,
  geistFont,
  jetbrainsMonoFont,
  sourceSerif4Font,
] as const

const displayFontCatalog = [
  variableFont("space-grotesk", "Space Grotesk"),
  newsreaderFont,
  variableFont("source-sans-3", "Source Sans 3"),
  variableFont("archivo", "Archivo"),
  variableFont("nunito", "Nunito"),
  staticFont("barlow-condensed", "Barlow Condensed", [600, 700, 800]),
  staticFont("barlow", "Barlow"),
  ibmPlexMonoFont,
  staticFont("josefin-sans", "Josefin Sans"),
  staticFont("jersey-10", "Jersey 10", [400]),
] as const

export const DEFAULT_SANS_STACK = "system-ui"
export const DEFAULT_SERIF_STACK =
  'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif'
export const DEFAULT_MONO_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

export const PRESET_SANS_STACKS: readonly string[] = [
  interFont.stack,
  geistFont.stack,
  sourceSerif4Font.stack,
  jetbrainsMonoFont.stack,
  DEFAULT_SANS_STACK,
]

export const PRESET_SERIF_STACKS: readonly string[] = [
  sourceSerif4Font.stack,
  newsreaderFont.stack,
  DEFAULT_SERIF_STACK,
  "Georgia, serif",
]

export const PRESET_MONO_STACKS: readonly string[] = [
  jetbrainsMonoFont.stack,
  ibmPlexMonoFont.stack,
  DEFAULT_MONO_STACK,
]

export const PRESET_HEADING_STACKS = [
  "var(--font-sans)",
  "var(--font-serif)",
  "var(--font-mono)",
] as const

export type DisplayFontId = (typeof displayFontCatalog)[number]["id"]

const [firstDisplayFont, ...restDisplayFonts] = displayFontCatalog

export const displayFontIds: readonly [DisplayFontId, ...DisplayFontId[]] = [
  firstDisplayFont.id,
  ...restDisplayFonts.map((entry) => entry.id),
]

const fontCatalog: readonly FontCatalogEntry[] = [
  ...baseFontCatalog,
  ...displayFontCatalog,
]

export const displayFontById = new Map<DisplayFontId, FontCatalogEntry>(
  displayFontCatalog.map((entry) => [entry.id, entry])
)

export function parseFontStack(raw: string | undefined): string[] {
  const trimmed = raw?.trim()
  if (
    !trimmed ||
    trimmed.startsWith("var(") ||
    trimmed === "initial" ||
    trimmed === "inherit"
  ) {
    return []
  }
  return trimmed
    .split(",")
    .map((part) => part.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean)
}

export function matchFontCatalogEntry(
  family: string
): FontCatalogEntry | undefined {
  return fontCatalog.find((entry) => entry.match.test(family))
}

export function detectDisplayFonts(
  stacks: readonly (string | undefined)[]
): DisplayFontId[] {
  const families = stacks.flatMap((stack) => parseFontStack(stack))
  if (!families.length) return []
  const found: DisplayFontId[] = []
  for (const entry of displayFontCatalog) {
    if (families.some((family) => entry.match.test(family))) {
      found.push(entry.id)
    }
  }
  return found
}
