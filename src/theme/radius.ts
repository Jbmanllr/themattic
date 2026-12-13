import { radiusDefaults } from "./defaults"
import type { Theme } from "./model"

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

export function radiusLength(value: string) {
  // A unitless zero is valid on its own, but not inside calc(0 + 4px).
  return parseFloat(value) === 0 ? "0rem" : value
}

export function independentRadii(theme: Theme, saved: string[] = []) {
  return Object.keys(radiusDefaults).filter((name) => {
    if (saved.includes(name)) return true
    const light = theme.light[name]
    const dark = theme.dark[name]
    return light !== dark && pixels(light) !== pixels(dark)
  })
}
