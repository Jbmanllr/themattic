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
}

function variableFont<Id extends string>(
  id: Id,
  label: string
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
  }
}

function staticFont<Id extends string>(
  id: Id,
  label: string,
  weights: readonly number[] = [400, 500, 600, 700]
): FontCatalogEntry<Id> {
  const pkg = `@fontsource/${id}`
  return {
    id,
    label,
    match: new RegExp(`^${label.replace(/\s+/g, "\\s+")}$`, "i"),
    pkg,
    imports: weights.map((w) => `@import "${pkg}/${w}.css";`),
  }
}

export const baseFontCatalog = [
  variableFont("inter", "Inter"),
  variableFont("geist", "Geist"),
  variableFont("jetbrains-mono", "JetBrains Mono"),
  variableFont("source-serif-4", "Source Serif 4"),
] as const

const displayFontCatalog = [
  variableFont("space-grotesk", "Space Grotesk"),
  variableFont("newsreader", "Newsreader"),
  variableFont("source-sans-3", "Source Sans 3"),
  variableFont("archivo", "Archivo"),
  variableFont("nunito", "Nunito"),
  staticFont("barlow-condensed", "Barlow Condensed", [600, 700, 800]),
  staticFont("barlow", "Barlow"),
  staticFont("ibm-plex-mono", "IBM Plex Mono"),
  staticFont("josefin-sans", "Josefin Sans"),
  staticFont("jersey-10", "Jersey 10", [400]),
] as const

export type DisplayFontId = (typeof displayFontCatalog)[number]["id"]

const [firstDisplayFont, ...restDisplayFonts] = displayFontCatalog

export const displayFontIds: readonly [DisplayFontId, ...DisplayFontId[]] = [
  firstDisplayFont.id,
  ...restDisplayFonts.map((entry) => entry.id),
]

export const fontCatalog: readonly FontCatalogEntry[] = [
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
