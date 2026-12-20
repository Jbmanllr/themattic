import { z } from "zod"
import type { DraftStorage } from "./shell/draftSession.ts"

export const STUDIO_DRAFT_STORAGE_KEY = "themattic.studio.draft"
export const STUDIO_DRAFT_RECOVERY_KEY = "themattic.studio.draft.recovery"
export const STUDIO_THEME_STORAGE_KEY = "themattic.studio.theme"
export const STUDIO_PALETTE_VIEW_STORAGE_KEY = "themattic.studio.paletteView"

export const studioThemePrefSchema = z.enum(["light", "dark", "match"])
export type StudioThemePref = z.infer<typeof studioThemePrefSchema>

/**
 * Best-effort `localStorage.getItem` wrapper for optional UI preferences.
 * Returns `null` when storage is unavailable or throws.
 */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * Best-effort `localStorage.setItem` wrapper for optional UI preferences.
 * Returns `false` when storage is unavailable or throws.
 */
export function writeStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/**
 * Canonical browser `DraftStorage` adapter for `DraftSession`.
 * Deliberately propagates storage exceptions so `DraftSession` can surface
 * quota/unavailability notices and preserve recovery backups.
 */
export function createBrowserDraftStorage(): DraftStorage {
  return {
    readDraft: () => localStorage.getItem(STUDIO_DRAFT_STORAGE_KEY),
    writeDraft: (payload) =>
      localStorage.setItem(STUDIO_DRAFT_STORAGE_KEY, payload),
    writeRecovery: (payload) =>
      localStorage.setItem(STUDIO_DRAFT_RECOVERY_KEY, payload),
  }
}
