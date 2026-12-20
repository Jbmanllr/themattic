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

export function hasOwnProtoKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasOwnProtoKey)
  if (!isPlainRecord(value)) return false
  if (Object.hasOwn(value, "__proto__")) return true
  for (const key of Object.keys(value)) {
    if (hasOwnProtoKey(value[key])) return true
  }
  return false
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
