export const displayFontIds = [
  "space-grotesk",
  "newsreader",
  "source-sans-3",
  "archivo",
  "nunito",
  "barlow",
  "barlow-condensed",
  "ibm-plex-mono",
  "josefin-sans",
  "jersey-10",
] as const

export type DisplayFontId = (typeof displayFontIds)[number]

const displayFontSet = new Set<string>(displayFontIds)

const fontMatchers: readonly { id: DisplayFontId; pattern: RegExp }[] = [
  { id: "space-grotesk", pattern: /\bSpace Grotesk\b/i },
  { id: "newsreader", pattern: /\bNewsreader\b/i },
  { id: "source-sans-3", pattern: /\bSource Sans 3\b/i },
  { id: "archivo", pattern: /\bArchivo\b/i },
  { id: "nunito", pattern: /\bNunito\b/i },
  { id: "barlow-condensed", pattern: /\bBarlow Condensed\b/i },
  { id: "barlow", pattern: /\bBarlow\b(?!\s+Condensed)/i },
  { id: "ibm-plex-mono", pattern: /\bIBM Plex Mono\b/i },
  { id: "josefin-sans", pattern: /\bJosefin Sans\b/i },
  { id: "jersey-10", pattern: /\bJersey 10\b/i },
]

const loaders: Record<DisplayFontId, () => Promise<unknown>> = {
  "space-grotesk": () => import("./fonts/space-grotesk.css"),
  newsreader: () => import("./fonts/newsreader.css"),
  "source-sans-3": () => import("./fonts/source-sans-3.css"),
  archivo: () => import("./fonts/archivo.css"),
  nunito: () => import("./fonts/nunito.css"),
  barlow: () => import("./fonts/barlow.css"),
  "barlow-condensed": () => import("./fonts/barlow-condensed.css"),
  "ibm-plex-mono": () => import("./fonts/ibm-plex-mono.css"),
  "josefin-sans": () => import("./fonts/josefin-sans.css"),
  "jersey-10": () => import("./fonts/jersey-10.css"),
}

const loaded = new Map<DisplayFontId, Promise<unknown>>()

export function isDisplayFontId(value: unknown): value is DisplayFontId {
  return typeof value === "string" && displayFontSet.has(value)
}

export function detectDisplayFonts(
  stacks: readonly (string | undefined)[]
): DisplayFontId[] {
  const found: DisplayFontId[] = []
  for (const { id, pattern } of fontMatchers) {
    if (stacks.some((stack) => stack && pattern.test(stack))) {
      found.push(id)
    }
  }
  return found
}

export function loadDisplayFonts(ids: readonly DisplayFontId[]): Promise<void> {
  if (!ids.length) return Promise.resolve()
  const pending: Promise<unknown>[] = []
  for (const id of ids) {
    let task = loaded.get(id)
    if (!task) {
      task = loaders[id]().catch(() => {
        loaded.delete(id)
      })
      loaded.set(id, task)
    }
    pending.push(task)
  }
  return Promise.all(pending).then(() => undefined)
}

export function loadAllDisplayFonts(): Promise<void> {
  return loadDisplayFonts(displayFontIds)
}
