import { z } from "zod"
import { sizes } from "@themattic/theme"
import { displayFontIds } from "./fontCatalog.ts"

const controlSizeSchema = z.enum(sizes)
const displayFontIdSchema = z.enum(displayFontIds)

export const previewToStudioMessageSchema = z.discriminatedUnion("kind", [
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

export const studioToPreviewMessageSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("load-fonts"),
    fonts: z.array(displayFontIdSchema),
  }),
])

export type StudioToPreviewMessage = z.infer<
  typeof studioToPreviewMessageSchema
>

export type MessageTarget = {
  postMessage(message: unknown, targetOrigin: string): void
}

export type PreviewFrameTarget = {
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

export function postToStudio(
  message: PreviewToStudioMessage,
  target: MessageTarget | null = defaultParentTarget(),
  targetOrigin: string | null = defaultOrigin()
): void {
  if (!target || !targetOrigin) return
  target.postMessage(message, targetOrigin)
}

export function postToPreview(
  frame: PreviewFrameTarget | null,
  message: StudioToPreviewMessage,
  targetOrigin: string | null = defaultOrigin()
): void {
  if (!frame?.contentWindow || !targetOrigin) return
  frame.contentWindow.postMessage(message, targetOrigin)
}
