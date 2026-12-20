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
  activePresetName: string | null
  activePaletteName: string
  needFullThemes: boolean
  onError: (message: string) => void
  onClearError: (message: string) => void
}) {
  const [themes, setThemes] = useState<Record<string, Theme>>(() => ({
    [defaultThemeName]: defaultTheme,
  }))
  const [themesState, setThemesState] = useState<ThemesState>({ kind: "idle" })
  const [palettes, setPalettes] = useState<Record<string, Theme>>({})

  const mountedRef = useRef(true)
  const latestRef = useRef({
    themes,
    palettes,
    activePresetName,
    activePaletteName,
    needFullThemes,
    onError,
    onClearError,
  })
  const themesLoadedRef = useRef(false)
  const themesInFlightRef = useRef(false)
  const lastThemeErrorRef = useRef("")
  const palettesLoadedRef = useRef(false)
  const palettesInFlightRef = useRef(false)
  const lastPaletteErrorRef = useRef("")

  useLayoutEffect(() => {
    latestRef.current = {
      themes,
      palettes,
      activePresetName,
      activePaletteName,
      needFullThemes,
      onError,
      onClearError,
    }
  })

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
      void loadThemeCatalog()
        .then((all) => {
          if (!mountedRef.current) return
          themesLoadedRef.current = true
          latestRef.current.themes = all
          setThemes(all)
          setThemesState({ kind: "loaded" })
          if (lastThemeErrorRef.current) {
            const prevError = lastThemeErrorRef.current
            lastThemeErrorRef.current = ""
            latestRef.current.onClearError(prevError)
          }
        })
        .catch(() => {
          if (!mountedRef.current) return
          setThemesState({ kind: "error", message: errorMessage })
          const {
            needFullThemes: stillBrowsing,
            activePresetName: preset,
            themes: currentThemes,
          } = latestRef.current
          if (
            stillBrowsing ||
            (preset !== null && !Object.hasOwn(currentThemes, preset))
          ) {
            lastThemeErrorRef.current = errorMessage
            latestRef.current.onError(errorMessage)
          }
        })
        .finally(() => {
          themesInFlightRef.current = false
        })
    },
    []
  )

  const ensureThemeCatalog = useCallback(
    (errorMessage = DEFAULT_THEME_ERROR) => {
      if (themesLoadedRef.current || themesInFlightRef.current) return
      setThemesState({ kind: "loading" })
      fetchThemeCatalog(errorMessage)
    },
    [fetchThemeCatalog]
  )

  const ensurePaletteCatalog = useCallback(() => {
    if (palettesLoadedRef.current || palettesInFlightRef.current) return
    palettesInFlightRef.current = true
    void loadPaletteCatalog()
      .then((all) => {
        if (!mountedRef.current) return
        palettesLoadedRef.current = true
        latestRef.current.palettes = all
        setPalettes(all)
        if (lastPaletteErrorRef.current) {
          const prevError = lastPaletteErrorRef.current
          lastPaletteErrorRef.current = ""
          latestRef.current.onClearError(prevError)
        }
      })
      .catch(() => {
        if (!mountedRef.current) return
        const { activePaletteName: palette, palettes: currentPalettes } =
          latestRef.current
        if (palette && !Object.hasOwn(currentPalettes, palette)) {
          lastPaletteErrorRef.current = DEFAULT_PALETTE_ERROR
          latestRef.current.onError(DEFAULT_PALETTE_ERROR)
        }
      })
      .finally(() => {
        palettesInFlightRef.current = false
      })
  }, [])

  const themesLoaded = themesState.kind === "loaded"
  const themesFailed = themesState.kind === "error"
  const themesError = themesState.kind === "error" ? themesState.message : ""

  useEffect(() => {
    if (themesState.kind === "error") return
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
    themesState.kind,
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
