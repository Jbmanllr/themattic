import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { act, createElement, Suspense, useState, type ReactNode } from "react"
import { createRoot, type Container } from "react-dom/client"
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

class FakeDomNode {
  readonly nodeType: number
  readonly nodeName: string
  readonly ownerDocument: FakeDomDocument | null
  parentNode: FakeDomNode | null = null
  readonly childNodes: FakeDomNode[] = []
  nodeValue: string | null = null

  constructor(
    nodeType: number,
    nodeName: string,
    ownerDocument: FakeDomDocument | null
  ) {
    this.nodeType = nodeType
    this.nodeName = nodeName
    this.ownerDocument = ownerDocument
  }

  get firstChild(): FakeDomNode | null {
    return this.childNodes[0] ?? null
  }

  get lastChild(): FakeDomNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null
  }

  get nextSibling(): FakeDomNode | null {
    if (!this.parentNode) return null
    const idx = this.parentNode.childNodes.indexOf(this)
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] ?? null) : null
  }

  get previousSibling(): FakeDomNode | null {
    if (!this.parentNode) return null
    const idx = this.parentNode.childNodes.indexOf(this)
    return idx > 0 ? (this.parentNode.childNodes[idx - 1] ?? null) : null
  }

  appendChild(child: FakeDomNode): FakeDomNode {
    return this.insertBefore(child, null)
  }

  insertBefore(child: FakeDomNode, before: FakeDomNode | null): FakeDomNode {
    if (child.nodeType === 11) {
      while (child.childNodes.length > 0) {
        this.insertBefore(child.childNodes[0]!, before)
      }
      return child
    }
    if (child.parentNode) {
      child.parentNode.removeChild(child)
    }
    child.parentNode = this
    if (before === null) {
      this.childNodes.push(child)
    } else {
      const idx = this.childNodes.indexOf(before)
      if (idx === -1) {
        this.childNodes.push(child)
      } else {
        this.childNodes.splice(idx, 0, child)
      }
    }
    return child
  }

  removeChild(child: FakeDomNode): FakeDomNode {
    const idx = this.childNodes.indexOf(child)
    if (idx !== -1) {
      this.childNodes.splice(idx, 1)
      child.parentNode = null
    }
    return child
  }

  get textContent(): string {
    if (this.nodeType === 3) return this.nodeValue ?? ""
    if (this.nodeType === 8) return ""
    return this.childNodes.map((child) => child.textContent).join("")
  }

  set textContent(value: string) {
    for (const child of [...this.childNodes]) {
      this.removeChild(child)
    }
    if (value !== "" && this.ownerDocument) {
      this.appendChild(this.ownerDocument.createTextNode(value))
    }
  }
}

class FakeDomElement extends FakeDomNode {
  readonly tagName: string
  readonly namespaceURI = "http://www.w3.org/1999/xhtml"
  readonly style: Record<string, string> = {}
  readonly attributes = new Map<string, string>()

  constructor(tagName: string, ownerDocument: FakeDomDocument) {
    const upper = tagName.toUpperCase()
    super(1, upper, ownerDocument)
    this.tagName = upper
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, String(value))
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name)
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }

  addEventListener(): void {}
  removeEventListener(): void {}
}

class FakeDomDocument extends FakeDomNode {
  readonly documentElement: FakeDomElement
  readonly head: FakeDomElement
  readonly body: FakeDomElement
  readonly activeElement: FakeDomElement | null = null
  defaultView: Record<string, unknown> | null = null

  constructor() {
    super(9, "#document", null)
    this.documentElement = new FakeDomElement("html", this)
    this.head = new FakeDomElement("head", this)
    this.body = new FakeDomElement("body", this)
    this.documentElement.appendChild(this.head)
    this.documentElement.appendChild(this.body)
    this.appendChild(this.documentElement)
  }

  createElement(tagName: string): FakeDomElement {
    return new FakeDomElement(tagName, this)
  }

  createElementNS(_ns: string, tagName: string): FakeDomElement {
    return new FakeDomElement(tagName, this)
  }

  createTextNode(data: string): FakeDomNode {
    const node = new FakeDomNode(3, "#text", this)
    node.nodeValue = String(data)
    return node
  }

  createComment(data: string): FakeDomNode {
    const node = new FakeDomNode(8, "#comment", this)
    node.nodeValue = String(data)
    return node
  }

  createDocumentFragment(): FakeDomNode {
    return new FakeDomNode(11, "#document-fragment", this)
  }

  addEventListener(): void {}
  removeEventListener(): void {}
}

async function withReactDomContainer(
  run: (container: FakeDomElement) => Promise<void>
): Promise<void> {
  const doc = new FakeDomDocument()
  class FakeIFrameElement extends FakeDomElement {}
  const win: Record<string, unknown> = {
    document: doc,
    Element: FakeDomElement,
    HTMLElement: FakeDomElement,
    HTMLIFrameElement: FakeIFrameElement,
    Node: {
      ELEMENT_NODE: 1,
      TEXT_NODE: 3,
      COMMENT_NODE: 8,
      DOCUMENT_NODE: 9,
      DOCUMENT_FRAGMENT_NODE: 11,
    },
    navigator: { userAgent: "node" },
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  doc.defaultView = win

  const overrides: readonly (readonly [string, unknown])[] = [
    ["window", win],
    ["document", doc],
    ["Element", FakeDomElement],
    ["HTMLElement", FakeDomElement],
    ["Node", win.Node],
    ["IS_REACT_ACT_ENVIRONMENT", true],
  ]
  const previous = new Map<string, PropertyDescriptor | undefined>()
  for (const [key, value] of overrides) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    })
  }

  const container = doc.createElement("div")
  doc.body.appendChild(container)
  try {
    await run(container)
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) {
        Object.defineProperty(globalThis, key, descriptor)
      } else {
        Reflect.deleteProperty(globalThis, key)
      }
    }
  }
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

    // Rejection after getComponent() keeps the React.lazy wrapper and rejected
    // promise intact so React 19 propagates the error to LazyErrorBoundary.
    attempt1.reject(new Error("chunk offline"))
    await assert.rejects(p1, /chunk offline/)
    assert.equal(lazyRef.getGeneration(), 0)
    assert.equal(lazyRef.getComponent(), comp1)
    assert.equal(lazyRef.preload(), p1)

    // Explicit reset increments generation and creates a fresh React.lazy wrapper
    const nextGen = lazyRef.reset()
    assert.equal(nextGen, 1)
    assert.equal(lazyRef.getGeneration(), 1)
    const comp2 = lazyRef.getComponent()
    assert.notEqual(comp2, comp1)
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

  it("propagates async RetryableLazyComponent rejections to LazyErrorBoundary without looping and recovers on reset + retry", async () => {
    await withReactDomContainer(async (container) => {
      const attempt1 = deferred<LazyModule<{ readonly label: string }>>()
      const attempt2 = deferred<LazyModule<{ readonly label: string }>>()
      let calls = 0
      const lazyRef = createRetryableLazy(() => {
        calls += 1
        if (calls === 1) return attempt1.promise
        if (calls === 2) return attempt2.promise
        return Promise.reject(new Error(`unexpected retry loop call #${calls}`))
      })
      const LazySample = lazyRef.Component

      const boundaryErrors: unknown[] = []
      const caughtByRoot: unknown[] = []
      let retryAction: (() => void) | null = null

      const root = createRoot(container as unknown as Container, {
        onCaughtError: (error) => {
          caughtByRoot.push(error)
        },
      })

      try {
        await act(async () => {
          root.render(
            createElement(
              LazyErrorBoundary,
              {
                onError: (error) => {
                  boundaryErrors.push(error)
                  lazyRef.reset()
                },
                onRetry: () => {
                  lazyRef.reset()
                },
                fallback: ({ retry }) => {
                  retryAction = retry
                  return createElement("p", null, "chunk-error-fallback")
                },
              },
              createElement(
                Suspense,
                { fallback: createElement("p", null, "loading-chunk") },
                createElement(LazySample, { label: "loaded-view" })
              )
            )
          )
        })

        assert.equal(calls, 1)
        assert.equal(container.textContent, "loading-chunk")

        // Reject attempt 1: React 19 must propagate directly to LazyErrorBoundary
        // with ZERO extra loader invocations (no infinite Suspense retry loop).
        await act(async () => {
          attempt1.reject(new Error("network offline"))
          await Promise.resolve()
        })

        assert.equal(
          calls,
          1,
          "expected exactly 1 loader call before explicit retry (no Suspense loop)"
        )
        assert.equal(boundaryErrors.length, 1)
        assert.equal(caughtByRoot.length, 1)
        assert.equal(container.textContent, "chunk-error-fallback")
        assert.ok(retryAction, "expected LazyErrorBoundary fallback retry fn")

        // Explicit retry invokes loader a second time and renders loaded view.
        await act(async () => {
          retryAction!()
        })
        assert.equal(calls, 2)
        assert.equal(container.textContent, "loading-chunk")

        await act(async () => {
          attempt2.resolve({ default: SampleView })
          await Promise.resolve()
        })

        assert.equal(calls, 2)
        assert.equal(container.textContent, "loaded-view")
      } finally {
        await act(async () => {
          root.unmount()
        })
      }
    })
  })

  it("clears failed warm() preloads before mount, yet keeps mounted in-flight warm() rejections intact for LazyErrorBoundary", async () => {
    await withReactDomContainer(async (container) => {
      // Case 1: warm() rejects BEFORE getComponent()/mount -> auto-clears cache
      let preMountCalls = 0
      const preMountLazy = createRetryableLazy<{ readonly label: string }>(
        () => {
          preMountCalls += 1
          if (preMountCalls === 1) {
            return Promise.reject(new Error("warm failed early"))
          }
          return Promise.resolve({ default: SampleView })
        }
      )

      preMountLazy.warm()
      await new Promise((resolve) => setTimeout(resolve, 0))
      assert.equal(preMountCalls, 1)

      const PreMountView = preMountLazy.Component
      const root1 = createRoot(container as unknown as Container)
      try {
        await act(async () => {
          root1.render(
            createElement(
              LazyErrorBoundary,
              { fallback: createElement("p", null, "unexpected-error") },
              createElement(
                Suspense,
                { fallback: createElement("p", null, "loading") },
                createElement(PreMountView, { label: "recovered-after-warm" })
              )
            )
          )
        })
        assert.equal(preMountCalls, 2)
        assert.equal(container.textContent, "recovered-after-warm")
      } finally {
        await act(async () => {
          root1.unmount()
        })
      }

      // Case 2: warm() starts before mount, mount attaches while in flight, then rejects
      const warmAttempt = deferred<LazyModule<{ readonly label: string }>>()
      let inFlightCalls = 0
      const inFlightLazy = createRetryableLazy<{ readonly label: string }>(
        () => {
          inFlightCalls += 1
          if (inFlightCalls === 1) return warmAttempt.promise
          return Promise.resolve({ default: SampleView })
        }
      )

      inFlightLazy.warm()
      assert.equal(inFlightCalls, 1)

      const InFlightView = inFlightLazy.Component
      const errors: unknown[] = []
      let retryFn: (() => void) | null = null
      const root2 = createRoot(container as unknown as Container, {
        onCaughtError: () => {},
      })
      try {
        await act(async () => {
          root2.render(
            createElement(
              LazyErrorBoundary,
              {
                onError: (err) => {
                  errors.push(err)
                  inFlightLazy.reset()
                },
                fallback: ({ retry }) => {
                  retryFn = retry
                  return createElement("p", null, "in-flight-error")
                },
              },
              createElement(
                Suspense,
                { fallback: createElement("p", null, "loading") },
                createElement(InFlightView, { label: "retried-ok" })
              )
            )
          )
        })
        assert.equal(inFlightCalls, 1)
        assert.equal(container.textContent, "loading")

        await act(async () => {
          warmAttempt.reject(new Error("warm failed after mount"))
          await Promise.resolve()
        })
        assert.equal(inFlightCalls, 1)
        assert.equal(errors.length, 1)
        assert.equal(container.textContent, "in-flight-error")

        await act(async () => {
          retryFn!()
        })
        assert.equal(inFlightCalls, 2)
        assert.equal(container.textContent, "retried-ok")
      } finally {
        await act(async () => {
          root2.unmount()
        })
      }
    })
  })

  it("supports silent popup reset in onError so the next open retries cleanly without looping", async () => {
    await withReactDomContainer(async (container) => {
      const attempt1 = deferred<LazyModule<{ readonly label: string }>>()
      const attempt2 = deferred<LazyModule<{ readonly label: string }>>()
      let calls = 0
      const popupLazy = createRetryableLazy(() => {
        calls += 1
        if (calls === 1) return attempt1.promise
        if (calls === 2) return attempt2.promise
        return Promise.reject(new Error(`unexpected retry call #${calls}`))
      })
      const PopupView = popupLazy.Component

      let triggerOpen!: () => void
      function PopupHost() {
        const [attempt, setAttempt] = useState(0)
        triggerOpen = () => {
          setAttempt((n) => n + 1)
        }
        const trigger = createElement("button", { type: "button" }, "Open")
        if (attempt === 0) return trigger
        return createElement(
          LazyErrorBoundary,
          {
            key: attempt,
            fallback: trigger,
            onError: () => {
              popupLazy.reset()
              setAttempt((cur) => (cur === attempt ? 0 : cur))
            },
          },
          createElement(
            Suspense,
            { fallback: trigger },
            createElement(PopupView, { label: "popup-ready" })
          )
        )
      }

      const root = createRoot(container as unknown as Container, {
        onCaughtError: () => {},
      })
      try {
        await act(async () => {
          root.render(createElement(PopupHost))
        })
        assert.equal(calls, 0)
        assert.equal(container.textContent, "Open")

        // First open rejects -> silently resets to closed trigger with 1 loader call
        await act(async () => {
          triggerOpen()
        })
        assert.equal(calls, 1)

        await act(async () => {
          attempt1.reject(new Error("popup chunk failed"))
          await Promise.resolve()
        })
        assert.equal(calls, 1)
        assert.equal(container.textContent, "Open")

        // Second open triggers a fresh attempt and succeeds
        await act(async () => {
          triggerOpen()
        })
        assert.equal(calls, 2)

        await act(async () => {
          attempt2.resolve({ default: SampleView })
          await Promise.resolve()
        })
        assert.equal(calls, 2)
        assert.equal(container.textContent, "popup-ready")
      } finally {
        await act(async () => {
          root.unmount()
        })
      }
    })
  })

  it("isolates a nested retryable lazy failure from an outer boundary and recovers on inner retry", async () => {
    await withReactDomContainer(async (container) => {
      const innerAttempt1 = deferred<LazyModule<{ readonly label: string }>>()
      const innerAttempt2 = deferred<LazyModule<{ readonly label: string }>>()
      let innerCalls = 0
      const innerLazy = createRetryableLazy(() => {
        innerCalls += 1
        if (innerCalls === 1) return innerAttempt1.promise
        if (innerCalls === 2) return innerAttempt2.promise
        return Promise.reject(new Error(`unexpected inner call #${innerCalls}`))
      })
      const InnerView = innerLazy.Component

      let outerErrors = 0
      let innerRetry!: () => void

      const root = createRoot(container as unknown as Container, {
        onCaughtError: () => {},
      })
      try {
        await act(async () => {
          root.render(
            createElement(
              LazyErrorBoundary,
              {
                onError: () => {
                  outerErrors += 1
                },
                fallback: createElement("p", null, "outer-failed"),
              },
              createElement(
                "div",
                null,
                createElement("span", null, "outer-ok:"),
                createElement(
                  LazyErrorBoundary,
                  {
                    onError: () => {
                      innerLazy.reset()
                    },
                    onRetry: () => {
                      innerLazy.reset()
                    },
                    fallback: ({ retry }) => {
                      innerRetry = retry
                      return createElement("span", null, "inner-failed")
                    },
                  },
                  createElement(
                    Suspense,
                    { fallback: createElement("span", null, "inner-loading") },
                    createElement(InnerView, { label: "inner-ready" })
                  )
                )
              )
            )
          )
        })
        assert.equal(container.textContent, "outer-ok:inner-loading")
        assert.equal(innerCalls, 1)

        await act(async () => {
          innerAttempt1.reject(new Error("inner chunk aborted"))
          await Promise.resolve()
        })
        assert.equal(outerErrors, 0, "Outer boundary must remain unaffected")
        assert.equal(container.textContent, "outer-ok:inner-failed")

        await act(async () => {
          innerRetry()
        })
        assert.equal(innerCalls, 2)

        await act(async () => {
          innerAttempt2.resolve({ default: SampleView })
          await Promise.resolve()
        })
        assert.equal(outerErrors, 0)
        assert.equal(container.textContent, "outer-ok:inner-ready")
      } finally {
        await act(async () => {
          root.unmount()
        })
      }
    })
  })
})
