import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  matchElement,
  type InspectableElementLike,
} from "../../src/shell/matchElement.ts"

type FakeElementOptions = {
  readonly tagName?: string
  readonly slot?: string
  readonly className?: string
  readonly attrs?: Readonly<Record<string, string>>
  readonly parent?: FakeElement | null
}

class FakeElement implements InspectableElementLike<FakeElement> {
  readonly tagName: string
  parentElement: FakeElement | null
  private readonly attrs: Map<string, string>

  constructor(options: FakeElementOptions = {}) {
    this.tagName = (options.tagName ?? "DIV").toUpperCase()
    this.parentElement = options.parent ?? null
    this.attrs = new Map(Object.entries(options.attrs ?? {}))
    if (options.slot !== undefined) {
      this.attrs.set("data-slot", options.slot)
    }
    if (options.className !== undefined) {
      this.attrs.set("class", options.className)
    }
  }

  getAttribute(qualifiedName: string): string | null {
    return this.attrs.get(qualifiedName) ?? null
  }

  hasAttribute(qualifiedName: string): boolean {
    return this.attrs.has(qualifiedName)
  }

  private matchesSimpleSelector(selector: string): boolean {
    const trimmed = selector.trim()
    if (trimmed === "[data-slot]") {
      return this.attrs.has("data-slot")
    }
    const exactAttr = trimmed.match(/^\[([a-z0-9-]+)="([^"]*)"\]$/)
    if (exactAttr) {
      return this.attrs.get(exactAttr[1]!) === exactAttr[2]
    }
    const suffixAttr = trimmed.match(/^\[([a-z0-9-]+)\$="([^"]*)"\]$/)
    if (suffixAttr) {
      const value = this.attrs.get(suffixAttr[1]!)
      return value !== undefined && value.endsWith(suffixAttr[2]!)
    }
    throw new Error(`Unsupported test selector: ${selector}`)
  }

  closest(selector: string): FakeElement | null {
    const parts = selector.split(",")
    if (parts.some((part) => this.matchesSimpleSelector(part))) {
      return this
    }
    let current = this.parentElement
    while (current) {
      if (parts.some((part) => current!.matchesSimpleSelector(part))) {
        return current
      }
      current = current.parentElement
    }
    return null
  }
}

function chain(...nodes: FakeElementOptions[]): FakeElement {
  let parent: FakeElement | null = null
  for (const spec of nodes) {
    parent = new FakeElement({ ...spec, parent })
  }
  if (!parent) throw new Error("chain() requires at least one node")
  return parent
}

describe("matchElement — pure element-inspect slot-to-family matching", () => {
  it("resolves canonical slots across all six component families", () => {
    const switchEl = new FakeElement({ slot: "switch" })
    assert.deepEqual(matchElement(switchEl), {
      element: switchEl,
      match: { family: "switches", label: "Switch" },
    })

    const sliderEl = new FakeElement({ slot: "slider" })
    assert.deepEqual(matchElement(sliderEl), {
      element: sliderEl,
      match: { family: "switches", label: "Slider" },
    })

    const progressEl = new FakeElement({ slot: "progress" })
    assert.deepEqual(matchElement(progressEl), {
      element: progressEl,
      match: { family: "switches", label: "Progress" },
    })

    const tabsList = new FakeElement({ slot: "tabs-list" })
    assert.deepEqual(matchElement(tabsList), {
      element: tabsList,
      match: { family: "segmented", label: "Tabs" },
    })

    const toggleGroup = new FakeElement({ slot: "toggle-group" })
    assert.deepEqual(matchElement(toggleGroup), {
      element: toggleGroup,
      match: { family: "segmented", label: "Segmented" },
    })

    const inputEl = new FakeElement({ tagName: "input", slot: "input" })
    assert.deepEqual(matchElement(inputEl), {
      element: inputEl,
      match: { family: "inputs", inputKind: "Input", label: "Input" },
    })

    const textareaEl = new FakeElement({
      tagName: "textarea",
      slot: "textarea",
    })
    assert.deepEqual(matchElement(textareaEl), {
      element: textareaEl,
      match: { family: "inputs", inputKind: "Input", label: "Textarea" },
    })

    const menuEl = new FakeElement({ slot: "dropdown-menu-content" })
    assert.deepEqual(matchElement(menuEl), {
      element: menuEl,
      match: { family: "menus", label: "Menu" },
    })

    const dialogEl = new FakeElement({ slot: "dialog-content" })
    assert.deepEqual(matchElement(dialogEl), {
      element: dialogEl,
      match: { family: "menus", label: "Dialog" },
    })

    const cardEl = new FakeElement({ slot: "card" })
    assert.deepEqual(matchElement(cardEl), {
      element: cardEl,
      match: { family: "cards", label: "Card" },
    })

    const buttonEl = new FakeElement({ tagName: "button", slot: "button" })
    assert.deepEqual(matchElement(buttonEl), {
      element: buttonEl,
      match: { family: "buttons", size: "default", label: "Button" },
    })

    for (const slot of [
      "context-menu-content",
      "menubar-content",
      "popover-content",
      "select-content",
      "combobox-content",
      "hover-card-content",
    ]) {
      const el = new FakeElement({ slot })
      assert.deepEqual(matchElement(el), {
        element: el,
        match: { family: "menus", label: "Menu" },
      })
    }

    for (const slot of [
      "alert-dialog-content",
      "sheet-content",
      "drawer-content",
      "drawer-popup",
    ]) {
      const el = new FakeElement({ slot })
      assert.deepEqual(matchElement(el), {
        element: el,
        match: { family: "menus", label: "Dialog" },
      })
    }
  })

  it("traverses nested descendants and walks past unknown data-slot wrappers to the enclosing family root", () => {
    const sliderTrackLeaf = chain(
      { slot: "slider" },
      { slot: "slider-track" },
      { slot: "slider-range" },
      { tagName: "span" }
    )
    const sliderRoot =
      sliderTrackLeaf.parentElement!.parentElement!.parentElement!
    assert.deepEqual(matchElement(sliderTrackLeaf), {
      element: sliderRoot,
      match: { family: "switches", label: "Slider" },
    })

    const progressLeaf = chain(
      { slot: "progress" },
      { slot: "progress-track" },
      { slot: "progress-indicator" }
    )
    assert.deepEqual(matchElement(progressLeaf), {
      element: progressLeaf.parentElement!.parentElement!,
      match: { family: "switches", label: "Progress" },
    })

    const switchThumb = chain({ slot: "switch" }, { slot: "switch-thumb" })
    assert.deepEqual(matchElement(switchThumb), {
      element: switchThumb.parentElement!,
      match: { family: "switches", label: "Switch" },
    })

    const tabsTriggerIcon = chain(
      { slot: "tabs" },
      { slot: "tabs-list" },
      { slot: "tabs-trigger" },
      { tagName: "svg" }
    )
    assert.deepEqual(matchElement(tabsTriggerIcon), {
      element: tabsTriggerIcon.parentElement!.parentElement!,
      match: { family: "segmented", label: "Tabs" },
    })

    const menuItemText = chain(
      { slot: "dropdown-menu-content" },
      { slot: "dropdown-menu-item" },
      { tagName: "span" }
    )
    assert.deepEqual(matchElement(menuItemText), {
      element: menuItemText.parentElement!.parentElement!,
      match: { family: "menus", label: "Menu" },
    })

    // Unknown intermediate data-slot ("badge") inside card-header must walk up to card.
    const badgeInsideCard = chain(
      { slot: "card" },
      { slot: "card-header" },
      { slot: "badge" },
      { tagName: "span" }
    )
    const cardRoot =
      badgeInsideCard.parentElement!.parentElement!.parentElement!
    assert.deepEqual(matchElement(badgeInsideCard), {
      element: cardRoot,
      match: { family: "cards", label: "Card" },
    })

    // Unknown intermediate data-slot inside input-group walks up to input-group.
    const addonInsideInputGroup = chain(
      { slot: "input-group" },
      { slot: "input-group-addon" },
      { tagName: "svg" }
    )
    assert.deepEqual(matchElement(addonInsideInputGroup), {
      element: addonInsideInputGroup.parentElement!.parentElement!,
      match: { family: "inputs", inputKind: "Input", label: "Input" },
    })

    const otpSlot = chain({ slot: "input-otp" }, { slot: "input-otp-slot" })
    assert.deepEqual(matchElement(otpSlot), {
      element: otpSlot.parentElement!,
      match: { family: "inputs", inputKind: "Input", label: "Input" },
    })
  })

  it("detects button sizes, tm-action buttons, pressed button-group segments, and select sizes", () => {
    for (const [className, expectedSize, expectedLabel] of [
      ["tm-action tm-button-height-xs", "xs", "Button · xs"],
      ["tm-action tm-button-height-sm", "sm", "Button · sm"],
      ["tm-action tm-button-height-lg", "lg", "Button · lg"],
      ["tm-action", "default", "Button"],
    ] as const) {
      const btn = new FakeElement({
        tagName: "button",
        slot: "button",
        className,
      })
      assert.deepEqual(matchElement(btn), {
        element: btn,
        match: { family: "buttons", size: expectedSize, label: expectedLabel },
      })
    }

    // Slotted <button> with tm-action class matches even when data-slot is a trigger slot.
    const actionTriggerIcon = chain(
      {
        tagName: "button",
        slot: "popover-trigger",
        className: "tm-action tm-button-height-sm",
      },
      { tagName: "span" }
    )
    assert.deepEqual(matchElement(actionTriggerIcon), {
      element: actionTriggerIcon.parentElement!,
      match: { family: "buttons", size: "sm", label: "Button · sm" },
    })

    // Toggleable button (aria-pressed) inside button-group resolves to segmented family root.
    const pressedInGroup = chain(
      { slot: "button-group" },
      { tagName: "button", slot: "button", attrs: { "aria-pressed": "true" } },
      { tagName: "span" }
    )
    const buttonGroupRoot = pressedInGroup.parentElement!.parentElement!
    assert.deepEqual(matchElement(pressedInGroup), {
      element: buttonGroupRoot,
      match: { family: "segmented", label: "Segmented" },
    })

    // Ordinary button inside button-group (no aria-pressed) remains a button match.
    const plainInGroup = chain(
      { slot: "button-group" },
      { tagName: "button", slot: "button", className: "tm-button-height-sm" }
    )
    assert.deepEqual(matchElement(plainInGroup), {
      element: plainInGroup,
      match: { family: "buttons", size: "sm", label: "Button · sm" },
    })

    // Select size detection from select-value descendant up to select-trigger.
    const smSelectValue = chain(
      { slot: "select-trigger", attrs: { "data-size": "sm" } },
      { slot: "select-value" }
    )
    assert.deepEqual(matchElement(smSelectValue), {
      element: smSelectValue.parentElement!,
      match: {
        family: "inputs",
        inputKind: "Select",
        size: "sm",
        label: "Select · sm",
      },
    })

    const defaultSelectTrigger = new FakeElement({
      slot: "select-trigger",
      attrs: { "data-size": "default" },
    })
    assert.deepEqual(matchElement(defaultSelectTrigger), {
      element: defaultSelectTrigger,
      match: {
        family: "inputs",
        inputKind: "Select",
        size: "default",
        label: "Select",
      },
    })

    const nativeSelectSm = new FakeElement({
      tagName: "select",
      slot: "native-select",
      attrs: { "data-size": "sm" },
    })
    assert.deepEqual(matchElement(nativeSelectSm), {
      element: nativeSelectSm,
      match: {
        family: "inputs",
        inputKind: "Select",
        size: "sm",
        label: "Select · sm",
      },
    })
  })

  it("returns null for null input, unslotted subtrees, and unmatched data-slot chains", () => {
    assert.equal(matchElement(null), null)

    const unslotted = chain(
      { tagName: "main" },
      { tagName: "p" },
      { tagName: "span" }
    )
    assert.equal(matchElement(unslotted), null)

    const unknownSlots = chain(
      { tagName: "div", slot: "avatar" },
      { tagName: "span", slot: "badge" }
    )
    assert.equal(matchElement(unknownSlots), null)

    // Non-BUTTON element with tm-action class on an unknown slot does not match buttons.
    const nonButtonTmAction = new FakeElement({
      tagName: "div",
      slot: "unknown-trigger",
      className: "tm-action",
    })
    assert.equal(matchElement(nonButtonTmAction), null)
  })
})
