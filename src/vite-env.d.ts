/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MEDIA_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module "virtual:themattic-bootstrap" {
  import type { Theme } from "@themattic/theme"
  import type { CollectionThemeName } from "./collection/collectionMeta"
  export const defaultThemeName: string
  export const defaultTheme: Theme
  export const themeNames: readonly string[]
  export const featuredThemeNames: readonly CollectionThemeName[]
  export const paletteNames: readonly string[]
  export const typefaces: readonly string[]
}

declare module "virtual:themattic-palettes" {
  import type { Theme } from "@themattic/theme"
  const palettes: Record<string, Theme>
  export default palettes
}
