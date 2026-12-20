import type { Mode, Theme } from "./types.ts"

export const sizes = ["xs", "sm", "default", "lg"] as const
export type ControlSize = (typeof sizes)[number]

export function presetToken(
  base: Theme,
  mode: Mode,
  key: string
): string | undefined {
  const darkValue =
    mode === "dark" && Object.hasOwn(base.dark, key)
      ? base.dark[key]
      : undefined
  if (darkValue !== undefined) return darkValue
  return Object.hasOwn(base.light, key) ? base.light[key] : undefined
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
    .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ""))
    .join(" ")
export const colorKeys = [
  ...colorPairs.flatMap((k) => [k, foregroundOf(k)]),
  "border",
  "input",
  "ring",
  "sidebar-border",
  "sidebar-ring",
  ...Array.from({ length: 5 }, (_, i) => "chart-" + (i + 1)),
]
