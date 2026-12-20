import { useCallback, useRef, useState } from "react"
import type { ZodType } from "zod"

interface SessionStateOptions<T> {
  key: string
  schema: ZodType<T>
  fallback: () => T
  normalize?: (value: T) => T
  readError?: string
  writeError?: string
}

export type SessionSnapshot<T> = {
  readonly data: T
  readonly warning: string
}

const DEFAULT_WRITE_ERROR =
  "Storage unavailable. Changes last on this screen only."

export function readInitialSessionState<T extends Record<string, unknown>>({
  key,
  schema,
  fallback,
  normalize,
  readError = "",
}: Pick<
  SessionStateOptions<T>,
  "key" | "schema" | "fallback" | "normalize" | "readError"
>): SessionSnapshot<T> {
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
}

export function applySessionPatch<T extends Record<string, unknown>>({
  key,
  patch,
  latestRef,
  setState,
  writeError = DEFAULT_WRITE_ERROR,
}: {
  readonly key: string
  readonly patch: Partial<T>
  readonly latestRef: { current: T }
  readonly setState: (
    updater: (prev: SessionSnapshot<T>) => SessionSnapshot<T>
  ) => void
  readonly writeError?: string
}): boolean {
  const merged = { ...latestRef.current, ...patch }
  latestRef.current = merged
  let persisted = true
  try {
    sessionStorage.setItem(key, JSON.stringify(merged))
  } catch {
    persisted = false
  }
  setState((prev) => ({
    data: { ...prev.data, ...patch },
    warning: persisted ? "" : writeError,
  }))
  return persisted
}

export function useSessionState<T extends Record<string, unknown>>({
  key,
  schema,
  fallback,
  normalize,
  readError = "",
  writeError = DEFAULT_WRITE_ERROR,
}: SessionStateOptions<T>) {
  const [state, setState] = useState<SessionSnapshot<T>>(() =>
    readInitialSessionState({
      key,
      schema,
      fallback,
      normalize,
      readError,
    })
  )
  const latestDataRef = useRef<T>(state.data)

  const update = useCallback(
    (patch: Partial<T>): boolean =>
      applySessionPatch({
        key,
        patch,
        latestRef: latestDataRef,
        setState,
        writeError,
      }),
    [key, writeError]
  )

  return { data: state.data, warning: state.warning, update }
}
