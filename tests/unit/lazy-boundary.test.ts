import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import {
  LazyErrorBoundary,
  createRetryableLazy,
  type LazyModule,
} from "../../src/lib/lazy.ts"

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

function SampleView({ label }: { readonly label: string }) {
  return createElement("span", null, label)
}

describe("createRetryableLazy", () => {
  it("caches in-flight and resolved preload promises, clears cache on rejection, and swaps React.lazy wrapper on reset", async () => {
    const attempt1 = deferred<LazyModule<{ readonly label: string }>>()
    const attempt2 = deferred<LazyModule<{ readonly label: string }>>()
    let calls = 0
    const lazyRef = createRetryableLazy(() => {
      calls += 1
      return calls === 1 ? attempt1.promise : attempt2.promise
    })

    const comp1 = lazyRef.getComponent()
    assert.equal(lazyRef.getComponent(), comp1)
    assert.equal(lazyRef.getGeneration(), 0)

    // Deduplicates concurrent preload calls while in flight
    const p1 = lazyRef.preload()
    const p2 = lazyRef.preload()
    assert.equal(p1, p2)
    assert.equal(calls, 1)

    // Rejection clears the cached promise and swaps out the rejected React.lazy wrapper immediately
    attempt1.reject(new Error("chunk offline"))
    await assert.rejects(p1, /chunk offline/)
    assert.equal(lazyRef.getGeneration(), 1)
    const compAfterReject = lazyRef.getComponent()
    assert.notEqual(compAfterReject, comp1)

    // Explicit reset also increments generation and creates a fresh React.lazy wrapper
    const nextGen = lazyRef.reset()
    assert.equal(nextGen, 2)
    assert.equal(lazyRef.getGeneration(), 2)
    const comp2 = lazyRef.getComponent()
    assert.notEqual(comp2, compAfterReject)
    assert.equal(lazyRef.getComponent(), comp2)

    // Retry succeeds and stays cached across repeated preloads
    const p3 = lazyRef.preload()
    assert.equal(calls, 2)
    attempt2.resolve({ default: SampleView })
    const mod = await p3
    assert.equal(mod.default, SampleView)
    assert.equal(await lazyRef.preload(), mod)
    assert.equal(calls, 2)
  })

  it("handles synchronous loader throws, suppresses unhandled rejections in warm(), and prevents stale rejections from clearing a newer retry", async () => {
    let calls = 0
    const staleAttempt = deferred<LazyModule<{ readonly label: string }>>()
    const freshAttempt = deferred<LazyModule<{ readonly label: string }>>()

    const lazyRef = createRetryableLazy(() => {
      calls += 1
      if (calls === 1) {
        throw new Error("sync import failure")
      }
      if (calls === 2) {
        return staleAttempt.promise
      }
      return freshAttempt.promise
    })

    // warm() absorbs synchronous throw / rejected promise without unhandled rejection
    lazyRef.warm()
    await Promise.resolve()
    assert.equal(calls, 1)

    // Start attempt 2, then reset and start attempt 3 before attempt 2 rejects
    const pStale = lazyRef.preload()
    assert.equal(calls, 2)
    lazyRef.reset()
    const pFresh = lazyRef.preload()
    assert.equal(calls, 3)

    // Stale rejection must NOT clear attempt 3's cached promise
    staleAttempt.reject(new Error("stale failure"))
    await assert.rejects(pStale, /stale failure/)
    assert.equal(lazyRef.preload(), pFresh)
    assert.equal(calls, 3)

    freshAttempt.resolve({ default: SampleView })
    const resolved = await pFresh
    assert.equal(resolved.default, SampleView)
  })
})

describe("LazyErrorBoundary", () => {
  it("renders children normally, catches errors with static or render-prop fallback, invokes onError/onRetry, and resets on resetKey change", () => {
    const okMarkup = renderToStaticMarkup(
      createElement(
        LazyErrorBoundary,
        { fallback: createElement("p", null, "failed") },
        createElement("div", null, "loaded")
      )
    )
    assert.equal(okMarkup, "<div>loaded</div>")

    const errors: unknown[] = []
    let retryCount = 0
    const boundary = new LazyErrorBoundary({
      resetKey: "tab-a",
      onError: (err) => errors.push(err),
      onRetry: () => {
        retryCount += 1
      },
      fallback: ({ error, retry }) =>
        createElement(
          "button",
          {
            type: "button",
            "data-error": String(error),
            onClick: retry,
          },
          "Retry"
        ),
      children: createElement("span", null, "healthy"),
    })

    // Simulate React lifecycle on throw (including falsy throw values)
    const derived = LazyErrorBoundary.getDerivedStateFromError("chunk-failed")
    boundary.state = { ...boundary.state, ...derived }
    boundary.componentDidCatch("chunk-failed")
    assert.deepEqual(errors, ["chunk-failed"])

    const renderedFallback = boundary.render() as {
      readonly props: {
        readonly "data-error": string
        readonly onClick: () => void
      }
    }
    assert.equal(renderedFallback.props["data-error"], "chunk-failed")

    // Triggering retry invokes onRetry and resets error state
    let nextState: typeof boundary.state | null = null
    boundary.setState = ((partial: Partial<typeof boundary.state>) => {
      nextState = { ...boundary.state, ...partial }
      boundary.state = nextState
    }) as typeof boundary.setState
    renderedFallback.props.onClick()
    assert.equal(retryCount, 1)
    assert.equal(boundary.state.hasError, false)
    assert.equal(boundary.state.error, null)
    assert.equal(
      renderToStaticMarkup(boundary.render() as ReactNode),
      "<span>healthy</span>"
    )

    // Error state also resets automatically when resetKey changes
    boundary.state = {
      ...boundary.state,
      ...LazyErrorBoundary.getDerivedStateFromError(null),
    }
    assert.equal(boundary.state.hasError, true)
    const unchanged = LazyErrorBoundary.getDerivedStateFromProps(
      { resetKey: "tab-a", children: null },
      boundary.state
    )
    assert.equal(unchanged, null)
    const resetState = LazyErrorBoundary.getDerivedStateFromProps(
      { resetKey: "tab-b", children: null },
      boundary.state
    )
    assert.deepEqual(resetState, {
      hasError: false,
      error: null,
      resetKey: "tab-b",
    })
  })
})
