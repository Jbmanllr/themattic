import { useCallback, useEffect, useRef, useState } from "react"

export function useClipboardCopy({
  resetMs = 1500,
}: { resetMs?: number } = {}) {
  const [copied, setCopied] = useState(false)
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
      try {
        await navigator.clipboard.writeText(text)
        if (!mountedRef.current) return
        setCopied(true)
        if (timerRef.current !== null) {
          clearTimeout(timerRef.current)
        }
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          if (mountedRef.current) setCopied(false)
        }, resetMs)
      } catch {
        if (mountedRef.current) onFallback?.()
      }
    },
    [resetMs]
  )

  return { copied, copy }
}

export async function copyWithToast(value: string): Promise<boolean> {
  let ok: boolean
  try {
    await navigator.clipboard.writeText(value)
    ok = true
  } catch {
    ok = false
  }
  const { toast } = await import("sonner")
  if (ok) {
    toast.success("Copied to clipboard")
  } else {
    toast.error("Clipboard unavailable. Select and copy the text manually.")
  }
  return ok
}
