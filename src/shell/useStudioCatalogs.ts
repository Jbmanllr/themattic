import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import type { Theme } from "@themattic/theme"
import { loadPaletteCatalog, loadThemeCatalog } from "../themeCatalog"

const DEFAULT_THEME_ERROR =
  "Failed to load theme catalog. Try selecting the theme again."
const DEFAULT_PALETTE_ERROR =
  "Failed to load palette catalog. Try selecting the palette again."

type ThemesState =
  | { readonly kind: "idle" }
  | { readonly kind: "loading" }
  | { readonly kind: "loaded" }
  | { readonly kind: "error"; readonly message: string }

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
  onClearError,
}: {
  defaultThemeName: string
  defaultTheme: Theme
  /** The **Draft**'s **Preset**, or `null` when it starts from an imported **Theme**. */
  activePresetName: string | null
  activePaletteName: string
  needFullThemes: boolean
  onError: (message: string) => void
  onClearError?: (message: string) => void
}) {
  const [themes, setThemes] = useState<Record<string, Theme>>(() => ({
    [defaultThemeName]: defaultTheme,
  }))
  const [themesState, setThemesState] = useState<ThemesState>({ kind: "idle" })
  const [palettes, setPalettes] = useState<Record<string, Theme>>({})

  const mountedRef = useRef(true)
  const themesRef = useRef(themes)
  const palettesRef = useRef(palettes)
  const activePresetRef = useRef(activePresetName)
  const activePaletteRef = useRef(activePaletteName)
  const needFullThemesRef = useRef(needFullThemes)

  const themesLoadedRef = useRef(false)
  const themesInFlightRef = useRef(false)
  const lastThemeErrorRef = useRef("")
  const palettesLoadedRef = useRef(false)
  const palettesInFlightRef = useRef(false)
  const lastPaletteErrorRef = useRef("")

  useLayoutEffect(() => {
    themesRef.current = themes
    palettesRef.current = palettes
    activePresetRef.current = activePresetName
    activePaletteRef.current = activePaletteName
    needFullThemesRef.current = needFullThemes
  }, [themes, palettes, activePresetName, activePaletteName, needFullThemes])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchThemeCatalog = useCallback(
    (errorMessage = DEFAULT_THEME_ERROR) => {
      if (themesLoadedRef.current || themesInFlightRef.current) return
      themesInFlightRef.current = true
      void Promise.resolve().then(() => {
        if (mountedRef.current && themesInFlightRef.current) {
          setThemesState({ kind: "loading" })
        }
      })
      void loadThemeCatalog()
        .then((all) => {
          if (!mountedRef.current) return
          themesLoadedRef.current = true
          themesRef.current = all
          setThemes(all)
          setThemesState({ kind: "loaded" })
          if (lastThemeErrorRef.current) {
            const prevError = lastThemeErrorRef.current
            lastThemeErrorRef.current = ""
            onClearError?.(prevError)
          }
        })
        .catch(() => {
          if (!mountedRef.current) return
          setThemesState({ kind: "error", message: errorMessage })
          const preset = activePresetRef.current
          const stillNeedsCatalog =
            needFullThemesRef.current ||
            (preset !== null && !Object.hasOwn(themesRef.current, preset))
          if (stillNeedsCatalog) {
            lastThemeErrorRef.current = errorMessage
            onError(errorMessage)
          }
        })
        .finally(() => {
          themesInFlightRef.current = false
        })
    },
    [onError, onClearError]
  )

  const ensureThemeCatalog = useCallback(
    (errorMessage = DEFAULT_THEME_ERROR) => {
      if (themesLoadedRef.current || themesInFlightRef.current) return
      setThemesState({ kind: "loading" })
      fetchThemeCatalog(errorMessage)
    },
    [fetchThemeCatalog]
  )

  const ensurePaletteCatalog = useCallback(
    (errorMessage = DEFAULT_PALETTE_ERROR) => {
      if (palettesLoadedRef.current || palettesInFlightRef.current) return
      palettesInFlightRef.current = true
      void loadPaletteCatalog()
        .then((all) => {
          if (!mountedRef.current) return
          palettesLoadedRef.current = true
          palettesRef.current = all
          setPalettes(all)
          if (lastPaletteErrorRef.current) {
            const prevError = lastPaletteErrorRef.current
            lastPaletteErrorRef.current = ""
            onClearError?.(prevError)
          }
        })
        .catch(() => {
          if (!mountedRef.current) return
          const palette = activePaletteRef.current
          if (palette && !Object.hasOwn(palettesRef.current, palette)) {
            lastPaletteErrorRef.current = errorMessage
            onError(errorMessage)
          }
        })
        .finally(() => {
          palettesInFlightRef.current = false
        })
    },
    [onError, onClearError]
  )

  const themesLoaded = themesState.kind === "loaded"
  const themesFailed = themesState.kind === "error"
  const themesError = themesState.kind === "error" ? themesState.message : ""

  useEffect(() => {
    if (
      (activePresetName !== null && !Object.hasOwn(themes, activePresetName)) ||
      (needFullThemes && !themesLoaded)
    ) {
      fetchThemeCatalog()
    }
  }, [
    activePresetName,
    themes,
    needFullThemes,
    themesLoaded,
    fetchThemeCatalog,
  ])

  useEffect(() => {
    if (activePaletteName && !Object.hasOwn(palettes, activePaletteName)) {
      ensurePaletteCatalog()
    }
  }, [activePaletteName, palettes, ensurePaletteCatalog])

  return {
    themes,
    themesLoaded,
    themesFailed,
    themesError,
    palettes,
    ensureThemeCatalog,
    ensurePaletteCatalog,
  }
}
