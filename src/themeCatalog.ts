import { themeCatalogSchema, type Theme } from "@themattic/theme"

let themesPromise: Promise<Record<string, Theme>> | null = null
let palettesPromise: Promise<Record<string, Theme>> | null = null

export function loadThemeCatalog(): Promise<Record<string, Theme>> {
  if (!themesPromise) {
    themesPromise = import("./generated/themes.json")
      .then((mod) => themeCatalogSchema.parse(mod.default))
      .catch((err: unknown) => {
        themesPromise = null
        throw err
      })
  }
  return themesPromise
}

export function loadPaletteCatalog(): Promise<Record<string, Theme>> {
  if (!palettesPromise) {
    palettesPromise = import("virtual:themattic-palettes")
      .then((mod) => mod.default)
      .catch((err: unknown) => {
        palettesPromise = null
        throw err
      })
  }
  return palettesPromise
}
