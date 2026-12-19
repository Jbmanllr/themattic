import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sizes } from "@themattic/theme"
import { displayFontIds } from "../../src/fontCatalog.ts"
import {
  parsePreviewToStudioMessage,
  parseStudioToPreviewMessage,
  postToPreview,
  postToStudio,
  type PreviewToStudioMessage,
  type StudioToPreviewMessage,
} from "../../src/previewProtocol.ts"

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

  it("posts typed messages via postToStudio and postToPreview with exact target origin", () => {
    const sentToStudio: Array<{ message: unknown; origin: string }> = []
    const studioWindow = {
      postMessage(message: unknown, targetOrigin: string) {
        sentToStudio.push({ message, origin: targetOrigin })
      },
    }
    const navMsg: PreviewToStudioMessage = {
      kind: "navigate",
      route: "Product",
    }
    postToStudio(navMsg, studioWindow, "https://themattic.example")
    assert.deepEqual(sentToStudio, [
      { message: navMsg, origin: "https://themattic.example" },
    ])

    const sentToPreview: Array<{ message: unknown; origin: string }> = []
    const previewFrame = {
      contentWindow: {
        postMessage(message: unknown, targetOrigin: string) {
          sentToPreview.push({ message, origin: targetOrigin })
        },
      },
    }
    const fontMsg: StudioToPreviewMessage = {
      kind: "load-fonts",
      fonts: ["barlow", "barlow-condensed"],
    }
    postToPreview(previewFrame, fontMsg, "https://themattic.example")
    assert.deepEqual(sentToPreview, [
      { message: fontMsg, origin: "https://themattic.example" },
    ])

    // Null frame or detached contentWindow must be safe no-ops.
    assert.doesNotThrow(() =>
      postToPreview(null, fontMsg, "https://themattic.example")
    )
    assert.doesNotThrow(() =>
      postToPreview(
        { contentWindow: null },
        fontMsg,
        "https://themattic.example"
      )
    )
  })
})
