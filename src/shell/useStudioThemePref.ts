import { useCallback, useLayoutEffect, useState } from "react"
import type { Mode } from "@themattic/theme"
import {
  STUDIO_THEME_STORAGE_KEY,
  studioThemePrefSchema,
  type StudioThemePref,
} from "../storage"

function loadStudioThemePref(): StudioThemePref {
  try {
    const parsed = studioThemePrefSchema.safeParse(
      localStorage.getItem(STUDIO_THEME_STORAGE_KEY)
    )
    if (parsed.success) return parsed.data
  } catch {
    /* Storage is optional. */
  }
  return "light"
}

function applyStudioThemeToDom(resolved: Mode): void {
  document.documentElement.dataset.studioTheme = resolved
  document.documentElement.classList.toggle("dark", resolved === "dark")
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  )
  if (meta) {
    meta.content = resolved === "dark" ? "#232323" : "#f5f5f5"
  }
}

export function useStudioThemePref(previewMode: Mode) {
  const [studioThemePref, setStudioThemePref] =
    useState<StudioThemePref>(loadStudioThemePref)
  const resolvedStudioTheme: Mode =
    studioThemePref === "match" ? previewMode : studioThemePref

  useLayoutEffect(() => {
    applyStudioThemeToDom(resolvedStudioTheme)
  }, [resolvedStudioTheme])

  const handleStudioThemePrefChange = useCallback((next: StudioThemePref) => {
    setStudioThemePref(next)
    try {
      localStorage.setItem(STUDIO_THEME_STORAGE_KEY, next)
    } catch {
      /* Storage is optional. */
    }
  }, [])

  return {
    studioThemePref,
    resolvedStudioTheme,
    handleStudioThemePrefChange,
  }
}
