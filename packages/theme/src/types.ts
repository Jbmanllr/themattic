export type Color = [number, number, number, number]
export type Tokens = Record<string, string>
export const modes = ["light", "dark"] as const
export type Mode = (typeof modes)[number]
export type Theme = Record<Mode, Tokens>

export function otherMode(mode: Mode): Mode {
  return mode === "light" ? "dark" : "light"
}

export const NO_SHADOW = "0 0 #0000"
