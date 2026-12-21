import type { Theme } from "@themattic/theme"

export type CatalogStatus = "idle" | "loading" | "ready" | "error"

export type CatalogDemand = {
  readonly activePresetName: string | null
  readonly activePaletteName: string
  readonly needFullThemes: boolean
}

export type CatalogAlertKind = "presets" | "palettes" | "both"

export const CATALOG_ERROR_MESSAGES = {
  presets: "Failed to load the Preset catalog.",
  palettes: "Failed to load the Palette catalog.",
  both: "Failed to load the Preset and Palette catalogs.",
} as const satisfies Record<CatalogAlertKind, string>

export type CatalogAlert = {
  readonly kind: CatalogAlertKind
  readonly message: string
  readonly retry: () => void
}

export type CatalogRetryActions = {
  readonly retryPresets: () => void
  readonly retryPalettes: () => void
  readonly retryAll: () => void
}

export type StudioCatalogsSnapshot = {
  readonly defaultThemeName: string
  readonly themes: Readonly<Record<string, Theme>>
  readonly palettes: Readonly<Record<string, Theme>>
  readonly presetsStatus: CatalogStatus
  readonly palettesStatus: CatalogStatus
  readonly dismissedPresets: boolean
  readonly dismissedPalettes: boolean
}

export type CatalogReadiness = CatalogRetryActions & {
  readonly presetsStatus: CatalogStatus
  readonly palettesStatus: CatalogStatus
  readonly activePresetReady: boolean
  readonly activePaletteReady: boolean
  readonly isResolvedReady: boolean
  readonly catalogAlert: CatalogAlert | null
}

export type ExportGateState =
  | { readonly kind: "ready" }
  | { readonly kind: "loading"; readonly message: string }
  | {
      readonly kind: "error"
      readonly message: string
      readonly onRetry: () => void
    }

export type StudioCatalogsOptions = {
  readonly defaultThemeName: string
  readonly defaultTheme: Theme
  readonly loadThemes: () => Promise<Record<string, Theme>>
  readonly loadPalettes: () => Promise<Record<string, Theme>>
}

export type StudioCatalogsStore = CatalogRetryActions & {
  readonly getSnapshot: () => StudioCatalogsSnapshot
  readonly subscribe: (listener: () => void) => () => void
  readonly ensureDemand: (demand: CatalogDemand) => void
  readonly dismissCatalogAlert: (kind: CatalogAlertKind) => void
}

type AsyncResource<T> = {
  readonly getData: () => T
  readonly getStatus: () => CatalogStatus
  readonly isDismissed: () => boolean
  readonly startLoad: () => boolean
  readonly dismiss: () => boolean
  readonly resetDismissed: () => boolean
}

function createAsyncResource<T>({
  initialData,
  load,
  normalize,
  onSettled,
}: {
  readonly initialData: T
  readonly load: () => Promise<T>
  readonly normalize?: (loaded: T) => T
  readonly onSettled: () => void
}): AsyncResource<T> {
  let data = initialData
  let status: CatalogStatus = "idle"
  let inFlight: Promise<T> | null = null
  let dismissed = false

  return {
    getData: () => data,
    getStatus: () => status,
    isDismissed: () => dismissed,
    startLoad() {
      if (status === "ready" || inFlight !== null) return false
      dismissed = false
      status = "loading"
      let pending: Promise<T>
      try {
        pending = load()
      } catch {
        status = "error"
        dismissed = false
        return true
      }
      inFlight = pending
      void pending.then(
        (loaded) => {
          if (inFlight !== pending) return
          inFlight = null
          try {
            data = normalize ? normalize(loaded) : loaded
          } catch {
            status = "error"
            dismissed = false
            onSettled()
            return
          }
          status = "ready"
          dismissed = false
          onSettled()
        },
        () => {
          if (inFlight !== pending) return
          inFlight = null
          status = "error"
          dismissed = false
          onSettled()
        }
      )
      return true
    },
    dismiss() {
      if (dismissed) return false
      dismissed = true
      return true
    },
    resetDismissed() {
      if (!dismissed) return false
      dismissed = false
      return true
    },
  }
}

function isPresetReady(
  snapshot: Pick<StudioCatalogsSnapshot, "defaultThemeName" | "themes">,
  demand: CatalogDemand
): boolean {
  return (
    demand.activePresetName === null ||
    demand.activePresetName === snapshot.defaultThemeName ||
    Object.hasOwn(snapshot.themes, demand.activePresetName)
  )
}

function isPaletteReady(
  snapshot: Pick<StudioCatalogsSnapshot, "palettes">,
  demand: CatalogDemand
): boolean {
  return (
    demand.activePaletteName === "" ||
    Object.hasOwn(snapshot.palettes, demand.activePaletteName)
  )
}

export function deriveCatalogReadiness(
  snapshot: StudioCatalogsSnapshot,
  demand: CatalogDemand,
  actions: CatalogRetryActions
): CatalogReadiness {
  const activePresetReady = isPresetReady(snapshot, demand)
  const activePaletteReady = isPaletteReady(snapshot, demand)
  const presetsFailedRelevant =
    snapshot.presetsStatus === "error" &&
    (!activePresetReady || demand.needFullThemes)
  const palettesFailedRelevant =
    snapshot.palettesStatus === "error" && !activePaletteReady

  let catalogAlert: CatalogAlert | null = null
  if (presetsFailedRelevant && palettesFailedRelevant) {
    if (!(snapshot.dismissedPresets && snapshot.dismissedPalettes)) {
      catalogAlert = {
        kind: "both",
        message: CATALOG_ERROR_MESSAGES.both,
        retry: actions.retryAll,
      }
    }
  } else if (presetsFailedRelevant) {
    if (!demand.needFullThemes && !snapshot.dismissedPresets) {
      catalogAlert = {
        kind: "presets",
        message: CATALOG_ERROR_MESSAGES.presets,
        retry: actions.retryPresets,
      }
    }
  } else if (palettesFailedRelevant) {
    if (!snapshot.dismissedPalettes) {
      catalogAlert = {
        kind: "palettes",
        message: CATALOG_ERROR_MESSAGES.palettes,
        retry: actions.retryPalettes,
      }
    }
  }

  return {
    presetsStatus: snapshot.presetsStatus,
    palettesStatus: snapshot.palettesStatus,
    activePresetReady,
    activePaletteReady,
    isResolvedReady: activePresetReady && activePaletteReady,
    catalogAlert,
    retryPresets: actions.retryPresets,
    retryPalettes: actions.retryPalettes,
    retryAll: actions.retryAll,
  }
}

export function getResolvedExportGate(
  readiness: CatalogReadiness
): ExportGateState {
  if (readiness.isResolvedReady) return { kind: "ready" }
  const presetBlocked = !readiness.activePresetReady
  const paletteBlocked = !readiness.activePaletteReady
  const presetErrored = presetBlocked && readiness.presetsStatus === "error"
  const paletteErrored = paletteBlocked && readiness.palettesStatus === "error"
  const presetMissing = presetBlocked && readiness.presetsStatus === "ready"
  const paletteMissing = paletteBlocked && readiness.palettesStatus === "ready"

  if (presetErrored && paletteErrored) {
    return {
      kind: "error",
      message: `${CATALOG_ERROR_MESSAGES.both} Retry to enable this export.`,
      onRetry: readiness.retryAll,
    }
  }
  if (presetErrored) {
    return {
      kind: "error",
      message: `${CATALOG_ERROR_MESSAGES.presets} Retry to enable this export.`,
      onRetry: readiness.retryPresets,
    }
  }
  if (paletteErrored) {
    return {
      kind: "error",
      message: `${CATALOG_ERROR_MESSAGES.palettes} Retry to enable this export.`,
      onRetry: readiness.retryPalettes,
    }
  }
  if (presetMissing && paletteMissing) {
    return {
      kind: "error",
      message:
        "The active Preset and Palette are unavailable in the loaded catalogs.",
      onRetry: readiness.retryAll,
    }
  }
  if (presetMissing) {
    return {
      kind: "error",
      message: "The active Preset is unavailable in the loaded catalog.",
      onRetry: readiness.retryPresets,
    }
  }
  if (paletteMissing) {
    return {
      kind: "error",
      message: "The active Palette is unavailable in the loaded catalog.",
      onRetry: readiness.retryPalettes,
    }
  }
  if (presetBlocked && paletteBlocked) {
    return {
      kind: "loading",
      message: "Loading active Preset and Palette…",
    }
  }
  if (presetBlocked) {
    return {
      kind: "loading",
      message: "Loading active Preset…",
    }
  }
  return {
    kind: "loading",
    message: "Loading active Palette…",
  }
}

export function getPresetExportGate(
  readiness: CatalogReadiness
): ExportGateState {
  if (readiness.activePresetReady) return { kind: "ready" }
  if (readiness.presetsStatus === "error") {
    return {
      kind: "error",
      message: `${CATALOG_ERROR_MESSAGES.presets} Retry to view active theme font setup.`,
      onRetry: readiness.retryPresets,
    }
  }
  if (readiness.presetsStatus === "ready") {
    return {
      kind: "error",
      message: "The active Preset is unavailable in the loaded catalog.",
      onRetry: readiness.retryPresets,
    }
  }
  return {
    kind: "loading",
    message: "Loading active Preset…",
  }
}

export function createStudioCatalogs({
  defaultThemeName,
  defaultTheme,
  loadThemes,
  loadPalettes,
}: StudioCatalogsOptions): StudioCatalogsStore {
  const listeners = new Set<() => void>()

  const presets = createAsyncResource<Readonly<Record<string, Theme>>>({
    initialData: { [defaultThemeName]: defaultTheme },
    load: loadThemes,
    normalize: (loaded) =>
      Object.hasOwn(loaded, defaultThemeName)
        ? loaded
        : { [defaultThemeName]: defaultTheme, ...loaded },
    onSettled: () => emitIfChanged(),
  })

  const palettes = createAsyncResource<Readonly<Record<string, Theme>>>({
    initialData: {},
    load: loadPalettes,
    onSettled: () => emitIfChanged(),
  })

  function buildSnapshot(): StudioCatalogsSnapshot {
    return {
      defaultThemeName,
      themes: presets.getData(),
      palettes: palettes.getData(),
      presetsStatus: presets.getStatus(),
      palettesStatus: palettes.getStatus(),
      dismissedPresets: presets.isDismissed(),
      dismissedPalettes: palettes.isDismissed(),
    }
  }

  let snapshot = buildSnapshot()
  let lastPresetName: string | null | undefined = undefined
  let lastPaletteName: string | undefined = undefined

  function emitIfChanged() {
    const next = buildSnapshot()
    if (
      next.themes === snapshot.themes &&
      next.palettes === snapshot.palettes &&
      next.presetsStatus === snapshot.presetsStatus &&
      next.palettesStatus === snapshot.palettesStatus &&
      next.dismissedPresets === snapshot.dismissedPresets &&
      next.dismissedPalettes === snapshot.dismissedPalettes
    ) {
      return
    }
    snapshot = next
    for (const listener of listeners) {
      listener()
    }
  }

  function ensureDemand(demand: CatalogDemand) {
    const presetChanged =
      lastPresetName !== undefined && demand.activePresetName !== lastPresetName
    const paletteChanged =
      lastPaletteName !== undefined &&
      demand.activePaletteName !== lastPaletteName
    lastPresetName = demand.activePresetName
    lastPaletteName = demand.activePaletteName

    const presetsNeeded =
      !isPresetReady(snapshot, demand) ||
      (demand.needFullThemes && presets.getStatus() !== "ready")
    const palettesNeeded = !isPaletteReady(snapshot, demand)

    if (
      !presetsNeeded ||
      (presetChanged &&
        demand.activePresetName !== null &&
        demand.activePresetName !== defaultThemeName)
    ) {
      presets.resetDismissed()
    }
    if (
      !palettesNeeded ||
      (paletteChanged && demand.activePaletteName !== "")
    ) {
      palettes.resetDismissed()
    }

    if (presetsNeeded && presets.getStatus() === "idle") {
      presets.startLoad()
    }
    if (palettesNeeded && palettes.getStatus() === "idle") {
      palettes.startLoad()
    }
    emitIfChanged()
  }

  function retryPresets() {
    if (presets.startLoad()) emitIfChanged()
  }

  function retryPalettes() {
    if (palettes.startLoad()) emitIfChanged()
  }

  function retryAll() {
    let changed = false
    if (presets.getStatus() === "error") {
      changed = presets.startLoad() || changed
    }
    if (palettes.getStatus() === "error") {
      changed = palettes.startLoad() || changed
    }
    if (changed) emitIfChanged()
  }

  function dismissCatalogAlert(kind: CatalogAlertKind) {
    let changed = false
    if (kind === "presets" || kind === "both") {
      changed = presets.dismiss() || changed
    }
    if (kind === "palettes" || kind === "both") {
      changed = palettes.dismiss() || changed
    }
    if (changed) emitIfChanged()
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    ensureDemand,
    dismissCatalogAlert,
    retryPresets,
    retryPalettes,
    retryAll,
  }
}
