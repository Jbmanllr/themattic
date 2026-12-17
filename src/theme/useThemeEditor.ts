import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { importCss } from "./css"
import {
  changeSpacing,
  overrides,
  spacingLinks,
  type SpacingGroup,
} from "./scale"
import {
  independentRadii,
  radiusChoice,
  radiusDefaults,
  radiusFamilies,
} from "./radius"
import {
  loadThemes,
  type InterfaceSettings,
  type Revision as StoredRevision,
} from "./storage"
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

// Keep previous Custom lengths in undo history, outside the stored theme.
type Revision = StoredRevision & { custom?: Partial<Theme> }

function rememberCustom({ source, custom }: Revision) {
  const values = { light: { ...custom?.light }, dark: { ...custom?.dark } }
  for (const { name } of radiusFamilies) {
    for (const mode of ["light", "dark"] as const) {
      const current = source[mode][name]
      if (radiusChoice(current) === "Custom") values[mode][name] = current
    }
  }
  return values
}

type History = {
  past: Revision[]
  present: Revision
  future: Revision[]
  editKey?: string | symbol
  time?: number
}

function revision(preset: Preset): Revision {
  return {
    preset,
    source: preset.styles,
    ...spacingLinks(preset.styles, preset),
    adjustments: initialHsl,
    synced: false,
    independent: independentRadii(preset.styles, preset.independent),
  }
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
  const [storage] = useState(() => loadThemes(revision(presets[0])))
  const [mode, setMode] = useState<Mode>(storage.mode)
  const [settings, setSettings] = useState(storage.settings)
  const [saved, setSaved] = useState<Preset[]>(storage.saved)
  const [history, setHistory] = useState<History>({
    past: [],
    future: [],
    present: storage.draft,
  })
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
  const {
    source,
    preset,
    adjustments,
    synced,
    independent,
    spacingLinked,
    paddingLinked,
    gapLinked,
  } = present
  const links = { spacingLinked, paddingLinked, gapLinked }
  const theme = useMemo(
    () => adjustedTheme(source, adjustments),
    [source, adjustments]
  )
  const tokens = useMemo(() => previewTokens(theme, mode), [theme, mode])
  const original = spacingLinks(preset.styles, preset)
  const changed =
    spacingLinked !== original.spacingLinked ||
    paddingLinked !== original.paddingLinked ||
    gapLinked !== original.gapLinked ||
    independent.join() !==
      independentRadii(preset.styles, preset.independent).join() ||
    (["light", "dark"] as const).some((m) =>
      Object.keys(theme[m]).some(
        (key) => theme[m][key] !== preset.styles[m][key]
      )
    )

  useEffect(() => {
    function storeDraft() {
      try {
        storage.storeDraft(present, mode)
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
  }, [mode, present, storage])

  function updateSettings(next: InterfaceSettings) {
    setSettings(next)
    try {
      storage.storeSettings(next)
    } catch (error) {
      console.warn("Could not save interface settings.", error)
      toast.error(
        "Interface settings will only apply to this tab until reload.",
        {
          id: "settings",
        }
      )
    }
  }

  function record(next: Revision, editKey?: string | symbol) {
    const time = Date.now()
    setHistory((h) => {
      const grouped =
        editKey &&
        h.editKey === editKey &&
        (typeof editKey === "symbol" || time - (h.time ?? 0) < 500)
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

  function edit(name: string, value: string, gesture?: symbol) {
    if (theme[mode][name] === value) return
    if (!isColor(name)) {
      const radius = Object.hasOwn(radiusDefaults, name)
      record(
        {
          ...present,
          custom:
            radius && radiusChoice(value) !== "Custom"
              ? rememberCustom(present)
              : present.custom,
          source: independent.includes(name)
            ? { ...source, [mode]: { ...source[mode], [name]: value } }
            : {
                light: { ...source.light, [name]: value },
                dark: { ...source.dark, [name]: value },
              },
        },
        radius ? gesture : name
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
  function editSpacing(group: SpacingGroup, axis: "x" | "y", value: number) {
    const linked = links[`${group}Linked`]
    const light = changeSpacing(source.light, group, axis, value, linked)
    const dark = changeSpacing(source.dark, group, axis, value, linked)
    if (light === source.light && dark === source.dark) return
    record({ ...present, source: { light, dark } }, group + "-" + axis)
  }
  function resetSpacing(group: keyof typeof overrides) {
    const patch = overrides[group]
    record({
      ...present,
      source: {
        light: { ...source.light, ...patch },
        dark: { ...source.dark, ...patch },
      },
    })
  }
  function linkRadius(name: string) {
    const other = mode === "light" ? "dark" : "light"
    const custom = rememberCustom(present)
    custom[other][name] = custom[mode][name]
    record({
      ...present,
      custom,
      independent: independent.filter((key) => key !== name),
      source: {
        ...source,
        [other]: { ...source[other], [name]: source[mode][name] },
      },
    })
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
    const next = { label, styles: theme, independent, ...links }
    const list = [next, ...saved.filter((p) => p.label !== label)]
    storage.storeSaved(list)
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
    recovery: storage.recovery,
    settings,
    updateSettings,
    mode,
    toggleMode: () => setMode((m) => (m === "light" ? "dark" : "light")),
    tokens,
    custom: present.custom?.[mode],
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
    links,
    linkSpacing: (group: SpacingGroup, linked: boolean) =>
      record({ ...present, [`${group}Linked`]: linked }),
    resetSpacing,
    editSpacing,
    independent,
    linkRadius,
    adjustments,
    adjust: (next: Adjustments, key?: string) =>
      record({ ...present, adjustments: next }, key),
    importTheme: (css: string) =>
      record({
        ...revision(preset),
        custom: rememberCustom(present),
        ...importCss(css, theme, independent, links),
      }),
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
