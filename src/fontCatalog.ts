export const FONT_TOKEN_KEYS = [
  "font-sans",
  "font-serif",
  "font-mono",
  "tm-heading-font",
  "tm-action-font",
] as const

export type FontTokenKey = (typeof FONT_TOKEN_KEYS)[number]

export type FontCatalogEntry = {
  readonly id: string
  readonly label: string
  readonly match: RegExp
  readonly pkg: string
  readonly imports: readonly string[]
  readonly displayCssFile?: string
}

export type DisplayFontCatalogEntry = FontCatalogEntry & {
  readonly displayCssFile: string
}

export const baseFontCatalog = [
  {
    id: "inter",
    label: "Inter",
    match: /^inter(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/inter",
    imports: ['@import "@fontsource-variable/inter";'],
  },
  {
    id: "geist",
    label: "Geist",
    match: /^geist(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/geist",
    imports: ['@import "@fontsource-variable/geist";'],
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    match: /^jetbrains\s+mono(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/jetbrains-mono",
    imports: ['@import "@fontsource-variable/jetbrains-mono";'],
  },
  {
    id: "source-serif-4",
    label: "Source Serif 4",
    match: /^source\s+serif\s+4(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/source-serif-4",
    imports: ['@import "@fontsource-variable/source-serif-4";'],
  },
] as const satisfies readonly FontCatalogEntry[]

export const displayFontCatalog = [
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    match: /^space\s+grotesk(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/space-grotesk",
    imports: ['@import "@fontsource-variable/space-grotesk";'],
    displayCssFile: "space-grotesk.css",
  },
  {
    id: "newsreader",
    label: "Newsreader",
    match: /^newsreader(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/newsreader",
    imports: ['@import "@fontsource-variable/newsreader";'],
    displayCssFile: "newsreader.css",
  },
  {
    id: "source-sans-3",
    label: "Source Sans 3",
    match: /^source\s+sans\s+3(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/source-sans-3",
    imports: ['@import "@fontsource-variable/source-sans-3";'],
    displayCssFile: "source-sans-3.css",
  },
  {
    id: "archivo",
    label: "Archivo",
    match: /^archivo(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/archivo",
    imports: ['@import "@fontsource-variable/archivo";'],
    displayCssFile: "archivo.css",
  },
  {
    id: "nunito",
    label: "Nunito",
    match: /^nunito(?:\s+variable)?$/i,
    pkg: "@fontsource-variable/nunito",
    imports: ['@import "@fontsource-variable/nunito";'],
    displayCssFile: "nunito.css",
  },
  {
    id: "barlow-condensed",
    label: "Barlow Condensed",
    match: /^barlow\s+condensed$/i,
    pkg: "@fontsource/barlow-condensed",
    imports: [
      '@import "@fontsource/barlow-condensed/600.css";',
      '@import "@fontsource/barlow-condensed/700.css";',
      '@import "@fontsource/barlow-condensed/800.css";',
    ],
    displayCssFile: "barlow-condensed.css",
  },
  {
    id: "barlow",
    label: "Barlow",
    match: /^barlow$/i,
    pkg: "@fontsource/barlow",
    imports: [
      '@import "@fontsource/barlow/400.css";',
      '@import "@fontsource/barlow/500.css";',
      '@import "@fontsource/barlow/600.css";',
      '@import "@fontsource/barlow/700.css";',
    ],
    displayCssFile: "barlow.css",
  },
  {
    id: "ibm-plex-mono",
    label: "IBM Plex Mono",
    match: /^ibm\s+plex\s+mono$/i,
    pkg: "@fontsource/ibm-plex-mono",
    imports: [
      '@import "@fontsource/ibm-plex-mono/400.css";',
      '@import "@fontsource/ibm-plex-mono/500.css";',
      '@import "@fontsource/ibm-plex-mono/600.css";',
      '@import "@fontsource/ibm-plex-mono/700.css";',
    ],
    displayCssFile: "ibm-plex-mono.css",
  },
  {
    id: "josefin-sans",
    label: "Josefin Sans",
    match: /^josefin\s+sans$/i,
    pkg: "@fontsource/josefin-sans",
    imports: [
      '@import "@fontsource/josefin-sans/400.css";',
      '@import "@fontsource/josefin-sans/500.css";',
      '@import "@fontsource/josefin-sans/600.css";',
      '@import "@fontsource/josefin-sans/700.css";',
    ],
    displayCssFile: "josefin-sans.css",
  },
  {
    id: "jersey-10",
    label: "Jersey 10",
    match: /^jersey\s+10$/i,
    pkg: "@fontsource/jersey-10",
    imports: ['@import "@fontsource/jersey-10/400.css";'],
    displayCssFile: "jersey-10.css",
  },
] as const satisfies readonly [
  DisplayFontCatalogEntry,
  ...DisplayFontCatalogEntry[],
]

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

export const displayFontById = new Map<DisplayFontId, DisplayFontCatalogEntry>(
  displayFontCatalog.map((entry) => [entry.id, entry])
)

const displayFontIdSet = new Set<string>(displayFontIds)

export function isDisplayFontId(value: unknown): value is DisplayFontId {
  return typeof value === "string" && displayFontIdSet.has(value)
}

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
