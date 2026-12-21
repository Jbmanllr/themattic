import type { CoalesceKey, GetCoalesceKey } from "./draftSession.ts"

export type GestureNodeLike = {
  contains(other: unknown): boolean
}

export type GestureElementLike = GestureNodeLike & {
  readonly isConnected: boolean
  closest(selector: string): GestureElementLike | null
  matches(selector: string): boolean
}

export type GesturePointerEventLike = {
  readonly isPrimary: boolean
  readonly target: unknown
}

export type GestureFocusEventLike = {
  readonly target: unknown
}

export type GestureDocumentLike = {
  readonly activeElement: GestureElementLike | null
  readonly body: GestureNodeLike | null
}

export type GestureWindowLike = {
  addEventListener(
    type: "pointerdown" | "pointerup" | "pointercancel" | "blur" | "focusin",
    listener: (event: unknown) => void,
    capture?: boolean
  ): void
  removeEventListener(
    type: "pointerdown" | "pointerup" | "pointercancel" | "blur" | "focusin",
    listener: (event: unknown) => void,
    capture?: boolean
  ): void
}

type ActiveGesture = {
  readonly token: symbol
  readonly slider: GestureElementLike
  readonly split: boolean
}

function isGestureNode(value: unknown): value is GestureNodeLike {
  return (
    value !== null &&
    typeof value === "object" &&
    "contains" in value &&
    typeof value.contains === "function"
  )
}

function isGestureElement(value: unknown): value is GestureElementLike {
  return (
    isGestureNode(value) &&
    "isConnected" in value &&
    typeof value.isConnected === "boolean" &&
    "closest" in value &&
    typeof value.closest === "function" &&
    "matches" in value &&
    typeof value.matches === "function"
  )
}

function isPointerEventLike(value: unknown): value is GesturePointerEventLike {
  return (
    value !== null &&
    typeof value === "object" &&
    "isPrimary" in value &&
    typeof value.isPrimary === "boolean" &&
    "target" in value
  )
}

function isFocusEventLike(value: unknown): value is GestureFocusEventLike {
  return value !== null && typeof value === "object" && "target" in value
}

function isFocusOutsideSlider(
  slider: GestureElementLike,
  focused: GestureNodeLike | null,
  body: GestureNodeLike | null
): boolean {
  return (
    focused !== null &&
    focused !== body &&
    !slider.contains(focused) &&
    !focused.contains(slider)
  )
}

function defaultDocument(): GestureDocumentLike | null {
  const doc: unknown = Reflect.get(globalThis, "document")
  return doc !== null && typeof doc === "object"
    ? (doc as GestureDocumentLike)
    : null
}

function defaultWindow(): GestureWindowLike | null {
  const win: unknown = Reflect.get(globalThis, "window")
  return win !== null && typeof win === "object"
    ? (win as GestureWindowLike)
    : null
}

export type BrowserGestureAdapter = {
  readonly getCoalesceKey: GetCoalesceKey
  readonly attach: () => () => void
}

export type BrowserGestureAdapterOptions = {
  readonly doc?: GestureDocumentLike | null
  readonly win?: GestureWindowLike | null
}

/**
 * Thin DOM gesture adapter for `createDraftSession`: tracks primary pointer
 * drags on `[data-slot="slider"]`, clears on pointer release/cancel/window
 * blur or when a tracked slider detaches, splits when focus leaves the slider
 * (preserving inspector container focus), and otherwise keys focused non-file
 * inputs/sliders with opaque `WeakMap`-backed symbols so history never retains
 * detached DOM elements or Fiber subtrees.
 */
export function createBrowserGestureAdapter(
  options: BrowserGestureAdapterOptions = {}
): BrowserGestureAdapter {
  let gesture: ActiveGesture | null = null
  const inputTokens = new WeakMap<GestureElementLike, symbol>()

  const getDoc = () =>
    options.doc !== undefined ? options.doc : defaultDocument()
  const getWin = () =>
    options.win !== undefined ? options.win : defaultWindow()

  const tokenForInput = (element: GestureElementLike): symbol => {
    let token = inputTokens.get(element)
    if (token === undefined) {
      token = Symbol("input")
      inputTokens.set(element, token)
    }
    return token
  }

  const end = () => {
    gesture = null
  }
  const begin = (event: unknown) => {
    if (!isPointerEventLike(event) || !event.isPrimary) return
    const target = event.target
    const slider = isGestureElement(target)
      ? target.closest('[data-slot="slider"]')
      : null
    gesture = slider ? { token: Symbol(), slider, split: false } : null
  }
  const leave = (event: unknown) => {
    if (!gesture) return
    if (!gesture.slider.isConnected) {
      gesture = null
      return
    }
    const doc = getDoc()
    if (
      !gesture.split &&
      isFocusEventLike(event) &&
      isGestureNode(event.target) &&
      isFocusOutsideSlider(gesture.slider, event.target, doc?.body ?? null)
    ) {
      gesture = { ...gesture, split: true }
    }
  }

  return {
    getCoalesceKey(): CoalesceKey {
      const doc = getDoc()
      const activeElement = doc?.activeElement ?? null
      if (gesture !== null) {
        if (!gesture.slider.isConnected) {
          gesture = null
        } else {
          return gesture.split ||
            isFocusOutsideSlider(
              gesture.slider,
              activeElement,
              doc?.body ?? null
            )
            ? null
            : { kind: "gesture", token: gesture.token }
        }
      }
      if (
        isGestureElement(activeElement) &&
        activeElement.matches("input:not([type=file]),[role=slider]")
      ) {
        return { kind: "input", token: tokenForInput(activeElement) }
      }
      return null
    },
    attach() {
      const win = getWin()
      if (!win) return () => {}
      win.addEventListener("pointerdown", begin, true)
      win.addEventListener("pointerup", end)
      win.addEventListener("pointercancel", end)
      win.addEventListener("blur", end)
      win.addEventListener("focusin", leave, true)
      return () => {
        gesture = null
        win.removeEventListener("pointerdown", begin, true)
        win.removeEventListener("pointerup", end)
        win.removeEventListener("pointercancel", end)
        win.removeEventListener("blur", end)
        win.removeEventListener("focusin", leave, true)
      }
    },
  }
}
