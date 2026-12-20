import type { Theme } from "@themattic/theme"

export type CatalogStatus = "idle" | "loading" | "ready" | "error"

export type CatalogDemand = {
  readonly activePresetName: string | null
  readonly activePaletteName: string
  readonly needFullThemes: boolean
}

export type CatalogAlertKind = "presets" | "palettes" | "both"

export type CatalogAlert = {
  readonly kind: CatalogAlertKind
  readonly message: string
  readonly retry: () => void
}

export type StudioCatalogsSnapshot = {
  readonly themes: Readonly<Record<string, Theme>>
  readonly palettes: Readonly<Record<string, Theme>>
  readonly presetsStatus: CatalogStatus
  readonly palettesStatus: CatalogStatus
  readonly activePresetReady: boolean
  readonly activePaletteReady: boolean
  readonly isResolvedReady: boolean
  readonly catalogAlert: CatalogAlert | null
}

export type StudioCatalogsOptions = {
  readonly defaultThemeName: string
  readonly defaultTheme: Theme
  readonly loadThemes: () => Promise<Record<string, Theme>>
  readonly loadPalettes: () => Promise<Record<string, Theme>>
}

export type StudioCatalogsStore = {
  readonly getSnapshot: () => StudioCatalogsSnapshot
  readonly subscribe: (listener: () => void) => () => void
  readonly setDemand: (demand: CatalogDemand) => void
  readonly dismissCatalogAlert: () => void
  readonly retryPresets: () => void
  readonly retryPalettes: () => void
  readonly retryAll: () => void
}

const PRESETS_ERROR_MESSAGE = "Failed to load the Preset catalog."
const PALETTES_ERROR_MESSAGE = "Failed to load the Palette catalog."
const BOTH_CATALOGS_ERROR_MESSAGE =
  "Failed to load the Preset and Palette catalogs."

function sameAlert(a: CatalogAlert | null, b: CatalogAlert | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.kind === b.kind && a.message === b.message && a.retry === b.retry
}

export function createStudioCatalogs({
  defaultThemeName,
  defaultTheme,
  loadThemes,
  loadPalettes,
}: StudioCatalogsOptions): StudioCatalogsStore {
  const listeners = new Set<() => void>()

  let themes: Readonly<Record<string, Theme>> = {
    [defaultThemeName]: defaultTheme,
  }
  let palettes: Readonly<Record<string, Theme>> = {}
  let presetsStatus: CatalogStatus = "idle"
  let palettesStatus: CatalogStatus = "idle"
  let themesPromise: Promise<Record<string, Theme>> | null = null
  let palettesPromise: Promise<Record<string, Theme>> | null = null
  let dismissedPresets = false
  let dismissedPalettes = false
  let demand: CatalogDemand = {
    activePresetName: defaultThemeName,
    activePaletteName: "",
    needFullThemes: false,
  }

  function isPresetReady(currentDemand: CatalogDemand): boolean {
    return (
      currentDemand.activePresetName === null ||
      currentDemand.activePresetName === defaultThemeName ||
      Object.hasOwn(themes, currentDemand.activePresetName)
    )
  }

  function isPaletteReady(currentDemand: CatalogDemand): boolean {
    return (
      currentDemand.activePaletteName === "" ||
      Object.hasOwn(palettes, currentDemand.activePaletteName)
    )
  }

  function startPresetsLoad() {
    if (presetsStatus === "ready" || themesPromise !== null) return
    dismissedPresets = false
    presetsStatus = "loading"
    const pending = loadThemes()
    themesPromise = pending
    void pending.then(
      (loaded) => {
        if (themesPromise !== pending) return
        themesPromise = null
        themes = Object.hasOwn(loaded, defaultThemeName)
          ? loaded
          : { [defaultThemeName]: defaultTheme, ...loaded }
        presetsStatus = "ready"
        dismissedPresets = false
        emitIfChanged()
      },
      () => {
        if (themesPromise !== pending) return
        themesPromise = null
        presetsStatus = "error"
        dismissedPresets = false
        emitIfChanged()
      }
    )
  }

  function startPalettesLoad() {
    if (palettesStatus === "ready" || palettesPromise !== null) return
    dismissedPalettes = false
    palettesStatus = "loading"
    const pending = loadPalettes()
    palettesPromise = pending
    void pending.then(
      (loaded) => {
        if (palettesPromise !== pending) return
        palettesPromise = null
        palettes = loaded
        palettesStatus = "ready"
        dismissedPalettes = false
        emitIfChanged()
      },
      () => {
        if (palettesPromise !== pending) return
        palettesPromise = null
        palettesStatus = "error"
        dismissedPalettes = false
        emitIfChanged()
      }
    )
  }

  function retryPresets() {
    startPresetsLoad()
    emitIfChanged()
  }

  function retryPalettes() {
    startPalettesLoad()
    emitIfChanged()
  }

  function retryAll() {
    const presetsNeeded =
      !isPresetReady(demand) ||
      (demand.needFullThemes && presetsStatus !== "ready")
    const palettesNeeded = !isPaletteReady(demand)
    if (
      presetsStatus === "error" ||
      (presetsStatus === "idle" && presetsNeeded)
    ) {
      startPresetsLoad()
    }
    if (
      palettesStatus === "error" ||
      (palettesStatus === "idle" && palettesNeeded)
    ) {
      startPalettesLoad()
    }
    emitIfChanged()
  }

  function buildAlert(
    activePresetReady: boolean,
    activePaletteReady: boolean
  ): CatalogAlert | null {
    const presetsFailedRelevant =
      presetsStatus === "error" && (!activePresetReady || demand.needFullThemes)
    const palettesFailedRelevant =
      palettesStatus === "error" && !activePaletteReady

    if (presetsFailedRelevant && palettesFailedRelevant) {
      if (dismissedPresets && dismissedPalettes) return null
      return {
        kind: "both",
        message: BOTH_CATALOGS_ERROR_MESSAGE,
        retry: retryAll,
      }
    }
    if (presetsFailedRelevant) {
      if (demand.needFullThemes || dismissedPresets) return null
      return {
        kind: "presets",
        message: PRESETS_ERROR_MESSAGE,
        retry: retryPresets,
      }
    }
    if (palettesFailedRelevant) {
      if (dismissedPalettes) return null
      return {
        kind: "palettes",
        message: PALETTES_ERROR_MESSAGE,
        retry: retryPalettes,
      }
    }
    return null
  }

  function buildSnapshot(): StudioCatalogsSnapshot {
    const activePresetReady = isPresetReady(demand)
    const activePaletteReady = isPaletteReady(demand)
    return {
      themes,
      palettes,
      presetsStatus,
      palettesStatus,
      activePresetReady,
      activePaletteReady,
      isResolvedReady: activePresetReady && activePaletteReady,
      catalogAlert: buildAlert(activePresetReady, activePaletteReady),
    }
  }

  let snapshot = buildSnapshot()

  function emitIfChanged() {
    const next = buildSnapshot()
    if (
      next.themes === snapshot.themes &&
      next.palettes === snapshot.palettes &&
      next.presetsStatus === snapshot.presetsStatus &&
      next.palettesStatus === snapshot.palettesStatus &&
      next.activePresetReady === snapshot.activePresetReady &&
      next.activePaletteReady === snapshot.activePaletteReady &&
      next.isResolvedReady === snapshot.isResolvedReady &&
      sameAlert(next.catalogAlert, snapshot.catalogAlert)
    ) {
      return
    }
    snapshot = next
    for (const listener of listeners) {
      listener()
    }
  }

  function setDemand(nextDemand: CatalogDemand) {
    demand = nextDemand
    const presetsNeeded =
      !isPresetReady(demand) ||
      (demand.needFullThemes && presetsStatus !== "ready")
    const palettesNeeded = !isPaletteReady(demand)

    if (!presetsNeeded) dismissedPresets = false
    if (!palettesNeeded) dismissedPalettes = false

    if (presetsNeeded && presetsStatus === "idle") {
      startPresetsLoad()
    }
    if (palettesNeeded && palettesStatus === "idle") {
      startPalettesLoad()
    }
    emitIfChanged()
  }

  function dismissCatalogAlert() {
    const currentAlert = snapshot.catalogAlert
    if (!currentAlert) return
    if (currentAlert.kind === "presets" || currentAlert.kind === "both") {
      dismissedPresets = true
    }
    if (currentAlert.kind === "palettes" || currentAlert.kind === "both") {
      dismissedPalettes = true
    }
    emitIfChanged()
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setDemand,
    dismissCatalogAlert,
    retryPresets,
    retryPalettes,
    retryAll,
  }
}
