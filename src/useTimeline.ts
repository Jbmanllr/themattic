import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react"

export type TimelineNode = {
  contains(other: TimelineNode | null): boolean
}

export type TimelineElement = TimelineNode & {
  matches(selector: string): boolean
}

export type Timeline<T> = {
  past: T[]
  present: T
  future: T[]
  input: TimelineElement | symbol | null
  time: number
}

export type TimelineGesture = {
  step: symbol
  slider: TimelineElement
  split: boolean
}

type TimelineWindow = {
  addEventListener(
    type: string,
    listener: (event: unknown) => void,
    capture?: boolean
  ): void
  removeEventListener(
    type: string,
    listener: (event: unknown) => void,
    capture?: boolean
  ): void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isTimelineNode(value: unknown): value is TimelineNode {
  return isRecord(value) && typeof value.contains === "function"
}

function isTimelineElement(value: unknown): value is TimelineElement {
  return (
    isRecord(value) &&
    typeof value.contains === "function" &&
    typeof value.matches === "function"
  )
}

function getTimelineWindow(): TimelineWindow | null {
  const win: unknown = Reflect.get(globalThis, "window")
  if (
    !isRecord(win) ||
    typeof win.addEventListener !== "function" ||
    typeof win.removeEventListener !== "function"
  ) {
    return null
  }
  const add = win.addEventListener
  const remove = win.removeEventListener
  return {
    addEventListener(type, listener, capture) {
      Reflect.apply(
        add,
        win,
        capture ? [type, listener, true] : [type, listener]
      )
    },
    removeEventListener(type, listener, capture) {
      Reflect.apply(
        remove,
        win,
        capture ? [type, listener, true] : [type, listener]
      )
    },
  }
}

function getTimelineDocument(): {
  activeElement: TimelineElement | null
  body: TimelineNode | null
} | null {
  const doc: unknown = Reflect.get(globalThis, "document")
  if (!isRecord(doc)) return null
  return {
    activeElement: isTimelineElement(doc.activeElement)
      ? doc.activeElement
      : null,
    body: isTimelineNode(doc.body) ? doc.body : null,
  }
}

export function createTimeline<T>(first: T): Timeline<T> {
  return {
    past: [],
    present: first,
    future: [],
    input: null,
    time: 0,
  }
}

export function isFocusOutsideSlider(
  slider: TimelineElement,
  focused: TimelineNode | null,
  body: TimelineNode | null = null
): boolean {
  return (
    focused !== null &&
    focused !== body &&
    !slider.contains(focused) &&
    !focused.contains(slider)
  )
}

export function applyGestureFocusLeave(
  gesture: TimelineGesture | null,
  focused: TimelineNode | null,
  body: TimelineNode | null = null
): TimelineGesture | null {
  if (
    gesture &&
    !gesture.split &&
    isFocusOutsideSlider(gesture.slider, focused, body)
  ) {
    return { ...gesture, split: true }
  }
  return gesture
}

export function resolveTimelineInput({
  gesture,
  activeElement,
  body,
  newStep = false,
}: {
  gesture: TimelineGesture | null
  activeElement: TimelineElement | null
  body: TimelineNode | null
  newStep?: boolean
}): TimelineElement | symbol | null {
  if (newStep) return null
  if (gesture !== null) {
    if (
      gesture.split ||
      isFocusOutsideSlider(gesture.slider, activeElement, body)
    ) {
      return null
    }
    return gesture.step
  }
  return activeElement?.matches("input:not([type=file]),[role=slider]")
    ? activeElement
    : null
}

export function commitTimeline<T extends object>(
  s: Timeline<T>,
  next: SetStateAction<T>,
  input: TimelineElement | symbol | null,
  time: number,
  same: (a: T, b: T) => boolean
): Timeline<T> {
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
}

export function moveTimeline<T extends object>(
  s: Timeline<T>,
  back: boolean
): Timeline<T> {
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
}

// Repeated slider events within one gesture share one undo step.
// The editor payload is immutable. No history is persisted with the project.
// `same` says whether two payloads hold the same content. It must be stable
// across renders.
export function useTimeline<T extends object>(
  first: T,
  same: (a: T, b: T) => boolean
) {
  const [state, update] = useState<Timeline<T>>(() => createTimeline(first))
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
    const win = getTimelineWindow()
    if (!win) return
    const end = () => {
      gesture.current = null
    }
    function begin(event: unknown) {
      if (!isRecord(event) || event.isPrimary !== true) return
      const target = event.target
      const slider: unknown =
        isRecord(target) && typeof target.closest === "function"
          ? Reflect.apply(target.closest, target, ['[data-slot="slider"]'])
          : null
      gesture.current = isTimelineElement(slider)
        ? { step: Symbol(), slider, split: false }
        : null
    }
    function leave(event: unknown) {
      if (!isRecord(event)) return
      const focused = event.target
      if (isTimelineNode(focused)) {
        gesture.current = applyGestureFocusLeave(
          gesture.current,
          focused,
          getTimelineDocument()?.body ?? null
        )
      }
    }
    win.addEventListener("pointerdown", begin, true)
    win.addEventListener("pointerup", end)
    win.addEventListener("pointercancel", end)
    win.addEventListener("blur", end)
    win.addEventListener("focusin", leave, true)
    return () => {
      win.removeEventListener("pointerdown", begin, true)
      win.removeEventListener("pointerup", end)
      win.removeEventListener("pointercancel", end)
      win.removeEventListener("blur", end)
      win.removeEventListener("focusin", leave, true)
    }
  }, [])
  // `newStep` is for a change that must stand alone in history (a Preset
  // switch, an import): it never joins the step before it and the next change
  // never joins it, whatever gesture or focused input is still on record.
  const set = useCallback(
    (next: SetStateAction<T>, { newStep = false } = {}) => {
      const doc = getTimelineDocument()
      const input = resolveTimelineInput({
        gesture: gesture.current,
        activeElement: doc?.activeElement ?? null,
        body: doc?.body ?? null,
        newStep,
      })
      const time = Date.now()
      update((s) => commitTimeline(s, next, input, time, same))
    },
    [same]
  )
  const move = useCallback((back: boolean) => {
    update((s) => moveTimeline(s, back))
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
