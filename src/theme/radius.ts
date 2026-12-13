import type { Theme, Tokens } from "./model"

export const native = "initial"
export const followBase = "var(--radius)"
export const pill = "9999px"

export function radiusChoice(value: string) {
  if (value === native) return "Native"
  if (value === followBase) return "Base"
  return value === pill ? "Pill" : "Custom"
}

export const radiusFamilies = [
  {
    name: "radius-button",
    label: "Buttons",
    trigger:
      ':is([data-slot="dropdown-menu-trigger"], [data-slot="popover-trigger"])',
    default: "Auto",
    max: 24,
    selector:
      '[class~="group/button"]:is(.rounded-lg, [class~="rounded-[min(var(--radius-md),10px)]"], [class~="rounded-[min(var(--radius-md),12px)]"])',
  },
  {
    name: "radius-input",
    label: "Inputs",
    trigger: '[data-slot="select-trigger"]',
    default: "Auto",
    max: 24,
    selector:
      ':is(input[data-slot="input"], [data-slot="select-trigger"], [data-slot="input-group"]:has(> input):not(:has(textarea))).rounded-lg',
  },
  {
    name: "radius-badge",
    label: "Badges",
    default: "Auto",
    max: 10,
    selector: '[class~="group/badge"].rounded-4xl',
  },
  {
    name: "radius-avatar",
    label: "Avatars",
    default: "Circle",
    max: 24,
    selector:
      ':is([class~="group/avatar"], [data-slot="avatar-group-count"]).rounded-full',
  },
  {
    name: "radius-tab",
    label: "Tabs",
    default: "Auto",
    max: 16,
    selector: '[data-slot="tabs-list"][data-variant="default"].rounded-lg',
    inner: '[data-slot="tabs-trigger"].rounded-md',
    inset: 3,
  },
  {
    name: "radius-switch",
    label: "Switches",
    default: "Pill",
    max: 10,
    selector: '[data-slot="switch"].rounded-full',
    inner: '[data-slot="switch-thumb"].rounded-full',
    inset: 2,
  },
  {
    name: "radius-trigger",
    label: "Menus & selects",
    default: "Auto",
    max: 24,
  },
] as const

export type RadiusFamily = (typeof radiusFamilies)[number]
export function innerRadius(value: string, inset: number) {
  return `max(0px, ${value} - ${inset}px)`
}

export const radiusDefaults = {
  radius: "0.625rem",
  ...Object.fromEntries(radiusFamilies.map((family) => [family.name, native])),
}

const radiusKeys = Object.keys(radiusDefaults)

// CSS numbers from the editor must survive the same decimal-only parser on reload.
// Number.toString uses exponential notation for very small and very large values.
export function decimal(value: number): string {
  if (value < 0) return "-" + decimal(-value)
  const [mantissa, exponent] = String(value).split("e")
  if (!exponent) return mantissa
  const digits = mantissa.replace(".", "")
  const shift = Number(exponent)
  return shift < 0
    ? "0." + "0".repeat(-shift - 1) + digits
    : digits.padEnd(shift + 1, "0")
}

export const pixels = (length: string) => parseFloat(length) * 16
export const rem = (px: number) => decimal(px / 16) + "rem"

export function radiusLengths(tokens: Tokens) {
  // Only unitless zero ends in a digit after validation (including .0 and -0).
  // Give it a unit for calc() without changing the saved spelling.
  const values: Tokens = {}
  for (const key of radiusKeys) {
    if (tokens[key].endsWith("0")) values[key] = "0rem"
  }
  return values
}

export function independentRadii(theme: Theme, saved: string[] = []) {
  return radiusKeys.filter((name) => {
    if (saved.includes(name)) return true
    const light = theme.light[name]
    const dark = theme.dark[name]
    return (
      light !== dark &&
      (radiusChoice(light) !== radiusChoice(dark) ||
        pixels(light) !== pixels(dark))
    )
  })
}

// A local corner utility can coexist with the stock whole-radius class.
// Leave the complete outline to Tailwind in that case, including logical edges.
const edges = [
  "t",
  "b",
  "l",
  "r",
  "s",
  "e",
  "tl",
  "tr",
  "bl",
  "br",
  "ss",
  "se",
  "es",
  "ee",
]
// Do not match every ":rounded" fragment. Base Nova itself uses size, group,
// line-tab and ::after variants for its native shapes.
const variants = [
  "sm",
  "md",
  "lg",
  "xl",
  "dark",
  "hover",
  "focus",
  "focus-visible",
  "active",
  "disabled",
]
const localCorners = [
  ...edges.map((edge) => `.rounded-${edge}, [class*="rounded-${edge}-"]`),
  ...variants.map((variant) => `[class*="${variant}:rounded"]`),
].join(", ")

export function radiusRules(scope = "") {
  const within = scope ? `:where(${scope}) ` : ""
  const local = `:not([data-radius="local"], [data-radius="local"] *, [data-slot="button-group"] *, [data-slot="calendar"] *, [data-slot="input-group"] *, ${localCorners})`
  // A native choice makes the variable invalid, so revert-layer exposes the native utility.
  const rules = radiusFamilies.map((family) => {
    // Menu and select overrides belong to their button and field hosts.
    if (!("selector" in family)) return ""
    const { name, selector } = family
    const value = `var(--${name}, revert-layer)`
    let parts = ""
    if ("trigger" in family)
      parts = `
    &${family.trigger} {
      border-radius: var(--radius-trigger, ${value});
    }`
    if (name === "radius-avatar")
      parts = `
    &.after\\:rounded-full::after,
    & > :where(:is([data-slot="avatar-image"], [data-slot="avatar-fallback"]).rounded-full${local}) {
      border-radius: ${value};
    }`
    if ("inner" in family)
      parts = `
    & > :where(${family.inner}${local}) {
      --themattic-inner: ${innerRadius(`var(--${name})`, family.inset)};
      border-radius: var(--themattic-inner, revert-layer);
    }`
    return `  ${within}:where(${selector}${local}) {
    border-radius: ${value};${parts}
  }`
  })
  return `@layer themattic {
${rules.join("\n")}
}`
}
