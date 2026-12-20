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

type TimelineGesture = {
  step: symbol
  slider: Element
  split: boolean
}

function isFocusOutsideSlider(
  slider: Element,
  focused: Node | null,
  body: Node | null
): boolean {
  return (
    focused !== null &&
    focused !== body &&
    !slider.contains(focused) &&
    !focused.contains(slider)
  )
}

// Repeated slider events within one gesture share one undo step.
// The editor payload is immutable. No history is persisted with the project.
// `same` says whether two payloads hold the same content. It must be stable
// across renders.
export function useTimeline<T extends object>(
  first: T,
  same: (a: T, b: T) => boolean
) {
  const [state, update] = useState<Timeline<T>>(() => ({
    past: [],
    present: first,
    future: [],
    input: null,
    time: 0,
  }))

  // A slider can emit before its range input receives focus. Group by the
  // pointer gesture itself, including pauses, and never merge separate drags.
  // The gesture belongs to its slider: it ends when the pointer is released
  // or splits when keyboard focus lands elsewhere, because a change made from
  // the keyboard on another control (Reset, the mode toggle, a Palette pick)
  // is not part of the drag, even while the pointer is still down or its
  // pointerup was lost outside the window. Focus on a container of the slider
  // is not elsewhere: pressing the thumb focuses the inspector first.
  const gesture = useRef<TimelineGesture | null>(null)

  useEffect(() => {
    const end = () => {
      gesture.current = null
    }
    const begin = (event: PointerEvent) => {
      if (!event.isPrimary) return
      const target = event.target
      const slider =
        target instanceof Element
          ? target.closest('[data-slot="slider"]')
          : null
      gesture.current = slider ? { step: Symbol(), slider, split: false } : null
    }
    const leave = (event: FocusEvent) => {
      const current = gesture.current
      if (
        current &&
        !current.split &&
        event.target instanceof Node &&
        isFocusOutsideSlider(current.slider, event.target, document.body)
      ) {
        gesture.current = { ...current, split: true }
      }
    }
    window.addEventListener("pointerdown", begin, true)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
    window.addEventListener("blur", end)
    window.addEventListener("focusin", leave, true)
    return () => {
      window.removeEventListener("pointerdown", begin, true)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      window.removeEventListener("blur", end)
      window.removeEventListener("focusin", leave, true)
    }
  }, [])

  // `newStep` is for a change that must stand alone in history (a Preset
  // switch, an import): it never joins the step before it and the next change
  // never joins it, whatever gesture or focused input is still on record.
  const set = useCallback(
    (next: SetStateAction<T>, { newStep = false } = {}) => {
      const activeElement = document.activeElement
      const current = gesture.current
      let input: Element | symbol | null = null
      if (!newStep) {
        if (current !== null) {
          input =
            current.split ||
            isFocusOutsideSlider(current.slider, activeElement, document.body)
              ? null
              : current.step
        } else if (
          activeElement?.matches("input:not([type=file]),[role=slider]")
        ) {
          input = activeElement
        }
      }
      const time = Date.now()
      update((s) => {
        const present = typeof next === "function" ? next(s.present) : next
        if (present === s.present || same(present, s.present)) return s
        const group =
          input &&
          input === s.input &&
          (typeof input === "symbol" || time - s.time < 650)
        // A step that ends where it began (a slider dragged away and back)
        // would leave an Undo that changes nothing: drop the step. The next
        // change, even in the same gesture, starts a step of its own.
        const start = group ? s.past.at(-1) : undefined
        if (start && same(present, start)) {
          return {
            present: start,
            past: s.past.slice(0, -1),
            future: [],
            input: null,
            time: 0,
          }
        }
        return {
          present,
          past: group ? s.past : [...s.past.slice(-79), s.present],
          future: [],
          input,
          time,
        }
      })
    },
    [same]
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
