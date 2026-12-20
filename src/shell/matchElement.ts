import type { ControlSize } from "@themattic/theme"
import type { InspectMatch } from "../inspector/types.ts"

export type InspectableElementLike<E> = {
  readonly tagName: string
  readonly parentElement: E | null
  getAttribute(qualifiedName: string): string | null
  hasAttribute(qualifiedName: string): boolean
  closest(selector: string): E | null
}

export type MatchedElement<E> = {
  readonly element: E
  readonly match: InspectMatch
}

const SWITCH_SLOTS = new Set([
  "switch",
  "switch-thumb",
  "slider",
  "slider-track",
  "slider-range",
  "slider-thumb",
  "progress",
  "progress-track",
  "progress-indicator",
])

const SEGMENTED_SLOTS = new Set([
  "toggle",
  "toggle-group",
  "toggle-group-item",
  "tabs",
  "tabs-list",
  "tabs-trigger",
  "button-group",
])

const SELECT_SLOTS = new Set([
  "select-trigger",
  "select-value",
  "native-select",
  "native-select-wrapper",
])

const INPUT_SLOTS = new Set([
  "input",
  "input-group",
  "input-group-control",
  "textarea",
  "input-otp",
  "input-otp-slot",
])

const MENU_CONTENT_SLOTS = [
  "dropdown-menu-content",
  "context-menu-content",
  "menubar-content",
  "popover-content",
  "select-content",
  "combobox-content",
  "hover-card-content",
] as const

const DIALOG_CONTENT_SLOTS = [
  "dialog-content",
  "alert-dialog-content",
  "sheet-content",
  "drawer-content",
  "drawer-popup",
] as const

const MENU_SLOTS = new Set<string>([
  ...MENU_CONTENT_SLOTS,
  "dropdown-menu-item",
])

const DIALOG_SLOTS = new Set<string>(DIALOG_CONTENT_SLOTS)

export const POPUP_SELECTOR = [
  ...[...DIALOG_CONTENT_SLOTS, ...MENU_CONTENT_SLOTS].map(
    (slot) => `[data-slot="${slot}"]`
  ),
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(",")

const CARD_SLOTS = new Set([
  "card",
  "card-header",
  "card-content",
  "card-footer",
  "card-title",
  "card-description",
  "card-action",
])

function detectButtonSize<E extends InspectableElementLike<E>>(
  el: E
): ControlSize {
  const cls = el.getAttribute("class") ?? ""
  if (cls.includes("tm-button-height-xs")) return "xs"
  if (cls.includes("tm-button-height-sm")) return "sm"
  if (cls.includes("tm-button-height-lg")) return "lg"
  return "default"
}

export function matchElement<E extends InspectableElementLike<E>>(
  start: E | null
): MatchedElement<E> | null {
  let node: E | null = start
  while (node) {
    const slotted = node.closest("[data-slot]")
    if (!slotted) return null
    const slot = slotted.getAttribute("data-slot") ?? ""

    if (SWITCH_SLOTS.has(slot)) {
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

    if (SEGMENTED_SLOTS.has(slot)) {
      const root =
        slotted.closest(
          '[data-slot="toggle-group"],[data-slot="tabs-list"],[data-slot="button-group"]'
        ) ?? slotted
      const rootSlot = root.getAttribute("data-slot")
      const label = rootSlot === "tabs-list" ? "Tabs" : "Segmented"
      return { element: root, match: { family: "segmented", label } }
    }

    if (SELECT_SLOTS.has(slot)) {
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

    if (INPUT_SLOTS.has(slot)) {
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

    if (
      slot === "button" ||
      (slotted.tagName === "BUTTON" &&
        (slotted.getAttribute("class") ?? "").includes("tm-action"))
    ) {
      if (slotted.hasAttribute("aria-pressed")) {
        const group = slotted.closest('[data-slot="button-group"]')
        if (group) {
          return {
            element: group,
            match: { family: "segmented", label: "Segmented" },
          }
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

    if (MENU_SLOTS.has(slot)) {
      const root = slotted.closest('[data-slot$="-content"]') ?? slotted
      return { element: root, match: { family: "menus", label: "Menu" } }
    }

    if (DIALOG_SLOTS.has(slot)) {
      return { element: slotted, match: { family: "menus", label: "Dialog" } }
    }

    if (CARD_SLOTS.has(slot)) {
      const root = slotted.closest('[data-slot="card"]') ?? slotted
      return { element: root, match: { family: "cards", label: "Card" } }
    }

    node = slotted.parentElement
  }
  return null
}
