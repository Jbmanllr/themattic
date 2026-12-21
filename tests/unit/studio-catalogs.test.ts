import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Theme } from "@themattic/theme"
import {
  createStudioCatalogs,
  deriveCatalogReadiness,
  getPresetExportGate,
  getResolvedExportGate,
  type CatalogDemand,
  type StudioCatalogsStore,
} from "../../src/shell/studioCatalogs.ts"

const LINEAR: Theme = {
  light: { background: "#ffffff", primary: "#5e6ad2" },
  dark: { background: "#0b0d12", primary: "#7c86ff" },
}

const CLAY: Theme = {
  light: {
    background: "#f8f4ef",
    primary: "#5226b2",
    "font-sans": '"Nunito Variable", sans-serif',
  },
  dark: {
    background: "#16121f",
    primary: "#a78bfa",
    "font-sans": '"Nunito Variable", sans-serif',
  },
}

const NOVA: Theme = {
  light: { background: "#ffffff", primary: "#171717" },
  dark: { background: "#0a0a0a", primary: "#e5e5e5" },
}

const BUBBLEGUM: Theme = {
  light: { background: "#f6e6ee", primary: "#d04f99" },
  dark: { background: "#12242e", primary: "#fbe2a7" },
}

type Deferred<T> = {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
  readonly reject: (reason?: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function readinessFor(store: StudioCatalogsStore, demand: CatalogDemand) {
  return deriveCatalogReadiness(store.getSnapshot(), demand, store)
}

describe("createStudioCatalogs", () => {
  it("bootstraps the default Preset eagerly in idle ready state without invoking loaders", () => {
    let themeLoads = 0
    let paletteLoads = 0
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeLoads++
        return deferred<Record<string, Theme>>().promise
      },
      loadPalettes: () => {
        paletteLoads++
        return deferred<Record<string, Theme>>().promise
      },
    })

    const snap = store.getSnapshot()
    const readiness = readinessFor(store, {
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.deepEqual(snap.themes, { Linear: LINEAR })
    assert.deepEqual(snap.palettes, {})
    assert.equal(snap.presetsStatus, "idle")
    assert.equal(snap.palettesStatus, "idle")
    assert.equal(readiness.activePresetReady, true)
    assert.equal(readiness.activePaletteReady, true)
    assert.equal(readiness.isResolvedReady, true)
    assert.equal(readiness.catalogAlert, null)
    assert.deepEqual(getResolvedExportGate(readiness), { kind: "ready" })
    assert.deepEqual(getPresetExportGate(readiness), { kind: "ready" })
    assert.equal(themeLoads, 0)
    assert.equal(paletteLoads, 0)
  })

  it("loads Presets declaratively on demand, caches in-flight promises per instance, and tracks activePresetReady", async () => {
    let themeLoadsA = 0
    const themesDeferredA = deferred<Record<string, Theme>>()
    const storeA = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeLoadsA++
        return themesDeferredA.promise
      },
      loadPalettes: () => deferred<Record<string, Theme>>().promise,
    })

    // Imported Theme and eagerly bootstrapped default Preset require no fetch.
    const importedDemand: CatalogDemand = {
      activePresetName: null,
      activePaletteName: "",
      needFullThemes: false,
    }
    storeA.ensureDemand(importedDemand)
    assert.equal(themeLoadsA, 0)
    assert.equal(readinessFor(storeA, importedDemand).activePresetReady, true)
    assert.equal(readinessFor(storeA, importedDemand).isResolvedReady, true)

    // Zero stale-frame readiness: Clay is immediately not-ready before ensureDemand even fires.
    const clayDemand: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    }
    assert.equal(readinessFor(storeA, clayDemand).activePresetReady, false)
    assert.deepEqual(getResolvedExportGate(readinessFor(storeA, clayDemand)), {
      kind: "loading",
      message: "Loading active Preset…",
    })

    // Selecting a non-default Preset triggers one load and gates readiness.
    storeA.ensureDemand(clayDemand)
    assert.equal(themeLoadsA, 1)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(readinessFor(storeA, clayDemand).activePresetReady, false)
    assert.equal(readinessFor(storeA, clayDemand).activePaletteReady, true)
    assert.equal(readinessFor(storeA, clayDemand).isResolvedReady, false)

    // Switching to another Preset while in flight reuses the instance promise cache.
    const novaDemand: CatalogDemand = {
      activePresetName: "Nova",
      activePaletteName: "",
      needFullThemes: false,
    }
    storeA.ensureDemand(novaDemand)
    assert.equal(themeLoadsA, 1)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(readinessFor(storeA, novaDemand).activePresetReady, false)

    // A separate store instance maintains its own isolated promise cache.
    let themeLoadsB = 0
    const themesDeferredB = deferred<Record<string, Theme>>()
    const storeB = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeLoadsB++
        return themesDeferredB.promise
      },
      loadPalettes: () => deferred<Record<string, Theme>>().promise,
    })
    const browseLinear: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: true,
    }
    storeB.ensureDemand(browseLinear)
    assert.equal(themeLoadsB, 1)
    // Browsing /themes on Linear loads full Presets while Linear stays ready.
    assert.equal(storeB.getSnapshot().presetsStatus, "loading")
    assert.equal(readinessFor(storeB, browseLinear).activePresetReady, true)
    assert.equal(readinessFor(storeB, browseLinear).isResolvedReady, true)

    // Resolving storeB does not affect storeA.
    themesDeferredB.resolve({ Clay: CLAY })
    await Promise.resolve()
    assert.equal(storeB.getSnapshot().presetsStatus, "ready")
    assert.equal(storeB.getSnapshot().themes.Linear, LINEAR)
    assert.equal(storeB.getSnapshot().themes.Clay, CLAY)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(readinessFor(storeA, novaDemand).activePresetReady, false)

    // Resolving storeA unlocks Nova and does not refetch on further switches.
    themesDeferredA.resolve({ Linear: LINEAR, Clay: CLAY, Nova: NOVA })
    await Promise.resolve()
    assert.equal(storeA.getSnapshot().presetsStatus, "ready")
    assert.equal(readinessFor(storeA, novaDemand).activePresetReady, true)
    assert.equal(readinessFor(storeA, novaDemand).isResolvedReady, true)
    assert.equal(storeA.getSnapshot().themes.Nova, NOVA)

    const browseClay: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: true,
    }
    storeA.ensureDemand(browseClay)
    assert.equal(themeLoadsA, 1)
    assert.equal(readinessFor(storeA, browseClay).activePresetReady, true)
  })

  it("loads Palettes declaratively with symmetric error/retry transitions while keeping activePresetReady accurate", async () => {
    let paletteLoads = 0
    const attempt1 = deferred<Record<string, Theme>>()
    const attempt2 = deferred<Record<string, Theme>>()
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => deferred<Record<string, Theme>>().promise,
      loadPalettes: () => {
        paletteLoads++
        return paletteLoads === 1 ? attempt1.promise : attempt2.promise
      },
    })

    // Selecting a Palette loads palettes lazily while Linear Preset stays ready.
    const bubblegumDemand: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    }
    store.ensureDemand(bubblegumDemand)
    assert.equal(paletteLoads, 1)
    assert.equal(store.getSnapshot().palettesStatus, "loading")
    assert.equal(readinessFor(store, bubblegumDemand).activePresetReady, true)
    assert.equal(readinessFor(store, bubblegumDemand).activePaletteReady, false)
    assert.equal(readinessFor(store, bubblegumDemand).isResolvedReady, false)
    assert.equal(readinessFor(store, bubblegumDemand).catalogAlert, null)
    assert.deepEqual(
      getResolvedExportGate(readinessFor(store, bubblegumDemand)),
      { kind: "loading", message: "Loading active Palette…" }
    )

    // Switching to another Palette while in flight reuses the instance promise.
    const candylandDemand: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "Candyland",
      needFullThemes: false,
    }
    store.ensureDemand(candylandDemand)
    assert.equal(paletteLoads, 1)

    // Rejecting enters symmetric error state with catalogAlert + retryPalettes.
    attempt1.reject(new Error("chunk failed"))
    await Promise.resolve()
    const errored = readinessFor(store, candylandDemand)
    assert.equal(errored.palettesStatus, "error")
    assert.equal(errored.activePresetReady, true)
    assert.equal(errored.activePaletteReady, false)
    assert.equal(errored.isResolvedReady, false)
    assert.ok(errored.catalogAlert)
    assert.equal(errored.catalogAlert.kind, "palettes")
    assert.equal(errored.catalogAlert.retry, store.retryPalettes)
    assert.deepEqual(getResolvedExportGate(errored), {
      kind: "error",
      message:
        "Failed to load the Palette catalog. Retry to enable this export.",
      onRetry: store.retryPalettes,
    })

    // Switching back to Bubblegum while errored does not spam automatic retries.
    store.ensureDemand(bubblegumDemand)
    assert.equal(paletteLoads, 1)
    assert.equal(store.getSnapshot().palettesStatus, "error")

    // Explicit retryPalettes transitions error -> loading -> ready and clears alert.
    store.retryPalettes()
    assert.equal(paletteLoads, 2)
    assert.equal(store.getSnapshot().palettesStatus, "loading")
    assert.equal(readinessFor(store, bubblegumDemand).catalogAlert, null)

    // Calling retryPalettes while already loading is a no-op.
    store.retryPalettes()
    assert.equal(paletteLoads, 2)

    attempt2.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    const ready = readinessFor(store, bubblegumDemand)
    assert.equal(ready.palettesStatus, "ready")
    assert.equal(ready.activePresetReady, true)
    assert.equal(ready.activePaletteReady, true)
    assert.equal(ready.isResolvedReady, true)
    assert.equal(ready.catalogAlert, null)
    assert.equal(store.getSnapshot().palettes.Bubblegum, BUBBLEGUM)

    // Calling retryPalettes once ready is a no-op.
    store.retryPalettes()
    assert.equal(paletteLoads, 2)
  })

  it("emits Preset catalogAlert, suppresses top banner for Preset-only errors on /themes, and retries via retryPresets", async () => {
    let themeLoads = 0
    const attempt1 = deferred<Record<string, Theme>>()
    const attempt2 = deferred<Record<string, Theme>>()
    const paletteFailure = deferred<Record<string, Theme>>()
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeLoads++
        return themeLoads === 1 ? attempt1.promise : attempt2.promise
      },
      loadPalettes: () => paletteFailure.promise,
    })

    const clayDemand: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    }
    const browseClay: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: true,
    }
    const browseLinear: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: true,
    }

    // Demand non-default Preset and fail it.
    store.ensureDemand(clayDemand)
    attempt1.reject(new Error("presets offline"))
    await Promise.resolve()

    const errored = readinessFor(store, clayDemand)
    assert.equal(errored.presetsStatus, "error")
    assert.equal(errored.activePresetReady, false)
    assert.equal(errored.isResolvedReady, false)
    assert.ok(errored.catalogAlert)
    assert.equal(errored.catalogAlert.kind, "presets")
    assert.equal(errored.catalogAlert.retry, store.retryPresets)
    assert.deepEqual(getPresetExportGate(errored), {
      kind: "error",
      message:
        "Failed to load the Preset catalog. Retry to view active theme font setup.",
      onRetry: store.retryPresets,
    })

    // Browsing /themes suppresses the top banner when only Presets failed.
    store.ensureDemand(browseClay)
    assert.equal(readinessFor(store, browseClay).presetsStatus, "error")
    assert.equal(readinessFor(store, browseClay).activePresetReady, false)
    assert.equal(readinessFor(store, browseClay).catalogAlert, null)

    // Leaving /themes restores the top banner while Clay is still active.
    store.ensureDemand(clayDemand)
    assert.equal(readinessFor(store, clayDemand).catalogAlert?.kind, "presets")

    // Returning to /themes on Linear still keeps presetsStatus="error" with suppressed top banner.
    store.ensureDemand(browseLinear)
    assert.equal(readinessFor(store, browseLinear).presetsStatus, "error")
    assert.equal(readinessFor(store, browseLinear).activePresetReady, true)
    assert.equal(readinessFor(store, browseLinear).catalogAlert, null)

    // retryPresets recovers Presets cleanly.
    store.ensureDemand(browseClay)
    store.retryPresets()
    assert.equal(themeLoads, 2)
    assert.equal(store.getSnapshot().presetsStatus, "loading")
    attempt2.resolve({ Linear: LINEAR, Clay: CLAY })
    await Promise.resolve()
    const recovered = readinessFor(store, browseClay)
    assert.equal(recovered.presetsStatus, "ready")
    assert.equal(recovered.activePresetReady, true)
    assert.equal(recovered.isResolvedReady, true)
    assert.equal(recovered.catalogAlert, null)

    // Palette-only error on /themes is NOT suppressed because /themes inline Retry only covers Presets.
    const browseClayBubblegum: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: true,
    }
    store.ensureDemand(browseClayBubblegum)
    paletteFailure.reject(new Error("palettes offline"))
    await Promise.resolve()
    assert.equal(
      readinessFor(store, browseClayBubblegum).catalogAlert?.kind,
      "palettes"
    )
    assert.equal(
      readinessFor(store, browseClayBubblegum).catalogAlert?.retry,
      store.retryPalettes
    )
  })

  it("combines dual Preset + Palette failures into one catalogAlert with retryAll and handles partial recovery", async () => {
    const themeAttempts = [
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
    ]
    const paletteAttempts = [
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
    ]
    let themeLoads = 0
    let paletteLoads = 0
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => themeAttempts[themeLoads++]!.promise,
      loadPalettes: () => paletteAttempts[paletteLoads++]!.promise,
    })

    const clayBubblegum: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    }
    const browseClayBubblegum: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: true,
    }

    store.ensureDemand(clayBubblegum)
    assert.equal(themeLoads, 1)
    assert.equal(paletteLoads, 1)
    assert.deepEqual(
      getResolvedExportGate(readinessFor(store, clayBubblegum)),
      { kind: "loading", message: "Loading active Preset and Palette…" }
    )

    // First failure: Presets -> single preset alert.
    themeAttempts[0]!.reject(new Error("themes failed"))
    await Promise.resolve()
    assert.equal(
      readinessFor(store, clayBubblegum).catalogAlert?.kind,
      "presets"
    )

    // Second failure: Palettes -> upgrades to a single combined alert with retryAll (no clobbering).
    paletteAttempts[0]!.reject(new Error("palettes failed"))
    await Promise.resolve()
    const bothFailed = readinessFor(store, clayBubblegum)
    assert.equal(bothFailed.presetsStatus, "error")
    assert.equal(bothFailed.palettesStatus, "error")
    assert.equal(bothFailed.activePresetReady, false)
    assert.equal(bothFailed.activePaletteReady, false)
    assert.equal(bothFailed.isResolvedReady, false)
    assert.ok(bothFailed.catalogAlert)
    assert.equal(bothFailed.catalogAlert.kind, "both")
    assert.equal(bothFailed.catalogAlert.retry, store.retryAll)
    assert.deepEqual(getResolvedExportGate(bothFailed), {
      kind: "error",
      message:
        "Failed to load the Preset and Palette catalogs. Retry to enable this export.",
      onRetry: store.retryAll,
    })

    // Even on /themes, a dual failure is NOT suppressed because Palettes also failed.
    store.ensureDemand(browseClayBubblegum)
    assert.equal(
      readinessFor(store, browseClayBubblegum).catalogAlert?.kind,
      "both"
    )
    assert.equal(
      readinessFor(store, browseClayBubblegum).catalogAlert?.retry,
      store.retryAll
    )

    // retryAll retries both catalogs in one step and clears the alert while loading.
    let notifyCount = 0
    const unsub = store.subscribe(() => {
      notifyCount++
    })
    store.retryAll()
    assert.equal(themeLoads, 2)
    assert.equal(paletteLoads, 2)
    assert.equal(notifyCount, 1)
    assert.equal(store.getSnapshot().presetsStatus, "loading")
    assert.equal(store.getSnapshot().palettesStatus, "loading")
    assert.equal(readinessFor(store, browseClayBubblegum).catalogAlert, null)
    unsub()

    // Partial recovery: Presets succeeds while Palettes fails again.
    themeAttempts[1]!.resolve({ Linear: LINEAR, Clay: CLAY })
    paletteAttempts[1]!.reject(new Error("palettes still offline"))
    await Promise.resolve()
    const partial = readinessFor(store, browseClayBubblegum)
    assert.equal(partial.presetsStatus, "ready")
    assert.equal(partial.palettesStatus, "error")
    assert.equal(partial.activePresetReady, true)
    assert.equal(partial.activePaletteReady, false)
    assert.equal(partial.isResolvedReady, false)
    assert.equal(partial.catalogAlert?.kind, "palettes")
    assert.equal(partial.catalogAlert?.retry, store.retryPalettes)

    // Full recovery via retryAll retries only the failed Palette catalog.
    store.retryAll()
    assert.equal(themeLoads, 2)
    assert.equal(paletteLoads, 3)
    paletteAttempts[2]!.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    const recovered = readinessFor(store, browseClayBubblegum)
    assert.equal(recovered.presetsStatus, "ready")
    assert.equal(recovered.palettesStatus, "ready")
    assert.equal(recovered.activePresetReady, true)
    assert.equal(recovered.activePaletteReady, true)
    assert.equal(recovered.isResolvedReady, true)
    assert.equal(recovered.catalogAlert, null)
  })

  it("dismisses only the top banner while preserving error gating and auto-clears dismissal on Linear, empty Palette, or retry success", async () => {
    const themeAttempts = [
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
    ]
    const paletteAttempts = [
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
    ]
    let themeLoads = 0
    let paletteLoads = 0
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => themeAttempts[themeLoads++]!.promise,
      loadPalettes: () => paletteAttempts[paletteLoads++]!.promise,
    })

    const clayOnly: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    }
    const linearOnly: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    }
    const clayBubblegum: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    }

    // 1. Fail Presets, then dismiss top banner: error status and Export gating stay intact.
    store.ensureDemand(clayOnly)
    themeAttempts[0]!.reject(new Error("themes offline"))
    await Promise.resolve()
    assert.equal(readinessFor(store, clayOnly).catalogAlert?.kind, "presets")

    store.dismissCatalogAlert("presets")
    const dismissedPreset = readinessFor(store, clayOnly)
    assert.equal(dismissedPreset.catalogAlert, null)
    assert.equal(dismissedPreset.presetsStatus, "error")
    assert.equal(dismissedPreset.activePresetReady, false)
    assert.equal(dismissedPreset.isResolvedReady, false)

    // 2. Returning to Linear clears relevance and resets banner dismissal automatically.
    store.ensureDemand(linearOnly)
    assert.equal(readinessFor(store, linearOnly).activePresetReady, true)
    assert.equal(readinessFor(store, linearOnly).isResolvedReady, true)
    assert.equal(readinessFor(store, linearOnly).catalogAlert, null)

    // Re-selecting Clay immediately shows the Preset alert again (dismissal was reset, no duplicate fetch).
    store.ensureDemand(clayOnly)
    assert.equal(themeLoads, 1)
    assert.equal(readinessFor(store, clayOnly).presetsStatus, "error")
    assert.equal(readinessFor(store, clayOnly).activePresetReady, false)
    assert.equal(readinessFor(store, clayOnly).catalogAlert?.kind, "presets")

    // 3. Dismiss Preset-only banner, then trigger a Palette failure -> escalates to combined "both" alert.
    store.dismissCatalogAlert("presets")
    assert.equal(readinessFor(store, clayOnly).catalogAlert, null)
    store.ensureDemand(clayBubblegum)
    paletteAttempts[0]!.reject(new Error("palettes offline"))
    await Promise.resolve()
    assert.equal(readinessFor(store, clayBubblegum).catalogAlert?.kind, "both")
    assert.equal(
      readinessFor(store, clayBubblegum).catalogAlert?.retry,
      store.retryAll
    )

    // 4. Dismiss combined alert -> hides banner while keeping both errors and Export gating.
    store.dismissCatalogAlert("both")
    const dismissedBoth = readinessFor(store, clayBubblegum)
    assert.equal(dismissedBoth.catalogAlert, null)
    assert.equal(dismissedBoth.presetsStatus, "error")
    assert.equal(dismissedBoth.palettesStatus, "error")
    assert.equal(dismissedBoth.activePresetReady, false)
    assert.equal(dismissedBoth.activePaletteReady, false)
    assert.equal(dismissedBoth.isResolvedReady, false)

    // 5. Clearing palette to empty resets Palette dismissal (Preset stays dismissed).
    store.ensureDemand(clayOnly)
    assert.equal(readinessFor(store, clayOnly).activePaletteReady, true)
    assert.equal(readinessFor(store, clayOnly).catalogAlert, null)

    // Re-selecting Bubblegum re-surfaces the alert because Palette dismissal was reset.
    store.ensureDemand(clayBubblegum)
    assert.equal(paletteLoads, 1)
    assert.equal(readinessFor(store, clayBubblegum).catalogAlert?.kind, "both")

    // 6. Retry success clears errors, alert, and unlocks readiness.
    store.retryAll()
    themeAttempts[1]!.resolve({ Linear: LINEAR, Clay: CLAY })
    paletteAttempts[1]!.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    const recovered = readinessFor(store, clayBubblegum)
    assert.equal(recovered.presetsStatus, "ready")
    assert.equal(recovered.palettesStatus, "ready")
    assert.equal(recovered.isResolvedReady, true)
    assert.equal(recovered.catalogAlert, null)
  })

  it("keeps snapshots referentially stable across no-op calls and avoids fetching unneeded catalogs on retryAll", async () => {
    const themeAttempts = [
      deferred<Record<string, Theme>>(),
      deferred<Record<string, Theme>>(),
    ]
    let themeLoads = 0
    let paletteLoads = 0
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => themeAttempts[themeLoads++]!.promise,
      loadPalettes: () => {
        paletteLoads++
        return deferred<Record<string, Theme>>().promise
      },
    })

    let notifications = 0
    const unsubscribe = store.subscribe(() => {
      notifications++
    })

    const initial = store.getSnapshot()
    // Repeated identical demand is a no-op with identical snapshot reference.
    store.ensureDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot(), initial)
    assert.equal(notifications, 0)

    // Switching from Linear to Imported changes nothing in snapshot -> no re-render.
    store.ensureDemand({
      activePresetName: null,
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot(), initial)
    assert.equal(notifications, 0)

    // Fail Presets while Palettes are idle and unneeded -> retryAll must NOT load Palettes.
    const clayOnly: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    }
    store.ensureDemand(clayOnly)
    assert.equal(notifications, 1)
    themeAttempts[0]!.reject(new Error("offline"))
    await Promise.resolve()
    assert.equal(notifications, 2)

    // Unsubscribing stops notifications cleanly, and retryAll skips unneeded idle Palettes.
    unsubscribe()
    store.retryAll()
    assert.equal(themeLoads, 2)
    assert.equal(paletteLoads, 0)
    assert.equal(notifications, 2)

    // In-flight rejection after returning to Linear emits no spurious banner.
    const linearOnly: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    }
    store.ensureDemand(linearOnly)
    themeAttempts[1]!.reject(new Error("still offline"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(readinessFor(store, linearOnly).activePresetReady, true)
    assert.equal(readinessFor(store, linearOnly).catalogAlert, null)
  })

  it("transitions synchronous loader throws to error instead of wedging loading and allows subsequent retry", async () => {
    let themeCalls = 0
    let paletteCalls = 0
    const themeRetry = deferred<Record<string, Theme>>()
    const paletteRetry = deferred<Record<string, Theme>>()
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeCalls += 1
        if (themeCalls === 1) throw new Error("sync themes throw")
        return themeRetry.promise
      },
      loadPalettes: () => {
        paletteCalls += 1
        if (paletteCalls === 1) throw new Error("sync palettes throw")
        return paletteRetry.promise
      },
    })

    const demand: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    }
    store.ensureDemand(demand)
    assert.equal(themeCalls, 1)
    assert.equal(paletteCalls, 1)
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(store.getSnapshot().palettesStatus, "error")
    assert.equal(readinessFor(store, demand).catalogAlert?.kind, "both")

    // Retry recovers both cleanly
    store.retryAll()
    assert.equal(themeCalls, 2)
    assert.equal(paletteCalls, 2)
    assert.equal(store.getSnapshot().presetsStatus, "loading")
    assert.equal(store.getSnapshot().palettesStatus, "loading")

    themeRetry.resolve({ Linear: LINEAR, Clay: CLAY })
    paletteRetry.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "ready")
    assert.equal(store.getSnapshot().palettesStatus, "ready")
    assert.equal(readinessFor(store, demand).isResolvedReady, true)
  })

  it("returns explicit error export gates when catalogs are ready but active preset or palette is missing", async () => {
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => Promise.resolve({ Linear: LINEAR, Clay: CLAY }),
      loadPalettes: () => Promise.resolve({ Bubblegum: BUBBLEGUM }),
    })

    const missingPreset: CatalogDemand = {
      activePresetName: "GhostPreset",
      activePaletteName: "",
      needFullThemes: false,
    }
    const missingPalette: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "GhostPalette",
      needFullThemes: false,
    }
    const missingBoth: CatalogDemand = {
      activePresetName: "GhostPreset",
      activePaletteName: "GhostPalette",
      needFullThemes: false,
    }

    store.ensureDemand(missingBoth)
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "ready")
    assert.equal(store.getSnapshot().palettesStatus, "ready")

    const presetOnlyGate = getResolvedExportGate(
      readinessFor(store, missingPreset)
    )
    assert.equal(presetOnlyGate.kind, "error")
    assert.match(presetOnlyGate.message, /preset/i)
    assert.match(presetOnlyGate.message, /unavailable/i)
    assert.equal(presetOnlyGate.onRetry, undefined)

    const presetFontGate = getPresetExportGate(
      readinessFor(store, missingPreset)
    )
    assert.equal(presetFontGate.kind, "error")
    assert.match(presetFontGate.message, /unavailable/i)
    assert.equal(presetFontGate.onRetry, undefined)

    const paletteOnlyGate = getResolvedExportGate(
      readinessFor(store, missingPalette)
    )
    assert.equal(paletteOnlyGate.kind, "error")
    assert.match(paletteOnlyGate.message, /palette/i)
    assert.match(paletteOnlyGate.message, /unavailable/i)
    assert.equal(paletteOnlyGate.onRetry, undefined)

    const bothGate = getResolvedExportGate(readinessFor(store, missingBoth))
    assert.equal(bothGate.kind, "error")
    assert.match(bothGate.message, /preset/i)
    assert.match(bothGate.message, /palette/i)
    assert.match(bothGate.message, /unavailable/i)
    assert.equal(bothGate.onRetry, undefined)
  })

  it("resets dismissedPresets and dismissedPalettes when switching directly to a different non-default preset or palette", async () => {
    const themeAttempt = deferred<Record<string, Theme>>()
    const paletteAttempt = deferred<Record<string, Theme>>()
    let themeLoads = 0
    let paletteLoads = 0
    const store = createStudioCatalogs({
      defaultThemeName: "Linear",
      defaultTheme: LINEAR,
      loadThemes: () => {
        themeLoads += 1
        return themeAttempt.promise
      },
      loadPalettes: () => {
        paletteLoads += 1
        return paletteAttempt.promise
      },
    })

    const clayOnly: CatalogDemand = {
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    }
    const novaOnly: CatalogDemand = {
      activePresetName: "Nova",
      activePaletteName: "",
      needFullThemes: false,
    }
    const linearBubblegum: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    }
    const linearCandyland: CatalogDemand = {
      activePresetName: "Linear",
      activePaletteName: "Candyland",
      needFullThemes: false,
    }

    // Fail Presets on Clay and dismiss banner
    store.ensureDemand(clayOnly)
    themeAttempt.reject(new Error("themes offline"))
    await Promise.resolve()
    store.dismissCatalogAlert("presets")
    assert.equal(readinessFor(store, clayOnly).catalogAlert, null)

    // Switching directly to Nova resets dismissedPresets without refetching
    store.ensureDemand(novaOnly)
    assert.equal(themeLoads, 1)
    assert.equal(readinessFor(store, novaOnly).catalogAlert?.kind, "presets")

    // Fail Palettes on Bubblegum and dismiss banner
    store.ensureDemand(linearBubblegum)
    paletteAttempt.reject(new Error("palettes offline"))
    await Promise.resolve()
    store.dismissCatalogAlert("palettes")
    assert.equal(readinessFor(store, linearBubblegum).catalogAlert, null)

    // Switching directly to Candyland resets dismissedPalettes without refetching
    store.ensureDemand(linearCandyland)
    assert.equal(paletteLoads, 1)
    assert.equal(
      readinessFor(store, linearCandyland).catalogAlert?.kind,
      "palettes"
    )
  })
})
