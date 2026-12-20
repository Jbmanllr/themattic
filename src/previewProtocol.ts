import { z } from "zod"
import { sizes } from "@themattic/theme"
import { displayFontIds } from "./fontCatalog.ts"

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

type PreviewToStudioMessage = z.infer<typeof previewToStudioMessageSchema>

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

function isMessageTarget(value: unknown): value is MessageTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "postMessage" in value &&
    typeof value.postMessage === "function"
  )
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
