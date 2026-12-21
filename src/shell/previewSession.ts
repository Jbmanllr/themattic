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
import { detectDisplayFonts, FONT_TOKEN_KEYS } from "../fontCatalog.ts"
import {
  COLORS_READY_ATTR,
  COLORS_READY_EVENT,
  postToPreview,
  subscribePreviewMessages,
} from "../previewProtocol.ts"
import { loadDisplayFonts } from "../themeFonts.ts"
import type { MatchedElement } from "./matchElement.ts"
import {
  hasOpenPopupInDocument,
  hasUnmeasuredLengthInNode,
  hasUnmeasuredLengthMutation,
  measureLengthProbes,
  mountInspectOverlay,
  resolveColorsPortalHost,
  type InspectElementLike,
} from "./previewDom.ts"
import {
  shallowEqual,
  useWorkspaceSelector,
  type KeyDownEventSource,
  type KeyDownListener,
} from "./workspaceAdapters.ts"
import type { WorkspaceNavigation } from "./workspaceNavigation.ts"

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
  const { previewKey, page, browsing, inspecting, scaleVisible } =
    useWorkspaceSelector(
      navigation,
      (s) => ({
        previewKey: s.previewKey,
        page: s.page,
        browsing: s.browsing,
        inspecting: s.inspecting,
        scaleVisible: s.scaleVisible,
      }),
      shallowEqual
    )
  const inspectActive = inspecting && !browsing

  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const inspectorElRef = useRef<HTMLElement | null>(null)
  const measuredPixelsRef = useRef<Record<string, number>>({})
  const keyDownListenersRef = useRef(new Set<KeyDownListener>())
  const colorsReadyCleanupRef = useRef<{
    readonly key: string
    readonly frame: HTMLIFrameElement
    readonly cleanup: () => void
  } | null>(null)

  const [frameEl, setFrameEl] = useState<HTMLIFrameElement | null>(null)
  const [hostEntry, setHostEntry] = useState<{
    readonly key: string
    readonly frame: HTMLIFrameElement
    readonly el: HTMLElement
  } | null>(null)
  const colorsPortalHost = resolveColorsPortalHost(
    hostEntry,
    previewKey,
    frameEl
  )
  const [pixels, setPixels] = useState<Record<string, number>>({})
  const [frameGeneration, setFrameGeneration] = useState(0)
  const [inspectorEl, setInspectorEl] = useState<HTMLElement | null>(null)

  const attachFrame = useCallback((iframe: HTMLIFrameElement | null) => {
    const prev = frameRef.current
    frameRef.current = iframe
    if (iframe === null || iframe !== prev) {
      const pending = colorsReadyCleanupRef.current
      if (pending && pending.frame !== iframe) {
        pending.cleanup()
        colorsReadyCleanupRef.current = null
      }
      setHostEntry((current) =>
        current && iframe !== null && current.frame === iframe ? current : null
      )
    }
    if (iframe !== prev) {
      setFrameEl(iframe)
    }
  }, [])

  const attachInspector = useCallback((aside: HTMLElement | null) => {
    inspectorElRef.current = aside
    setInspectorEl(aside)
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
  const fontKey = FONT_TOKEN_KEYS.map((key) => actual[key] ?? "").join("\0")
  const neededDisplayFonts = useMemo(
    () => detectDisplayFonts(fontKey.split("\0")),
    [fontKey]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    postToPreview(frameRef.current, {
      kind: "load-fonts",
      fonts: neededDisplayFonts,
    })
  }, [neededDisplayFonts])

  useEffect(() => {
    if (!neededDisplayFonts.length) return
    void loadDisplayFonts(neededDisplayFonts)
    sendPreviewFonts()
  }, [neededDisplayFonts, sendPreviewFonts])

  // Channel 0 (inbound): Zod-validated preview -> Studio messages
  useEffect(() => {
    return subscribePreviewMessages(
      () => frameRef.current,
      (message) => {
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
    )
  }, [navigation])

  // Channel 1: Synchronous pre-paint #theme / .dark / data-tm-contextual injection
  const syncPreviewStyle = useCallback(() => {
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
  }, [previewSheet, mode, enabled])

  // Channel 2: Hidden <span> [data-length] probes scoped to inspectorEl
  const measurePreviewLengths = useCallback(() => {
    const doc = frameRef.current?.contentDocument
    if (!doc?.head) return
    const lengths = measureLengthProbes({
      previewDoc: doc,
      probeRoot: inspectorElRef.current ?? document,
      scaleVisible,
    })
    measuredPixelsRef.current = lengths
    setPixels((prev) => (shallowEqual(prev, lengths) ? prev : lengths))
  }, [scaleVisible])

  const measureCurrentPreviewLengths = useEffectEvent(() => {
    measurePreviewLengths()
  })

  useLayoutEffect(() => {
    syncPreviewStyle()
  }, [syncPreviewStyle])

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) measureCurrentPreviewLengths()
    })
    return () => {
      active = false
    }
  }, [previewSheet, mode, enabled, scaleVisible])

  // Channel 2 (observer): Re-measure whenever lazy inspector tabs/sections add
  // or update unmeasured [data-length] elements without coupling to nav state
  useLayoutEffect(() => {
    const aside = inspectorEl
    if (!aside || typeof MutationObserver === "undefined") return
    if (hasUnmeasuredLengthInNode(aside, measuredPixelsRef.current)) {
      measureCurrentPreviewLengths()
    }
    const observer = new MutationObserver((records) => {
      if (hasUnmeasuredLengthMutation(records, measuredPixelsRef.current)) {
        measureCurrentPreviewLengths()
      }
    })
    observer.observe(aside, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-length"],
    })
    return () => observer.disconnect()
  }, [inspectorEl])

  // Channel 3: Clean up pending colors-ready listener & stale portal host on previewKey change or unmount
  useLayoutEffect(() => {
    const ownedKey = previewKey
    const ownedFrame = frameRef.current
    return () => {
      const pending = colorsReadyCleanupRef.current
      if (
        pending &&
        (pending.key === ownedKey ||
          (ownedFrame !== null && pending.frame === ownedFrame))
      ) {
        pending.cleanup()
        colorsReadyCleanupRef.current = null
      }
      setHostEntry((current) => {
        if (!current) return null
        if (
          current.key === ownedKey ||
          (ownedFrame !== null && current.frame === ownedFrame)
        ) {
          return null
        }
        return current
      })
    }
  }, [previewKey])

  // Channel 4: Capture- and bubble-phase parent + child keydown forwarding with synchronous hasOpenPopup
  useEffect(() => {
    if (!previewKey) return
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

    const child = (frameEl ?? frameRef.current)?.contentWindow
    const attachChild = child && child !== window ? child : null
    attachChild?.addEventListener("keydown", onCaptureKeyDown, true)
    attachChild?.addEventListener("keydown", onBubbleKeyDown)

    return () => {
      window.removeEventListener("keydown", onCaptureKeyDown, true)
      window.removeEventListener("keydown", onBubbleKeyDown)
      attachChild?.removeEventListener("keydown", onCaptureKeyDown, true)
      attachChild?.removeEventListener("keydown", onBubbleKeyDown)
    }
  }, [previewKey, frameEl, frameGeneration, hasOpenPopup])

  // Channel 5: Element-inspect crosshair/highlight overlay + capture-phase pointer/click/scroll listeners
  const emitInspectSelect = useEffectEvent(
    (matched: MatchedElement<InspectElementLike>) => {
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

    return mountInspectOverlay({
      doc,
      win,
      studioTheme,
      accent,
      accentForeground,
      onSelect: emitInspectSelect,
      onCancel: emitInspectCancel,
    })
  }, [inspectActive, frameGeneration, studioTheme])

  // Frame load handler: Channels 1, 2, 0, 3, plus internal generation bump for Channels 4 & 5
  const onFrameLoad = useCallback(
    (event: SyntheticEvent<HTMLIFrameElement>) => {
      const iframe = event.currentTarget
      if (frameRef.current !== iframe) return

      syncPreviewStyle()
      measurePreviewLengths()
      sendPreviewFonts()
      setFrameGeneration((n) => n + 1)

      colorsReadyCleanupRef.current?.cleanup()
      colorsReadyCleanupRef.current = null

      if (page === "Colors") {
        const doc = iframe.contentDocument
        const win = iframe.contentWindow
        const root = doc?.getElementById("root") ?? null
        if (
          root?.getAttribute(COLORS_READY_ATTR) === "true" &&
          root.isConnected &&
          root.ownerDocument.defaultView !== null
        ) {
          setHostEntry({ key: previewKey, frame: iframe, el: root })
        } else if (root && win) {
          const onColorsReady = () => {
            if (colorsReadyCleanupRef.current === cleanupEntry) {
              colorsReadyCleanupRef.current = null
            }
            if (
              frameRef.current === iframe &&
              iframe.contentDocument === doc &&
              root.isConnected &&
              root.ownerDocument.defaultView !== null
            ) {
              setHostEntry({ key: previewKey, frame: iframe, el: root })
            }
          }
          const cleanupEntry = {
            key: previewKey,
            frame: iframe,
            cleanup: () => {
              win.removeEventListener(COLORS_READY_EVENT, onColorsReady)
            },
          }
          win.addEventListener(COLORS_READY_EVENT, onColorsReady, {
            once: true,
          })
          colorsReadyCleanupRef.current = cleanupEntry
        } else {
          setHostEntry(null)
        }
      } else {
        setHostEntry(null)
      }
    },
    [
      syncPreviewStyle,
      measurePreviewLengths,
      sendPreviewFonts,
      page,
      previewKey,
    ]
  )

  return useMemo(
    () => ({
      attachFrame,
      attachInspector,
      colorsPortalHost,
      pixels,
      onFrameLoad,
      subscribeKeyDown,
    }),
    [
      attachFrame,
      attachInspector,
      colorsPortalHost,
      pixels,
      onFrameLoad,
      subscribeKeyDown,
    ]
  )
}
