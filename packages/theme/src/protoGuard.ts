import { z } from "zod"

export function isPlainRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function getOwnProtoEntry(
  value: unknown
): { present: true; value: unknown } | { present: false } {
  if (!isPlainRecord(value) || !Object.hasOwn(value, "__proto__")) {
    return { present: false }
  }
  return {
    present: true,
    value: Object.getOwnPropertyDescriptor(value, "__proto__")?.value,
  }
}

function walkOwnProtoKey(value: unknown, seen: Set<object>): boolean {
  if (Array.isArray(value)) {
    if (seen.has(value)) return false
    seen.add(value)
    return value.some((item) => walkOwnProtoKey(item, seen))
  }
  if (!isPlainRecord(value)) return false
  if (seen.has(value)) return false
  seen.add(value)
  if (Object.hasOwn(value, "__proto__")) return true
  for (const key of Object.keys(value)) {
    if (walkOwnProtoKey(value[key], seen)) return true
  }
  return false
}

function hasOwnProtoKey(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false
  return walkOwnProtoKey(value, new Set<object>())
}

/**
 * Guard a Zod schema against Zod 4's silent stripping of own `"__proto__"`
 * keys inside `z.record` / `z.partialRecord` by rejecting own `"__proto__"`
 * anywhere in the raw input tree before piping into `schema`.
 */
export function rejectOwnProto<T extends z.ZodType>(
  schema: T,
  message = 'Invalid own "__proto__" key.'
) {
  return z
    .unknown()
    .superRefine((raw, ctx) => {
      if (hasOwnProtoKey(raw)) {
        ctx.addIssue({ code: "custom", message })
      }
    })
    .pipe(schema)
}
