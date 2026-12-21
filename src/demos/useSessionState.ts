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

export type KeyedSessionState<T> = SessionSnapshot<T> & {
  readonly key: string
  readonly version: number
  readonly initialData: T
}

export type VersionedSessionData<T> = {
  readonly version: number
  readonly data: T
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
    if (typeof sessionStorage === "undefined") {
      const initial = fallback()
      return {
        data: normalize ? normalize(initial) : initial,
        warning: "",
      }
    }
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

export function reconcileSessionState<T extends Record<string, unknown>>(
  prev: KeyedSessionState<T> | null,
  options: Pick<
    SessionStateOptions<T>,
    "key" | "schema" | "fallback" | "normalize" | "readError"
  >
): KeyedSessionState<T> {
  if (prev && prev.key === options.key) return prev
  const snapshot = readInitialSessionState(options)
  return {
    key: options.key,
    version: prev ? prev.version + 1 : 0,
    initialData: snapshot.data,
    data: snapshot.data,
    warning: snapshot.warning,
  }
}

export function applySessionPatch<T extends Record<string, unknown>>({
  key,
  version,
  baseData,
  patch,
  latestRef,
  setState,
  writeError = DEFAULT_WRITE_ERROR,
}: {
  readonly key: string
  readonly version: number
  readonly baseData: T
  readonly patch: Partial<T>
  readonly latestRef: { current: VersionedSessionData<T> }
  readonly setState: (
    updater: (prev: KeyedSessionState<T>) => KeyedSessionState<T>
  ) => void
  readonly writeError?: string
}): boolean {
  if (version < latestRef.current.version) {
    return false
  }
  const base =
    latestRef.current.version === version ? latestRef.current.data : baseData
  const merged = { ...base, ...patch }
  latestRef.current = { version, data: merged }
  let persisted = false
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(key, JSON.stringify(merged))
      persisted = true
    }
  } catch {
    persisted = false
  }
  setState((prev) =>
    prev.version === version
      ? {
          ...prev,
          data: { ...prev.data, ...patch },
          warning: persisted ? "" : writeError,
        }
      : prev
  )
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
  const [state, setState] = useState<KeyedSessionState<T>>(() =>
    reconcileSessionState(null, {
      key,
      schema,
      fallback,
      normalize,
      readError,
    })
  )
  const current = reconcileSessionState(state, {
    key,
    schema,
    fallback,
    normalize,
    readError,
  })
  if (current !== state) {
    setState(current)
  }
  const latestDataRef = useRef<VersionedSessionData<T>>({
    version: current.version,
    data: current.data,
  })

  const update = useCallback(
    (patch: Partial<T>): boolean =>
      applySessionPatch({
        key,
        version: current.version,
        baseData: current.initialData,
        patch,
        latestRef: latestDataRef,
        setState,
        writeError,
      }),
    [key, current.version, current.initialData, writeError]
  )

  return { data: current.data, warning: current.warning, update }
}
