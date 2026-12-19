import { useCallback, useEffect, useRef, useState } from "react"
import type { Theme } from "@themattic/theme"
import { loadPaletteCatalog, loadThemeCatalog } from "../themeCatalog"

const DEFAULT_THEME_ERROR =
  "Failed to load theme catalog. Try selecting the theme again."
const DEFAULT_PALETTE_ERROR =
  "Failed to load palette catalog. Try selecting the palette again."

/**
 * Single deduplicated, unmount-safe lazy loader for the full Theme and Palette
 * catalogs backed by `src/themeCatalog.ts`.
 */
export function useStudioCatalogs({
  defaultThemeName,
  defaultTheme,
  activePresetName,
  activePaletteName,
  needFullThemes,
  onError,
}: {
  defaultThemeName: string
  defaultTheme: Theme
  /** The **Draft**'s **Preset**, or `null` when it starts from an imported **Theme**. */
  activePresetName: string | null
  activePaletteName: string
  needFullThemes: boolean
  onError: (message: string) => void
}) {
  const [themes, setThemes] = useState<Record<string, Theme>>(() => ({
    [defaultThemeName]: defaultTheme,
  }))
  const [themesLoaded, setThemesLoaded] = useState(false)
  const [palettes, setPalettes] = useState<Record<string, Theme>>({})

  const mountedRef = useRef(true)
  const themesLoadedRef = useRef(false)
  const themesInFlightRef = useRef(false)
  const palettesLoadedRef = useRef(false)
  const palettesInFlightRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const ensureThemeCatalog = useCallback(
    (errorMessage = DEFAULT_THEME_ERROR) => {
      if (themesLoadedRef.current || themesInFlightRef.current) return
      themesInFlightRef.current = true
      void loadThemeCatalog()
        .then((all) => {
          if (!mountedRef.current) return
          themesLoadedRef.current = true
          setThemes(all)
          setThemesLoaded(true)
        })
        .catch(() => {
          if (!mountedRef.current) return
          onError(errorMessage)
        })
        .finally(() => {
          themesInFlightRef.current = false
        })
    },
    [onError]
  )

  const ensurePaletteCatalog = useCallback(
    (errorMessage = DEFAULT_PALETTE_ERROR) => {
      if (palettesLoadedRef.current || palettesInFlightRef.current) return
      palettesInFlightRef.current = true
      void loadPaletteCatalog()
        .then((all) => {
          if (!mountedRef.current) return
          palettesLoadedRef.current = true
          setPalettes(all)
        })
        .catch(() => {
          if (!mountedRef.current) return
          onError(errorMessage)
        })
        .finally(() => {
          palettesInFlightRef.current = false
        })
    },
    [onError]
  )

  useEffect(() => {
    if (
      (activePresetName !== null && !Object.hasOwn(themes, activePresetName)) ||
      (needFullThemes && !themesLoaded)
    ) {
      ensureThemeCatalog()
    }
  }, [
    activePresetName,
    themes,
    needFullThemes,
    themesLoaded,
    ensureThemeCatalog,
  ])

  useEffect(() => {
    if (activePaletteName && !Object.hasOwn(palettes, activePaletteName)) {
      ensurePaletteCatalog()
    }
  }, [activePaletteName, palettes, ensurePaletteCatalog])

  return {
    themes,
    themesLoaded,
    palettes,
    ensureThemeCatalog,
    ensurePaletteCatalog,
  }
}
