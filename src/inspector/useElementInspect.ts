import { useEffect, type RefObject } from "react"
import type { ControlSize } from "@themattic/theme"
import type { InspectMatch } from "./types"

function detectButtonSize(el: Element): ControlSize {
  const cls = el.getAttribute("class") ?? ""
  if (cls.includes("tm-button-height-xs")) return "xs"
  if (cls.includes("tm-button-height-sm")) return "sm"
  if (cls.includes("tm-button-height-lg")) return "lg"
  return "default"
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

function matchElement(start: Element | null): {
  element: Element
  match: InspectMatch
} | null {
  let node: Element | null = start
  while (node) {
    const slotted = node.closest("[data-slot]")
    if (!slotted) return null
    const slot = slotted.getAttribute("data-slot") ?? ""

    // Switches, sliders, progress
    if (
      slot === "switch" ||
      slot === "switch-thumb" ||
      slot === "slider" ||
      slot === "slider-track" ||
      slot === "slider-range" ||
      slot === "slider-thumb" ||
      slot === "progress" ||
      slot === "progress-track" ||
      slot === "progress-indicator"
    ) {
      const root =
        slotted.closest(
          '[data-slot="switch"],[data-slot="slider"],[data-slot="progress"]'
        ) ?? slotted
      const rootSlot = root.getAttribute("data-slot")
      const label =
        rootSlot === "slider"
          ? "Slider"
          : rootSlot === "progress"
            ? "Progress"
            : "Switch"
      return { element: root, match: { family: "switches", label } }
    }

    // Segmented: button-group (with pressed button or group container), toggle-group, toggle, tabs
    if (
      slot === "toggle" ||
      slot === "toggle-group" ||
      slot === "toggle-group-item" ||
      slot === "tabs" ||
      slot === "tabs-list" ||
      slot === "tabs-trigger" ||
      slot === "button-group"
    ) {
      const root =
        slotted.closest(
          '[data-slot="toggle-group"],[data-slot="tabs-list"],[data-slot="button-group"]'
        ) ?? slotted
      const rootSlot = root.getAttribute("data-slot")
      const label = rootSlot === "tabs-list" ? "Tabs" : "Segmented"
      return { element: root, match: { family: "segmented", label } }
    }

    // Selects
    if (
      slot === "select-trigger" ||
      slot === "select-value" ||
      slot === "native-select" ||
      slot === "native-select-wrapper"
    ) {
      const root =
        slotted.closest(
          '[data-slot="select-trigger"],[data-slot="native-select"]'
        ) ?? slotted
      const sizeAttr = root.getAttribute("data-size")
      const size = sizeAttr === "sm" ? "sm" : "default"
      return {
        element: root,
        match: {
          family: "inputs",
          inputKind: "Select",
          size,
          label: size === "sm" ? "Select · sm" : "Select",
        },
      }
    }

    // Inputs & textareas
    if (
      slot === "input" ||
      slot === "input-group" ||
      slot === "input-group-control" ||
      slot === "textarea" ||
      slot === "input-otp" ||
      slot === "input-otp-slot"
    ) {
      const root =
        slotted.closest(
          '[data-slot="input-group"],[data-slot="input"],[data-slot="textarea"],[data-slot="input-otp"]'
        ) ?? slotted
      return {
        element: root,
        match: {
          family: "inputs",
          inputKind: "Input",
          label:
            root.getAttribute("data-slot") === "textarea"
              ? "Textarea"
              : "Input",
        },
      }
    }

    // Buttons (if pressed inside a button-group, map to Segmented; otherwise Button)
    if (
      slot === "button" ||
      (slotted.tagName === "BUTTON" &&
        (slotted.getAttribute("class") ?? "").includes("tm-action"))
    ) {
      if (
        slotted.hasAttribute("aria-pressed") &&
        slotted.closest('[data-slot="button-group"]')
      ) {
        const group = slotted.closest('[data-slot="button-group"]') ?? slotted
        return {
          element: group,
          match: { family: "segmented", label: "Segmented" },
        }
      }
      const size = detectButtonSize(slotted)
      return {
        element: slotted,
        match: {
          family: "buttons",
          size,
          label: size === "default" ? "Button" : `Button · ${size}`,
        },
      }
    }

    // Menus & popovers
    if (
      slot === "dropdown-menu-content" ||
      slot === "dropdown-menu-item" ||
      slot === "context-menu-content" ||
      slot === "menubar-content" ||
      slot === "popover-content" ||
      slot === "select-content" ||
      slot === "combobox-content" ||
      slot === "hover-card-content"
    ) {
      const root = slotted.closest('[data-slot$="-content"]') ?? slotted
      return { element: root, match: { family: "menus", label: "Menu" } }
    }

    // Dialogs & sheets
    if (
      slot === "dialog-content" ||
      slot === "alert-dialog-content" ||
      slot === "sheet-content" ||
      slot === "drawer-content"
    ) {
      return { element: slotted, match: { family: "menus", label: "Dialog" } }
    }

    // Cards
    if (
      slot === "card" ||
      slot === "card-header" ||
      slot === "card-content" ||
      slot === "card-footer" ||
      slot === "card-title" ||
      slot === "card-description" ||
      slot === "card-action"
    ) {
      const root = slotted.closest('[data-slot="card"]') ?? slotted
      return { element: root, match: { family: "cards", label: "Card" } }
    }

    node = slotted.parentElement
  }
  return null
}

export function useElementInspect({
  active,
  frame,
  loadTick,
  studioTheme,
  onSelect,
  onCancel,
}: {
  active: boolean
  frame: RefObject<HTMLIFrameElement | null>
  loadTick: number
  studioTheme: "light" | "dark"
  onSelect: (match: InspectMatch) => void
  onCancel: () => void
}) {
  useEffect(() => {
    if (!active) return
    const iframe = frame.current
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

    let current: { element: Element; match: InspectMatch } | null = null

    function updateOverlay(
      target: { element: Element; match: InspectMatch } | null
    ) {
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
        onSelect(target.match)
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
  }, [active, frame, loadTick, studioTheme, onSelect, onCancel])
}
