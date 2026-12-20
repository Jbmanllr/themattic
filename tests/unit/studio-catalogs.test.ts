import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Theme } from "@themattic/theme"
import { createStudioCatalogs } from "../../src/shell/studioCatalogs.ts"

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
    assert.deepEqual(snap.themes, { Linear: LINEAR })
    assert.deepEqual(snap.palettes, {})
    assert.equal(snap.presetsStatus, "idle")
    assert.equal(snap.palettesStatus, "idle")
    assert.equal(snap.activePresetReady, true)
    assert.equal(snap.activePaletteReady, true)
    assert.equal(snap.isResolvedReady, true)
    assert.equal(snap.catalogAlert, null)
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
    storeA.setDemand({
      activePresetName: null,
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(themeLoadsA, 0)
    assert.equal(storeA.getSnapshot().activePresetReady, true)
    assert.equal(storeA.getSnapshot().isResolvedReady, true)

    // Selecting a non-default Preset triggers one load and gates readiness.
    storeA.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(themeLoadsA, 1)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(storeA.getSnapshot().activePresetReady, false)
    assert.equal(storeA.getSnapshot().activePaletteReady, true)
    assert.equal(storeA.getSnapshot().isResolvedReady, false)

    // Switching to another Preset while in flight reuses the instance promise cache.
    storeA.setDemand({
      activePresetName: "Nova",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(themeLoadsA, 1)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(storeA.getSnapshot().activePresetReady, false)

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
    storeB.setDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: true,
    })
    assert.equal(themeLoadsB, 1)
    // Browsing /themes on Linear loads full Presets while Linear stays ready.
    assert.equal(storeB.getSnapshot().presetsStatus, "loading")
    assert.equal(storeB.getSnapshot().activePresetReady, true)
    assert.equal(storeB.getSnapshot().isResolvedReady, true)

    // Resolving storeB does not affect storeA.
    themesDeferredB.resolve({ Clay: CLAY })
    await Promise.resolve()
    assert.equal(storeB.getSnapshot().presetsStatus, "ready")
    assert.equal(storeB.getSnapshot().themes.Linear, LINEAR)
    assert.equal(storeB.getSnapshot().themes.Clay, CLAY)
    assert.equal(storeA.getSnapshot().presetsStatus, "loading")
    assert.equal(storeA.getSnapshot().activePresetReady, false)

    // Resolving storeA unlocks Nova and does not refetch on further switches.
    themesDeferredA.resolve({ Linear: LINEAR, Clay: CLAY, Nova: NOVA })
    await Promise.resolve()
    assert.equal(storeA.getSnapshot().presetsStatus, "ready")
    assert.equal(storeA.getSnapshot().activePresetReady, true)
    assert.equal(storeA.getSnapshot().isResolvedReady, true)
    assert.equal(storeA.getSnapshot().themes.Nova, NOVA)

    storeA.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: true,
    })
    assert.equal(themeLoadsA, 1)
    assert.equal(storeA.getSnapshot().activePresetReady, true)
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
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    })
    assert.equal(paletteLoads, 1)
    assert.equal(store.getSnapshot().palettesStatus, "loading")
    assert.equal(store.getSnapshot().activePresetReady, true)
    assert.equal(store.getSnapshot().activePaletteReady, false)
    assert.equal(store.getSnapshot().isResolvedReady, false)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Switching to another Palette while in flight reuses the instance promise.
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "Candyland",
      needFullThemes: false,
    })
    assert.equal(paletteLoads, 1)

    // Rejecting enters symmetric error state with catalogAlert + retryPalettes.
    attempt1.reject(new Error("chunk failed"))
    await Promise.resolve()
    const errored = store.getSnapshot()
    assert.equal(errored.palettesStatus, "error")
    assert.equal(errored.activePresetReady, true)
    assert.equal(errored.activePaletteReady, false)
    assert.equal(errored.isResolvedReady, false)
    assert.ok(errored.catalogAlert)
    assert.equal(errored.catalogAlert.kind, "palettes")
    assert.equal(errored.catalogAlert.retry, store.retryPalettes)

    // Switching back to Bubblegum while errored does not spam automatic retries.
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    })
    assert.equal(paletteLoads, 1)
    assert.equal(store.getSnapshot().palettesStatus, "error")

    // Explicit retryPalettes transitions error -> loading -> ready and clears alert.
    store.retryPalettes()
    assert.equal(paletteLoads, 2)
    assert.equal(store.getSnapshot().palettesStatus, "loading")
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Calling retryPalettes while already loading is a no-op.
    store.retryPalettes()
    assert.equal(paletteLoads, 2)

    attempt2.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    const ready = store.getSnapshot()
    assert.equal(ready.palettesStatus, "ready")
    assert.equal(ready.activePresetReady, true)
    assert.equal(ready.activePaletteReady, true)
    assert.equal(ready.isResolvedReady, true)
    assert.equal(ready.catalogAlert, null)
    assert.equal(ready.palettes.Bubblegum, BUBBLEGUM)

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

    // Demand non-default Preset and fail it.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    attempt1.reject(new Error("presets offline"))
    await Promise.resolve()

    const errored = store.getSnapshot()
    assert.equal(errored.presetsStatus, "error")
    assert.equal(errored.activePresetReady, false)
    assert.equal(errored.isResolvedReady, false)
    assert.ok(errored.catalogAlert)
    assert.equal(errored.catalogAlert.kind, "presets")
    assert.equal(errored.catalogAlert.retry, store.retryPresets)

    // Browsing /themes suppresses the top banner when only Presets failed.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: true,
    })
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(store.getSnapshot().activePresetReady, false)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Leaving /themes restores the top banner while Clay is still active.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot().catalogAlert?.kind, "presets")

    // Returning to /themes on Linear still keeps presetsStatus="error" with suppressed top banner.
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: true,
    })
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(store.getSnapshot().activePresetReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // retryPresets recovers Presets cleanly.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: true,
    })
    store.retryPresets()
    assert.equal(themeLoads, 2)
    assert.equal(store.getSnapshot().presetsStatus, "loading")
    attempt2.resolve({ Linear: LINEAR, Clay: CLAY })
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "ready")
    assert.equal(store.getSnapshot().activePresetReady, true)
    assert.equal(store.getSnapshot().isResolvedReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Palette-only error on /themes is NOT suppressed because /themes inline Retry only covers Presets.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: true,
    })
    paletteFailure.reject(new Error("palettes offline"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().catalogAlert?.kind, "palettes")
    assert.equal(store.getSnapshot().catalogAlert?.retry, store.retryPalettes)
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

    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    })
    assert.equal(themeLoads, 1)
    assert.equal(paletteLoads, 1)

    // First failure: Presets -> single preset alert.
    themeAttempts[0]!.reject(new Error("themes failed"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().catalogAlert?.kind, "presets")

    // Second failure: Palettes -> upgrades to a single combined alert with retryAll (no clobbering).
    paletteAttempts[0]!.reject(new Error("palettes failed"))
    await Promise.resolve()
    const bothFailed = store.getSnapshot()
    assert.equal(bothFailed.presetsStatus, "error")
    assert.equal(bothFailed.palettesStatus, "error")
    assert.equal(bothFailed.activePresetReady, false)
    assert.equal(bothFailed.activePaletteReady, false)
    assert.equal(bothFailed.isResolvedReady, false)
    assert.ok(bothFailed.catalogAlert)
    assert.equal(bothFailed.catalogAlert.kind, "both")
    assert.equal(bothFailed.catalogAlert.retry, store.retryAll)

    // Even on /themes, a dual failure is NOT suppressed because Palettes also failed.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: true,
    })
    assert.equal(store.getSnapshot().catalogAlert?.kind, "both")
    assert.equal(store.getSnapshot().catalogAlert?.retry, store.retryAll)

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
    assert.equal(store.getSnapshot().catalogAlert, null)
    unsub()

    // Partial recovery: Presets succeeds while Palettes fails again.
    themeAttempts[1]!.resolve({ Linear: LINEAR, Clay: CLAY })
    paletteAttempts[1]!.reject(new Error("palettes still offline"))
    await Promise.resolve()
    const partial = store.getSnapshot()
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
    const recovered = store.getSnapshot()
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

    // 1. Fail Presets, then dismiss top banner: error status and Export gating stay intact.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    themeAttempts[0]!.reject(new Error("themes offline"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().catalogAlert?.kind, "presets")

    store.dismissCatalogAlert()
    const dismissedPreset = store.getSnapshot()
    assert.equal(dismissedPreset.catalogAlert, null)
    assert.equal(dismissedPreset.presetsStatus, "error")
    assert.equal(dismissedPreset.activePresetReady, false)
    assert.equal(dismissedPreset.isResolvedReady, false)

    // 2. Returning to Linear clears relevance and resets banner dismissal automatically.
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot().activePresetReady, true)
    assert.equal(store.getSnapshot().isResolvedReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Re-selecting Clay immediately shows the Preset alert again (dismissal was reset, no duplicate fetch).
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(themeLoads, 1)
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(store.getSnapshot().activePresetReady, false)
    assert.equal(store.getSnapshot().catalogAlert?.kind, "presets")

    // 3. Dismiss Preset-only banner, then trigger a Palette failure -> escalates to combined "both" alert.
    store.dismissCatalogAlert()
    assert.equal(store.getSnapshot().catalogAlert, null)
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    })
    paletteAttempts[0]!.reject(new Error("palettes offline"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().catalogAlert?.kind, "both")
    assert.equal(store.getSnapshot().catalogAlert?.retry, store.retryAll)

    // 4. Dismiss combined alert -> hides banner while keeping both errors and Export gating.
    store.dismissCatalogAlert()
    const dismissedBoth = store.getSnapshot()
    assert.equal(dismissedBoth.catalogAlert, null)
    assert.equal(dismissedBoth.presetsStatus, "error")
    assert.equal(dismissedBoth.palettesStatus, "error")
    assert.equal(dismissedBoth.activePresetReady, false)
    assert.equal(dismissedBoth.activePaletteReady, false)
    assert.equal(dismissedBoth.isResolvedReady, false)

    // 5. Clearing palette to empty resets Palette dismissal (Preset stays dismissed).
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot().activePaletteReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)

    // Re-selecting Bubblegum re-surfaces the alert because Palette dismissal was reset.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "Bubblegum",
      needFullThemes: false,
    })
    assert.equal(paletteLoads, 1)
    assert.equal(store.getSnapshot().catalogAlert?.kind, "both")

    // 6. Retry success clears errors, alert, and unlocks readiness.
    store.retryAll()
    themeAttempts[1]!.resolve({ Linear: LINEAR, Clay: CLAY })
    paletteAttempts[1]!.resolve({ Bubblegum: BUBBLEGUM })
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "ready")
    assert.equal(store.getSnapshot().palettesStatus, "ready")
    assert.equal(store.getSnapshot().isResolvedReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)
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
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    })
    store.dismissCatalogAlert()
    assert.equal(store.getSnapshot(), initial)
    assert.equal(notifications, 0)

    // Switching from Linear to Imported changes nothing in snapshot -> no re-render.
    store.setDemand({
      activePresetName: null,
      activePaletteName: "",
      needFullThemes: false,
    })
    assert.equal(store.getSnapshot(), initial)
    assert.equal(notifications, 0)

    // Fail Presets while Palettes are idle and unneeded -> retryAll must NOT load Palettes.
    store.setDemand({
      activePresetName: "Clay",
      activePaletteName: "",
      needFullThemes: false,
    })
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
    store.setDemand({
      activePresetName: "Linear",
      activePaletteName: "",
      needFullThemes: false,
    })
    themeAttempts[1]!.reject(new Error("still offline"))
    await Promise.resolve()
    assert.equal(store.getSnapshot().presetsStatus, "error")
    assert.equal(store.getSnapshot().activePresetReady, true)
    assert.equal(store.getSnapshot().catalogAlert, null)
  })
})
