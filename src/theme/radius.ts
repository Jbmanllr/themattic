import type { Theme, Tokens } from "./model"

export const auto = "initial"
export const pill = "9999px"

export function radiusChoice(value: string) {
  if (value === auto) return "Auto"
  return value === pill ? "Pill" : "Custom"
}

export const radiusFamilies = [
  {
    name: "radius-button",
    label: "Buttons",
    default: auto,
    max: 24,
    selector:
      '[class~="group/button"]:is(.rounded-lg, [class~="rounded-[min(var(--radius-md),10px)]"], [class~="rounded-[min(var(--radius-md),12px)]"])',
  },
  {
    name: "radius-input",
    label: "Inputs",
    default: auto,
    max: 24,
    selector:
      ':is(input[data-slot="input"], [data-slot="select-trigger"], [data-slot="input-group"]:has(> input):not(:has(textarea))).rounded-lg',
  },
]

export const radiusDefaults = {
  radius: "0.625rem",
  ...Object.fromEntries(
    radiusFamilies.map((family) => [family.name, family.default])
  ),
}

const radiusKeys = Object.keys(radiusDefaults)

// CSS numbers from the editor must survive the same decimal-only parser on reload.
// Number.toString uses exponential notation for very small and very large values.
export function decimal(value: number) {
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

export function radiusTokens(tokens: Tokens) {
  // A unitless zero is valid on its own, but not inside calc(0 + 4px).
  const values: Tokens = {}
  for (const key of radiusKeys) {
    const value = tokens[key]
    values[key] = parseFloat(value) === 0 ? "0rem" : value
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
const localCorners = edges
  .map((edge) => `.rounded-${edge}, [class*="rounded-${edge}-"]`)
  .join(", ")

export function radiusRules(scope = "") {
  const within = scope ? `:where(${scope}) ` : ""
  const local = `:not([data-radius="local"], [data-radius="local"] *, [data-slot="button-group"] *, [data-slot="calendar"] *, [data-slot="input-group"] *, ${localCorners})`
  // Auto makes the variable invalid, so revert-layer exposes the native utility.
  const rules = radiusFamilies.map(
    ({ name, selector }) => `  ${within}:where(${selector}${local}) {
    border-radius: var(--${name}, revert-layer);
  }`
  )
  return `@layer themattic {
${rules.join("\n")}
}`
}
