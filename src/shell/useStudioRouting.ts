import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react"
import type { ControlSize } from "@themattic/theme"
import {
  parsePreviewToStudioMessage,
  postToPreview,
  type StudioToPreviewMessage,
} from "../previewProtocol"
import {
  formatStudioUrl,
  parseStudioLocation,
  parseStudioTarget,
  studioDocumentTitle,
  type DemoPage,
  type StudioTarget,
} from "../routeCodec"

export type HistoryMode = "push" | "replace" | "none"

/**
 * Owns Studio History API routing (`route`, `browsing`, `?panel=` flags,
 * canonical URL normalization, `popstate`, `document.title`) and
 * the typed `previewProtocol` `postMessage` bridge with the preview iframe.
 */
export function useStudioRouting({
  frame,
  onTargetChange,
  onSelectButtonSize,
}: {
  frame: RefObject<HTMLIFrameElement | null>
  onTargetChange: (event: {
    target: StudioTarget
    routeChanged: boolean
  }) => void
  onSelectButtonSize: (size: ControlSize) => void
}) {
  const [initialLocation] = useState(() => parseStudioLocation(location))

  const openSurfaces = initialLocation.panel === "surfaces"
  const openMaterials = initialLocation.panel === "materials"

  const [browsing, setBrowsing] = useState(
    initialLocation.target.kind === "themes"
  )
  const [route, setRoute] = useState(() =>
    initialLocation.target.kind === "demo"
      ? initialLocation.target.route
      : "Overview"
  )
  // Bumped to reload the preview when `route` itself does not change.
  const [previewEpoch, setPreviewEpoch] = useState(0)
  const browsingRef = useRef(initialLocation.target.kind === "themes")
  const routeRef = useRef(route)
  const syncedRouteRef = useRef(route)
  const handlersRef = useRef({ onTargetChange, onSelectButtonSize })

  useLayoutEffect(() => {
    handlersRef.current = { onTargetChange, onSelectButtonSize }
  })

  const parsedRoute = parseStudioTarget(route)
  const page: DemoPage =
    parsedRoute?.kind === "demo" ? parsedRoute.page : "Overview"

  useLayoutEffect(() => {
    if (initialLocation.needsReplace) {
      history.replaceState(null, "", initialLocation.canonicalUrl)
    }
  }, [initialLocation])

  useLayoutEffect(() => {
    document.title = studioDocumentTitle(browsing ? "Themes" : route)
  }, [browsing, route])

  const applyTarget = useCallback(
    (target: StudioTarget, historyMode: HistoryMode = "push") => {
      const nextUrl = formatStudioUrl(target, location.search)
      const currentUrl = location.pathname + location.search + location.hash
      if (historyMode === "push" && nextUrl !== currentUrl) {
        history.pushState(null, "", nextUrl)
      } else if (historyMode === "replace" && nextUrl !== currentUrl) {
        history.replaceState(null, "", nextUrl)
      }

      if (target.kind === "themes") {
        browsingRef.current = true
        setBrowsing(true)
        handlersRef.current.onTargetChange({ target, routeChanged: false })
        return
      }

      browsingRef.current = false
      setBrowsing(false)
      const nextRoute = target.route
      // The preview reports its own moves (a chart category) without
      // changing `route`. Applying that same route again must reload the
      // preview, or the address would name one screen and the preview show
      // another.
      const previewMoved =
        nextRoute === routeRef.current && nextRoute !== syncedRouteRef.current
      const routeChanged = previewMoved || nextRoute !== routeRef.current
      routeRef.current = nextRoute
      syncedRouteRef.current = nextRoute
      setRoute(nextRoute)
      if (previewMoved) setPreviewEpoch((n) => n + 1)
      handlersRef.current.onTargetChange({ target, routeChanged })
    },
    []
  )

  const navigate = useCallback(
    (raw: string, historyMode: HistoryMode = "push") => {
      const target = parseStudioTarget(raw) ?? {
        kind: "demo" as const,
        page: "Overview" as const,
        route: "Overview",
      }
      applyTarget(target, historyMode)
    },
    [applyTarget]
  )

  const returnToDemo = useCallback(() => {
    navigate(syncedRouteRef.current)
  }, [navigate])

  const sendToPreview = useCallback(
    (message: StudioToPreviewMessage) => {
      postToPreview(frame.current, message)
    },
    [frame]
  )

  const syncFromLocation = useEffectEvent(() => {
    const parsed = parseStudioLocation(location)
    applyTarget(parsed.target, parsed.needsReplace ? "replace" : "none")
  })

  const followEmbeddedRoute = useEffectEvent((raw: string) => {
    if (browsingRef.current) return
    const parsed = parseStudioTarget(raw)
    if (parsed) applyTarget(parsed, "push")
  })

  const syncEmbeddedUrl = useEffectEvent((raw: string) => {
    const parsed = parseStudioTarget(raw)
    if (!parsed || parsed.kind !== "demo") return
    // Always record what the hidden preview actually displays so returning to
    // the demo later knows whether the preview moved off `route`.
    syncedRouteRef.current = parsed.route
    if (browsingRef.current) return
    const nextUrl = formatStudioUrl(parsed, location.search)
    if (nextUrl !== location.pathname + location.search + location.hash) {
      history.replaceState(null, "", nextUrl)
    }
    document.title = studioDocumentTitle(parsed)
  })

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow
      ) {
        return
      }
      const message = parsePreviewToStudioMessage(e.data)
      if (!message) return
      switch (message.kind) {
        case "navigate":
          followEmbeddedRoute(message.route)
          return
        case "sync-url":
          syncEmbeddedUrl(message.route)
          return
        case "select-button-size":
          handlersRef.current.onSelectButtonSize(message.size)
          return
        default: {
          const _exhaustive: never = message
          void _exhaustive
        }
      }
    }

    window.addEventListener("message", onMessage)
    window.addEventListener("popstate", syncFromLocation)
    return () => {
      window.removeEventListener("message", onMessage)
      window.removeEventListener("popstate", syncFromLocation)
    }
  }, [frame])

  const homeHref = formatStudioUrl("Overview", location.search)

  return {
    route,
    previewKey: `${route}#${previewEpoch}`,
    page,
    browsing,
    openSurfaces,
    openMaterials,
    homeHref,
    applyTarget,
    navigate,
    returnToDemo,
    sendToPreview,
  }
}
