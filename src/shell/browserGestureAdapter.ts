import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
} from "../storage.ts"
import type {
  CoalesceKey,
  DraftStorage,
  GetCoalesceKey,
} from "./draftSession.ts"

type ActiveGesture = {
  readonly token: symbol
  readonly slider: Element
  readonly split: boolean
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

export type BrowserGestureAdapter = {
  readonly getCoalesceKey: GetCoalesceKey
  readonly attach: () => () => void
}

/**
 * Thin DOM gesture adapter for `createDraftSession`: tracks primary pointer
 * drags on `[data-slot="slider"]`, clears on pointer release/cancel/window
 * blur, splits when focus leaves the slider (preserving inspector container
 * focus), and otherwise keys on the focused non-file input or slider control.
 */
export function createBrowserGestureAdapter(): BrowserGestureAdapter {
  let gesture: ActiveGesture | null = null

  const end = () => {
    gesture = null
  }
  const begin = (event: PointerEvent) => {
    if (!event.isPrimary) return
    const target = event.target
    const slider =
      target instanceof Element ? target.closest('[data-slot="slider"]') : null
    gesture = slider ? { token: Symbol(), slider, split: false } : null
  }
  const leave = (event: FocusEvent) => {
    if (
      gesture &&
      !gesture.split &&
      event.target instanceof Node &&
      isFocusOutsideSlider(gesture.slider, event.target, document.body)
    ) {
      gesture = { ...gesture, split: true }
    }
  }

  return {
    getCoalesceKey(): CoalesceKey {
      const activeElement = document.activeElement
      if (gesture !== null) {
        return gesture.split ||
          isFocusOutsideSlider(gesture.slider, activeElement, document.body)
          ? null
          : { kind: "gesture", token: gesture.token }
      }
      if (activeElement?.matches("input:not([type=file]),[role=slider]")) {
        return { kind: "input", token: activeElement }
      }
      return null
    },
    attach() {
      window.addEventListener("pointerdown", begin, true)
      window.addEventListener("pointerup", end)
      window.addEventListener("pointercancel", end)
      window.addEventListener("blur", end)
      window.addEventListener("focusin", leave, true)
      return () => {
        gesture = null
        window.removeEventListener("pointerdown", begin, true)
        window.removeEventListener("pointerup", end)
        window.removeEventListener("pointercancel", end)
        window.removeEventListener("blur", end)
        window.removeEventListener("focusin", leave, true)
      }
    },
  }
}

export function createBrowserDraftStorage(): DraftStorage {
  return {
    readDraft: () => localStorage.getItem(STUDIO_DRAFT_STORAGE_KEY),
    writeDraft: (payload) =>
      localStorage.setItem(STUDIO_DRAFT_STORAGE_KEY, payload),
    writeRecovery: (payload) =>
      localStorage.setItem(STUDIO_DRAFT_RECOVERY_KEY, payload),
  }
}
