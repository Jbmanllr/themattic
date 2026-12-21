import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  hasOpenPopupInDocument,
  hasUnmeasuredLengthInNode,
  hasUnmeasuredLengthMutation,
  measureLengthProbes,
  mountInspectOverlay,
  resolveColorsPortalHost,
  type InspectDocumentLike,
  type InspectElementLike,
  type InspectEventLike,
  type InspectWindowLike,
  type OverlayElementLike,
  type ProbeDocumentLike,
  type ProbeElementLike,
  type ProbeStyleLike,
} from "../../src/shell/previewDom.ts"
import { POPUP_SELECTOR } from "../../src/shell/matchElement.ts"

class FakeProbeElement implements ProbeElementLike {
  readonly style = { cssText: "", marginLeft: "" }
  removed = false
  remove() {
    this.removed = true
  }
}

describe("previewDom — measureLengthProbes & MutationObserver helpers", () => {
  it("measures deduplicated [data-length] probes scoped to probeRoot and cleans up DOM nodes", () => {
    const appended: FakeProbeElement[] = []
    const rootEl = Object.assign(new FakeProbeElement(), {
      append(...nodes: FakeProbeElement[]) {
        appended.push(...nodes)
      },
    })
    const previewDoc: ProbeDocumentLike<FakeProbeElement> = {
      head: {},
      documentElement: rootEl,
      createElement() {
        return new FakeProbeElement()
      },
    }

    const probeRoot = {
      querySelectorAll(selector: string) {
        assert.equal(selector, "[data-length]")
        return [
          { getAttribute: () => "var(--radius)" },
          { getAttribute: () => "var(--radius)" }, // duplicate deduplicated
          { getAttribute: () => "" }, // empty ignored
          { getAttribute: () => "var(--tm-control-height)" },
          { getAttribute: () => "not-a-valid-length" },
        ]
      },
    }

    const resolved: Record<string, string> = {
      "var(--radius)": "10px",
      "var(--tm-control-height)": "32px",
      "not-a-valid-length": "auto",
    }

    const result = measureLengthProbes({
      previewDoc,
      probeRoot,
      scaleVisible: false,
      getComputedStyle: (el): ProbeStyleLike => ({
        fontSize: "16px",
        marginLeft: resolved[el.style.marginLeft] ?? "0px",
        getPropertyValue: () => "",
      }),
    })

    assert.deepEqual(result, {
      "var(--radius)": 10,
      "var(--tm-control-height)": 32,
    })
    assert.equal(appended.length, 3)
    assert.ok(appended.every((node) => node.removed))
  })

  it("includes 1rem and defined scale axis tokens only when scaleVisible is true", () => {
    const appended: FakeProbeElement[] = []
    const rootEl = Object.assign(new FakeProbeElement(), {
      append(...nodes: FakeProbeElement[]) {
        appended.push(...nodes)
      },
    })
    const previewDoc: ProbeDocumentLike<FakeProbeElement> = {
      head: {},
      documentElement: rootEl,
      createElement() {
        return new FakeProbeElement()
      },
    }
    const probeRoot = { querySelectorAll: () => [] }
    const rootVars: Record<string, string> = {
      "--spacing": "0.25rem",
      "--tm-spacing-x": "6px",
    }

    const result = measureLengthProbes({
      previewDoc,
      probeRoot,
      scaleVisible: true,
      getComputedStyle: (el): ProbeStyleLike => ({
        fontSize: "16px",
        marginLeft:
          el.style.marginLeft === "var(--spacing)"
            ? "4px"
            : el.style.marginLeft === "var(--tm-spacing-x)"
              ? "6px"
              : "0px",
        getPropertyValue: (name) => rootVars[name] ?? "",
      }),
    })

    assert.deepEqual(result, {
      "1rem": 16,
      "var(--spacing)": 4,
      "var(--tm-spacing-x)": 6,
    })
    assert.equal(appended.length, 2)
    assert.ok(appended.every((node) => node.removed))
  })

  it("detects both newly added [data-length] nodes and data-length attribute mutations", () => {
    const makeLengthEl = (attr: string | null, children: string[] = []) => ({
      nodeType: 1,
      getAttribute: (name: string) => (name === "data-length" ? attr : null),
      querySelectorAll: () =>
        children.map((val) => ({
          getAttribute: () => val,
        })),
    })

    const measured = { "var(--radius)": 8 }

    assert.equal(
      hasUnmeasuredLengthInNode(makeLengthEl("var(--radius)"), measured),
      false
    )
    assert.equal(
      hasUnmeasuredLengthInNode(
        makeLengthEl(null, ["var(--tm-button-height-sm)"]),
        measured
      ),
      true
    )

    // Attribute mutation on existing element (e.g. buttonSize switch) triggers re-measure
    assert.equal(
      hasUnmeasuredLengthMutation(
        [
          {
            type: "attributes",
            attributeName: "data-length",
            target: makeLengthEl("var(--tm-button-height-lg)"),
            addedNodes: [],
          },
        ],
        measured
      ),
      true
    )
    // Already-measured attribute does not trigger redundant re-measure
    assert.equal(
      hasUnmeasuredLengthMutation(
        [
          {
            type: "attributes",
            attributeName: "data-length",
            target: makeLengthEl("var(--radius)"),
            addedNodes: [],
          },
        ],
        measured
      ),
      false
    )
    // Non-data-length childList mutations (e.g. SearchPanel text fields) do NOT re-measure
    assert.equal(
      hasUnmeasuredLengthMutation(
        [
          {
            type: "childList",
            target: null,
            addedNodes: [makeLengthEl(null, [])],
          },
        ],
        measured
      ),
      false
    )
  })
})

describe("previewDom — mountInspectOverlay & hasOpenPopupInDocument", () => {
  it("mounts highlight overlay, tracks hover/scroll/click, flips label near top, and restores DOM cleanly", () => {
    const docListeners = new Map<string, (e: InspectEventLike) => void>()
    const winListeners = new Map<string, (e: InspectEventLike) => void>()
    const created: FakeOverlayEl[] = []

    class FakeOverlayEl implements OverlayElementLike<FakeOverlayEl> {
      style = {
        cssText: "",
        display: "",
        top: "",
        left: "",
        width: "",
        height: "",
      }
      textContent: string | null = null
      attrs = new Map<string, string>()
      children: FakeOverlayEl[] = []
      removed = false
      setAttribute(name: string, value: string) {
        this.attrs.set(name, value)
      }
      appendChild(child: FakeOverlayEl) {
        this.children.push(child)
        return child
      }
      remove() {
        this.removed = true
      }
    }

    let cursor = "default"
    const bodyChildren: FakeOverlayEl[] = []
    const doc: InspectDocumentLike<FakeOverlayEl> = {
      body: {
        appendChild(child) {
          bodyChildren.push(child)
          return child
        },
      },
      documentElement: {
        style: {
          get cursor() {
            return cursor
          },
          setProperty(_name, value) {
            cursor = value
          },
          removeProperty() {
            cursor = ""
          },
        },
      },
      createElement() {
        const el = new FakeOverlayEl()
        created.push(el)
        return el
      },
      addEventListener(type, listener) {
        docListeners.set(type, listener)
      },
      removeEventListener(type, listener) {
        if (docListeners.get(type) === listener) docListeners.delete(type)
      },
    }
    const win: InspectWindowLike = {
      addEventListener(type, listener) {
        winListeners.set(type, listener)
      },
      removeEventListener(type, listener) {
        if (winListeners.get(type) === listener) winListeners.delete(type)
      },
    }

    const selected: string[] = []
    let cancelled = 0

    const cleanup = mountInspectOverlay({
      doc,
      win,
      studioTheme: "light",
      accent: "#2563eb",
      accentForeground: "#ffffff",
      onSelect: (matched) => selected.push(matched.match.label),
      onCancel: () => {
        cancelled++
      },
    })

    assert.equal(cursor, "crosshair")
    assert.equal(bodyChildren.length, 1)
    const [overlay, tag] = created
    assert.equal(overlay.attrs.get("data-tm-inspect-overlay"), "")

    let rect = { top: 10, left: 20, width: 100, height: 32 }
    const fakeButton: InspectElementLike = {
      nodeType: 1,
      tagName: "BUTTON",
      parentElement: null,
      getAttribute: (name) =>
        name === "data-slot"
          ? "button"
          : name === "class"
            ? "tm-button-height-sm"
            : null,
      hasAttribute: () => false,
      closest: (sel) => (sel === "[data-slot]" ? fakeButton : null),
      getBoundingClientRect: () => rect,
    }

    const makeEvent = (target: unknown) => {
      let prevented = false
      let stopped = false
      let immediateStopped = false
      const event: InspectEventLike = {
        target,
        preventDefault() {
          prevented = true
        },
        stopPropagation() {
          stopped = true
        },
        stopImmediatePropagation() {
          immediateStopped = true
        },
      }
      return {
        event,
        blocked: () => prevented && stopped && immediateStopped,
      }
    }

    // Incomplete DOM-like targets missing tagName/getAttribute/hasAttribute are ignored safely
    const partialTarget = {
      nodeType: 1,
      closest: () => fakeButton,
      getBoundingClientRect: () => rect,
    }
    docListeners.get("mousemove")!(makeEvent(partialTarget).event)
    assert.equal(overlay.style.display, "none")

    // Hover near top (rect.top < 26) flips tag below element
    docListeners.get("mousemove")!(makeEvent(fakeButton).event)
    assert.equal(overlay.style.display, "block")
    assert.equal(overlay.style.top, "10px")
    assert.equal(overlay.style.left, "20px")
    assert.equal(overlay.style.width, "100px")
    assert.equal(overlay.style.height, "32px")
    assert.equal(tag.style.top, "36px")
    assert.equal(tag.textContent, "Button · sm")

    // Scroll repositions overlay and restores above-element tag when top >= 26
    rect = { top: 80, left: 20, width: 100, height: 32 }
    docListeners.get("scroll")!(makeEvent(null).event)
    assert.equal(overlay.style.top, "80px")
    assert.equal(tag.style.top, "-22px")

    // Pointer events are blocked during inspect
    const ptr = makeEvent(fakeButton)
    winListeners.get("pointerdown")!(ptr.event)
    assert.equal(ptr.blocked(), true)

    // Clicking matched button reports onSelect
    const clickMatch = makeEvent(fakeButton)
    winListeners.get("click")!(clickMatch.event)
    assert.equal(clickMatch.blocked(), true)
    assert.deepEqual(selected, ["Button · sm"])
    assert.equal(cancelled, 0)

    // Mouseleave hides overlay; clicking empty background calls onCancel
    docListeners.get("mouseleave")!(makeEvent(null).event)
    assert.equal(overlay.style.display, "none")
    winListeners.get("click")!(makeEvent(null).event)
    assert.equal(cancelled, 1)

    // Cleanup removes all listeners, restores cursor, and removes overlay
    cleanup()
    assert.equal(cursor, "default")
    assert.equal(overlay.removed, true)
    assert.equal(docListeners.size, 0)
    assert.equal(winListeners.size, 0)
  })

  it("includes menubar-content, combobox-content, and hover-card-content in POPUP_SELECTOR and ignores hidden popups", () => {
    for (const slot of [
      "menubar-content",
      "combobox-content",
      "hover-card-content",
      "dialog-content",
      "popover-content",
    ]) {
      assert.ok(
        POPUP_SELECTOR.includes(`[data-slot="${slot}"]`),
        `Expected POPUP_SELECTOR to include ${slot}`
      )
    }

    assert.equal(
      hasOpenPopupInDocument({
        querySelectorAll: () => [
          {
            closest: () => ({}), // hidden / data-closed
            getClientRects: () => ({ length: 1 }),
          },
          {
            closest: () => null,
            getClientRects: () => ({ length: 0 }), // zero-size
          },
        ],
      }),
      false
    )

    assert.equal(
      hasOpenPopupInDocument({
        querySelectorAll: () => [
          {
            closest: () => null,
            getClientRects: () => ({ length: 1 }),
          },
        ],
      }),
      true
    )
  })

  it("removes all appended length probes in finally when getComputedStyle throws mid-loop", () => {
    const appended: FakeProbeElement[] = []
    const rootEl = Object.assign(new FakeProbeElement(), {
      append(...nodes: FakeProbeElement[]) {
        appended.push(...nodes)
      },
    })
    const previewDoc: ProbeDocumentLike<FakeProbeElement> = {
      head: {},
      documentElement: rootEl,
      createElement() {
        return new FakeProbeElement()
      },
    }
    const probeRoot = {
      querySelectorAll: () => [
        { getAttribute: () => "var(--radius)" },
        { getAttribute: () => "var(--spacing)" },
        { getAttribute: () => "var(--tm-control-height)" },
      ],
    }

    let calls = 0
    assert.throws(
      () =>
        measureLengthProbes({
          previewDoc,
          probeRoot,
          scaleVisible: false,
          getComputedStyle: () => {
            calls += 1
            if (calls === 2) {
              throw new Error("detached iframe view")
            }
            return {
              fontSize: "16px",
              marginLeft: "8px",
              getPropertyValue: () => "",
            }
          },
        }),
      /detached iframe view/
    )
    assert.equal(appended.length, 3)
    assert.ok(appended.every((node) => node.removed))
  })

  it("rejects stale, mismatched-frame, disconnected, or detached-document portal hosts in resolveColorsPortalHost", () => {
    const frameA = { id: "iframe-a" }
    const frameB = { id: "iframe-b" }
    const liveView = { name: "window-a" }

    const makeHost = (isConnected: boolean, defaultView: unknown) => ({
      isConnected,
      ownerDocument: { defaultView },
    })

    const liveHost = makeHost(true, liveView)
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: liveHost },
        "Colors#0",
        frameA
      ),
      liveHost
    )

    // Stale previewKey
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: liveHost },
        "Dashboard#0",
        frameA
      ),
      null
    )

    // Rapid /colors -> /dashboard -> /colors remounted a new iframe with the same previewKey
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: liveHost },
        "Colors#0",
        frameB
      ),
      null
    )

    // Active frame detached (attachFrame(null))
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: liveHost },
        "Colors#0",
        null
      ),
      null
    )

    // Disconnected element
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: makeHost(false, liveView) },
        "Colors#0",
        frameA
      ),
      null
    )

    // Detached document (ownerDocument.defaultView === null)
    assert.equal(
      resolveColorsPortalHost(
        { key: "Colors#0", frame: frameA, el: makeHost(true, null) },
        "Colors#0",
        frameA
      ),
      null
    )

    assert.equal(resolveColorsPortalHost(null, "Colors#0", frameA), null)
  })
})
