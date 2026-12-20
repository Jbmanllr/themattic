import {
  NO_SHADOW,
  isSafeCssValue,
  toPaintedSrgb,
  type CssBrowserCheck,
} from "@themattic/theme"
import { browserCssCheck } from "../lib/browserCssCheck.ts"

export const layerLimit = 5
export const off = NO_SHADOW

export const SHADOW_LIMITS = {
  x: [-96, 96],
  y: [-96, 96],
  blur: [0, 160],
  spread: [-96, 96],
  alpha: [0, 100],
} as const satisfies Record<string, readonly [number, number]>

export type Layer = {
  x: number
  y: number
  blur: number
  spread: number
  alpha: number
  color: string
  inset?: boolean
}

type RawShadow =
  | { kind: "auto" }
  | { kind: "none" }
  | { kind: "css"; value: string }
  | { kind: "invalid" }

export function parseRawShadow(
  text: string,
  browserCheck: CssBrowserCheck = browserCssCheck
): RawShadow {
  const trimmed = text.trim()
  const lower = trimmed.toLowerCase()
  if (!trimmed || lower === "initial") return { kind: "auto" }
  if (lower === "none") return { kind: "none" }
  return isSafeCssValue(trimmed, browserCheck) &&
    browserCheck.supportsProperty("box-shadow", trimmed)
    ? { kind: "css", value: trimmed }
    : { kind: "invalid" }
}

export function layer(y = 4, blur = 12, alpha = 12, spread = 0): Layer {
  return { x: 0, y, blur, spread, alpha, color: "#000000" }
}

function rgbChannels(color: string): string {
  const painted = toPaintedSrgb(color)
  if (!painted) return "0 0 0"
  return [painted.r, painted.g, painted.b]
    .map((v) => Math.round(v * 255))
    .join(" ")
}

function formatShadowNumber(n: number): string {
  if (!Number.isFinite(n)) return "0"
  const rounded = Number(n.toFixed(4))
  if (rounded === 0) return "0"
  return rounded.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1")
}

export function encodeLayers(list: Layer[]) {
  return list
    .map(({ x, y, blur, spread, color, alpha, inset }) => {
      const rgb = rgbChannels(color)
      return `${inset ? "inset " : ""}${formatShadowNumber(x)}px ${formatShadowNumber(y)}px ${formatShadowNumber(blur)}px ${formatShadowNumber(spread)}px rgb(${rgb} / ${formatShadowNumber(alpha)}%)`
    })
    .join(", ")
}

export function layers(value: string): Layer[] | undefined {
  if (value === "initial" || value === off) return []
  const parts = value.split(/,\s*/)
  if (parts.length > layerLimit) return
  const list: Layer[] = []
  for (const part of parts) {
    const inset = part.startsWith("inset ")
    const m = (inset ? part.slice(6) : part).match(
      /^(-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px (\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px rgb\((\d+) (\d+) (\d+) \/ (\d+(?:\.\d+)?)%\)$/
    )
    if (!m) return
    const [x, y, blur, spread, r, g, b, alpha] = m.slice(1).map(Number)
    if (
      [r, g, b].some((v) => v > 255) ||
      [x, y, spread].some((v) => Math.abs(v) > SHADOW_LIMITS.x[1]) ||
      blur > SHADOW_LIMITS.blur[1] ||
      alpha > SHADOW_LIMITS.alpha[1]
    )
      return
    list.push({
      inset,
      x,
      y,
      blur,
      spread,
      alpha,
      color:
        "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join(""),
    })
  }
  return list
}
