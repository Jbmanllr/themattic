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
  auditGeneratedMode,
  auditTokensMode,
  backdropRules,
  countDraftEdits,
  parseStoredDraft,
  profilesSchema,
  resolveTheme,
  seedPlans,
  serializeProjectFile,
  serializeStoredDraft,
  serializeThemeCss,
  shouldStripZoneDefault,
  truncateRecoveryPayload,
  type ControlSize,
  type Draft,
  type DraftRecipe,
  type Plan,
  type Role,
  type Surface,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { useTimeline } from "./useTimeline"
import {
  activeEditedKeys,
  empty,
  isGlassTint,
  tokenValue,
  isColorToken,
  needsMode,
  isAxis,
} from "./editor"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_THEME_STORAGE_KEY,
  studioThemePrefSchema,
  type StudioThemePref,
} from "./storage"
import type { ExportTab } from "./inspector/ExportDialog"
import type { CssImportCommit } from "./inspector/ImportDialog"
import { useElementInspect } from "./inspector/useElementInspect"
import type {
  ComponentFamily,
  FoundationSection,
  InspectMatch,
  InspectorHelpers,
  InspectorTab,
} from "./inspector/types"
import {
  formatPreviewUrl,
  formatStudioUrl,
  parseStudioLocation,
  parseStudioTarget,
  studioDocumentTitle,
  type DemoPage,
  type StudioTarget,
} from "./routeCodec"
import { FONT_TOKEN_KEYS } from "./fontCatalog"
import { detectDisplayFonts, loadDisplayFonts } from "./themeFonts"
import { parsePreviewToStudioMessage, postToPreview } from "./previewProtocol"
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

function shallowEqualRecord(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.hasOwn(b, key) || !Object.is(a[key], b[key])) return false
  }
  return true
}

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

const emptyDraft = (): Draft => ({
  name: defaultName,
  palette: "",
  mode: "dark",
  edits: empty(),
  custom: null,
})

type BootDraftResult = {
  draft: Draft
  statusNotice: string
  pauseAutosave: boolean
  pendingRecoveryRaw: string | null
  storageUnavailable: boolean
}

function writeRecoveryOnce(raw: string): boolean {
  try {
    localStorage.setItem(
      STUDIO_DRAFT_RECOVERY_KEY,
      truncateRecoveryPayload(raw)
    )
    return true
  } catch {
    return false
  }
}

function load(): BootDraftResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(STUDIO_DRAFT_STORAGE_KEY)
  } catch {
    return {
      draft: emptyDraft(),
      statusNotice:
        "Browser storage is unavailable. Edits remain active in memory — export a themattic.json Project to save your work.",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: true,
    }
  }
  if (!raw) {
    return {
      draft: emptyDraft(),
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }
  const parsed = parseStoredDraft(raw, {
    knownThemes: themeNameSet,
    knownPalettes: paletteNameSet,
    validateToken: (k, v) => tokenValue(k, v),
  })
  if (parsed.kind === "ok") {
    return {
      draft: parsed.draft,
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }
  if (parsed.kind === "sanitized") {
    const parts: string[] = []
    if (parsed.prunedTokens.length > 0) {
      parts.push(
        `Removed ${parsed.prunedTokens.length} invalid CSS ${parsed.prunedTokens.length === 1 ? "declaration" : "declarations"} from the saved draft.`
      )
    }
    if (parsed.resetUnknownPalette) {
      parts.push("Unknown palette was reset to theme defaults.")
    }
    return {
      draft: parsed.draft,
      statusNotice: parts.join(" "),
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }
  const backedUp = writeRecoveryOnce(raw)
  return {
    draft: emptyDraft(),
    statusNotice: `Could not load the saved draft. Previewing ${defaultName} — the unreadable payload was saved to recovery storage.`,
    pauseAutosave: true,
    pendingRecoveryRaw: backedUp ? null : raw,
    storageUnavailable: false,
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

  const handleStudioThemePrefChange = useCallback((next: StudioThemePref) => {
    setStudioThemePref(next)
    try {
      localStorage.setItem(STUDIO_THEME_STORAGE_KEY, next)
    } catch {
      /* Storage is optional. */
    }
  }, [])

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
  const parsedRoute = parseStudioTarget(route)
  const page: DemoPage =
    parsedRoute?.kind === "demo" ? parsedRoute.page : "Overview"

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
  const [buttonSize, setButtonSize] = useState<ControlSize>("default")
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
  const [error, warn] = useState("")
  const [statusNotice, setStatusNotice] = useState(initial.statusNotice)
  const [statusMessage, announce] = useState("")
  const [pendingTokenJump, setPendingTokenJump] = useState<{
    token: string
    tick: number
  } | null>(null)

  const frame = useRef<HTMLIFrameElement>(null)
  const toggleInspectorRef = useRef<HTMLButtonElement>(null)
  const storageWarnedRef = useRef(initial.storageUnavailable)
  const pendingRecoveryRef = useRef<string | null>(initial.pendingRecoveryRaw)
  const hasMutatedRef = useRef(!initial.pauseAutosave)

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
      void loadThemeCatalog()
        .then((all) => {
          if (active) setThemeCatalog(all)
        })
        .catch(() => {
          if (active)
            warn("Failed to load theme catalog. Try selecting the theme again.")
        })
      return () => {
        active = false
      }
    }
  }, [custom, name, themeCatalog])

  useEffect(() => {
    if (draft.palette && !Object.hasOwn(paletteCatalog, draft.palette)) {
      let active = true
      void loadPaletteCatalog()
        .then((all) => {
          if (active) setPaletteCatalog(all)
        })
        .catch(() => {
          if (active)
            warn(
              "Failed to load palette catalog. Try selecting the palette again."
            )
        })
      return () => {
        active = false
      }
    }
  }, [draft.palette, paletteCatalog])

  const themeLoaded = Boolean(custom || Object.hasOwn(themeCatalog, name))
  const source = custom || themeCatalog[name] || defaultTheme
  const colors = draft.palette ? paletteCatalog[draft.palette] : undefined
  const recipeId = draft.palette || "default"
  const recipe = draft.recipes?.[recipeId]
  const otherMode = mode === "light" ? "dark" : "light"
  const activeProfileName = themeLoaded ? name : defaultName
  const profile =
    draft.palette || custom ? undefined : profiles[activeProfileName]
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
    () => detectDisplayFonts(FONT_TOKEN_KEYS.map((key) => actual[key])),
    [actual]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    postToPreview(frame.current, {
      kind: "load-fonts",
      fonts: neededDisplayFonts,
    })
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

  const hasMaterial = useMemo(
    () =>
      Object.entries(actual).some(
        ([k, v]) =>
          (k.endsWith("-image") && v !== "none") ||
          (isGlassTint(k) && parseFloat(v) < 100)
      ),
    [actual]
  )

  const tokensAudit = useMemo(
    () => (enabled ? null : auditTokensMode(actual, mode)),
    [enabled, actual, mode]
  )

  const generatedAudit = useMemo(
    () =>
      enabled
        ? auditGeneratedMode(plans[mode], mode, edits[mode], actual)
        : null,
    [enabled, plans, mode, edits, actual]
  )

  const sheet = useMemo(() => serializeThemeCss(t), [t])
  const previewSheet = useMemo(() => {
    if (page === "Colors" && (original || !enabled)) {
      return serializeThemeCss(
        resolveTheme(base, empty(), original ? seeds : plans)
      )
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

  const count = countDraftEdits(draft)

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

  function colorChange(changes: Partial<DraftRecipe>) {
    setDraft((prev) => {
      const prevRecipeId = prev.palette || "default"
      const prevRecipe = prev.recipes?.[prevRecipeId]
      const prevEnabled = prevRecipe?.enabled ?? contextual
      const nextRecipes = { ...prev.recipes }
      const next = { enabled: prevEnabled, ...prevRecipe, ...changes }
      for (const m of modes) {
        const changed = next[m]
        if (!changed) continue
        const { curve: _curve, ...values } = changed
        const { curve: _baseline, ...initialPlan } = seeds[m]
        if (JSON.stringify(values) === JSON.stringify(initialPlan))
          delete next[m]
        else next[m] = values
      }
      if (next.enabled === contextual && !next.dark && !next.light)
        delete nextRecipes[prevRecipeId]
      else nextRecipes[prevRecipeId] = next
      return {
        ...prev,
        recipes: Object.keys(nextRecipes).length ? nextRecipes : undefined,
      }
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
      const inspectEl = document.querySelector(".color-panel .cp-inspect")
      inspectEl?.scrollIntoView({ block: "start" })
      const focusable = inspectEl?.querySelector<HTMLElement>(
        'input:not([disabled]), button[data-slot="select-trigger"]:not([disabled])'
      )
      focusable?.focus()
      if (innerWidth <= 600)
        host
          ?.querySelector('[data-tm-surface="' + zone + '"]')
          ?.scrollIntoView({ block: "center" })
    })
  }

  const handleJumpTokenFromStage = useCallback((token: string) => {
    setInspectorTab("foundations")
    setFoundationSection("colors")
    setSearchOpen(false)
    search("")
    hide(false)
    enlarge(false)
    setPendingTokenJump((prev) => ({
      token,
      tick: (prev?.tick ?? 0) + 1,
    }))
  }, [])

  const handleTokenJumpHandled = useCallback(() => {
    setPendingTokenJump(null)
  }, [])

  const handleApplyContrastTokens = useCallback(
    (tokenEdits: Tokens, summary: string) => {
      write(tokenEdits)
      announce(summary)
    },
    [write]
  )

  function handleApplyContrastPlan(
    nextPlan: Plan,
    focusRole: Role | undefined,
    summary: string
  ) {
    colorChange({ [mode]: nextPlan })
    if (focusRole) choose({ zone: selection.zone, key: focusRole })
    announce(summary)
  }

  const scaleVisible =
    !searchOpen &&
    inspectorTab === "foundations" &&
    foundationSection === "scale"

  function syncPreviewStyle() {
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
  }

  function measurePreviewLengths() {
    const doc = frame.current?.contentDocument
    if (!doc?.head) return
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
    setPixels((prev) => (shallowEqualRecord(prev, lengths) ? prev : lengths))
  }

  useLayoutEffect(syncPreviewStyle, [previewSheet, mode, enabled, loadTick])

  useLayoutEffect(measurePreviewLengths, [
    previewSheet,
    mode,
    enabled,
    loadTick,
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
    if (draft !== initial.draft) {
      hasMutatedRef.current = true
    }
    if (!hasMutatedRef.current) return
    if (pendingRecoveryRef.current !== null) {
      writeRecoveryOnce(pendingRecoveryRef.current)
      pendingRecoveryRef.current = null
    }
    try {
      localStorage.setItem(
        STUDIO_DRAFT_STORAGE_KEY,
        serializeStoredDraft(draft)
      )
    } catch {
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true
        setStatusNotice(
          "Browser storage is full or unavailable. Your edits remain active in memory — export a themattic.json Project to save your work."
        )
      }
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
    syncedRouteRef.current = nextRoute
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
      const message = parsePreviewToStudioMessage(e.data)
      if (!message) return
      switch (message.kind) {
        case "navigate":
          followEmbeddedRoute(message.route)
          return
        case "sync-url":
          syncEmbeddedUrl(message.route)
          return
        case "select-button-size":
          setButtonSize(message.size)
          setInspectorTab("components")
          setComponentFamily("buttons")
          hide(false)
          closeSearch()
          return
        default: {
          const _exhaustive: never = message
          void _exhaustive
        }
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
      void loadThemeCatalog()
        .then((all) => setThemeCatalog(all))
        .catch(() =>
          warn("Failed to load theme catalog. Try selecting the theme again.")
        )
    }
    compare(false)
    historyByTheme.current.set(name, draft)
    if (name === "Imported") setHasImportedHistory(true)
    const cached = historyByTheme.current.get(next)
    setDraft((prev) => ({
      ...(cached || emptyDraft()),
      mode: prev.mode,
      name: next,
    }))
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
                setDraft((prev) => ({ ...prev, mode: next }))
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
                setDraft((prev) => ({
                  ...prev,
                  edits: empty(),
                  palette: "",
                  recipes: undefined,
                }))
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
            onChange={handleStudioThemePrefChange}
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
          <>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="studio-live-region"
            >
              {statusNotice && (
                <div className="studio-notice studio-notice-status">
                  <span className="studio-notice-text">{statusNotice}</span>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    type="button"
                    className="studio-notice-dismiss"
                    aria-label="Dismiss status notice"
                    onClick={() => setStatusNotice("")}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
            <div
              role="alert"
              aria-live="assertive"
              aria-atomic="true"
              className="studio-live-region"
            >
              {error && (
                <div className="studio-notice studio-notice-alert">
                  <span className="studio-notice-text">{error}</span>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    type="button"
                    className="studio-notice-dismiss"
                    aria-label="Dismiss error notice"
                    onClick={() => warn("")}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          </>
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
            syncPreviewStyle()
            measurePreviewLengths()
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
                onSelectSurface={(z) => choose({ zone: z, key: selection.key })}
                original={original}
                compare={compare}
                enabled={enabled}
                enable={() => colorChange({ enabled: true })}
                other={plans[otherMode]}
                otherSeed={seeds[otherMode]}
                switchMode={() =>
                  setDraft((prev) => ({
                    ...prev,
                    mode: prev.mode === "light" ? "dark" : "light",
                  }))
                }
                current={actual}
                edits={edits[mode]}
                material={hasMaterial}
                tokensAudit={tokensAudit}
                generatedAudit={generatedAudit}
                onJumpToken={handleJumpTokenFromStage}
                onApplyTokenEdits={handleApplyContrastTokens}
                onApplyContrastPlan={handleApplyContrastPlan}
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
                    void loadPaletteCatalog()
                      .then((all) => setPaletteCatalog(all))
                      .catch(() =>
                        warn(
                          "Failed to load palette catalog. Try selecting the palette again."
                        )
                      )
                  }
                  setDraft((prev) => ({ ...prev, palette }))
                }}
                enabled={enabled}
                hasMaterial={hasMaterial}
                tokensAudit={tokensAudit}
                generatedAudit={generatedAudit}
                onApplyContrastTokens={handleApplyContrastTokens}
                onApplyContrastPlan={handleApplyContrastPlan}
                onJumpSurfaceRole={inspectColor}
                pendingTokenJump={pendingTokenJump}
                onTokenJumpHandled={handleTokenJumpHandled}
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
            theme={t}
            activeTokens={actual}
            plans={enabled ? plans : null}
            selectedZone={selection.zone}
            projectJson={serializeProjectFile(draft)}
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
            knownThemes={themeNameSet}
            knownPalettes={paletteNameSet}
            generatedMode={enabled}
            onImportProject={(incoming, filename) => {
              if (
                !incoming.custom &&
                !Object.hasOwn(themeCatalog, incoming.name)
              ) {
                void loadThemeCatalog()
                  .then((all) => setThemeCatalog(all))
                  .catch(() =>
                    warn(
                      "Failed to load theme catalog. Try re-importing or switching themes."
                    )
                  )
              }
              if (
                incoming.palette &&
                !Object.hasOwn(paletteCatalog, incoming.palette)
              ) {
                void loadPaletteCatalog()
                  .then((all) => setPaletteCatalog(all))
                  .catch(() =>
                    warn(
                      "Failed to load palette catalog. Try selecting the palette again."
                    )
                  )
              }
              historyByTheme.current.set(name, draft)
              if (name === "Imported") setHasImportedHistory(true)
              setDraft(incoming)
              compare(false)
              warn("")
              announce(`Imported project ${filename}.`)
              if (browsing) navigate(syncedRouteRef.current)
            }}
            onImportCss={(payload: CssImportCommit) => {
              historyByTheme.current.set(name, draft)
              if (name === "Imported") setHasImportedHistory(true)
              if (payload.merge) {
                setDraft((prev) => ({
                  ...prev,
                  edits: {
                    light: { ...prev.edits.light, ...payload.theme.light },
                    dark: { ...prev.edits.dark, ...payload.theme.dark },
                  },
                }))
                announce(
                  `Merged ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              } else {
                setDraft((prev) => ({
                  name: "Imported",
                  mode:
                    payload.lightCount > 0 && payload.darkCount === 0
                      ? "light"
                      : payload.darkCount > 0 && payload.lightCount === 0
                        ? "dark"
                        : prev.mode,
                  edits: empty(),
                  palette: "",
                  custom: payload.importedBase,
                }))
                announce(
                  `Imported ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              }
              compare(false)
              warn("")
              if (browsing) navigate(syncedRouteRef.current)
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Studio />)
