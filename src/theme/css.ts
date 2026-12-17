import radiusScale from "./radius-scale.css?raw"
import spacingRules from "./spacing.css?raw"
import {
  decimal,
  followBase,
  independentRadii,
  native,
  pill,
  radiusFamilies,
  radiusDefaults,
  radiusRules,
  radiusLengths,
} from "./radius"
import { defaults } from "./defaults"
import {
  fixedTrackRule,
  followSpacing,
  scale,
  spacingLink,
  spacingX,
  spacingDefaults,
  type SpacingLinks,
} from "./scale"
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
  const optionalStep = Object.hasOwn(spacingDefaults, name)
  if (optionalStep && value === followSpacing) return value
  if (name === scale.key) {
    const percent = parseFloat(value)
    if (
      /^\d+(?:\.\d+)?%$/.test(value) &&
      percent >= scale.min &&
      percent <= scale.max
    )
      return decimal(percent) + "%"
    return
  }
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
    ((name === "spacing" || optionalStep) && amount <= 0)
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
    return decimal(amount / 16) + unit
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
const linkSettings = new Map<string, keyof SpacingLinks>([
  ["themattic-spacing-linked", "spacingLinked"],
  ["themattic-padding-linked", "paddingLinked"],
  ["themattic-gap-linked", "gapLinked"],
])

// Accept only supported shadcn values. Never inject the input stylesheet.
export function importCss(
  input: string,
  current: Theme,
  independent: string[],
  links: SpacingLinks
) {
  const cleaned = input.replace(/\/\*[\s\S]*?\*\//g, "")
  const updates: Theme = { light: {}, dark: {} }
  let exported: string[] | undefined
  const linked: Partial<SpacingLinks> = {}
  let count = 0
  for (const [, selector, body] of cleaned.matchAll(
    /(?:^|(?<=[;{}]))\s*(:root|\.dark)\s*\{([^{}]*)\}/g
  )) {
    const mode: Mode = selector === ":root" ? "light" : "dark"
    for (const declaration of body.split(";")) {
      const pair = declaration.trim().match(/^--([\w-]+)\s*:\s*([\s\S]*)$/)
      if (!pair) continue
      const [, key, value] = pair
      const link = linkSettings.get(key)
      if (mode === "light" && link) {
        if (value !== "true" && value !== "false")
          throw new Error(`Invalid value for --${key} in :root.`)
        linked[link] = value === "true"
        continue
      }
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
  if (source.light[scale.key] !== source.dark[scale.key])
    throw new Error(
      `Invalid value for --${scale.key} in .dark. Set one scale in :root for both modes.`
    )
  // Apply the export's link choices only with a complete radius configuration.
  const complete = Object.keys(radiusDefaults).every(
    (name) => updates.light[name] && updates.dark[name]
  )
  return {
    source,
    ...links,
    ...linked,
    spacingLinked:
      linked.spacingLinked ??
      (updates.light[spacingX] || updates.dark[spacingX]
        ? spacingLink(source)
        : links.spacingLinked),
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

export function themeCss(
  theme: Theme,
  format: Format,
  independent: string[],
  links: SpacingLinks
) {
  function block(mode: Mode) {
    const tokens = theme[mode]
    const values: Tokens = { ...tokens, ...radiusLengths(tokens) }
    if (mode === "dark") delete values[scale.key]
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
@custom-variant data-horizontal (&:where([data-orientation="horizontal"]));
@custom-variant data-vertical (&:where([data-orientation="vertical"]));

:root {
${block("light")}
${Array.from(linkSettings, ([name, key]) => `  --${name}: ${links[key]};`).join("\n")}
  --${modeSetting}: ${independent.join(" ") || "none"};
}

.dark {
${block("dark")}
}

@theme inline {
${declarations(aliases)}
}

${radiusScale}
${spacingRules}
@theme inline reference {
${declarations(shadows)}
}

@layer base {
  html {
    font-size: var(--${scale.key});
  }
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans;
    letter-spacing: var(--tracking-normal);
  }
}

${radiusRules()}

${fixedTrackRule()}
`
}
