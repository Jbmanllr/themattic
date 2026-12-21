import { SPACING_AXIS_KEYS } from "@themattic/theme"
import {
  matchElement,
  POPUP_SELECTOR,
  type InspectableElementLike,
  type MatchedElement,
} from "./matchElement.ts"

const SCALE_PROBE_KEYS = ["spacing", ...SPACING_AXIS_KEYS] as const

export type PopupDocumentLike = {
  querySelectorAll(selector: string): Iterable<{
    closest(selector: string): unknown
    getClientRects(): { readonly length: number }
  }>
}

export function hasOpenPopupInDocument(
  doc: PopupDocumentLike | null | undefined
): boolean {
  if (!doc) return false
  for (const el of doc.querySelectorAll(POPUP_SELECTOR)) {
    if (el.closest('[data-closed], [hidden], [aria-hidden="true"]')) continue
    if (el.getClientRects().length > 0) return true
  }
  return false
}

export type ProbeElementLike = {
  readonly style: { cssText: string; marginLeft: string }
  remove(): void
}

export type ProbeStyleLike = {
  readonly fontSize: string
  readonly marginLeft: string
  getPropertyValue(name: string): string
}

export type ProbeDocumentLike<
  E extends ProbeElementLike = ProbeElementLike,
  R extends ProbeElementLike = E,
> = {
  readonly head: unknown
  readonly documentElement: R & {
    append(...nodes: NoInfer<E>[]): void
  }
  readonly defaultView?: {
    getComputedStyle(el: NoInfer<E | R>): ProbeStyleLike
  } | null
  createElement(tag: "span"): E
}

export type ProbeRootLike = {
  querySelectorAll(selector: string): Iterable<{
    getAttribute(name: string): string | null
  }>
}

function defaultGetComputedStyle<T>(): ((el: T) => ProbeStyleLike) | null {
  const fn: unknown = Reflect.get(globalThis, "getComputedStyle")
  return typeof fn === "function" ? (fn as (el: T) => ProbeStyleLike) : null
}

export function measureLengthProbes<
  E extends ProbeElementLike,
  R extends ProbeElementLike = E,
>({
  previewDoc,
  probeRoot,
  scaleVisible,
  getComputedStyle: computeStyleArg,
}: {
  readonly previewDoc: ProbeDocumentLike<E, R>
  readonly probeRoot: ProbeRootLike
  readonly scaleVisible: boolean
  readonly getComputedStyle?: (el: E | R) => ProbeStyleLike
}): Record<string, number> {
  if (!previewDoc.head) return {}
  const computeStyle =
    computeStyleArg ??
    (previewDoc.defaultView
      ? (el: E | R) => previewDoc.defaultView!.getComputedStyle(el)
      : defaultGetComputedStyle<E | R>())
  if (!computeStyle) return {}

  const expressions = new Set<string>()
  for (const node of probeRoot.querySelectorAll("[data-length]")) {
    const value = node.getAttribute("data-length") ?? ""
    if (value) expressions.add(value)
  }

  const lengths: Record<string, number> = {}
  if (scaleVisible) {
    const root = computeStyle(previewDoc.documentElement)
    lengths["1rem"] = parseFloat(root.fontSize)
    for (const key of SCALE_PROBE_KEYS) {
      if (!root.getPropertyValue("--" + key).trim()) continue
      expressions.add("var(--" + key + ")")
    }
  }

  const probes: Array<{ readonly probe: E; readonly value: string }> = []
  for (const value of expressions) {
    const probe = previewDoc.createElement("span")
    probe.style.cssText =
      "position:absolute;visibility:hidden;pointer-events:none"
    probe.style.marginLeft = value
    probes.push({ probe, value })
  }

  if (probes.length > 0) {
    previewDoc.documentElement.append(...probes.map(({ probe }) => probe))
    try {
      for (const { probe, value } of probes) {
        const distance = computeStyle(probe).marginLeft
        if (probe.style.marginLeft && distance.endsWith("px")) {
          lengths[value] = parseFloat(distance)
        }
      }
    } finally {
      for (const { probe } of probes) probe.remove()
    }
  }

  return lengths
}

type LengthNodeLike = {
  readonly nodeType: number
  getAttribute(name: string): string | null
  querySelectorAll(selector: string): Iterable<{
    getAttribute(name: string): string | null
  }>
}

function isLengthNodeLike(node: unknown): node is LengthNodeLike {
  return (
    node !== null &&
    typeof node === "object" &&
    "nodeType" in node &&
    node.nodeType === 1 &&
    "getAttribute" in node &&
    typeof node.getAttribute === "function" &&
    "querySelectorAll" in node &&
    typeof node.querySelectorAll === "function"
  )
}

export function hasUnmeasuredLengthInNode(
  node: unknown,
  measured: Readonly<Record<string, number>>
): boolean {
  if (!isLengthNodeLike(node)) return false
  const expr = node.getAttribute("data-length") ?? ""
  if (expr && !Object.hasOwn(measured, expr)) {
    return true
  }
  for (const el of node.querySelectorAll("[data-length]")) {
    const childExpr = el.getAttribute("data-length") ?? ""
    if (childExpr && !Object.hasOwn(measured, childExpr)) {
      return true
    }
  }
  return false
}

export type LengthMutationRecordLike = {
  readonly type: string
  readonly attributeName?: string | null
  readonly target: unknown
  readonly addedNodes: Iterable<unknown>
}

export function hasUnmeasuredLengthMutation(
  records: Iterable<LengthMutationRecordLike>,
  measured: Readonly<Record<string, number>>
): boolean {
  for (const record of records) {
    if (
      record.type === "attributes" &&
      record.attributeName === "data-length"
    ) {
      if (isLengthNodeLike(record.target)) {
        const expr = record.target.getAttribute("data-length") ?? ""
        if (expr && !Object.hasOwn(measured, expr)) {
          return true
        }
      }
      continue
    }
    for (const node of record.addedNodes) {
      if (hasUnmeasuredLengthInNode(node, measured)) {
        return true
      }
    }
  }
  return false
}

export interface InspectElementLike extends InspectableElementLike<InspectElementLike> {
  readonly nodeType: number
  getBoundingClientRect(): {
    readonly top: number
    readonly left: number
    readonly width: number
    readonly height: number
  }
}

export interface OverlayElementLike<
  Self extends OverlayElementLike<Self> = OverlayElementLike<never>,
> {
  style: {
    cssText: string
    display: string
    top: string
    left: string
    width: string
    height: string
  }
  textContent: string | null
  setAttribute(name: string, value: string): void
  appendChild(child: NoInfer<Self>): unknown
  remove(): void
}

export type InspectEventLike = {
  readonly target: unknown
  preventDefault(): void
  stopPropagation(): void
  stopImmediatePropagation(): void
}

export type InspectDocumentLike<O extends OverlayElementLike<O>> = {
  readonly body: { appendChild(child: NoInfer<O>): unknown } | null
  readonly documentElement: {
    readonly style: {
      readonly cursor: string
      setProperty(name: string, value: string): void
      removeProperty(name: string): void
    }
  }
  createElement(tag: "div"): O
  addEventListener(
    type: "mousemove" | "mouseleave" | "scroll",
    listener: (event: InspectEventLike) => void,
    capture: boolean
  ): void
  removeEventListener(
    type: "mousemove" | "mouseleave" | "scroll",
    listener: (event: InspectEventLike) => void,
    capture: boolean
  ): void
}

export type InspectWindowLike = {
  addEventListener(
    type: "pointerdown" | "mousedown" | "pointerup" | "mouseup" | "click",
    listener: (event: InspectEventLike) => void,
    capture: boolean
  ): void
  removeEventListener(
    type: "pointerdown" | "mousedown" | "pointerup" | "mouseup" | "click",
    listener: (event: InspectEventLike) => void,
    capture: boolean
  ): void
}

function isInspectElement(node: unknown): node is InspectElementLike {
  return (
    node !== null &&
    typeof node === "object" &&
    "nodeType" in node &&
    node.nodeType === 1 &&
    "tagName" in node &&
    typeof node.tagName === "string" &&
    "getAttribute" in node &&
    typeof node.getAttribute === "function" &&
    "hasAttribute" in node &&
    typeof node.hasAttribute === "function" &&
    "closest" in node &&
    typeof node.closest === "function" &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  )
}

export type ColorsPortalHostElementLike = {
  readonly isConnected: boolean
  readonly ownerDocument: { readonly defaultView: unknown } | null
}

export type ColorsPortalHostEntry<
  E extends ColorsPortalHostElementLike = ColorsPortalHostElementLike,
> = {
  readonly key: string
  readonly frame: unknown
  readonly el: E
}

export function resolveColorsPortalHost<E extends ColorsPortalHostElementLike>(
  entry: ColorsPortalHostEntry<E> | null,
  previewKey: string,
  activeFrame: unknown
): E | null {
  if (
    !entry ||
    entry.key !== previewKey ||
    activeFrame === null ||
    entry.frame !== activeFrame ||
    !entry.el.isConnected ||
    entry.el.ownerDocument?.defaultView === null ||
    entry.el.ownerDocument?.defaultView === undefined
  ) {
    return null
  }
  return entry.el
}

export function mountInspectOverlay<O extends OverlayElementLike<O>>({
  doc,
  win,
  studioTheme,
  accent,
  accentForeground,
  onSelect,
  onCancel,
}: {
  readonly doc: InspectDocumentLike<O>
  readonly win: InspectWindowLike
  readonly studioTheme: "light" | "dark"
  readonly accent: string
  readonly accentForeground: string
  readonly onSelect: (matched: MatchedElement<InspectElementLike>) => void
  readonly onCancel: () => void
}): () => void {
  if (!doc.body) return () => {}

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

  let current: MatchedElement<InspectElementLike> | null = null

  function updateOverlay(target: MatchedElement<InspectElementLike> | null) {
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

  function onMove(event: InspectEventLike) {
    const target = isInspectElement(event.target)
      ? matchElement(event.target)
      : null
    updateOverlay(target)
  }

  function onLeave() {
    updateOverlay(null)
  }

  function blockPointer(event: InspectEventLike) {
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()
  }

  function onClick(event: InspectEventLike) {
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()
    const target = isInspectElement(event.target)
      ? matchElement(event.target)
      : current
    if (target) {
      onSelect(target)
    } else {
      onCancel()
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
}
