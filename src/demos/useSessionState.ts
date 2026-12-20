import { useState } from "react"
import type { ZodType } from "zod"

interface SessionStateOptions<T> {
  key: string
  schema: ZodType<T>
  fallback: () => T
  normalize?: (value: T) => T
  readError?: string
  writeError?: string
}

export function useSessionState<T extends Record<string, unknown>>({
  key,
  schema,
  fallback,
  normalize,
  readError = "",
  writeError = "Storage unavailable. Changes last on this screen only.",
}: SessionStateOptions<T>) {
  const [{ data, warning }, set] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key)
      const parsed = raw ? schema.parse(JSON.parse(raw)) : fallback()
      return {
        data: normalize ? normalize(parsed) : parsed,
        warning: "",
      }
    } catch {
      return {
        data: fallback(),
        warning: readError,
      }
    }
  })

  function update(patch: Partial<T>): boolean {
    const next = { ...data, ...patch }
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
      set({ data: next, warning: "" })
      return true
    } catch {
      set({ data: next, warning: writeError })
      return false
    }
  }

  return { data, warning, update }
}
