import radiusScale from "./radius-scale.css?raw"
import {
  decimal,
  followBase,
  independentRadii,
  native,
  pill,
  radiusFamilies,
  radiusDefaults,
  radiusRules,
  radiusTokens,
} from "./radius"
import { defaults } from "./defaults"
import {
  colorKeys,
  formatColor,
  isColor,
  readColor,
  shadowTokens,
  type Format,
  type Mode,
  type Theme,
  type Tokens,
} from "./model"

function tokenValue(name: string, value: string) {
  if (isColor(name)) return readColor(value)
  if (name.startsWith("font-"))
    return /^[\w\s"',.-]+$/.test(value) &&
      (typeof CSS === "undefined" || CSS.supports("font-family", value))
      ? value
      : undefined
  const radius = Object.hasOwn(radiusDefaults, name)
  if (radius && name !== "radius") {
    const family = radiusFamilies.find((item) => item.name === name)!
    if (value === native) return native
    if (value === pill) return family.default === "Auto" ? pill : native
    if (value === followBase && family.default !== "Auto") return followBase
  }
  const match = value.match(/^(-?(?:\d*\.)?\d+)(rem|em|px)?$/)
  if (!match) return
  const amount = Number(match[1])
  if (!Number.isFinite(amount) || (amount === 0 && /[1-9]/.test(match[1])))
    return
  if (radius && match[2] === "rem" && !Number.isFinite(amount * 16)) return
  if (name === "shadow-opacity")
    return !match[2] && amount >= 0 && amount <= 1 ? value : undefined
  if (
    ((radius || name === "shadow-blur") && amount < 0) ||
    (name === "spacing" && amount <= 0)
  )
    return
  const unit =
    name === "tracking-normal"
      ? "em"
      : name.startsWith("shadow-")
        ? "px"
        : "rem"
  if (!amount || match[2] === unit) return value
  if (match[2] === "px" && unit !== "px") {
    if ((amount / 16) * 16 !== amount) return
    return (amount < 0 ? "-" : "") + decimal(Math.abs(amount) / 16) + unit
  }
}

export function validTokens(tokens: Tokens) {
  return (
    Object.keys(tokens).length === Object.keys(defaults.light).length &&
    Object.keys(defaults.light).every(
      (key) =>
        typeof tokens[key] === "string" &&
        tokenValue(key, tokens[key]) === tokens[key]
    )
  )
}

const modeSetting = "themattic-independent-radii"

// Accept only supported shadcn values. Never inject the input stylesheet.
export function importCss(
  input: string,
  current: Theme,
  independent: string[] = []
) {
  const cleaned = input.replace(/\/\*[\s\S]*?\*\//g, "")
  const updates: Theme = { light: {}, dark: {} }
  let exported: string[] | undefined
  let count = 0
  for (const [, selector, body] of cleaned.matchAll(
    /(?:^|(?<=[;{}]))\s*(:root|\.dark)\s*\{([^{}]*)\}/g
  )) {
    const mode: Mode = selector === ":root" ? "light" : "dark"
    for (const declaration of body.split(";")) {
      const pair = declaration.trim().match(/^--([\w-]+)\s*:\s*([\s\S]*)$/)
      if (!pair) continue
      const [, key, value] = pair
      if (mode === "light" && key === modeSetting) {
        const keys = value === "none" ? [] : value.split(/\s+/)
        if (keys.every((name) => Object.hasOwn(radiusDefaults, name)))
          exported = keys
        continue
      }
      if (!Object.hasOwn(defaults.light, key)) continue
      const parsed = tokenValue(key, value.trim())
      if (!parsed) throw new Error(`Invalid value for --${key} in ${selector}.`)
      updates[mode][key] = parsed
      count++
    }
  }
  if (!count)
    throw new Error("Paste a :root or .dark block with shadcn theme variables.")
  const shared = Object.fromEntries(
    Object.entries(updates.light).filter(
      ([key]) => !isColor(key) && !independent.includes(key)
    )
  )
  const source = {
    light: { ...current.light, ...updates.light },
    dark: { ...current.dark, ...shared, ...updates.dark },
  }
  // Apply the export's link choices only with a complete radius configuration.
  const complete = Object.keys(radiusDefaults).every(
    (name) => updates.light[name] && updates.dark[name]
  )
  return {
    source,
    independent: independentRadii(
      source,
      complete && exported ? exported : independent
    ),
  }
}

function declarations(values: Tokens) {
  return Object.entries(values)
    .map(([key, value]) => `  --${key}: ${value};`)
    .join("\n")
}

export function themeCss(theme: Theme, format: Format, independent: string[]) {
  function block(tokens: Tokens) {
    const values: Tokens = { ...tokens, ...radiusTokens(tokens) }
    for (const key of [...colorKeys, "shadow-color"])
      values[key] = formatColor(tokens[key], format)
    return declarations({ ...values, ...shadowTokens(values) })
  }
  const aliases: Tokens = {}
  for (const key of colorKeys) aliases["color-" + key] = `var(--${key})`
  const shadows: Tokens = {}
  for (const key of Object.keys(shadowTokens(theme.light)))
    shadows[key] = `var(--${key})`
  return `@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

:root {
${block(theme.light)}
  --${modeSetting}: ${independent.join(" ") || "none"};
}

.dark {
${block(theme.dark)}
}

@theme inline {
${declarations(aliases)}
}

${radiusScale}
@theme inline reference {
${declarations(shadows)}
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans;
    letter-spacing: var(--tracking-normal);
  }
}

${radiusRules()}
`
}
