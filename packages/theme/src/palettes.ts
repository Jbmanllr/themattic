import palettesData from "./palettes.json" with { type: "json" }
import type { Theme } from "./types.ts"

export const palettes: Record<string, Theme> = palettesData
export default palettes
