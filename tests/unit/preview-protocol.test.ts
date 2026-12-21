import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sizes } from "@themattic/theme"
import { displayFontIds } from "../../src/fontCatalog.ts"
import {
  COLORS_READY_ATTR,
  COLORS_READY_EVENT,
  parsePreviewToStudioMessage,
  parseStudioToPreviewMessage,
  subscribePreviewMessages,
  subscribeStudioMessages,
  type MessageEventLike,
  type MessageWindowLike,
  type PreviewToStudioMessage,
  type StudioToPreviewMessage,
} from "../../src/previewProtocol.ts"

function createFakeMessageWindow(origin: string, parent?: unknown) {
  const listeners = new Set<(event: MessageEventLike) => void>()
  const win: MessageWindowLike = {
    location: { origin },
    parent,
    addEventListener(_type, listener) {
      listeners.add(listener)
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener)
    },
  }
  const emit = (event: MessageEventLike) => {
    for (const listener of listeners) {
      listener(event)
    }
  }
  return { win, emit, listenerCount: () => listeners.size }
}

describe("previewProtocol — discriminated Studio <-> Preview messaging", () => {
  it("parses valid PreviewToStudioMessage variants strictly", () => {
    assert.deepEqual(
      parsePreviewToStudioMessage({ kind: "navigate", route: "Rental/maris" }),
      { kind: "navigate", route: "Rental/maris" }
    )
    assert.deepEqual(
      parsePreviewToStudioMessage({ kind: "sync-url", route: "Charts/radar" }),
      { kind: "sync-url", route: "Charts/radar" }
    )
    for (const size of sizes) {
      assert.deepEqual(
        parsePreviewToStudioMessage({ kind: "select-button-size", size }),
        { kind: "select-button-size", size }
      )
    }
  })

  it("rejects malformed, legacy, and unknown PreviewToStudioMessage payloads", () => {
    const invalidPayloads: unknown[] = [
      null,
      undefined,
      "navigate",
      42,
      [],
      {},
      { studioRoute: "Catalog" },
      { studioSyncUrl: "Charts/area" },
      { shopPage: "Product" },
      { size: "sm" },
      { kind: "shopPage", page: "Product" },
      { kind: "navigate", route: "" },
      { kind: "navigate", route: 123 },
      { kind: "navigate", route: "Catalog", extra: true },
      { kind: "sync-url", route: "" },
      { kind: "select-button-size", size: "xl" },
      { kind: "select-button-size", size: "sm", extra: 1 },
      { kind: "load-fonts", fonts: ["barlow"] },
    ]
    for (const payload of invalidPayloads) {
      assert.equal(
        parsePreviewToStudioMessage(payload),
        null,
        `expected payload to be rejected: ${JSON.stringify(payload)}`
      )
    }
  })

  it("parses valid StudioToPreviewMessage variants and rejects invalid payloads", () => {
    assert.deepEqual(
      parseStudioToPreviewMessage({
        kind: "load-fonts",
        fonts: [...displayFontIds],
      }),
      { kind: "load-fonts", fonts: [...displayFontIds] }
    )
    assert.deepEqual(
      parseStudioToPreviewMessage({ kind: "load-fonts", fonts: [] }),
      { kind: "load-fonts", fonts: [] }
    )

    const invalidPayloads: unknown[] = [
      null,
      undefined,
      "load-fonts",
      [],
      {},
      { studioFonts: ["barlow"] },
      { kind: "load-fonts", fonts: ["inter"] },
      { kind: "load-fonts", fonts: ["barlow", "unknown-font"] },
      { kind: "load-fonts", fonts: "barlow" },
      { kind: "load-fonts", fonts: ["barlow"], extra: true },
      { kind: "navigate", route: "Overview" },
    ]
    for (const payload of invalidPayloads) {
      assert.equal(
        parseStudioToPreviewMessage(payload),
        null,
        `expected payload to be rejected: ${JSON.stringify(payload)}`
      )
    }
  })

  it("enforces origin and source verification in subscribePreviewMessages and subscribeStudioMessages and exports canonical Colors-ready constants", () => {
    assert.equal(COLORS_READY_EVENT, "themattic:colors-ready")
    assert.equal(COLORS_READY_ATTR, "data-colors-ready")

    const frameWindow = { postMessage() {} }
    const otherWindow = { postMessage() {} }
    const studioWin = createFakeMessageWindow("https://studio.test")
    const receivedFromPreview: PreviewToStudioMessage[] = []
    let activeFrame: { contentWindow: typeof frameWindow | null } | null = {
      contentWindow: frameWindow,
    }

    const unsubPreview = subscribePreviewMessages(
      () => activeFrame,
      (msg) => receivedFromPreview.push(msg),
      studioWin.win
    )
    assert.equal(studioWin.listenerCount(), 1)

    // Rejects wrong origin, wrong source, null frame, and invalid data
    studioWin.emit({
      origin: "https://evil.test",
      source: frameWindow,
      data: { kind: "navigate", route: "Colors" },
    })
    studioWin.emit({
      origin: "https://studio.test",
      source: otherWindow,
      data: { kind: "navigate", route: "Colors" },
    })
    activeFrame = { contentWindow: null }
    studioWin.emit({
      origin: "https://studio.test",
      source: null,
      data: { kind: "navigate", route: "Colors" },
    })
    activeFrame = { contentWindow: frameWindow }
    studioWin.emit({
      origin: "https://studio.test",
      source: frameWindow,
      data: { kind: "navigate", route: "" },
    })
    assert.deepEqual(receivedFromPreview, [])

    // Accepts valid same-origin frame message
    studioWin.emit({
      origin: "https://studio.test",
      source: frameWindow,
      data: { kind: "navigate", route: "Colors" },
    })
    assert.deepEqual(receivedFromPreview, [
      { kind: "navigate", route: "Colors" },
    ])

    unsubPreview()
    assert.equal(studioWin.listenerCount(), 0)

    // Studio -> Preview subscriber
    const parentWin = { postMessage() {} }
    const previewWin = createFakeMessageWindow("https://studio.test", parentWin)
    const receivedFromStudio: StudioToPreviewMessage[] = []
    const unsubStudio = subscribeStudioMessages(
      (msg) => receivedFromStudio.push(msg),
      previewWin.win
    )

    previewWin.emit({
      origin: "https://other.test",
      source: parentWin,
      data: { kind: "load-fonts", fonts: ["barlow"] },
    })
    previewWin.emit({
      origin: "https://studio.test",
      source: otherWindow,
      data: { kind: "load-fonts", fonts: ["barlow"] },
    })
    previewWin.emit({
      origin: "https://studio.test",
      source: parentWin,
      data: { kind: "load-fonts", fonts: ["barlow"] },
    })
    assert.deepEqual(receivedFromStudio, [
      { kind: "load-fonts", fonts: ["barlow"] },
    ])
    unsubStudio()
    assert.equal(previewWin.listenerCount(), 0)
  })
})
