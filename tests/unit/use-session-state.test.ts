import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { z } from "zod"
import {
  applySessionPatch,
  readInitialSessionState,
  reconcileSessionState,
  type KeyedSessionState,
  type VersionedSessionData,
} from "../../src/demos/useSessionState.ts"

const sampleSchema = z.object({
  count: z.number().int().default(0),
  filter: z.string().default("all"),
  saved: z.boolean().default(false),
})

type SampleState = z.infer<typeof sampleSchema>

function withMockSessionStorage(
  run: (controls: {
    readonly store: Map<string, string>
    setThrowRead: (value: boolean) => void
    setThrowWrite: (value: boolean) => void
  }) => void
) {
  const prevDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage"
  )
  const store = new Map<string, string>()
  let throwRead = false
  let throwWrite = false

  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem(key: string) {
        if (throwRead) throw new Error("SecurityError")
        return store.get(key) ?? null
      },
      setItem(key: string, value: string) {
        if (throwWrite) throw new Error("QuotaExceededError")
        store.set(key, value)
      },
    },
  })

  try {
    run({
      store,
      setThrowRead: (value) => {
        throwRead = value
      },
      setThrowWrite: (value) => {
        throwWrite = value
      },
    })
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, "sessionStorage", prevDescriptor)
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage")
    }
  }
}

describe("useSessionState helpers", () => {
  it("hydrates valid sessionStorage payloads with normalize and falls back with readError on corrupt or unreadable data", () => {
    withMockSessionStorage(({ store, setThrowRead }) => {
      const fallback = (): SampleState => ({
        count: 0,
        filter: "all",
        saved: false,
      })

      // Empty storage -> fallback + normalize, empty warning
      const empty = readInitialSessionState({
        key: "demo.state",
        schema: sampleSchema,
        fallback,
        normalize: (v) => ({ ...v, filter: v.filter.toUpperCase() }),
        readError: "Could not restore.",
      })
      assert.deepEqual(empty, {
        data: { count: 0, filter: "ALL", saved: false },
        warning: "",
      })

      // Stored valid payload -> parsed + normalized
      store.set(
        "demo.state",
        JSON.stringify({ count: 3, filter: "books", saved: true })
      )
      const hydrated = readInitialSessionState({
        key: "demo.state",
        schema: sampleSchema,
        fallback,
        normalize: (v) => ({ ...v, count: Math.max(v.count, 5) }),
        readError: "Could not restore.",
      })
      assert.deepEqual(hydrated, {
        data: { count: 5, filter: "books", saved: true },
        warning: "",
      })

      // Corrupt JSON -> fallback + readError
      store.set("demo.state", "{not-json")
      const corrupt = readInitialSessionState({
        key: "demo.state",
        schema: sampleSchema,
        fallback,
        readError: "Could not restore.",
      })
      assert.deepEqual(corrupt, {
        data: fallback(),
        warning: "Could not restore.",
      })

      // Schema mismatch -> fallback + readError
      store.set("demo.state", JSON.stringify({ count: "wrong-type" }))
      const invalid = readInitialSessionState({
        key: "demo.state",
        schema: sampleSchema,
        fallback,
        readError: "Could not restore.",
      })
      assert.deepEqual(invalid, {
        data: fallback(),
        warning: "Could not restore.",
      })

      // Throwing getItem -> fallback + readError
      setThrowRead(true)
      const blocked = readInitialSessionState({
        key: "demo.state",
        schema: sampleSchema,
        fallback,
        readError: "Could not restore.",
      })
      assert.deepEqual(blocked, {
        data: fallback(),
        warning: "Could not restore.",
      })
    })
  })

  it("merges consecutive same-tick updates via latestRef and functional updaters without stale-closure data loss", () => {
    withMockSessionStorage(({ store }) => {
      const initial: SampleState = { count: 0, filter: "all", saved: false }
      let committed: KeyedSessionState<SampleState> = {
        key: "demo.state",
        version: 0,
        initialData: initial,
        data: initial,
        warning: "",
      }
      const latestRef: { current: VersionedSessionData<SampleState> } = {
        current: { version: 0, data: initial },
      }
      const queuedUpdaters: Array<
        (prev: KeyedSessionState<SampleState>) => KeyedSessionState<SampleState>
      > = []
      const setState = (
        updater: (
          prev: KeyedSessionState<SampleState>
        ) => KeyedSessionState<SampleState>
      ) => {
        queuedUpdaters.push(updater)
      }

      // Three consecutive patches in the SAME event tick before React flushes setState
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { count: 1 },
          latestRef,
          setState,
        }),
        true
      )
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { filter: "table" },
          latestRef,
          setState,
        }),
        true
      )
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { saved: true, count: 2 },
          latestRef,
          setState,
        }),
        true
      )

      const expectedMerged: SampleState = {
        count: 2,
        filter: "table",
        saved: true,
      }

      // sessionStorage immediately has the fully merged state from all 3 calls
      assert.deepEqual(
        JSON.parse(store.get("demo.state") ?? "null"),
        expectedMerged
      )
      assert.deepEqual(latestRef.current, { version: 0, data: expectedMerged })

      // Flush queued React functional updaters (simulating StrictMode double-invocation per updater)
      for (const updater of queuedUpdaters) {
        const firstPass = updater(committed)
        const secondPass = updater(committed)
        assert.deepEqual(secondPass, firstPass)
        committed = secondPass
      }

      assert.deepEqual(committed, {
        key: "demo.state",
        version: 0,
        initialData: initial,
        data: expectedMerged,
        warning: "",
      })
    })
  })

  it("retains merged in-memory state and surfaces writeError on storage failures, then clears warning on recovery", () => {
    withMockSessionStorage(({ store, setThrowWrite }) => {
      const initial: SampleState = { count: 0, filter: "all", saved: false }
      let committed: KeyedSessionState<SampleState> = {
        key: "demo.state",
        version: 0,
        initialData: initial,
        data: initial,
        warning: "",
      }
      const latestRef: { current: VersionedSessionData<SampleState> } = {
        current: { version: 0, data: initial },
      }
      const setState = (
        updater: (
          prev: KeyedSessionState<SampleState>
        ) => KeyedSessionState<SampleState>
      ) => {
        committed = updater(committed)
      }

      setThrowWrite(true)
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { count: 4 },
          latestRef,
          setState,
          writeError: "Storage full.",
        }),
        false
      )
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { saved: true },
          latestRef,
          setState,
          writeError: "Storage full.",
        }),
        false
      )
      assert.equal(store.has("demo.state"), false)
      assert.deepEqual(committed, {
        key: "demo.state",
        version: 0,
        initialData: initial,
        data: { count: 4, filter: "all", saved: true },
        warning: "Storage full.",
      })

      // Once storage recovers, next patch persists full accumulated state and clears warning
      setThrowWrite(false)
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          version: 0,
          baseData: initial,
          patch: { filter: "floor" },
          latestRef,
          setState,
          writeError: "Storage full.",
        }),
        true
      )
      assert.deepEqual(committed, {
        key: "demo.state",
        version: 0,
        initialData: initial,
        data: { count: 4, filter: "floor", saved: true },
        warning: "",
      })
      assert.deepEqual(JSON.parse(store.get("demo.state") ?? "null"), {
        count: 4,
        filter: "floor",
        saved: true,
      })
    })
  })

  it("handles missing sessionStorage cleanly under SSR without surfacing readError or skipping normalize", () => {
    const prevDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "sessionStorage"
    )
    Reflect.deleteProperty(globalThis, "sessionStorage")
    try {
      const initial = readInitialSessionState({
        key: "demo.ssr",
        schema: sampleSchema,
        fallback: () => ({ count: 1, filter: "all", saved: false }),
        normalize: (v) => ({ ...v, filter: v.filter.toUpperCase() }),
        readError: "Should not appear under SSR.",
      })
      assert.deepEqual(initial, {
        data: { count: 1, filter: "ALL", saved: false },
        warning: "",
      })

      let committed: KeyedSessionState<SampleState> = {
        key: "demo.ssr",
        version: 0,
        initialData: initial.data,
        data: initial.data,
        warning: initial.warning,
      }
      const latestRef: { current: VersionedSessionData<SampleState> } = {
        current: { version: 0, data: initial.data },
      }
      const persisted = applySessionPatch({
        key: "demo.ssr",
        version: 0,
        baseData: initial.data,
        patch: { count: 2 },
        latestRef,
        setState: (updater) => {
          committed = updater(committed)
        },
        writeError: "Storage unavailable.",
      })
      assert.equal(persisted, false)
      assert.deepEqual(committed.data, {
        count: 2,
        filter: "ALL",
        saved: false,
      })
      assert.equal(committed.warning, "Storage unavailable.")
    } finally {
      if (prevDescriptor) {
        Object.defineProperty(globalThis, "sessionStorage", prevDescriptor)
      }
    }
  })

  it("re-hydrates state and isolates latestRef across dynamic key changes", () => {
    withMockSessionStorage(({ store }) => {
      const fallback = (): SampleState => ({
        count: 0,
        filter: "default",
        saved: false,
      })
      store.set(
        "demo.a",
        JSON.stringify({ count: 1, filter: "alpha", saved: false })
      )
      store.set(
        "demo.b",
        JSON.stringify({ count: 10, filter: "beta", saved: true })
      )

      // Initial mount on key "demo.a"
      let committed = reconcileSessionState(null, {
        key: "demo.a",
        schema: sampleSchema,
        fallback,
      })
      const latestRef: { current: VersionedSessionData<SampleState> } = {
        current: { version: committed.version, data: committed.data },
      }
      const setState = (
        updater: (
          prev: KeyedSessionState<SampleState>
        ) => KeyedSessionState<SampleState>
      ) => {
        committed = updater(committed)
      }

      // Same key reconciliation is a referential no-op
      assert.equal(
        reconcileSessionState(committed, {
          key: "demo.a",
          schema: sampleSchema,
          fallback,
        }),
        committed
      )

      // Mutate "demo.a" so latestRef holds version 0 data for "demo.a"
      assert.equal(
        applySessionPatch({
          key: "demo.a",
          version: committed.version,
          baseData: committed.initialData,
          patch: { count: 2, saved: true },
          latestRef,
          setState,
        }),
        true
      )
      assert.deepEqual(JSON.parse(store.get("demo.a") ?? "null"), {
        count: 2,
        filter: "alpha",
        saved: true,
      })

      // Switch to key "demo.b"
      const staleVersion = committed.version
      const staleBase = committed.initialData
      committed = reconcileSessionState(committed, {
        key: "demo.b",
        schema: sampleSchema,
        fallback,
        normalize: (v) => ({ ...v, filter: v.filter.toUpperCase() }),
      })
      assert.equal(committed.key, "demo.b")
      assert.equal(committed.version, 1)
      assert.deepEqual(committed.data, {
        count: 10,
        filter: "BETA",
        saved: true,
      })

      // First patch on "demo.b" must use "demo.b"'s hydrated data, NOT stale "demo.a" data from latestRef
      assert.equal(
        applySessionPatch({
          key: "demo.b",
          version: committed.version,
          baseData: committed.initialData,
          patch: { count: 11 },
          latestRef,
          setState,
        }),
        true
      )
      // Consecutive same-tick patch on "demo.b" merges cleanly via latestRef
      assert.equal(
        applySessionPatch({
          key: "demo.b",
          version: committed.version,
          baseData: committed.initialData,
          patch: { saved: false },
          latestRef,
          setState,
        }),
        true
      )
      assert.deepEqual(committed.data, {
        count: 11,
        filter: "BETA",
        saved: false,
      })
      assert.deepEqual(JSON.parse(store.get("demo.b") ?? "null"), {
        count: 11,
        filter: "BETA",
        saved: false,
      })
      // "demo.a" storage was never touched by "demo.b" writes
      assert.deepEqual(JSON.parse(store.get("demo.a") ?? "null"), {
        count: 2,
        filter: "alpha",
        saved: true,
      })

      // Stale closure from previous key/version is ignored without mutating storage, ref, or state
      assert.equal(
        applySessionPatch({
          key: "demo.a",
          version: staleVersion,
          baseData: staleBase,
          patch: { count: 999 },
          latestRef,
          setState,
        }),
        false
      )
      assert.deepEqual(JSON.parse(store.get("demo.a") ?? "null"), {
        count: 2,
        filter: "alpha",
        saved: true,
      })
      assert.deepEqual(committed.data, {
        count: 11,
        filter: "BETA",
        saved: false,
      })

      // Switching back to "demo.a" re-hydrates fresh persisted data with incremented version
      store.set(
        "demo.a",
        JSON.stringify({ count: 7, filter: "reloaded", saved: false })
      )
      committed = reconcileSessionState(committed, {
        key: "demo.a",
        schema: sampleSchema,
        fallback,
      })
      assert.equal(committed.version, 2)
      assert.deepEqual(committed.data, {
        count: 7,
        filter: "reloaded",
        saved: false,
      })
      assert.equal(
        applySessionPatch({
          key: "demo.a",
          version: committed.version,
          baseData: committed.initialData,
          patch: { saved: true },
          latestRef,
          setState,
        }),
        true
      )
      assert.deepEqual(JSON.parse(store.get("demo.a") ?? "null"), {
        count: 7,
        filter: "reloaded",
        saved: true,
      })
    })
  })

  it("catches SecurityError when accessing the sessionStorage getter itself throws", () => {
    const prevDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "sessionStorage"
    )
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError: access denied for this document")
      },
    })
    try {
      const initial = readInitialSessionState({
        key: "demo.blocked",
        schema: sampleSchema,
        fallback: () => ({ count: 2, filter: "safe", saved: false }),
        readError: "Storage access blocked.",
      })
      assert.deepEqual(initial, {
        data: { count: 2, filter: "safe", saved: false },
        warning: "Storage access blocked.",
      })

      let committed: KeyedSessionState<SampleState> = {
        key: "demo.blocked",
        version: 0,
        initialData: initial.data,
        data: initial.data,
        warning: initial.warning,
      }
      const latestRef: { current: VersionedSessionData<SampleState> } = {
        current: { version: 0, data: initial.data },
      }
      const persisted = applySessionPatch({
        key: "demo.blocked",
        version: 0,
        baseData: initial.data,
        patch: { count: 3 },
        latestRef,
        setState: (updater) => {
          committed = updater(committed)
        },
        writeError: "Storage blocked on write.",
      })
      assert.equal(persisted, false)
      assert.deepEqual(committed.data, {
        count: 3,
        filter: "safe",
        saved: false,
      })
      assert.equal(committed.warning, "Storage blocked on write.")
    } finally {
      if (prevDescriptor) {
        Object.defineProperty(globalThis, "sessionStorage", prevDescriptor)
      } else {
        Reflect.deleteProperty(globalThis, "sessionStorage")
      }
    }
  })
})
