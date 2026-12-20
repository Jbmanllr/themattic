import { useCallback, useLayoutEffect, useState } from "react"
import type { Mode } from "@themattic/theme"
import {
  readStorage,
  STUDIO_THEME_STORAGE_KEY,
  studioThemePrefSchema,
  writeStorage,
  type StudioThemePref,
} from "../storage"

function loadStudioThemePref(): StudioThemePref {
  const parsed = studioThemePrefSchema.safeParse(
    readStorage(STUDIO_THEME_STORAGE_KEY)
  )
  return parsed.success ? parsed.data : "light"
}

function applyStudioThemeToDom(resolved: Mode): void {
  const root = document.documentElement
  root.dataset.studioTheme = resolved
  root.classList.toggle("dark", resolved === "dark")
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  )
  if (meta) {
    const chromeBg = getComputedStyle(root)
      .getPropertyValue("--studio-chrome-bg")
      .trim()
    meta.content = chromeBg || (resolved === "dark" ? "#232323" : "#f5f5f5")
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
    writeStorage(STUDIO_THEME_STORAGE_KEY, next)
  }, [])

  return {
    studioThemePref,
    resolvedStudioTheme,
    handleStudioThemePrefChange,
  }
}
