// Adapted from jnsahaj/tweakcn (Apache-2.0). Both modes use CSS token names
// directly. Shadows and adjustments are derived from editable values.
import {
  blend,
  converter,
  formatHex,
  formatHex8,
  formatHsl,
  formatRgb,
  parse,
  wcagContrast,
  type Oklch,
  type Rgb,
} from "culori"
import tailwind from "tailwindcss/colors"
import { defaults, neutral } from "./defaults"
import radiusScale from "./radius-scale.css?raw"
import { radiusLengths } from "./radius"
import type { SpacingLinks } from "./scale"
import { defaultPresets } from "./presets"

export type Mode = "light" | "dark"
export type Tokens = Record<string, string>
export type Theme = Record<Mode, Tokens>
export type Preset = Partial<SpacingLinks> & {
  label: string
  styles: Theme
  independent?: string[]
}

export const presets: Preset[] = [
  { label: "Default", styles: defaults },
  { label: "Neutral", styles: neutral },
  ...Object.values(defaultPresets)
    .sort((a, b) => a.label.localeCompare(b.label))
    .map(({ label, styles }) => ({
      label,
      styles: {
        light: { ...defaults.light, ...styles.light },
        dark: { ...defaults.dark, ...styles.light, ...styles.dark },
      },
    })),
]

export const colorKeys = Object.keys(defaults.light).filter(
  (key) =>
    parse(defaults.light[key as keyof typeof defaults.light]) &&
    key !== "shadow-color"
)
export const isColor = (name: string) =>
  colorKeys.includes(name) || name === "shadow-color"

// Keep the full 11-shade families together and the single swatches at the end.
export const tailwindColors = Object.entries(tailwind)
  .sort(
    ([, a], [, b]) =>
      Number(typeof a === "string") - Number(typeof b === "string")
  )
  .flatMap(([family, shades]) =>
    typeof shades === "string"
      ? parse(shades)
        ? [{ name: family, value: shades }]
        : []
      : Object.entries(shades).map(([shade, value]) => ({
          name: family + "-" + shade,
          value,
        }))
  )

export function readColor(input: string) {
  const text = input.trim()
  const color = tailwindColors.find(({ name }) => name === text)?.value ?? text
  const css = /^[a-f\d]{3,8}$/i.test(color)
    ? "#" + color
    : /^[-.\d]+\s+[-.\d]+%\s+[-.\d]+%$/.test(color)
      ? "hsl(" + color + ")"
      : color
  const parsed = parse(css)
  if (
    !parsed ||
    /\bnone\b/i.test(css) ||
    /[{};\\]|\/\*/.test(css) ||
    Object.values(parsed).some(
      (value) => typeof value === "number" && !Number.isFinite(value)
    )
  )
    return
  if (typeof CSS !== "undefined" && !CSS.supports("color", css)) return
  return css
}

export const toOklch = converter("oklch")
const toHsl = converter("hsl")
export const round = (n: number) => Number(n.toFixed(5))
export function oklchString({ l, c, h, alpha = 1 }: Oklch) {
  return `oklch(${round(l)} ${round(c)} ${round(h ?? 0)}${alpha < 1 ? " / " + round(alpha) : ""})`
}

export const formats = ["OKLCH", "HEX", "HSL", "RGB"] as const
export type Format = (typeof formats)[number]

export function formatColor(color: string, format: Format) {
  const parsed = parse(color)!
  switch (format) {
    case "HEX":
      return (parsed.alpha ?? 1) < 1 ? formatHex8(parsed) : formatHex(parsed)
    case "HSL":
      return formatHsl(parsed)
    case "RGB":
      return formatRgb(parsed)
    case "OKLCH":
      return parsed.mode === "oklch" ? color : oklchString(toOklch(parsed))
  }
}

export const initialHsl = { hue: 0, saturation: 1, lightness: 1 }
export type Adjustments = typeof initialHsl

function adjustColors(
  tokens: Tokens,
  { hue, saturation, lightness }: Adjustments
) {
  if (hue === 0 && saturation === 1 && lightness === 1) return tokens
  const result = { ...tokens }
  for (const key of colorKeys) {
    const color = toHsl(tokens[key])!
    if (color.h === undefined && lightness === 1) continue
    const adjusted = {
      ...color,
      h: ((color.h ?? 0) + hue + 360) % 360,
      s: Math.max(0, Math.min(1, color.s * saturation)),
      l: Math.max(0, Math.min(1, color.l * lightness)),
    }
    result[key] = oklchString(toOklch(adjusted))
  }
  return result
}

export function adjustedTheme(theme: Theme, hsl: Adjustments): Theme {
  return {
    light: adjustColors(theme.light, hsl),
    dark: adjustColors(theme.dark, hsl),
  }
}

export function shadowTokens(tokens: Tokens) {
  const {
    "shadow-x": x,
    "shadow-y": y,
    "shadow-blur": blur,
    "shadow-spread": spread,
  } = tokens
  const { h = 0, s, l, alpha = 1 } = toHsl(tokens["shadow-color"])!
  const opacity = Number(tokens["shadow-opacity"]) * alpha
  const color = (scale: number) =>
    `hsl(${round(h)} ${round(100 * s)}% ${round(100 * l)}% / ${round(Math.min(1, opacity * scale))})`
  const first = (scale: number) => `${x} ${y} ${blur} ${spread} ${color(scale)}`
  const twoLayers = (offsetY: number, blur: number) =>
    `${first(1)}, ${x} ${offsetY}px ${blur}px ${parseFloat(spread) - 1}px ${color(1)}`
  return {
    "shadow-2xs": first(0.5),
    "shadow-xs": first(0.5),
    "shadow-sm": twoLayers(1, 2),
    shadow: twoLayers(1, 2),
    "shadow-md": twoLayers(2, 4),
    "shadow-lg": twoLayers(4, 6),
    "shadow-xl": twoLayers(8, 10),
    "shadow-2xl": first(2.5),
  }
}

export const fontKeys = ["font-sans", "font-serif", "font-mono"] as const
// Read the shared Tailwind alias once. Compact buttons need it resolved again
// inside preview surfaces and portals instead of inheriting the editor's size.
const compactRadius = radiusScale.match(/--radius-md:\s*([^;]+);/)![1]

export function previewTokens(theme: Theme, mode: Mode) {
  const values = theme[mode]
  const tokens: Tokens = {
    ...values,
    ...shadowTokens(values),
    ...radiusLengths(values),
  }
  tokens["radius-md"] = compactRadius
  for (const key of fontKeys) {
    tokens[key] = tokens[key].replace(
      /^"?(Geist|Inter|Source Serif 4|JetBrains Mono)"?,/,
      '"$1 Variable", "$1",'
    )
  }
  return tokens
}

export const colorPairs = [
  "primary",
  "secondary",
  "accent",
  "background",
  "card",
  "popover",
  "muted",
  "destructive",
  "sidebar",
  "sidebar-primary",
  "sidebar-accent",
]
export const foregroundOf = (name: string) =>
  name === "background" ? "foreground" : name + "-foreground"
export const titleOf = (name: string) =>
  name
    .split("-")
    .map((s) => s[0]?.toUpperCase() + s.slice(1))
    .join(" ")

export function contrastResults(tokens: Tokens, mode: Mode) {
  // Clip wide-gamut colors to sRGB before compositing. Compare the resulting
  // 8-bit colors so even a ratio just below 4.5 agrees with browser audits.
  function color(key: string, opacity = 1) {
    const clipped = blend(["transparent", tokens[key]])
    return { ...clipped, alpha: (clipped.alpha ?? 1) * opacity }
  }
  function swatch({ r, g, b }: Rgb) {
    // Drop conversion noise around half-byte steps (e.g. 0.8999999999999997).
    return formatHex({ mode: "rgb", r: round(r), g: round(g), b: round(b) })
  }
  function pair(label: string, bg: Rgb, fgKey: string, opacity = 1) {
    const background = swatch(bg)
    const foreground = swatch(blend([bg, color(fgKey, opacity)]))
    const ratio = wcagContrast(background, foreground)
    return { label, fgKey, background, foreground, ratio }
  }
  const base = blend([mode === "dark" ? "black" : "white", color("background")])
  const results = colorPairs.map((key) => {
    const background = key === "background" ? base : blend([base, color(key)])
    return pair(
      key === "background" ? "Base" : titleOf(key),
      background,
      foregroundOf(key)
    )
  })
  // Base Nova uses red text on a tinted surface for its destructive controls.
  const tint = color("destructive", mode === "dark" ? 0.2 : 0.1)
  results.push(
    pair("Button & badge", blend([base, tint]), "destructive"),
    pair("Alert description", blend([base, color("card")]), "destructive", 0.9)
  )
  return results
}
