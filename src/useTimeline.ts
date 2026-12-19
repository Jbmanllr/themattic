import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react"

type Timeline<T> = {
  past: T[]
  present: T
  future: T[]
  input: Element | symbol | null
  time: number
}

// Repeated slider events within one gesture share one undo step.
// The editor payload is immutable. No history is persisted with the project.
export function useTimeline<T extends object>(first: T) {
  const [state, update] = useState<Timeline<T>>({
    past: [],
    present: first,
    future: [],
    input: null,
    time: 0,
  })
  // A slider can emit before its range input receives focus. Group by the
  // pointer gesture itself, including pauses, and never merge separate drags.
  const gesture = useRef<symbol | null>(null)
  useEffect(() => {
    const end = () => {
      gesture.current = null
    }
    function begin(event: PointerEvent) {
      if (!event.isPrimary) return
      gesture.current =
        event.target instanceof Element &&
        event.target.closest('[data-slot="slider"]')
          ? Symbol()
          : null
    }
    window.addEventListener("pointerdown", begin, true)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
    window.addEventListener("blur", end)
    return () => {
      window.removeEventListener("pointerdown", begin, true)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      window.removeEventListener("blur", end)
    }
  }, [])
  // `newStep` is for a change that must stand alone in history (a Preset
  // switch, an import): it never joins the step before it and the next change
  // never joins it, whatever gesture or focused input is still on record.
  const set = useCallback(
    (next: SetStateAction<T>, { newStep = false } = {}) => {
      const el = document.activeElement
      const input = newStep
        ? null
        : (gesture.current ??
          (el?.matches("input:not([type=file]),[role=slider]") ? el : null))
      const time = Date.now()
      update((s) => {
        const present = typeof next === "function" ? next(s.present) : next
        if (present === s.present) return s
        const group =
          input &&
          input === s.input &&
          (typeof input === "symbol" || time - s.time < 650)
        return {
          present,
          past: group ? s.past : [...s.past.slice(-79), s.present],
          future: [],
          input,
          time,
        }
      })
    },
    []
  )
  const move = useCallback((back: boolean) => {
    update((s) => {
      const { past, future, present } = s
      const dest = back ? past.at(-1) : future[0]
      if (!dest) return s
      return {
        present: dest,
        past: back ? past.slice(0, -1) : [...past, present],
        future: back ? [present, ...future] : future.slice(1),
        input: null,
        time: 0,
      }
    })
  }, [])
  const undoAction = useCallback(() => move(true), [move])
  const redoAction = useCallback(() => move(false), [move])
  return {
    draft: state.present,
    setDraft: set,
    undo: state.past.length ? undoAction : undefined,
    redo: state.future.length ? redoAction : undefined,
  }
}
