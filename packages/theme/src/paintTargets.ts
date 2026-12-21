import { resolveVarExpr } from "./color.ts"
import { glassFilter } from "./finishes.ts"
import type { Tokens } from "./types.ts"

// The inspector and the packaged CSS use the same parent chain.
// A missing declaration falls back. An explicit "none" stops inheritance.
export type PaintTarget = {
  key: string
  label: string
  family: string
  parent?: string
  selector?: string
  state?: "hover" | "pressed"
}

const image = (name: string) => "tm-" + name + "-image"

type Scope = {
  name: string
  label: string
  selector: string
  parent?: string
  state?: PaintTarget["state"]
}

function family(
  name: string,
  label: string,
  scopes: Scope[] = [],
  selector?: string
): PaintTarget[] {
  const key = image(name)
  const parent =
    name === "canvas" || name === "material" ? undefined : image("material")
  return [
    { key, label, family: key, parent, selector },
    ...scopes.map(({ name: target, label, selector, parent, state }) => ({
      key: image(target),
      label,
      family: key,
      parent: parent ? image(parent) : key,
      selector,
      state,
    })),
  ]
}

function buttonStates(
  variant: "primary" | "secondary" | "outline",
  label = ""
): Scope[] {
  const name = "button-" + variant
  const parent = variant === "primary" ? "primary" : name
  // Persistent choices are painted in the selected family, even on pointer down.
  const button =
    ".tm-" + variant + ':not(:disabled,[aria-disabled="true"],[aria-pressed])'
  return [
    {
      name: name + "-hover",
      label: label + "Hover",
      selector: button + ":hover",
      parent,
      state: "hover",
    },
    {
      name: name + "-pressed",
      label: label + "Pressed",
      selector: button + ":active",
      parent,
      state: "pressed",
    },
  ]
}

export const paintTargets: readonly PaintTarget[] = [
  ...family("material", "All materials"),
  ...family("canvas", "Page canvas"),
  ...family("surface", "Panels & menus", [
    { name: "card", label: "Card", selector: ".tm-card" },
    { name: "dialog", label: "Dialog", selector: ".tm-dialog" },
    { name: "menu", label: "Menu", selector: ".tm-menu" },
  ]),
  ...family(
    "primary",
    "Primary buttons",
    buttonStates("primary"),
    ".tm-primary"
  ),
  ...family("secondary", "Secondary & outline", [
    { name: "button-secondary", label: "Secondary", selector: ".tm-secondary" },
    ...buttonStates("secondary", "Secondary · "),
    { name: "button-outline", label: "Outline", selector: ".tm-outline" },
    ...buttonStates("outline", "Outline · "),
  ]),
  ...family("field", "Fields & selects", [
    {
      name: "input",
      label: "Input",
      selector: 'input.tm-field:not([data-slot="input-group-control"])',
    },
    {
      name: "textarea",
      label: "Textarea",
      selector: 'textarea.tm-field:not([data-slot="input-group-control"])',
    },
    {
      name: "input-group",
      label: "Input group",
      selector: '.tm-field[data-slot="input-group"]',
    },
    { name: "select", label: "Select", selector: ".tm-select:not(select)" },
    {
      name: "native-select",
      label: "Native select",
      selector: "select.tm-select",
    },
  ]),
  ...family("selected", "Selected choices", [
    {
      name: "selected-button",
      label: "Button group",
      selector: '[data-slot="button-group"] > [aria-pressed="true"]',
    },
    {
      name: "selected-toggle",
      label: "Toggle",
      selector:
        ':is([data-slot="toggle"],[data-slot="toggle-group-item"])[aria-pressed="true"]',
    },
    {
      name: "selected-tab",
      label: "Tab",
      selector:
        '[data-slot="tabs-list"][data-variant="default"] > [data-slot="tabs-trigger"][data-active]',
    },
  ]),
  ...family("switch", "Switch track", [], ".tm-switch"),
  ...family("thumb", "Switch & slider thumb", [
    {
      name: "switch-thumb",
      label: "Switch thumb",
      selector: '[data-slot="switch-thumb"]',
    },
    {
      name: "slider-thumb",
      label: "Slider thumb",
      selector: '[data-slot="slider-thumb"]',
    },
  ]),
  ...family("range", "Progress & slider", [
    {
      name: "progress",
      label: "Progress",
      selector: '[data-slot="progress-indicator"]',
    },
    {
      name: "slider-range",
      label: "Slider range",
      selector: '[data-slot="slider-range"]',
    },
  ]),

  ...Object.entries({
    page: "Page texture",
    frame: "Inset frame",
    "title-rule": "Title rule",
    action: "Header art",
    "action-mask": "Header mask",
    chart: "Chart bars",
  }).map(([name, label]) => ({
    key: image(name),
    family: image(name),
    label,
  })),
]

// These are the elements whose existing fills support backdrop filtering.
// The menu shares its default with segmented choices, independently of panels.
export function glassScope(t: PaintTarget) {
  if (!t.selector || t.state) return
  const parent =
    t.key === image("menu")
      ? "finish"
      : t.family === image("surface")
        ? "surface"
        : [image("field"), image("secondary")].includes(t.family)
          ? "control"
          : undefined
  if (!parent) return
  const prefix = t.key.slice(0, -"image".length)
  const base = "tm-" + parent + "-"
  return {
    prefix,
    base,
    frost: glassFilter(`var(--${prefix}blur, var(--${base}blur, 13px))`),
  }
}

const GLASS_SUFFIXES = ["filter", "blur", "opacity"] as const

export function glassTokenKeys(prefix: string): readonly string[] {
  return GLASS_SUFFIXES.map((part) => prefix + part)
}

const glassOpacityKeys: ReadonlySet<string> = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass ? [glass.prefix + "opacity"] : []
  })
)

function isGlassTint(k: string): boolean {
  return (
    k.endsWith("-opacity") &&
    (glassOpacityKeys.has(k) || /^tm-(control|surface|finish)-opacity$/.test(k))
  )
}

function isActiveCssValue(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase()
  return (
    Boolean(normalized) && normalized !== "none" && normalized !== "initial"
  )
}

export function hasActiveGlass(
  tokens: Readonly<Tokens>,
  prefixes: readonly string[]
): boolean {
  return prefixes.some((prefix) => {
    const filter = tokens[prefix + "filter"]
    const opacity = tokens[prefix + "opacity"]
    return (
      isActiveCssValue(filter) ||
      (Boolean(opacity) && parseFloat(opacity) < 100)
    )
  })
}

export function hasActiveMaterial(tokens: Readonly<Tokens>): boolean {
  return Object.entries(tokens).some(
    ([k, v]) =>
      (k.endsWith("-image") && isActiveCssValue(v)) ||
      (isGlassTint(k) && parseFloat(v) < 100)
  )
}

export const paintTargetByKey: ReadonlyMap<string, PaintTarget> = new Map(
  paintTargets.map((t) => [t.key, t])
)

export function requirePaintTarget(key: string): PaintTarget {
  const target = paintTargetByKey.get(key)
  if (!target) {
    throw new Error(`Unknown paint target: ${key}`)
  }
  return target
}

// The editor shows the parent's layers until the first edit. Do not serialize
// inherited values, or edits to a family would stop reaching its components.
export function resolvePaint(target: PaintTarget, tokens: Tokens) {
  let source = target
  while (!tokens[source.key] && source.parent) {
    const parent = paintTargetByKey.get(source.parent)
    if (!parent) break
    source = parent
  }
  const rawValue = tokens[source.key] ?? "none"
  let reference: string | undefined
  const resolved = resolveVarExpr(rawValue, tokens, {
    initialStack: [source.key],
    onAlias: (name) => {
      reference ??= name
    },
  })
  return { source, value: resolved ?? rawValue, reference }
}

// Keep the preview's color variables off the inspector controls.
export function swatch(
  { colors, baseColor }: { colors: Record<string, string>; baseColor?: string },
  image: string
) {
  const vars: Record<string, string> = {}
  const queue = [image, baseColor ?? ""]
  for (const css of queue) {
    for (const [, key] of css.matchAll(/var\(\s*--([a-zA-Z_][\w-]*)/gi)) {
      const name = "--" + key
      if (!Object.hasOwn(vars, name) && Object.hasOwn(colors, key)) {
        vars[name] = colors[key]
        queue.push(colors[key])
      }
    }
  }
  return { ...vars, backgroundImage: image, backgroundColor: baseColor }
}
