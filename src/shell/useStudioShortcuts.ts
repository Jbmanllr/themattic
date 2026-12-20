import { useEffect, useEffectEvent, useRef, type RefObject } from "react"

export const BREAKPOINT_DRAWER = 820

const POPUP_SELECTOR =
  '[data-slot="dialog-content"],' +
  '[data-slot="alert-dialog-content"],' +
  '[data-slot="drawer-content"],' +
  '[data-slot="sheet-content"],' +
  '[data-slot="select-content"],' +
  '[data-slot="dropdown-menu-content"],' +
  '[data-slot="context-menu-content"],' +
  '[data-slot="popover-content"],' +
  '[role="dialog"],' +
  '[role="menu"],' +
  '[role="listbox"]'

function hasOpenPopup(doc: Document | null | undefined): boolean {
  if (!doc) return false
  for (const el of doc.querySelectorAll(POPUP_SELECTOR)) {
    if (el.closest('[data-closed], [hidden], [aria-hidden="true"]')) continue
    if (el.getClientRects().length > 0) return true
  }
  return false
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (
    target === null ||
    typeof target !== "object" ||
    !("closest" in target) ||
    typeof target.closest !== "function"
  ) {
    return false
  }
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
    )
  )
}

/**
 * Owns global Studio keyboard shortcuts (`⌘/Ctrl+K`, `⌘/Ctrl+Z`, `⇧⌘/Ctrl+Z`,
 * `Ctrl+Y`) and the strict 5-level Escape dismissal stack across both the
 * Studio window and the embedded preview iframe `contentWindow`.
 */
export function useStudioShortcuts({
  frame,
  loadTick,
  hasModalOpen,
  inspecting,
  searchOpen,
  hidden,
  browsing,
  expanded,
  undo,
  redo,
  onExitInspect,
  onCloseSearch,
  onCloseDrawer,
  onExitFullscreen,
  onOpenSearch,
  onAnnounce,
}: {
  frame: RefObject<HTMLIFrameElement | null>
  loadTick: number
  hasModalOpen: boolean
  inspecting: boolean
  searchOpen: boolean
  hidden: boolean
  browsing: boolean
  expanded: boolean
  undo: (() => void) | undefined
  redo: (() => void) | undefined
  onExitInspect: () => void
  onCloseSearch: () => void
  onCloseDrawer: () => void
  onExitFullscreen: () => void
  onOpenSearch: () => void
  onAnnounce: (message: string) => void
}): void {
  const popupOpenAtEscapeRef = useRef(false)

  const handleGlobalKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const popupWasOpen = popupOpenAtEscapeRef.current
    popupOpenAtEscapeRef.current = false
    if (e.defaultPrevented) return

    if (e.key === "Escape") {
      // Dismissal order: popup -> inspect -> search -> drawer -> fullscreen
      const child = frame.current?.contentWindow
      if (
        popupWasOpen ||
        hasModalOpen ||
        hasOpenPopup(document) ||
        hasOpenPopup(child?.document)
      ) {
        return
      }
      if (inspecting) {
        e.preventDefault()
        onExitInspect()
        onAnnounce("Exited element inspect mode.")
        return
      }
      if (searchOpen) {
        e.preventDefault()
        onCloseSearch()
        onAnnounce("Closed token search.")
        return
      }
      if (window.innerWidth <= BREAKPOINT_DRAWER && !hidden && !browsing) {
        e.preventDefault()
        onCloseDrawer()
        onAnnounce("Closed inspector.")
        return
      }
      if (expanded) {
        e.preventDefault()
        onExitFullscreen()
        onAnnounce("Exited full screen preview.")
      }
      return
    }

    if (e.altKey) return
    const mod = e.metaKey || e.ctrlKey
    if (!mod) return
    if (isEditableTarget(e.target)) return

    const lower = e.key.toLowerCase()
    if (lower === "k") {
      e.preventDefault()
      onOpenSearch()
      return
    }
    if (lower === "z") {
      e.preventDefault()
      if (e.shiftKey) {
        if (redo) {
          redo()
          onAnnounce("Redid change.")
        }
      } else if (undo) {
        undo()
        onAnnounce("Undid change.")
      }
      return
    }
    if (e.ctrlKey && !e.metaKey && !e.shiftKey && lower === "y") {
      e.preventDefault()
      if (redo) {
        redo()
        onAnnounce("Redid change.")
      }
    }
  })

  useEffect(() => {
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      const child = frame.current?.contentWindow
      popupOpenAtEscapeRef.current =
        hasOpenPopup(document) || hasOpenPopup(child?.document)
    }
    const onKeyDown = (e: KeyboardEvent) => handleGlobalKeyDown(e)
    window.addEventListener("keydown", onCaptureKeyDown, true)
    window.addEventListener("keydown", onKeyDown)
    const child = frame.current?.contentWindow
    child?.addEventListener("keydown", onCaptureKeyDown, true)
    child?.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onCaptureKeyDown, true)
      window.removeEventListener("keydown", onKeyDown)
      child?.removeEventListener("keydown", onCaptureKeyDown, true)
      child?.removeEventListener("keydown", onKeyDown)
    }
  }, [frame, loadTick])
}
