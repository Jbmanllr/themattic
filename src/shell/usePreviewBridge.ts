import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
  type SyntheticEvent,
} from "react"
import type { Mode, Tokens } from "@themattic/theme"
import { SPACING_AXIS_KEYS } from "../editor"
import { detectDisplayFonts, FONT_TOKEN_KEYS } from "../fontCatalog"
import type { StudioToPreviewMessage } from "../previewProtocol"
import type { DemoPage } from "../routeCodec"
import { loadDisplayFonts } from "../themeFonts"

const SCALE_PROBE_KEYS = ["spacing", ...SPACING_AXIS_KEYS] as const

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

export function usePreviewBridge({
  frame,
  inspectorRef,
  previewKey,
  previewSheet,
  actual,
  mode,
  enabled,
  page,
  scaleVisible,
  measureKey,
  sendToPreview,
}: {
  frame: RefObject<HTMLIFrameElement | null>
  inspectorRef: RefObject<HTMLElement | null>
  previewKey: string
  previewSheet: string
  actual: Tokens
  mode: Mode
  enabled: boolean
  page: DemoPage
  scaleVisible: boolean
  measureKey: string
  sendToPreview: (message: StudioToPreviewMessage) => void
}) {
  const measuredPixelsRef = useRef<Record<string, number>>({})
  const [hostEntry, setHostEntry] = useState<{
    key: string
    el: HTMLElement
  } | null>(null)
  const host = hostEntry?.key === previewKey ? hostEntry.el : null
  const [pixels, setPixels] = useState<Record<string, number>>({})
  const [loadTick, setLoadTick] = useState(0)

  const neededDisplayFonts = useMemo(
    () => detectDisplayFonts(FONT_TOKEN_KEYS.map((key) => actual[key])),
    [actual]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    sendToPreview({ kind: "load-fonts", fonts: neededDisplayFonts })
  }, [neededDisplayFonts, sendToPreview])

  useEffect(() => {
    if (!neededDisplayFonts.length) return
    void loadDisplayFonts(neededDisplayFonts)
    sendPreviewFonts()
  }, [neededDisplayFonts, sendPreviewFonts])

  function syncPreviewStyle() {
    const doc = frame.current?.contentDocument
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

  function measurePreviewLengths() {
    const doc = frame.current?.contentDocument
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
        if (probe.style.marginLeft && distance.endsWith("px"))
          lengths[value] = parseFloat(distance)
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
    frame,
    previewSheet,
    mode,
    enabled,
    loadTick,
  ])

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) measureCurrentPreviewLengths()
    })
    return () => {
      active = false
    }
  }, [previewSheet, mode, enabled, loadTick, page, scaleVisible, measureKey])

  useLayoutEffect(() => {
    const aside = inspectorRef.current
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
  }, [inspectorRef])

  function onFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    syncPreviewStyle()
    measurePreviewLengths()
    sendPreviewFonts()
    setLoadTick((n) => n + 1)
    if (page === "Colors") {
      const doc = event.currentTarget.contentDocument
      const win = event.currentTarget.contentWindow
      const root = doc?.getElementById("root") ?? null
      if (root?.dataset.colorsReady === "true") {
        setHostEntry({ key: previewKey, el: root })
      } else if (root && win) {
        win.addEventListener(
          "themattic:colors-ready",
          () => {
            if (frame.current?.contentDocument === doc) {
              setHostEntry({ key: previewKey, el: root })
            }
          },
          { once: true }
        )
      } else {
        setHostEntry(null)
      }
    }
  }

  return {
    host,
    pixels,
    loadTick,
    onFrameLoad,
  }
}
