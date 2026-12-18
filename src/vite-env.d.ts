/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MEDIA_BASE?: string
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module "virtual:themattic-bootstrap" {
  import type { Theme } from "@themattic/theme"
  export const defaultThemeName: string
  export const defaultTheme: Theme
  export const themeNames: readonly string[]
  export const paletteNames: readonly string[]
  export const typefaces: readonly string[]
}

declare module "virtual:themattic-palettes" {
  import type { Theme } from "@themattic/theme"
  const palettes: Record<string, Theme>
  export default palettes
}
