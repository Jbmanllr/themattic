import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { wcagContrast, parse } from "culori"
import { z } from "zod"
import {
  CodeXml,
  FileUp,
  LayoutGrid,
  Moon,
  PanelRight,
  Redo2,
  RotateCcw,
  Search,
  Sun,
  Undo2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DemoNavigation } from "./DemoNavigation"
import { PreviewStage } from "./PreviewStage"
import { Picker, choices } from "./Picker"
import { Segments } from "./Segments"
import type { Selection } from "./ColorDemo"
import {
  backdropRules,
  planSchema,
  profilesSchema,
  resolveTheme,
  seedPlans,
  shouldStripZoneDefault,
  type Role,
  type Surface,
} from "@themattic/theme"
import { useTimeline } from "./useTimeline"
import {
  activeEditedKeys,
  css,
  empty,
  fromCss,
  tokenValue,
  isColorToken,
  needsMode,
  isAxis,
  type Theme,
} from "./editor"
import type { ExportTab } from "./inspector/ExportDialog"
import { useElementInspect } from "./inspector/useElementInspect"
import type {
  ComponentFamily,
  FoundationSection,
  InspectMatch,
  InspectorHelpers,
  InspectorTab,
  StudioThemePref,
} from "./inspector/types"
import {
  formatPreviewUrl,
  formatStudioUrl,
  parseStudioLocation,
  parseStudioTarget,
  studioDocumentTitle,
  type StudioTarget,
} from "./routeCodec"
import { detectDisplayFonts, loadDisplayFonts } from "./themeFonts"
import { loadPaletteCatalog, loadThemeCatalog } from "./themeCatalog"
import {
  defaultTheme,
  defaultThemeName,
  paletteNames as bootPaletteNames,
  themeNames as bootThemeNames,
  typefaces as bootTypefaces,
} from "virtual:themattic-bootstrap"
import collectionMeta from "./generated/collection.json"
import profileData from "./generated/profiles.json"
import "./studio.css"

import { StudioAppearanceMenu } from "./StudioAppearanceMenu"
const FoundationsTab = lazy(() =>
  import("./inspector/FoundationsTab").then((m) => ({
    default: m.FoundationsTab,
  }))
)
const Collection = lazy(() =>
  import("./Collection").then((m) => ({ default: m.Collection }))
)
const ColorDemo = lazy(() =>
  import("./ColorDemo").then((m) => ({ default: m.ColorDemo }))
)
const ComponentsTab = lazy(() =>
  import("./inspector/ComponentsTab").then((m) => ({
    default: m.ComponentsTab,
  }))
)
const SearchPanel = lazy(() =>
  import("./inspector/SearchPanel").then((m) => ({ default: m.SearchPanel }))
)
const ExportDialog = lazy(() =>
  import("./inspector/ExportDialog").then((m) => ({ default: m.ExportDialog }))
)
const ImportDialog = lazy(() =>
  import("./inspector/ImportDialog").then((m) => ({ default: m.ImportDialog }))
)

const themeNameSet = new Set<string>(bootThemeNames)
const paletteNames = [...bootPaletteNames]
const paletteNameSet = new Set<string>(paletteNames)
const profiles = profilesSchema.parse(profileData)
const featured = Object.keys(collectionMeta).filter((name) =>
  themeNameSet.has(name)
)
const featuredNames = new Set<string>(featured)
const originals = bootThemeNames
  .filter((n) => !featuredNames.has(n))
  .sort((a, b) =>
    a === "Linear" ? -1 : b === "Linear" ? 1 : a.localeCompare(b)
  )
const defaultName = defaultThemeName
const typefaces = [...bootTypefaces]

const modes = ["light", "dark"] as const
const STUDIO_THEME_KEY = "themattic.corelab.studioTheme"

const popupSelector =
  '[data-slot="dialog-content"],' +
  '[data-slot="alert-dialog-content"],' +
  '[data-slot="drawer-content"],' +
  '[data-slot="sheet-content"],' +
  '[data-slot="select-content"],' +
  '[data-slot="dropdown-menu-content"],' +
  '[data-slot="context-menu-content"],' +
  '[data-slot="popover-content"],' +
  '[role="dialog"],' +
  '[role="menu"],' +
  '[role="listbox"]'

function hasOpenPopup(doc: Document | null | undefined): boolean {
  if (!doc) return false
  for (const el of doc.querySelectorAll(popupSelector)) {
    if (el.closest('[data-closed], [hidden], [aria-hidden="true"]')) continue
    if (el.getClientRects().length > 0) return true
  }
  return false
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (
    target === null ||
    typeof target !== "object" ||
    !("closest" in target) ||
    typeof target.closest !== "function"
  ) {
    return false
  }
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
    )
  )
}

function loadStudioThemePref(): StudioThemePref {
  try {
    const raw = localStorage.getItem(STUDIO_THEME_KEY)
    if (raw === "light" || raw === "dark" || raw === "match") return raw
  } catch {
    /* Storage is optional. */
  }
  return "light"
}

function applyStudioThemeToDom(resolved: "light" | "dark") {
  document.documentElement.dataset.studioTheme = resolved
  document.documentElement.classList.toggle("dark", resolved === "dark")
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  )
  if (meta) {
    meta.content = resolved === "dark" ? "#232323" : "#f5f5f5"
  }
}

const savedTokens = z.record(z.string(), z.string())
const savedTheme = z.object({ light: savedTokens, dark: savedTokens })
const recipes = z.strictObject({
  enabled: z.boolean(),
  light: planSchema.optional(),
  dark: planSchema.optional(),
})
const savedDraft = z.strictObject({
  recipes: z
    .record(
      z.string().refine((k) => k === "default" || paletteNameSet.has(k)),
      recipes
    )
    .optional(),
  name: z.string(),
  palette: z.string(),
  mode: z.enum(modes),
  edits: savedTheme,
  custom: savedTheme.nullable(),
  links: z
    .object({ spacing: z.boolean(), padding: z.boolean(), gap: z.boolean() })
    .partial()
    .optional(),
})
type Draft = z.infer<typeof savedDraft>

function project(draft: Draft) {
  return JSON.stringify(
    { format: "themattic.core", version: 1, draft },
    null,
    2
  )
}

function importProject(text: string) {
  const parsed = z
    .strictObject({
      format: z.literal("themattic.core"),
      version: z.literal(1),
      draft: savedDraft,
    })
    .safeParse(JSON.parse(text))
  if (!parsed.success)
    throw Error("Invalid project, color reference or unsupported version.")
  const { draft } = parsed.data
  if (
    (draft.custom
      ? draft.name !== "Imported"
      : !themeNameSet.has(draft.name)) ||
    (draft.palette && !paletteNameSet.has(draft.palette))
  )
    throw Error("Unknown theme or palette.")
  for (const data of [draft.edits, draft.custom]) {
    if (!data) continue
    for (const m of modes)
      for (const [k, v] of Object.entries(data[m]))
        if (!tokenValue(k, v)) throw Error("Invalid token --" + k)
  }
  if (
    draft.custom &&
    (!draft.custom.light.primary ||
      !draft.custom.light.background ||
      !draft.custom.dark.background)
  )
    throw Error("Incomplete imported theme.")
  return draft
}

const emptyDraft = (): Draft => ({
  name: defaultName,
  palette: "",
  mode: "dark",
  edits: empty(),
  custom: null,
})

function load() {
  try {
    const raw = localStorage.getItem("tm-core-draft")
    if (!raw) return { draft: emptyDraft(), message: "" }
    const draft = savedDraft.parse(JSON.parse(raw))
    if (
      draft.custom ? draft.name !== "Imported" : !themeNameSet.has(draft.name)
    )
      throw Error("Unknown theme")
    if (draft.palette && !paletteNameSet.has(draft.palette)) draft.palette = ""
    let message = ""
    for (const theme of [draft.edits, draft.custom]) {
      if (!theme) continue
      for (const m of modes) {
        for (const [k, v] of Object.entries(theme[m])) {
          const value = tokenValue(k, v)
          if (value) theme[m][k] = value
          else {
            delete theme[m][k]
            message = "Invalid CSS was removed from the saved draft."
          }
        }
      }
    }
    return { draft, message }
  } catch {
    return {
      draft: emptyDraft(),
      message: `Could not load the saved draft. Previewing ${defaultName}.`,
    }
  }
}

// Synchronously normalize clean URL (including legacy #Route redirects) and
// apply persisted Studio chrome before first render to prevent FOUC/dark flash.
const bootStudioPref = loadStudioThemePref()
const bootDraftResult = load()
applyStudioThemeToDom(
  bootStudioPref === "match" ? bootDraftResult.draft.mode : bootStudioPref
)
const bootLocation = parseStudioLocation({
  pathname: location.pathname,
  search: location.search,
  hash: location.hash,
})
if (bootLocation.needsReplace) {
  history.replaceState(null, "", bootLocation.canonicalUrl)
}
document.title = studioDocumentTitle(bootLocation.target)

const openSurfaces = bootLocation.panel === "surfaces"
const openMaterials = bootLocation.panel === "materials"

function Studio() {
  const [initial] = useState(() => bootDraftResult)
  const { draft, setDraft, undo, redo } = useTimeline(initial.draft)
  const { name, edits, mode, custom } = draft

  const [studioThemePref, setStudioThemePref] =
    useState<StudioThemePref>(bootStudioPref)
  const resolvedStudioTheme: "light" | "dark" =
    studioThemePref === "match" ? mode : studioThemePref

  useLayoutEffect(() => {
    applyStudioThemeToDom(resolvedStudioTheme)
  }, [resolvedStudioTheme])

  useEffect(() => {
    try {
      localStorage.setItem(STUDIO_THEME_KEY, studioThemePref)
    } catch {
      /* Storage is optional. */
    }
  }, [studioThemePref])

  const [selection, choose] = useState<Selection>({
    zone: "page",
    key: "control",
  })
  const [original, compare] = useState(false)
  const [host, mount] = useState<HTMLElement | null>(null)
  const [pixels, setPixels] = useState<Record<string, number>>({})
  const historyByTheme = useRef(new Map<string, Draft>())
  const [hasImportedHistory, setHasImportedHistory] = useState(false)
  const [browsing, browse] = useState(bootLocation.target.kind === "themes")
  const [route, show] = useState(() =>
    bootLocation.target.kind === "demo" ? bootLocation.target.route : "Overview"
  )
  const syncedRouteRef = useRef(route)
  const page = route.split("/")[0]

  useEffect(() => {
    syncedRouteRef.current = route
  }, [route])

  useEffect(() => {
    document.title = studioDocumentTitle(browsing ? "Themes" : route)
  }, [browsing, route])

  // Inspector state: 2 tabs (Foundations | Components) + inline search
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() => {
    if (openMaterials) return "foundations"
    if (openSurfaces) return "components"
    if (page === "Colors") return "foundations"
    if (page === "Motifs") return "components"
    return "foundations"
  })
  const [foundationSection, setFoundationSection] = useState<
    FoundationSection | ""
  >(() => {
    if (openMaterials) return "materials"
    if (page === "Colors") return "colors"
    return "colors"
  })
  const [componentFamily, setComponentFamily] = useState<ComponentFamily>(
    () => {
      if (openSurfaces) return "cards"
      if (page === "Motifs") return "segmented"
      return "buttons"
    }
  )
  const [cardsShadowOpen, setCardsShadowOpen] = useState(openSurfaces)
  const [surfaceOverridesOpen, setSurfaceOverridesOpen] = useState(
    () => page === "Colors"
  )
  const [buttonSize, setButtonSize] = useState<"xs" | "sm" | "default" | "lg">(
    "default"
  )
  const [inputKind, setInputKind] = useState<"Input" | "Select">("Input")
  const [selectSize, setSelectSize] = useState<"sm" | "default">("default")

  const [searchOpen, setSearchOpen] = useState(false)
  const [term, search] = useState("")
  const [modifiedOnly, setModifiedOnly] = useState(false)

  const [activeToken, indicate] = useState("")
  const [expanded, enlarge] = useState(false)
  const [hidden, hide] = useState(
    () => innerWidth <= 820 && !openSurfaces && !openMaterials
  )
  const [inspecting, setInspecting] = useState(false)
  const [loadTick, setLoadTick] = useState(0)

  const [exportPanelTab, setExportPanelTab] = useState<ExportTab>("CSS")
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const [error, warn] = useState(initial.message)
  const [statusMessage, announce] = useState("")

  const frame = useRef<HTMLIFrameElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const toggleInspectorRef = useRef<HTMLButtonElement>(null)

  const [themeCatalog, setThemeCatalog] = useState<Record<string, Theme>>(
    () => ({
      [defaultThemeName]: defaultTheme,
    })
  )
  const [paletteCatalog, setPaletteCatalog] = useState<Record<string, Theme>>(
    {}
  )

  useEffect(() => {
    if (!custom && !Object.hasOwn(themeCatalog, name)) {
      let active = true
      void loadThemeCatalog().then((all) => {
        if (active) setThemeCatalog(all)
      })
      return () => {
        active = false
      }
    }
  }, [custom, name, themeCatalog])

  useEffect(() => {
    if (draft.palette && !Object.hasOwn(paletteCatalog, draft.palette)) {
      let active = true
      void loadPaletteCatalog().then((all) => {
        if (active) setPaletteCatalog(all)
      })
      return () => {
        active = false
      }
    }
  }, [draft.palette, paletteCatalog])

  const source = custom || themeCatalog[name] || defaultTheme
  const colors = draft.palette ? paletteCatalog[draft.palette] : undefined
  const recipeId = draft.palette || "default"
  const recipe = draft.recipes?.[recipeId]
  const otherMode = mode === "light" ? "dark" : "light"
  const profile = colors || custom ? undefined : profiles[name]
  const contextual = !!profile
  const enabled = recipe?.enabled ?? contextual

  const base = useMemo<Theme>(() => {
    const next: Theme = { light: { ...source.light }, dark: { ...source.dark } }
    if (!custom && edits.light.radius) {
      for (const [key, value] of Object.entries(next.light)) {
        if (
          key.endsWith("-radius") &&
          key !== "tm-frame-radius" &&
          !value.includes("var(")
        )
          next.light[key] = "var(--radius)"
      }
      next.light["tm-slider-radius"] ??= "var(--radius)"
    }
    if (colors) {
      for (const m of modes) {
        for (const key of Object.keys(next[m])) {
          if (key.startsWith("tm-zone-")) delete next[m][key]
          if (
            /^tm-.*-(hover|border|fill|primary|foreground|edge|base|focus|color)$/.test(
              key
            ) &&
            /^(#|lch\(|oklch\(|rgb[ab]?\(|hsl)/i.test(next[m][key])
          )
            delete next[m][key]
        }
        for (const key of [
          "tm-layer-content",
          "tm-layer-base-shadow",
          "tm-layer-base-border",
        ])
          delete next[m][key]
        Object.assign(next[m], colors[m])
      }
    }
    return next
  }, [source, custom, edits.light.radius, colors])

  const seeds = useMemo(() => seedPlans(base, profile), [base, profile])
  const plans = useMemo(
    () => ({
      light: { ...seeds.light, ...recipe?.light },
      dark: { ...seeds.dark, ...recipe?.dark },
    }),
    [seeds, recipe]
  )

  const t = useMemo(() => {
    const resolved = resolveTheme(base, edits, enabled ? plans : null)
    for (const k of Object.keys(edits.light)) {
      if (needsMode(k) && !Object.hasOwn(resolved.dark, k))
        resolved.dark[k] =
          enabled && shouldStripZoneDefault(k, base.light)
            ? "initial"
            : base.light[k] || "initial"
    }
    return resolved
  }, [base, edits, enabled, plans])

  const actual = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(
          mode === "light" ? t.light : { ...t.light, ...t.dark }
        ).filter(([, v]) => v !== "initial")
      ),
    [t, mode]
  )

  const neededDisplayFonts = useMemo(
    () =>
      detectDisplayFonts([
        actual["font-sans"],
        actual["font-serif"],
        actual["font-mono"],
        actual["tm-heading-font"],
      ]),
    [actual]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    frame.current?.contentWindow?.postMessage(
      { studioFonts: neededDisplayFonts },
      location.origin
    )
  }, [neededDisplayFonts])

  useEffect(() => {
    if (!neededDisplayFonts.length) return
    void loadDisplayFonts(neededDisplayFonts)
    sendPreviewFonts()
  }, [neededDisplayFonts, sendPreviewFonts])

  const directColors = useMemo(
    () => Object.keys(edits[mode]).filter(isColorToken),
    [edits, mode]
  )

  const paletteScore = useMemo(() => {
    const paletteInk = colors && !enabled && parse(actual["primary-foreground"])
    const paletteFill = colors && !enabled && parse(actual.primary)
    return paletteInk &&
      paletteFill &&
      (paletteInk.alpha ?? 1) === 1 &&
      (paletteFill.alpha ?? 1) === 1
      ? wcagContrast(paletteInk, paletteFill)
      : undefined
  }, [colors, enabled, actual])

  const sheet = useMemo(() => css(t), [t])
  const previewSheet = useMemo(() => {
    if (page === "Colors" && (original || !enabled)) {
      return css(resolveTheme(base, empty(), original ? seeds : plans))
    }
    if (page === "Primitives" && enabled) {
      return sheet + "\n" + backdropRules(plans[mode], mode, actual)
    }
    return sheet
  }, [page, original, enabled, base, seeds, plans, sheet, mode, actual])

  const themeKeys = useMemo(
    () => [...new Set([...Object.keys(t.light), ...Object.keys(t.dark)])],
    [t]
  )

  const modifiedKeys = useMemo(
    () => activeEditedKeys(edits, mode),
    [edits, mode]
  )

  const otherModeModifiedCount = useMemo(() => {
    const other = activeEditedKeys(edits, otherMode)
    let extra = 0
    for (const k of other) if (!modifiedKeys.has(k)) extra++
    return extra
  }, [edits, otherMode, modifiedKeys])

  const activeRecipeEdited = Boolean(
    recipe && (recipe.enabled !== contextual || recipe.light || recipe.dark)
  )

  const count =
    Object.keys(edits.light).length +
    Object.keys(edits.dark).length +
    Number(!!colors) +
    Number(activeRecipeEdited)

  const targetMode = useCallback(
    (k: string) =>
      needsMode(k) || Object.hasOwn(source.dark, k) ? mode : "light",
    [source.dark, mode]
  )

  const write = useCallback(
    (changes: Record<string, string>) => {
      const normalized =
        Object.hasOwn(changes, "tm-page-image") &&
        (changes["tm-page-image"] === "" ||
          changes["tm-page-image"] === "none") &&
        !Object.hasOwn(changes, "tm-page-period")
          ? { ...changes, "tm-page-period": "" }
          : changes
      const next = empty()
      for (const [key, value] of Object.entries(normalized)) {
        const checked = value ? tokenValue(key, value, true) : ""
        if (checked === undefined) {
          warn("Invalid CSS value for --" + key)
          return
        }
        next[targetMode(key)][key] =
          !checked && isAxis(key) && (base.light[key] || base.dark[key])
            ? "initial"
            : checked
      }
      warn("")
      setDraft((prev) => {
        const nextEdits = {
          light: { ...prev.edits.light },
          dark: { ...prev.edits.dark },
        }
        for (const m of modes)
          for (const [key, value] of Object.entries(next[m])) {
            if (value) nextEdits[m][key] = value
            else delete nextEdits[m][key]
          }
        return { ...prev, edits: nextEdits }
      })
    },
    [targetMode, base, setDraft]
  )

  const edit = useCallback(
    (k: string, v: string) => {
      write({ [k]: v })
    },
    [write]
  )

  const reset = useCallback(
    (k: string) => {
      const target = targetMode(k)
      return (isAxis(k) ? !!actual[k] : Object.hasOwn(edits[target], k)) ? (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={"Reset --" + k}
          title={"Reset --" + k}
          className="revert"
          onClick={() => edit(k, "")}
        >
          <RotateCcw />
        </Button>
      ) : null
    },
    [targetMode, actual, edits, edit]
  )

  const helpers = useMemo<InspectorHelpers>(
    () => ({
      actual,
      base,
      source,
      edits,
      mode,
      pixels,
      activeToken,
      indicate,
      edit,
      write,
      reset,
      targetMode,
    }),
    [
      actual,
      base,
      source,
      edits,
      mode,
      pixels,
      activeToken,
      edit,
      write,
      reset,
      targetMode,
    ]
  )

  function colorChange(changes: Partial<z.infer<typeof recipes>>) {
    const nextRecipes = { ...draft.recipes }
    const next = { enabled, ...recipe, ...changes }
    for (const m of modes) {
      const changed = next[m]
      if (!changed) continue
      const { curve: _curve, ...values } = changed
      const { curve: _baseline, ...initialPlan } = seeds[m]
      if (JSON.stringify(values) === JSON.stringify(initialPlan)) delete next[m]
      else next[m] = values
    }
    if (next.enabled === contextual && !next.dark && !next.light)
      delete nextRecipes[recipeId]
    else nextRecipes[recipeId] = next
    setDraft({
      ...draft,
      recipes: Object.keys(nextRecipes).length ? nextRecipes : undefined,
    })
    compare(false)
  }

  function inspectColor(zone: Surface, key: Role) {
    choose({ zone, key })
    if (!enabled) return
    setInspectorTab("foundations")
    setFoundationSection("colors")
    setSurfaceOverridesOpen(true)
    setSearchOpen(false)
    search("")
    hide(false)
    enlarge(false)
    requestAnimationFrame(() => {
      document
        .querySelector(".color-panel .cp-inspect")
        ?.scrollIntoView({ block: "start" })
      if (innerWidth <= 600)
        host
          ?.querySelector('[data-tm-surface="' + zone + '"]')
          ?.scrollIntoView({ block: "center" })
    })
  }

  const scaleVisible =
    !searchOpen &&
    inspectorTab === "foundations" &&
    foundationSection === "scale"

  function apply() {
    const doc = frame.current?.contentDocument
    if (!doc?.head) return
    let style = doc.querySelector("#theme")
    if (!style) {
      style = doc.createElement("style")
      style.id = "theme"
      doc.head.append(style)
    }
    style.textContent = previewSheet
    doc.documentElement.classList.toggle("dark", mode === "dark")
    doc.documentElement.toggleAttribute("data-tm-contextual", enabled)

    const probes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-length]"),
      (node) => {
        const probe = doc.createElement("span")
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none"
        const value = node.dataset.length ?? ""
        probe.style.marginLeft = value
        return { probe, value }
      }
    )
    const lengths: Record<string, number> = {}
    if (scaleVisible) {
      const root = getComputedStyle(doc.documentElement)
      lengths["1rem"] = parseFloat(root.fontSize)
      for (const key of [
        "spacing",
        "tm-spacing-x",
        "tm-spacing-y",
        "tm-padding-x",
        "tm-padding-y",
        "tm-gap-x",
        "tm-gap-y",
      ]) {
        if (!root.getPropertyValue("--" + key).trim()) continue
        const value = "var(--" + key + ")"
        const probe = doc.createElement("span")
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none;margin-left:" +
          value
        probes.push({ probe, value })
      }
    }
    if (probes.length) {
      doc.documentElement.append(...probes.map(({ probe }) => probe))
      for (const { probe, value } of probes) {
        const distance = getComputedStyle(probe).marginLeft
        if (probe.style.marginLeft && distance.endsWith("px"))
          lengths[value] = parseFloat(distance)
      }
      for (const { probe } of probes) probe.remove()
    }
    setPixels(lengths)
  }

  useLayoutEffect(apply, [
    previewSheet,
    mode,
    enabled,
    page,
    inspectorTab,
    foundationSection,
    componentFamily,
    buttonSize,
    inputKind,
    selectSize,
    searchOpen,
    term,
    modifiedOnly,
    scaleVisible,
  ])

  function closeSearch() {
    setSearchOpen(false)
    search("")
    setModifiedOnly(false)
  }

  function closeDrawer(restoreFocus = false) {
    hide(true)
    if (restoreFocus) {
      requestAnimationFrame(() => toggleInspectorRef.current?.focus())
    }
  }

  const popupOpenAtEscapeRef = useRef(false)

  // Global keyboard shortcuts (Studio shell + preview iframe) and strict
  // 5-level one-layer-per-keypress Escape dismissal.
  const handleGlobalKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const popupWasOpen = popupOpenAtEscapeRef.current
    popupOpenAtEscapeRef.current = false
    if (e.defaultPrevented) return

    if (e.key === "Escape") {
      const child = frame.current?.contentWindow
      // Level 1: Open popup, menu, select, or dialog (Studio or preview iframe)
      if (
        popupWasOpen ||
        exportOpen ||
        importOpen ||
        appearanceOpen ||
        hasOpenPopup(document) ||
        hasOpenPopup(child?.document)
      ) {
        return
      }
      // Level 2: Element inspect mode
      if (inspecting) {
        e.preventDefault()
        setInspecting(false)
        announce("Exited element inspect mode.")
        return
      }
      // Level 3: Inline token search
      if (searchOpen) {
        e.preventDefault()
        closeSearch()
        announce("Closed token search.")
        return
      }
      // Level 4: Mobile/tablet inspector drawer
      if (window.innerWidth <= 820 && !hidden && !browsing) {
        e.preventDefault()
        closeDrawer(true)
        announce("Closed inspector.")
        return
      }
      // Level 5: Fullscreen preview
      if (expanded) {
        e.preventDefault()
        enlarge(false)
        announce("Exited full screen preview.")
      }
      return
    }

    if (e.altKey) return
    const mod = e.metaKey || e.ctrlKey
    if (!mod) return
    if (isEditableTarget(e.target)) return

    const lower = e.key.toLowerCase()
    if (lower === "k") {
      e.preventDefault()
      if (browsing) navigate(syncedRouteRef.current)
      if (expanded) enlarge(false)
      if (hidden) hide(false)
      setSearchOpen(true)
      requestAnimationFrame(() => {
        const input = document.querySelector<HTMLInputElement>(
          '[data-studio-search="true"]'
        )
        input?.focus()
        input?.select()
      })
      return
    }
    if (lower === "z") {
      e.preventDefault()
      if (e.shiftKey) {
        if (redo) {
          redo()
          announce("Redid change.")
        }
      } else if (undo) {
        undo()
        announce("Undid change.")
      }
      return
    }
    if (e.ctrlKey && !e.metaKey && !e.shiftKey && lower === "y") {
      e.preventDefault()
      if (redo) {
        redo()
        announce("Redid change.")
      }
    }
  })

  useEffect(() => {
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      const child = frame.current?.contentWindow
      popupOpenAtEscapeRef.current =
        hasOpenPopup(document) || hasOpenPopup(child?.document)
    }
    const onKeyDown = (e: KeyboardEvent) => handleGlobalKeyDown(e)
    window.addEventListener("keydown", onCaptureKeyDown, true)
    window.addEventListener("keydown", onKeyDown)
    const child = frame.current?.contentWindow
    child?.addEventListener("keydown", onCaptureKeyDown, true)
    child?.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onCaptureKeyDown, true)
      window.removeEventListener("keydown", onKeyDown)
      child?.removeEventListener("keydown", onCaptureKeyDown, true)
      child?.removeEventListener("keydown", onKeyDown)
    }
  }, [host, loadTick])

  useEffect(() => {
    if (initial.message && draft === initial.draft) return
    try {
      localStorage.setItem("tm-core-draft", JSON.stringify(draft))
    } catch {
      /* Storage is optional. */
    }
  }, [draft, initial])

  const handleInspectSelect = useCallback((match: InspectMatch) => {
    setInspecting(false)
    setSearchOpen(false)
    search("")
    setModifiedOnly(false)
    hide(false)
    enlarge(false)
    setInspectorTab("components")
    setComponentFamily(match.family)
    if (match.family === "buttons" && match.size) {
      setButtonSize(match.size)
    }
    if (match.family === "inputs") {
      if (match.inputKind) setInputKind(match.inputKind)
      if (
        match.inputKind === "Select" &&
        (match.size === "sm" || match.size === "default")
      ) {
        setSelectSize(match.size)
      }
    }
    announce(`Inspecting ${match.label}.`)
  }, [])

  const handleInspectCancel = useCallback(() => {
    setInspecting(false)
  }, [])

  useElementInspect({
    active: inspecting && !browsing,
    frame,
    loadTick,
    studioTheme: resolvedStudioTheme,
    onSelect: handleInspectSelect,
    onCancel: handleInspectCancel,
  })

  function applyTarget(
    target: StudioTarget,
    historyMode: "push" | "replace" | "none" = "push"
  ) {
    setInspecting(false)
    const nextUrl = formatStudioUrl(target, location.search)
    const currentUrl = location.pathname + location.search + location.hash
    if (historyMode === "push" && nextUrl !== currentUrl) {
      history.pushState(null, "", nextUrl)
    } else if (historyMode === "replace" && nextUrl !== currentUrl) {
      history.replaceState(null, "", nextUrl)
    }

    if (target.kind === "themes") {
      browse(true)
      return
    }
    browse(false)
    const nextRoute = target.route
    if (nextRoute !== route) mount(null)
    if (target.page === "Motifs") {
      setInspectorTab("components")
      setComponentFamily("segmented")
      closeSearch()
    }
    if (target.page === "Colors") {
      setInspectorTab("foundations")
      setFoundationSection("colors")
      setSurfaceOverridesOpen(true)
      closeSearch()
      if (innerWidth > 820) hide(false)
    }
    show(nextRoute)
  }

  function navigate(
    raw: string,
    historyMode: "push" | "replace" | "none" = "push"
  ) {
    const target = parseStudioTarget(raw) ?? {
      kind: "demo" as const,
      page: "Overview" as const,
      route: "Overview",
    }
    applyTarget(target, historyMode)
  }

  const syncFromLocation = useEffectEvent(() => {
    const parsed = parseStudioLocation({
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
    })
    applyTarget(parsed.target, parsed.needsReplace ? "replace" : "none")
  })

  const followEmbeddedRoute = useEffectEvent((raw: string) => {
    const parsed = parseStudioTarget(raw)
    if (parsed) applyTarget(parsed, "push")
  })

  const syncEmbeddedUrl = useEffectEvent((raw: string) => {
    const parsed = parseStudioTarget(raw)
    if (!parsed || parsed.kind !== "demo") return
    syncedRouteRef.current = parsed.route
    const nextUrl = formatStudioUrl(parsed, location.search)
    if (nextUrl !== location.pathname + location.search + location.hash) {
      history.replaceState(null, "", nextUrl)
    }
    document.title = studioDocumentTitle(parsed)
  })

  useEffect(() => {
    function pick(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow
      )
        return
      const data = e.data as {
        studioRoute?: unknown
        studioSyncUrl?: unknown
        shopPage?: unknown
        size?: unknown
      } | null
      if (!data || typeof data !== "object") return
      if (typeof data.studioRoute === "string") {
        followEmbeddedRoute(data.studioRoute)
        return
      }
      if (typeof data.studioSyncUrl === "string") {
        syncEmbeddedUrl(data.studioSyncUrl)
        return
      }
      if (
        typeof data.shopPage === "string" &&
        ["Product", "Catalog", "FAQ"].includes(data.shopPage)
      ) {
        followEmbeddedRoute(data.shopPage)
        return
      }
      if (
        data.size === "xs" ||
        data.size === "sm" ||
        data.size === "default" ||
        data.size === "lg"
      ) {
        setButtonSize(data.size)
        setInspectorTab("components")
        setComponentFamily("buttons")
        hide(false)
        closeSearch()
      }
    }
    window.addEventListener("message", pick)
    window.addEventListener("popstate", syncFromLocation)
    window.addEventListener("hashchange", syncFromLocation)
    return () => {
      window.removeEventListener("message", pick)
      window.removeEventListener("popstate", syncFromLocation)
      window.removeEventListener("hashchange", syncFromLocation)
    }
  }, [])

  function changeTheme(next: string) {
    if (browsing) navigate(syncedRouteRef.current)
    if (next === name) return
    if (next !== "Imported" && !Object.hasOwn(themeCatalog, next)) {
      void loadThemeCatalog().then((all) => setThemeCatalog(all))
    }
    compare(false)
    historyByTheme.current.set(name, draft)
    if (name === "Imported") setHasImportedHistory(true)
    setDraft({
      ...(historyByTheme.current.get(next) || emptyDraft()),
      mode,
      name: next,
    })
    announce(`Applied ${next} theme.`)
  }

  const themeChoices = useMemo(
    () =>
      choices([
        ...(custom || hasImportedHistory ? ["Imported"] : []),
        ...originals,
        ...featured,
      ]),
    [custom, hasImportedHistory]
  )

  const homeHref = formatStudioUrl("Overview", location.search)

  return (
    <div
      className={
        "shell " +
        (browsing ? "browsing " : page === "Colors" ? "with-colors " : "") +
        (hidden ? "closed " : "") +
        (expanded ? "full" : "")
      }
    >
      <div className="skip-links">
        <a
          className="skip-link"
          href="#studio-preview"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById("studio-preview")?.focus()
          }}
        >
          Skip to preview
        </a>
        <a
          className="skip-link"
          href="#studio-inspector"
          onClick={(e) => {
            e.preventDefault()
            if (browsing) navigate(syncedRouteRef.current)
            if (expanded) enlarge(false)
            if (hidden) hide(false)
            requestAnimationFrame(() => {
              document.getElementById("studio-inspector")?.focus()
            })
          }}
        >
          Skip to inspector
        </a>
      </div>

      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {statusMessage}
      </div>

      <header className="top">
        <div className="top-left">
          <a
            href={homeHref}
            className="brand"
            aria-label="Themattic — Overview"
            onClick={(e) => {
              if (
                e.button !== 0 ||
                e.metaKey ||
                e.ctrlKey ||
                e.shiftKey ||
                e.altKey
              ) {
                return
              }
              e.preventDefault()
              navigate("Overview")
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
            >
              <path d="M2 5 13 1l11 4-11 5Z" fill="var(--studio-brand-top)" />
              <path
                d="m2 9 11 5 11-5v5l-11 5-11-5Z"
                fill="var(--studio-brand-mid)"
              />
              <path
                d="m2 17 11 5 11-5v4l-11 5-11-5Z"
                fill="var(--studio-brand-bot)"
              />
            </svg>
            <strong>Themattic</strong>
          </a>
          <Picker
            label="Theme"
            value={name}
            onChange={changeTheme}
            className="themePick"
            items={themeChoices}
          >
            <i
              aria-hidden="true"
              data-edited={count > 0 || undefined}
              style={{ background: actual.primary }}
            />
          </Picker>
          <Toggle
            size="sm"
            className="themes-toggle"
            aria-label="Browse themes"
            title="Browse all themes"
            pressed={browsing}
            onPressedChange={(open) =>
              navigate(open ? "Themes" : syncedRouteRef.current)
            }
          >
            <LayoutGrid aria-hidden="true" />
            <span className="themes-label">Themes</span>
          </Toggle>
          <ToggleGroup
            size="sm"
            className="mode"
            aria-label="Color mode"
            value={[mode]}
            onValueChange={([next]) => {
              if (next === "light" || next === "dark") {
                setDraft({ ...draft, mode: next })
                announce(`Switched preview to ${next} mode.`)
              }
            }}
          >
            {modes.map((m) => (
              <ToggleGroupItem
                key={m}
                value={m}
                title={m === "light" ? "Light preview" : "Dark preview"}
                aria-label={m}
              >
                {m === "light" ? <Sun /> : <Moon />}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="top-right">
          <div className="history-tools">
            <Button
              size="icon-xs"
              variant="ghost"
              className="icon"
              aria-label="Undo"
              title="Undo (⌘Z)"
              onClick={() => {
                if (undo) {
                  undo()
                  announce("Undid change.")
                }
              }}
              disabled={!undo}
            >
              <Undo2 />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              className="icon"
              aria-label="Redo"
              title="Redo (⇧⌘Z / Ctrl+Y)"
              onClick={() => {
                if (redo) {
                  redo()
                  announce("Redid change.")
                }
              }}
              disabled={!redo}
            >
              <Redo2 />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="reset-btn"
              disabled={!count}
              title="Reset edits"
              onClick={() => {
                setDraft({
                  ...draft,
                  edits: empty(),
                  palette: "",
                  recipes: undefined,
                })
                announce("Reset edits to preset defaults.")
              }}
            >
              <RotateCcw data-icon="inline-start" />
              <span className="reset-label">Reset</span>
              {count > 0 && <span className="edit-pill">{count}</span>}
            </Button>
          </div>

          <span className="header-sep" aria-hidden="true" />

          <StudioAppearanceMenu
            open={appearanceOpen}
            onOpenChange={setAppearanceOpen}
            studioThemePref={studioThemePref}
            onChange={setStudioThemePref}
          />

          <Button
            size="icon-sm"
            variant="ghost"
            className="icon"
            aria-label="Import theme CSS"
            title="Import a CSS theme or Themattic JSON project"
            onClick={() => setImportOpen(true)}
          >
            <FileUp />
          </Button>
          <input
            hidden
            className="hidden"
            aria-label="Theme CSS file"
            ref={file}
            type="file"
            accept=".css,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              e.target.value = ""
              try {
                const text = await f.text()
                const incoming: Draft = f.name.toLowerCase().endsWith(".json")
                  ? importProject(text)
                  : {
                      name: "Imported",
                      mode,
                      edits: empty(),
                      palette: "",
                      custom: fromCss(text),
                    }
                historyByTheme.current.set(name, draft)
                if (name === "Imported") setHasImportedHistory(true)
                setDraft(incoming)
                compare(false)
                warn("")
                announce(`Imported ${f.name}.`)
                if (browsing) navigate(syncedRouteRef.current)
              } catch (err) {
                warn(String(err))
              }
            }}
          />
          <Button
            size="sm"
            className="cta"
            aria-label="Export"
            title="Export"
            onClick={() => {
              setExportPanelTab("CSS")
              setExportOpen(true)
            }}
          >
            <CodeXml data-icon="inline-start" />
            <span className="cta-label">Export</span>
          </Button>
          <Toggle
            ref={toggleInspectorRef}
            size="sm"
            className="icon"
            aria-label="Toggle inspector"
            title="Toggle inspector"
            disabled={browsing}
            pressed={!hidden && !browsing}
            onPressedChange={(visible) => hide(!visible)}
          >
            <PanelRight />
          </Toggle>
        </div>
      </header>

      <PreviewStage
        navigation={
          <DemoNavigation
            page={browsing ? "Themes" : page}
            navigate={(next) => navigate(next)}
          />
        }
        expanded={expanded}
        enlarge={enlarge}
        inspecting={inspecting}
        onToggleInspect={setInspecting}
        canInspect={!browsing}
        notice={
          error && (
            <Button
              variant="ghost"
              size="sm"
              role="alert"
              aria-live="assertive"
              className="studio-notice"
              onClick={() => warn("")}
            >
              {error} ×
            </Button>
          )
        }
        collection={
          browsing && (
            <Suspense
              fallback={
                <div className="collection-loading">Loading themes…</div>
              }
            >
              <Collection
                mode={mode}
                current={name}
                onPick={changeTheme}
                originals={originals}
                page={page}
              />
            </Suspense>
          )
        }
      >
        <iframe
          key={route}
          title="Live preview"
          ref={frame}
          onLoad={(event) => {
            apply()
            sendPreviewFonts()
            setLoadTick((n) => n + 1)
            if (page === "Colors")
              mount(
                event.currentTarget.contentDocument?.getElementById("root") ??
                  null
              )
          }}
          src={formatPreviewUrl(route)}
        />
        {page === "Colors" &&
          host &&
          createPortal(
            <Suspense fallback={<div className="p-4">Loading colors…</div>}>
              <ColorDemo
                mode={mode}
                plan={plans[mode]}
                initial={seeds[mode]}
                selection={selection}
                select={inspectColor}
                original={original}
                compare={compare}
                enabled={enabled}
                enable={() => colorChange({ enabled: true })}
                other={plans[otherMode]}
                otherSeed={seeds[otherMode]}
                switchMode={() => setDraft({ ...draft, mode: otherMode })}
                current={actual}
                edits={edits[mode]}
                directColors={directColors}
              />
            </Suspense>,
            host
          )}
      </PreviewStage>

      {!hidden && !browsing && !expanded && (
        <div
          className="drawer-scrim"
          aria-hidden="true"
          onClick={() => closeDrawer(true)}
        />
      )}

      <aside id="studio-inspector" tabIndex={-1} aria-label="Theme inspector">
        <div className="inspector">
          <Segments
            label="Inspector tabs"
            items={["Foundations", "Components"]}
            value={
              inspectorTab === "foundations" ? "Foundations" : "Components"
            }
            onChange={(next) => {
              closeSearch()
              setInspectorTab(
                next === "Foundations" ? "foundations" : "components"
              )
            }}
          />
          <Toggle
            size="sm"
            className="icon search-toggle"
            aria-label="Find a token"
            title="Find a token (⌘K)"
            pressed={searchOpen}
            onPressedChange={(next) => {
              if (next) setSearchOpen(true)
              else closeSearch()
            }}
          >
            <Search />
          </Toggle>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close inspector"
            className="mobileClose"
            onClick={() => closeDrawer(window.innerWidth <= 820)}
            title="Close inspector"
          >
            <X />
          </Button>
        </div>

        <div className="scroll">
          {searchOpen ? (
            <Suspense
              fallback={
                <div className="fields">
                  <small className="hint">Loading token search…</small>
                </div>
              }
            >
              <SearchPanel
                helpers={helpers}
                themeKeys={themeKeys}
                modifiedKeys={modifiedKeys}
                otherModeModifiedCount={otherModeModifiedCount}
                hasColorSystemEdits={Boolean(colors || activeRecipeEdited)}
                term={term}
                onTermChange={search}
                modifiedOnly={modifiedOnly}
                onModifiedOnlyChange={setModifiedOnly}
                onClose={closeSearch}
              />
            </Suspense>
          ) : inspectorTab === "foundations" ? (
            <Suspense
              fallback={
                <div className="fields">
                  <small className="hint">Loading inspector…</small>
                </div>
              }
            >
              <FoundationsTab
                helpers={helpers}
                section={foundationSection}
                setSection={setFoundationSection}
                themeName={name}
                palette={draft.palette || ""}
                paletteNames={paletteNames}
                onPaletteChange={(palette) => {
                  if (palette && !Object.hasOwn(paletteCatalog, palette)) {
                    void loadPaletteCatalog().then((all) =>
                      setPaletteCatalog(all)
                    )
                  }
                  setDraft({ ...draft, palette })
                }}
                paletteScore={paletteScore}
                enabled={enabled}
                plan={plans[mode]}
                initialPlan={seeds[mode]}
                otherPlan={plans[otherMode]}
                onColorChange={(plan) => colorChange({ [mode]: plan })}
                onUpdateOther={(plan) => colorChange({ [otherMode]: plan })}
                onToggleContextual={(nextEnabled) =>
                  colorChange({ enabled: nextEnabled })
                }
                selection={selection}
                onSelectColor={(zone, key) => choose({ zone, key })}
                page={page}
                onCompareSurfaces={() => navigate("Colors")}
                surfaceOverridesOpen={surfaceOverridesOpen}
                onSurfaceOverridesOpenChange={setSurfaceOverridesOpen}
                links={draft.links ?? {}}
                onLinkChange={(group, value) =>
                  setDraft((prev) => ({
                    ...prev,
                    links: { ...prev.links, [group]: value },
                  }))
                }
                typefaces={typefaces}
                autoScrollMaterials={openMaterials}
              />
            </Suspense>
          ) : (
            <Suspense
              fallback={
                <div className="fields">
                  <small className="hint">Loading components…</small>
                </div>
              }
            >
              <ComponentsTab
                helpers={helpers}
                themeName={name}
                family={componentFamily}
                setFamily={setComponentFamily}
                buttonSize={buttonSize}
                setButtonSize={setButtonSize}
                inputKind={inputKind}
                setInputKind={setInputKind}
                selectSize={selectSize}
                setSelectSize={setSelectSize}
                cardsShadowOpen={cardsShadowOpen}
                setCardsShadowOpen={setCardsShadowOpen}
              />
            </Suspense>
          )}

          <footer className="studio-legal-footer inspector-footer">
            <a href="/NOTICE" target="_blank" rel="noopener noreferrer">
              Licenses &amp; Notices
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/dependencies.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Dependencies
            </a>
          </footer>
        </div>
      </aside>

      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog
            open={exportOpen}
            onOpenChange={setExportOpen}
            panel={exportPanelTab}
            onPanelChange={setExportPanelTab}
            sheet={sheet}
            theme={t}
            plans={enabled ? plans : null}
            selectedZone={selection.zone}
            projectJson={project(draft)}
            hasColorOverrides={modes.some((m) =>
              Object.keys(edits[m]).some(isColorToken)
            )}
            mode={mode}
            onWarn={warn}
          />
        </Suspense>
      )}

      {importOpen && (
        <Suspense fallback={null}>
          <ImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            onChooseFile={() => file.current?.click()}
          />
        </Suspense>
      )}
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Studio />)
