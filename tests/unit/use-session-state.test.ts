import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { z } from "zod"
import {
  applySessionPatch,
  readInitialSessionState,
  type SessionSnapshot,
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
      let committed: SessionSnapshot<SampleState> = {
        data: initial,
        warning: "",
      }
      const latestRef = { current: initial }
      const queuedUpdaters: Array<
        (prev: SessionSnapshot<SampleState>) => SessionSnapshot<SampleState>
      > = []
      const setState = (
        updater: (
          prev: SessionSnapshot<SampleState>
        ) => SessionSnapshot<SampleState>
      ) => {
        queuedUpdaters.push(updater)
      }

      // Three consecutive patches in the SAME event tick before React flushes setState
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          patch: { count: 1 },
          latestRef,
          setState,
        }),
        true
      )
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          patch: { filter: "table" },
          latestRef,
          setState,
        }),
        true
      )
      assert.equal(
        applySessionPatch({
          key: "demo.state",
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
      assert.deepEqual(latestRef.current, expectedMerged)

      // Flush queued React functional updaters (simulating StrictMode double-invocation per updater)
      for (const updater of queuedUpdaters) {
        const firstPass = updater(committed)
        const secondPass = updater(committed)
        assert.deepEqual(secondPass, firstPass)
        committed = secondPass
      }

      assert.deepEqual(committed, {
        data: expectedMerged,
        warning: "",
      })
    })
  })

  it("retains merged in-memory state and surfaces writeError on storage failures, then clears warning on recovery", () => {
    withMockSessionStorage(({ store, setThrowWrite }) => {
      const initial: SampleState = { count: 0, filter: "all", saved: false }
      let committed: SessionSnapshot<SampleState> = {
        data: initial,
        warning: "",
      }
      const latestRef = { current: initial }
      const setState = (
        updater: (
          prev: SessionSnapshot<SampleState>
        ) => SessionSnapshot<SampleState>
      ) => {
        committed = updater(committed)
      }

      setThrowWrite(true)
      assert.equal(
        applySessionPatch({
          key: "demo.state",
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
          patch: { saved: true },
          latestRef,
          setState,
          writeError: "Storage full.",
        }),
        false
      )
      assert.equal(store.has("demo.state"), false)
      assert.deepEqual(committed, {
        data: { count: 4, filter: "all", saved: true },
        warning: "Storage full.",
      })

      // Once storage recovers, next patch persists full accumulated state and clears warning
      setThrowWrite(false)
      assert.equal(
        applySessionPatch({
          key: "demo.state",
          patch: { filter: "floor" },
          latestRef,
          setState,
          writeError: "Storage full.",
        }),
        true
      )
      assert.deepEqual(committed, {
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
})
