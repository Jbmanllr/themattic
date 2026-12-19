import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Whether `text` reached the clipboard. Always answers asynchronously: where
 * `navigator.clipboard` is undefined (an insecure context), the TypeError is a
 * `false` like any rejected write.
 */
async function writeClipboardText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function useClipboardCopy({
  resetMs = 1500,
}: { resetMs?: number } = {}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle")
  const mountedRef = useRef(true)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  const copy = useCallback(
    async (text: string, onFallback?: () => void) => {
      // Leaving "failed" first makes a repeated failure a new status message:
      // the write answers asynchronously, after this reset has rendered.
      setStatus((current) => (current === "failed" ? "idle" : current))
      const written = await writeClipboardText(text)
      if (!mountedRef.current) return
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      if (!written) {
        setStatus("failed")
        onFallback?.()
        return
      }
      setStatus("copied")
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        if (mountedRef.current) setStatus("idle")
      }, resetMs)
    },
    [resetMs]
  )

  return { copied: status === "copied", failed: status === "failed", copy }
}

export async function copyWithToast(value: string): Promise<boolean> {
  const ok = await writeClipboardText(value)
  const { toast } = await import("sonner")
  if (ok) {
    toast.success("Copied to clipboard")
  } else {
    toast.error("Clipboard unavailable. Select and copy the text manually.")
  }
  return ok
}
