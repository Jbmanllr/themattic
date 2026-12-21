import { z } from "zod"
import { sizes } from "@themattic/theme"
import { displayFontIds } from "./fontCatalog.ts"

export const COLORS_READY_EVENT = "themattic:colors-ready"
export const COLORS_READY_ATTR = "data-colors-ready"

const controlSizeSchema = z.enum(sizes)
const displayFontIdSchema = z.enum(displayFontIds)

const previewToStudioMessageSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("navigate"),
    route: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("sync-url"),
    route: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("select-button-size"),
    size: controlSizeSchema,
  }),
])

export type PreviewToStudioMessage = z.infer<
  typeof previewToStudioMessageSchema
>

const studioToPreviewMessageSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("load-fonts"),
    fonts: z.array(displayFontIdSchema),
  }),
])

export type StudioToPreviewMessage = z.infer<
  typeof studioToPreviewMessageSchema
>

type MessageTarget = {
  postMessage(message: unknown, targetOrigin: string): void
}

type PreviewFrameTarget = {
  readonly contentWindow: MessageTarget | null
}

export type MessageEventLike = {
  readonly origin: string
  readonly source: unknown
  readonly data: unknown
}

export type MessageWindowLike = {
  readonly location: { readonly origin: string }
  readonly parent?: unknown
  addEventListener(
    type: "message",
    listener: (event: MessageEventLike) => void
  ): void
  removeEventListener(
    type: "message",
    listener: (event: MessageEventLike) => void
  ): void
}

function isMessageTarget(value: unknown): value is MessageTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "postMessage" in value &&
    typeof value.postMessage === "function"
  )
}

function isMessageWindowLike(value: unknown): value is MessageWindowLike {
  if (typeof value !== "object" || value === null) return false
  const loc: unknown = Reflect.get(value, "location")
  return (
    typeof loc === "object" &&
    loc !== null &&
    typeof Reflect.get(loc, "origin") === "string" &&
    typeof Reflect.get(value, "addEventListener") === "function" &&
    typeof Reflect.get(value, "removeEventListener") === "function"
  )
}

function defaultWindow(): MessageWindowLike | null {
  const win: unknown = Reflect.get(globalThis, "window")
  return isMessageWindowLike(win) ? win : null
}

function defaultOrigin(): string | null {
  const loc: unknown = Reflect.get(globalThis, "location")
  if (
    typeof loc === "object" &&
    loc !== null &&
    "origin" in loc &&
    typeof loc.origin === "string"
  ) {
    return loc.origin
  }
  return null
}

function defaultParentTarget(): MessageTarget | null {
  const parent: unknown = Reflect.get(globalThis, "parent")
  return isMessageTarget(parent) ? parent : null
}

export function parsePreviewToStudioMessage(
  data: unknown
): PreviewToStudioMessage | null {
  const parsed = previewToStudioMessageSchema.safeParse(data)
  return parsed.success ? parsed.data : null
}

export function parseStudioToPreviewMessage(
  data: unknown
): StudioToPreviewMessage | null {
  const parsed = studioToPreviewMessageSchema.safeParse(data)
  return parsed.success ? parsed.data : null
}

export function postToStudio(message: PreviewToStudioMessage): void {
  const target = defaultParentTarget()
  const origin = defaultOrigin()
  if (!target || !origin) return
  target.postMessage(message, origin)
}

export function postToPreview(
  frame: PreviewFrameTarget | null,
  message: StudioToPreviewMessage
): void {
  const origin = defaultOrigin()
  if (!frame?.contentWindow || !origin) return
  frame.contentWindow.postMessage(message, origin)
}

/**
 * Subscribe to same-origin, source-verified messages posted from the preview
 * iframe to Studio.
 */
export function subscribePreviewMessages(
  getFrame: () => PreviewFrameTarget | null,
  onMessage: (message: PreviewToStudioMessage) => void,
  targetWindow: MessageWindowLike | null = defaultWindow()
): () => void {
  if (!targetWindow) return () => {}
  const win = targetWindow

  function handleMessage(event: MessageEventLike) {
    const frameWindow = getFrame()?.contentWindow
    if (
      !frameWindow ||
      event.origin !== win.location.origin ||
      event.source !== frameWindow
    ) {
      return
    }
    const message = parsePreviewToStudioMessage(event.data)
    if (message) onMessage(message)
  }

  win.addEventListener("message", handleMessage)
  return () => {
    win.removeEventListener("message", handleMessage)
  }
}

/**
 * Subscribe to same-origin, parent-verified messages posted from Studio to
 * the embedded preview frame.
 */
export function subscribeStudioMessages(
  onMessage: (message: StudioToPreviewMessage) => void,
  targetWindow: MessageWindowLike | null = defaultWindow()
): () => void {
  if (!targetWindow) return () => {}
  const win = targetWindow

  function handleMessage(event: MessageEventLike) {
    const parentWindow = win.parent
    if (
      !parentWindow ||
      event.origin !== win.location.origin ||
      event.source !== parentWindow
    ) {
      return
    }
    const message = parseStudioToPreviewMessage(event.data)
    if (message) onMessage(message)
  }

  win.addEventListener("message", handleMessage)
  return () => {
    win.removeEventListener("message", handleMessage)
  }
}
