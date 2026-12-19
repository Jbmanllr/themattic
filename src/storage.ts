import { z } from "zod"

export const STUDIO_DRAFT_STORAGE_KEY = "themattic.studio.draft"
export const STUDIO_DRAFT_RECOVERY_KEY = "themattic.studio.draft.recovery"
export const STUDIO_THEME_STORAGE_KEY = "themattic.studio.theme"
export const STUDIO_PALETTE_VIEW_STORAGE_KEY = "themattic.studio.paletteView"

export const studioThemePrefSchema = z.enum(["light", "dark", "match"])
export type StudioThemePref = z.infer<typeof studioThemePrefSchema>
