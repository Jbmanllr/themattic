import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_PALETTE_VIEW_STORAGE_KEY,
  STUDIO_THEME_STORAGE_KEY,
  createBrowserDraftStorage,
  readStorage,
  studioThemePrefSchema,
  writeStorage,
} from "../../src/shell/storage.ts"

describe("Studio browser storage constants and preference schema", () => {
  it("exports canonical storage key names", () => {
    assert.equal(STUDIO_DRAFT_STORAGE_KEY, "themattic.studio.draft")
    assert.equal(STUDIO_DRAFT_RECOVERY_KEY, "themattic.studio.draft.recovery")
    assert.equal(STUDIO_THEME_STORAGE_KEY, "themattic.studio.theme")
    assert.equal(
      STUDIO_PALETTE_VIEW_STORAGE_KEY,
      "themattic.studio.paletteView"
    )
  })

  it("validates Studio chrome theme preference values", () => {
    assert.equal(studioThemePrefSchema.parse("light"), "light")
    assert.equal(studioThemePrefSchema.parse("dark"), "dark")
    assert.equal(studioThemePrefSchema.parse("match"), "match")
    assert.equal(studioThemePrefSchema.safeParse("system").success, false)
    assert.equal(studioThemePrefSchema.safeParse("").success, false)
    assert.equal(studioThemePrefSchema.safeParse(null).success, false)
  })

  it("reads and writes safely via readStorage/writeStorage and routes createBrowserDraftStorage to canonical keys", () => {
    const prevDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "localStorage"
    )
    const store = new Map<string, string>()
    let shouldThrow = false
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => {
          if (shouldThrow) throw new Error("SecurityError")
          return store.get(key) ?? null
        },
        setItem: (key: string, value: string) => {
          if (shouldThrow) throw new Error("QuotaExceededError")
          store.set(key, value)
        },
      },
    })

    try {
      assert.equal(readStorage(STUDIO_THEME_STORAGE_KEY), null)
      assert.equal(writeStorage(STUDIO_THEME_STORAGE_KEY, "dark"), true)
      assert.equal(readStorage(STUDIO_THEME_STORAGE_KEY), "dark")

      const draftStorage = createBrowserDraftStorage()
      assert.equal(draftStorage.readDraft(), null)
      draftStorage.writeDraft('{"v":1}')
      draftStorage.writeRecovery("raw-corrupt")
      assert.equal(draftStorage.readDraft(), '{"v":1}')
      assert.equal(store.get(STUDIO_DRAFT_STORAGE_KEY), '{"v":1}')
      assert.equal(store.get(STUDIO_DRAFT_RECOVERY_KEY), "raw-corrupt")

      // Best-effort preference helpers swallow throws; DraftStorage propagates them
      shouldThrow = true
      assert.equal(readStorage(STUDIO_THEME_STORAGE_KEY), null)
      assert.equal(writeStorage(STUDIO_THEME_STORAGE_KEY, "light"), false)
      assert.throws(() => draftStorage.readDraft(), /SecurityError/)
      assert.throws(() => draftStorage.writeDraft("x"), /QuotaExceededError/)
    } finally {
      if (prevDescriptor) {
        Object.defineProperty(globalThis, "localStorage", prevDescriptor)
      } else {
        Reflect.deleteProperty(globalThis, "localStorage")
      }
    }
  })
})
