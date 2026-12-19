import {
  detectDisplayFonts,
  displayFontById,
  displayFontIds,
  isDisplayFontId,
  type DisplayFontId,
} from "./fontCatalog.ts"

export {
  detectDisplayFonts,
  displayFontIds,
  isDisplayFontId,
  type DisplayFontId,
}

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

export function loadDisplayFonts(ids: readonly DisplayFontId[]): Promise<void> {
  if (!ids.length) return Promise.resolve()
  const pending: Promise<unknown>[] = []
  for (const id of ids) {
    let task = loaded.get(id)
    if (!task) {
      const entry = displayFontById.get(id)
      task = loaders[id]().catch((error: unknown) => {
        loaded.delete(id)
        console.warn("[themattic] Failed to load display font CSS", {
          fontId: id,
          pkg: entry?.pkg,
          error,
        })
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
