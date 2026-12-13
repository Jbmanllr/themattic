import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { validTokens } from "./css"
import {
  adjustedTheme,
  initialHsl,
  isColor,
  presets,
  previewTokens,
  type Adjustments,
  type Mode,
  type Preset,
  type Theme,
  type Tokens,
} from "./model"

const tokensSchema = z.record(z.string(), z.string()).refine(validTokens)
const stylesSchema = z.object({ light: tokensSchema, dark: tokensSchema })
const presetSchema = z.object({
  label: z.string().min(1),
  styles: stylesSchema,
})
const draftSchema = z.object({
  preset: presetSchema,
  source: stylesSchema,
  adjustments: z.object({
    hue: z.number(),
    saturation: z.number(),
    lightness: z.number(),
  }),
  synced: z.boolean(),
})
type Revision = z.infer<typeof draftSchema>
type History = {
  past: Revision[]
  present: Revision
  future: Revision[]
  editKey?: string
  time?: number
}

function revision(preset: Preset): Revision {
  return {
    preset,
    source: preset.styles,
    adjustments: initialHsl,
    synced: false,
  }
}

function load<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem("themattic." + key)
    return raw === null ? fallback : schema.parse(JSON.parse(raw))
  } catch (error) {
    console.warn("Could not load " + key + " from this browser.", error)
    return fallback
  }
}

function persist(key: string, value: unknown) {
  localStorage.setItem("themattic." + key, JSON.stringify(value))
}

const sidebarMap: Tokens = {
  background: "sidebar",
  foreground: "sidebar-foreground",
  primary: "sidebar-primary",
  "primary-foreground": "sidebar-primary-foreground",
  accent: "sidebar-accent",
  "accent-foreground": "sidebar-accent-foreground",
  border: "sidebar-border",
  ring: "sidebar-ring",
}

function syncSidebar(tokens: Tokens) {
  const values = { ...tokens }
  for (const [key, sidebarKey] of Object.entries(sidebarMap))
    values[sidebarKey] = tokens[key]
  return values
}

export function useThemeEditor() {
  const [mode, setMode] = useState<Mode>(() =>
    load("mode", z.enum(["light", "dark"]), "light")
  )
  const [saved, setSaved] = useState(() =>
    load("saved", z.array(presetSchema), [])
  )
  const [history, setHistory] = useState<History>(() => ({
    past: [],
    future: [],
    present: load("draft", draftSchema, revision(presets[0])),
  }))
  const [target, setTarget] = useState<{ name: string; id: number } | null>(
    null
  )
  // An inspected color should take focus once, even if a later search remounts its row.
  const lastFocus = useRef(0)
  const claimFocus = useCallback((id: number) => {
    if (lastFocus.current === id) return false
    lastFocus.current = id
    return true
  }, [])
  const [tab, setTab] = useState("colors")
  const [search, setSearch] = useState("")
  const { past, present, future } = history
  const { source, preset, adjustments, synced } = present
  const theme = useMemo(
    () => adjustedTheme(source, adjustments),
    [source, adjustments]
  )
  const tokens = useMemo(() => previewTokens(theme, mode), [theme, mode])
  const changed = JSON.stringify(theme) !== JSON.stringify(preset.styles)

  useEffect(() => {
    function storeDraft() {
      try {
        persist("draft", present)
        persist("mode", mode)
      } catch (error) {
        console.warn("Could not persist theme draft.", error)
        toast.error(
          "Draft storage unavailable. Download your CSS to keep your changes.",
          { id: "draft" }
        )
      }
    }
    const timer = setTimeout(storeDraft, 250)
    window.addEventListener("pagehide", storeDraft)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("pagehide", storeDraft)
    }
  }, [mode, present])

  function record(next: Revision, editKey?: string) {
    const time = Date.now()
    setHistory((h) => {
      const grouped =
        editKey && h.editKey === editKey && time - (h.time ?? 0) < 500
      return {
        past: grouped ? h.past : [...h.past.slice(-79), h.present],
        present: next,
        future: [],
        editKey,
        time,
      }
    })
  }
  const undo = useCallback(
    () =>
      setHistory((h) =>
        h.past.length
          ? {
              past: h.past.slice(0, -1),
              present: h.past.at(-1)!,
              future: [h.present, ...h.future],
            }
          : h
      ),
    []
  )
  const redo = useCallback(
    () =>
      setHistory((h) =>
        h.future.length
          ? {
              past: [...h.past, h.present],
              present: h.future[0],
              future: h.future.slice(1),
            }
          : h
      ),
    []
  )

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented) return
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.closest("input,textarea,[role=dialog]"))
      )
        return
      const key = e.key.toLowerCase()
      if (key !== "z" && key !== "y") return
      e.preventDefault()
      if (key === "y" || e.shiftKey) redo()
      else undo()
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [undo, redo])

  function edit(name: string, value: string) {
    if (theme[mode][name] === value) return
    if (!isColor(name)) {
      record(
        {
          ...present,
          source: {
            light: { ...source.light, [name]: value },
            dark: { ...source.dark, [name]: value },
          },
        },
        name
      )
      return
    }
    const patch: Tokens = { [name]: value }
    if (synced && sidebarMap[name]) patch[sidebarMap[name]] = value
    // Editing an adjusted swatch commits that palette before changing the color.
    record(
      {
        ...present,
        source: { ...theme, [mode]: { ...theme[mode], ...patch } },
        adjustments: initialHsl,
        synced: synced && !name.startsWith("sidebar"),
      },
      mode + name
    )
  }
  function toggleSync(active: boolean) {
    record({
      ...present,
      synced: active,
      source: active
        ? { light: syncSidebar(source.light), dark: syncSidebar(source.dark) }
        : source,
    })
  }
  function pick(next: Preset) {
    record(revision(next))
  }
  function save(label: string) {
    const next = { label, styles: theme }
    const list = [next, ...saved.filter((p) => p.label !== label)]
    persist("saved", list)
    setSaved(list)
    pick(next)
  }
  function focusColor(name: string) {
    if (!isColor(name)) return
    setTab(name === "shadow-color" ? "other" : "colors")
    setSearch("")
    setTarget((previous) => ({ name, id: (previous?.id ?? 0) + 1 }))
  }
  return {
    mode,
    toggleMode: () => setMode((m) => (m === "light" ? "dark" : "light")),
    tokens,
    theme,
    label: preset.label,
    changed,
    saved,
    save,
    pick,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    reset: () => pick(preset),
    edit,
    adjustments,
    adjust: (next: Adjustments, key?: string) =>
      record({ ...present, adjustments: next }, key),
    importTheme: (styles: Theme) =>
      record({ ...revision(preset), source: styles }),
    focusColor,
    claimFocus,
    target,
    tab,
    setTab,
    search,
    setSearch,
    synced,
    toggleSync,
  }
}
export type EditorProps = { editor: ReturnType<typeof useThemeEditor> }
