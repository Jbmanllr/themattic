import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from "react"
import type { Mode, Tokens } from "@themattic/theme"
import { SPACING_AXIS_KEYS } from "../editor.ts"
import { detectDisplayFonts, FONT_TOKEN_KEYS } from "../fontCatalog.ts"
import {
  parsePreviewToStudioMessage,
  postToPreview,
  type StudioToPreviewMessage,
} from "../previewProtocol.ts"
import { loadDisplayFonts } from "../themeFonts.ts"
import { matchElement, type MatchedElement } from "./matchElement.ts"
import {
  useWorkspaceNavigationState,
  type KeyDownEventSource,
  type KeyDownListener,
} from "./workspaceAdapters.ts"
import type { WorkspaceNavigation } from "./workspaceNavigation.ts"

const SCALE_PROBE_KEYS = ["spacing", ...SPACING_AXIS_KEYS] as const

const POPUP_SELECTOR =
  '[data-slot="dialog-content"],' +
  '[data-slot="alert-dialog-content"],' +
  '[data-slot="drawer-content"],' +
  '[data-slot="drawer-popup"],' +
  '[data-slot="sheet-content"],' +
  '[data-slot="select-content"],' +
  '[data-slot="dropdown-menu-content"],' +
  '[data-slot="context-menu-content"],' +
  '[data-slot="popover-content"],' +
  '[role="dialog"],' +
  '[role="menu"],' +
  '[role="listbox"]'

function shallowEqualRecord(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.hasOwn(b, key) || !Object.is(a[key], b[key])) return false
  }
  return true
}

function hasOpenPopupInDocument(doc: Document | null | undefined): boolean {
  if (!doc) return false
  for (const el of doc.querySelectorAll(POPUP_SELECTOR)) {
    if (el.closest('[data-closed], [hidden], [aria-hidden="true"]')) continue
    if (el.getClientRects().length > 0) return true
  }
  return false
}

function isDomElement(node: EventTarget | null): node is Element {
  return (
    node !== null &&
    typeof node === "object" &&
    "nodeType" in node &&
    node.nodeType === 1 &&
    "closest" in node
  )
}

export type UsePreviewSessionOptions = {
  readonly navigation: WorkspaceNavigation
  readonly previewSheet: string
  readonly actual: Tokens
  readonly mode: Mode
  readonly enabled: boolean
  readonly studioTheme: "light" | "dark"
  readonly onAnnounce?: (message: string) => void
}

export type PreviewSession = KeyDownEventSource & {
  readonly attachFrame: (iframe: HTMLIFrameElement | null) => void
  readonly attachInspector: (aside: HTMLElement | null) => void
  readonly colorsPortalHost: HTMLElement | null
  readonly pixels: Record<string, number>
  readonly onFrameLoad: (event: SyntheticEvent<HTMLIFrameElement>) => void
  readonly hasOpenPopup: () => boolean
  readonly sendMessage: (message: StudioToPreviewMessage) => void
}

/**
 * Sole Studio owner of the `preview.html` iframe seam (ADR 0004).
 *
 * Encapsulates Zod-validated `previewProtocol` messaging alongside all five
 * intentional same-origin DOM channels:
 * 1. Synchronous pre-paint `#theme` / `.dark` / `data-tm-contextual` injection
 * 2. Post-layout microtask `[data-length]` hidden `<span>` probes + inspector `MutationObserver`
 * 3. `/colors` `createPortal` host lifecycle
 * 4. Capture- and bubble-phase parent + child `keydown` forwarding with synchronous `hasOpenPopup`
 * 5. Element-inspect crosshair/highlight overlay and capture-phase pointer/click/scroll listeners
 */
export function usePreviewSession({
  navigation,
  previewSheet,
  actual,
  mode,
  enabled,
  studioTheme,
  onAnnounce,
}: UsePreviewSessionOptions): PreviewSession {
  const nav = useWorkspaceNavigationState(navigation)
  const {
    previewKey,
    page,
    browsing,
    inspecting,
    scaleVisible,
    measureSignature,
  } = nav
  const inspectActive = inspecting && !browsing

  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const measuredPixelsRef = useRef<Record<string, number>>({})
  const keyDownListenersRef = useRef(new Set<KeyDownListener>())
  const colorsReadyCleanupRef = useRef<(() => void) | null>(null)

  const [hostEntry, setHostEntry] = useState<{
    readonly key: string
    readonly el: HTMLElement
  } | null>(null)
  const colorsPortalHost = hostEntry?.key === previewKey ? hostEntry.el : null
  const [pixels, setPixels] = useState<Record<string, number>>({})
  const [frameGeneration, setFrameGeneration] = useState(0)
  const [inspectorEl, setInspectorEl] = useState<HTMLElement | null>(null)

  const attachFrame = useCallback((iframe: HTMLIFrameElement | null) => {
    frameRef.current = iframe
  }, [])

  const sendMessage = useCallback((message: StudioToPreviewMessage) => {
    postToPreview(frameRef.current, message)
  }, [])

  const hasOpenPopup = useCallback((): boolean => {
    return (
      hasOpenPopupInDocument(document) ||
      hasOpenPopupInDocument(frameRef.current?.contentDocument)
    )
  }, [])

  const subscribeKeyDown = useCallback((listener: KeyDownListener) => {
    keyDownListenersRef.current.add(listener)
    return () => {
      keyDownListenersRef.current.delete(listener)
    }
  }, [])

  // Channel 0 (outbound): Display font synchronization
  const neededDisplayFonts = useMemo(
    () => detectDisplayFonts(FONT_TOKEN_KEYS.map((key) => actual[key])),
    [actual]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    sendMessage({ kind: "load-fonts", fonts: neededDisplayFonts })
  }, [neededDisplayFonts, sendMessage])

  useEffect(() => {
    if (!neededDisplayFonts.length) return
    void loadDisplayFonts(neededDisplayFonts)
    sendPreviewFonts()
  }, [neededDisplayFonts, sendPreviewFonts])

  // Channel 0 (inbound): Zod-validated preview -> Studio messages
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== frameRef.current?.contentWindow
      ) {
        return
      }
      const message = parsePreviewToStudioMessage(event.data)
      if (!message) return
      switch (message.kind) {
        case "navigate":
          navigation.followPreviewRoute(message.route)
          return
        case "sync-url":
          navigation.syncPreviewRoute(message.route)
          return
        case "select-button-size":
          navigation.revealButtonSize(message.size)
          return
        default: {
          const _exhaustive: never = message
          void _exhaustive
        }
      }
    }

    window.addEventListener("message", onMessage)
    return () => {
      window.removeEventListener("message", onMessage)
    }
  }, [navigation])

  // Channel 1: Synchronous pre-paint #theme / .dark / data-tm-contextual injection
  function syncPreviewStyle() {
    const doc = frameRef.current?.contentDocument
    if (!doc?.head) return
    let style = doc.querySelector("#theme")
    if (!style) {
      style = doc.createElement("style")
      style.id = "theme"
      doc.head.append(style)
    }
    style.textContent = previewSheet
    doc.documentElement.classList.toggle("dark", mode === "dark")
    doc.documentElement.toggleAttribute("data-tm-contextual", enabled)
  }

  // Channel 2: Hidden <span> [data-length] probes
  function measurePreviewLengths() {
    const doc = frameRef.current?.contentDocument
    if (!doc?.head) return
    const probes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-length]"),
      (node) => {
        const probe = doc.createElement("span")
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none"
        const value = node.dataset.length ?? ""
        probe.style.marginLeft = value
        return { probe, value }
      }
    )
    const lengths: Record<string, number> = {}
    if (scaleVisible) {
      const root = getComputedStyle(doc.documentElement)
      lengths["1rem"] = parseFloat(root.fontSize)
      for (const key of SCALE_PROBE_KEYS) {
        if (!root.getPropertyValue("--" + key).trim()) continue
        const value = "var(--" + key + ")"
        const probe = doc.createElement("span")
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none;margin-left:" +
          value
        probes.push({ probe, value })
      }
    }
    if (probes.length) {
      doc.documentElement.append(...probes.map(({ probe }) => probe))
      for (const { probe, value } of probes) {
        const distance = getComputedStyle(probe).marginLeft
        if (probe.style.marginLeft && distance.endsWith("px")) {
          lengths[value] = parseFloat(distance)
        }
      }
      for (const { probe } of probes) probe.remove()
    }
    measuredPixelsRef.current = lengths
    setPixels((prev) => (shallowEqualRecord(prev, lengths) ? prev : lengths))
  }

  const measureCurrentPreviewLengths = useEffectEvent(() => {
    measurePreviewLengths()
  })

  useLayoutEffect(syncPreviewStyle, [
    previewSheet,
    mode,
    enabled,
    frameGeneration,
  ])

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) measureCurrentPreviewLengths()
    })
    return () => {
      active = false
    }
  }, [
    previewSheet,
    mode,
    enabled,
    frameGeneration,
    page,
    scaleVisible,
    measureSignature,
  ])

  // Channel 2 (observer): Re-measure whenever lazy inspector tabs/sections add unmeasured [data-length]
  useLayoutEffect(() => {
    const aside = inspectorEl
    if (!aside || typeof MutationObserver === "undefined") return
    const hasUnmeasuredLength = (node: Node): boolean => {
      if (!(node instanceof Element)) return false
      if (node.hasAttribute("data-length")) {
        const expr = node.getAttribute("data-length") ?? ""
        if (expr && !Object.hasOwn(measuredPixelsRef.current, expr)) {
          return true
        }
      }
      for (const el of node.querySelectorAll("[data-length]")) {
        const expr = el.getAttribute("data-length") ?? ""
        if (expr && !Object.hasOwn(measuredPixelsRef.current, expr)) {
          return true
        }
      }
      return false
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (hasUnmeasuredLength(node)) {
            measureCurrentPreviewLengths()
            return
          }
        }
      }
    })
    observer.observe(aside, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [inspectorEl])

  // Channel 3 cleanup on unmount
  useEffect(() => {
    return () => {
      colorsReadyCleanupRef.current?.()
      colorsReadyCleanupRef.current = null
    }
  }, [])

  // Channel 4: Capture- and bubble-phase parent + child keydown forwarding with synchronous hasOpenPopup
  useEffect(() => {
    const captureHadPopup = new WeakSet<KeyboardEvent>()

    const onCaptureKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      if (hasOpenPopup()) {
        captureHadPopup.add(event)
      }
    }

    const onBubbleKeyDown = (event: KeyboardEvent) => {
      const popupWasOpen = captureHadPopup.has(event)
      for (const listener of keyDownListenersRef.current) {
        listener(event, { popupWasOpen, hasOpenPopup })
      }
    }

    window.addEventListener("keydown", onCaptureKeyDown, true)
    window.addEventListener("keydown", onBubbleKeyDown)

    const child = frameRef.current?.contentWindow
    const attachChild = child && child !== window ? child : null
    attachChild?.addEventListener("keydown", onCaptureKeyDown, true)
    attachChild?.addEventListener("keydown", onBubbleKeyDown)

    return () => {
      window.removeEventListener("keydown", onCaptureKeyDown, true)
      window.removeEventListener("keydown", onBubbleKeyDown)
      attachChild?.removeEventListener("keydown", onCaptureKeyDown, true)
      attachChild?.removeEventListener("keydown", onBubbleKeyDown)
    }
  }, [frameGeneration, hasOpenPopup])

  // Channel 5: Element-inspect crosshair/highlight overlay + capture-phase pointer/click/scroll listeners
  const emitInspectSelect = useEffectEvent(
    (matched: MatchedElement<Element>) => {
      const { announcement } = navigation.revealInspectMatch(matched.match)
      onAnnounce?.(announcement)
    }
  )

  const emitInspectCancel = useEffectEvent(() => {
    navigation.setInspecting(false)
  })

  useEffect(() => {
    if (!inspectActive) return
    const iframe = frameRef.current
    const doc = iframe?.contentDocument
    const win = iframe?.contentWindow
    if (!doc?.body || !win) return

    // The overlay mounts inside the preview iframe where Studio tokens are not
    // defined; resolve --studio-accent from the parent Studio root instead so
    // the highlight stays aligned with Light/Dark/High-Contrast Studio themes
    // without leaking --studio-* custom properties into preview CSS.
    const parentStyles = getComputedStyle(document.documentElement)
    const accent =
      parentStyles.getPropertyValue("--studio-accent").trim() || "#2563eb"
    const accentForeground =
      parentStyles.getPropertyValue("--primary-foreground").trim() || "#ffffff"
    const accentSoft = `color-mix(in srgb, ${accent} ${studioTheme === "dark" ? "14%" : "10%"}, transparent)`

    const overlay = doc.createElement("div")
    overlay.setAttribute("data-tm-inspect-overlay", "")
    overlay.style.cssText = [
      "position:fixed",
      "pointer-events:none",
      "z-index:2147483647",
      "display:none",
      "box-sizing:border-box",
      `outline:2px solid ${accent}`,
      "outline-offset:1px",
      `background:${accentSoft}`,
      "border-radius:4px",
      "transition:top 60ms ease-out,left 60ms ease-out,width 60ms ease-out,height 60ms ease-out",
    ].join(";")

    const tag = doc.createElement("div")
    tag.style.cssText = [
      "position:absolute",
      "left:-2px",
      "top:-22px",
      "padding:2px 6px",
      "border-radius:4px",
      `background:${accent}`,
      `color:${accentForeground}`,
      'font:500 11px/1.2 "Inter Variable",system-ui,sans-serif',
      "white-space:nowrap",
      "letter-spacing:-0.01em",
      "box-shadow:0 2px 6px rgba(0,0,0,0.22)",
    ].join(";")
    overlay.appendChild(tag)
    doc.body.appendChild(overlay)

    const rootStyle = doc.documentElement.style
    const prevCursor = rootStyle.cursor
    rootStyle.setProperty("cursor", "crosshair")

    let current: MatchedElement<Element> | null = null

    function updateOverlay(target: MatchedElement<Element> | null) {
      current = target
      if (!target) {
        overlay.style.display = "none"
        return
      }
      const rect = target.element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) {
        overlay.style.display = "none"
        return
      }
      overlay.style.display = "block"
      overlay.style.top = rect.top + "px"
      overlay.style.left = rect.left + "px"
      overlay.style.width = rect.width + "px"
      overlay.style.height = rect.height + "px"
      const placeBelow = rect.top < 26
      tag.style.top = placeBelow ? rect.height + 4 + "px" : "-22px"
      tag.textContent = target.match.label
    }

    function onMove(event: MouseEvent) {
      const target = isDomElement(event.target)
        ? matchElement(event.target)
        : null
      updateOverlay(target)
    }

    function onLeave() {
      updateOverlay(null)
    }

    function blockPointer(event: Event) {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
    }

    function onClick(event: MouseEvent) {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      const target = isDomElement(event.target)
        ? matchElement(event.target)
        : current
      if (target) {
        emitInspectSelect(target)
      } else {
        emitInspectCancel()
      }
    }

    function onScroll() {
      if (current) updateOverlay(current)
    }

    doc.addEventListener("mousemove", onMove, true)
    doc.addEventListener("mouseleave", onLeave, true)
    win.addEventListener("pointerdown", blockPointer, true)
    win.addEventListener("mousedown", blockPointer, true)
    win.addEventListener("pointerup", blockPointer, true)
    win.addEventListener("mouseup", blockPointer, true)
    win.addEventListener("click", onClick, true)
    doc.addEventListener("scroll", onScroll, true)

    return () => {
      doc.removeEventListener("mousemove", onMove, true)
      doc.removeEventListener("mouseleave", onLeave, true)
      win.removeEventListener("pointerdown", blockPointer, true)
      win.removeEventListener("mousedown", blockPointer, true)
      win.removeEventListener("pointerup", blockPointer, true)
      win.removeEventListener("mouseup", blockPointer, true)
      win.removeEventListener("click", onClick, true)
      doc.removeEventListener("scroll", onScroll, true)
      if (prevCursor) {
        rootStyle.setProperty("cursor", prevCursor)
      } else {
        rootStyle.removeProperty("cursor")
      }
      overlay.remove()
    }
  }, [inspectActive, frameGeneration, studioTheme])

  // Frame load handler: Channels 1, 2, 0, 3, plus internal generation bump for Channels 4 & 5
  function onFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    syncPreviewStyle()
    measurePreviewLengths()
    sendPreviewFonts()
    setFrameGeneration((n) => n + 1)

    colorsReadyCleanupRef.current?.()
    colorsReadyCleanupRef.current = null

    if (page === "Colors") {
      const doc = event.currentTarget.contentDocument
      const win = event.currentTarget.contentWindow
      const root = doc?.getElementById("root") ?? null
      if (root?.dataset.colorsReady === "true") {
        setHostEntry({ key: previewKey, el: root })
      } else if (root && win) {
        const onColorsReady = () => {
          colorsReadyCleanupRef.current = null
          if (frameRef.current?.contentDocument === doc) {
            setHostEntry({ key: previewKey, el: root })
          }
        }
        win.addEventListener("themattic:colors-ready", onColorsReady, {
          once: true,
        })
        colorsReadyCleanupRef.current = () => {
          win.removeEventListener("themattic:colors-ready", onColorsReady)
        }
      } else {
        setHostEntry(null)
      }
    } else {
      setHostEntry(null)
    }
  }

  return {
    attachFrame,
    attachInspector: setInspectorEl,
    colorsPortalHost,
    pixels,
    onFrameLoad,
    hasOpenPopup,
    subscribeKeyDown,
    sendMessage,
  }
}
