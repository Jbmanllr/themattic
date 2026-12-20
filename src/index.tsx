import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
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
  resolveTheme,
  serializeProjectFile,
  serializeThemeCss,
  type ControlSize,
  type Draft,
  type DraftRecipe,
  type Plan,
  type Role,
  type Surface,
  type Tokens,
} from "@themattic/theme"
import {
  activeEditedKeys,
  empty,
  isGlassTint,
  tokenValue,
  isColorToken,
  isAxis,
} from "./editor"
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
import { formatPreviewUrl } from "./routeCodec"
import { FONT_TOKEN_KEYS } from "./fontCatalog"
import { detectDisplayFonts, loadDisplayFonts } from "./themeFonts"
import {
  IMPORTED_THEME_LABEL,
  MODES,
  catalogProfiles,
  diffRecipe,
  draftThemeLabel,
  mergeImportedEdits,
  partitionPresetNames,
  resolveStudioTheme,
  tokenTargetMode,
} from "./shell/themeResolution"
import { useStudioCatalogs } from "./shell/useStudioCatalogs"
import { useStudioPersistence } from "./shell/useStudioPersistence"
import { useStudioRouting } from "./shell/useStudioRouting"
import {
  BREAKPOINT_DRAWER,
  useStudioShortcuts,
} from "./shell/useStudioShortcuts"
import {
  defaultTheme,
  defaultThemeName,
  paletteNames as bootPaletteNames,
  themeNames as bootThemeNames,
  typefaces as bootTypefaces,
} from "virtual:themattic-bootstrap"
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

const { themeNameSet, featured, originals } =
  partitionPresetNames(bootThemeNames)
const paletteNames = [...bootPaletteNames]
const paletteNameSet = new Set<string>(paletteNames)
const defaultName = defaultThemeName
const typefaces = [...bootTypefaces]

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

export function Studio() {
  const frame = useRef<HTMLIFrameElement>(null)
  const inspectorRef = useRef<HTMLElement>(null)
  const measuredPixelsRef = useRef<Record<string, number>>({})
  const toggleInspectorRef = useRef<HTMLButtonElement>(null)
  // Where keyboard focus goes when a notice button removes itself.
  const themeTriggerRef = useRef<HTMLButtonElement>(null)

  const {
    draft,
    setDraft,
    undo,
    redo,
    studioThemePref,
    resolvedStudioTheme,
    handleStudioThemePrefChange,
    statusNotice,
    setStatusNotice,
    emptyDraft,
  } = useStudioPersistence({
    defaultName,
    knownThemes: themeNameSet,
    knownPalettes: paletteNameSet,
  })
  const { source: draftSource, edits, mode } = draft
  const imported = draftSource.kind === "imported"
  const presetName = draftSource.kind === "preset" ? draftSource.name : null
  const themeLabel = draftThemeLabel(draftSource)

  const [selection, choose] = useState<Selection>({
    zone: "page",
    key: "control",
  })
  const [original, compare] = useState(false)
  const [host, mount] = useState<HTMLElement | null>(null)
  const [pixels, setPixels] = useState<Record<string, number>>({})

  const [searchOpen, setSearchOpen] = useState(false)
  const [term, search] = useState("")
  const [modifiedOnly, setModifiedOnly] = useState(false)
  const [activeToken, indicate] = useState("")
  const [expanded, enlarge] = useState(false)
  const [inspecting, setInspecting] = useState(false)
  const [loadTick, setLoadTick] = useState(0)
  const [buttonSize, setButtonSize] = useState<ControlSize>("default")
  const [inputKind, setInputKind] = useState<"Input" | "Select">("Input")
  const [selectSize, setSelectSize] = useState<"sm" | "default">("default")
  const [exportPanelTab, setExportPanelTab] = useState<ExportTab>("CSS")
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [error, warn] = useState("")
  const [statusMessage, announce] = useState("")
  // The Draft a Preset switch produced in place of one with edits. Its notice
  // shows only while that very Draft is current, so any edit, Undo or further
  // switch ends it without a timer.
  const [switchNoticeDraft, setSwitchNoticeDraft] = useState<Draft | null>(null)
  const [pendingTokenJump, setPendingTokenJump] = useState<{
    token: string
    tick: number
  } | null>(null)

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    search("")
    setModifiedOnly(false)
  }, [])

  const {
    route,
    previewKey,
    page,
    browsing,
    openSurfaces,
    openMaterials,
    homeHref,
    navigate,
    returnToDemo,
    sendToPreview,
  } = useStudioRouting({
    frame,
    onTargetChange: ({ target, routeChanged }) => {
      setInspecting(false)
      if (target.kind === "themes") return
      if (routeChanged) mount(null)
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
        if (innerWidth > BREAKPOINT_DRAWER) hide(false)
      }
    },
    onSelectButtonSize: (size) => {
      setButtonSize(size)
      setInspectorTab("components")
      setComponentFamily("buttons")
      hide(false)
      enlarge(false)
      closeSearch()
    },
  })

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
  const [hidden, hide] = useState(
    () => innerWidth <= BREAKPOINT_DRAWER && !openSurfaces && !openMaterials
  )

  const clearCatalogError = useCallback((message: string) => {
    warn((prev) => (prev === message ? "" : prev))
  }, [])

  const {
    themes: themeCatalog,
    themesLoaded,
    themesFailed,
    themesError,
    palettes: paletteCatalog,
    ensureThemeCatalog,
    ensurePaletteCatalog,
  } = useStudioCatalogs({
    defaultThemeName,
    defaultTheme,
    activePresetName: presetName,
    activePaletteName: draft.palette,
    needFullThemes: browsing,
    onError: warn,
    onClearError: clearCatalogError,
  })

  const themeLoaded =
    presetName === null || Object.hasOwn(themeCatalog, presetName)
  const source =
    draftSource.kind === "imported"
      ? draftSource.theme
      : themeCatalog[draftSource.name] || defaultTheme
  const colors = draft.palette ? paletteCatalog[draft.palette] : undefined
  const recipeId = draft.palette || "default"
  const recipe = draft.recipes?.[recipeId]
  const profile =
    draft.palette || presetName === null
      ? undefined
      : catalogProfiles[themeLoaded ? presetName : defaultName]

  const {
    base,
    seeds,
    plans,
    contextual,
    enabled,
    theme: t,
    actual,
    otherMode,
  } = useMemo(
    () =>
      resolveStudioTheme({
        source,
        imported,
        edits,
        paletteColors: colors,
        profile,
        recipe,
        mode,
      }),
    [source, imported, edits, colors, profile, recipe, mode]
  )

  const neededDisplayFonts = useMemo(
    () => detectDisplayFonts(FONT_TOKEN_KEYS.map((key) => actual[key])),
    [actual]
  )

  const sendPreviewFonts = useCallback(() => {
    if (!neededDisplayFonts.length) return
    sendToPreview({ kind: "load-fonts", fonts: neededDisplayFonts })
  }, [neededDisplayFonts, sendToPreview])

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
    () => activeEditedKeys(edits, mode, source.dark),
    [edits, mode, source.dark]
  )

  const otherModeModifiedCount = useMemo(() => {
    const other = activeEditedKeys(edits, otherMode, source.dark)
    let extra = 0
    for (const k of other) if (!modifiedKeys.has(k)) extra++
    return extra
  }, [edits, otherMode, source.dark, modifiedKeys])

  const activeRecipeEdited = Boolean(
    recipe && (recipe.enabled !== contextual || recipe.light || recipe.dark)
  )

  const count = countDraftEdits(draft)

  const targetMode = useCallback(
    (k: string) => tokenTargetMode(k, mode, source.dark, edits.dark),
    [mode, source.dark, edits.dark]
  )

  const handleUndo = useMemo(
    () =>
      undo
        ? () => {
            compare(false)
            undo()
          }
        : undefined,
    [undo]
  )
  const handleRedo = useMemo(
    () =>
      redo
        ? () => {
            compare(false)
            redo()
          }
        : undefined,
    [redo]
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
      compare(false)
      setDraft((prev) => {
        const nextEdits = {
          light: { ...prev.edits.light },
          dark: { ...prev.edits.dark },
        }
        for (const m of MODES)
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
    setDraft((prev) => ({
      ...prev,
      recipes: diffRecipe({
        prevRecipes: prev.recipes,
        palette: prev.palette,
        changes,
        contextual,
        seeds,
      }),
    }))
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
    measuredPixelsRef.current = lengths
    setPixels((prev) => (shallowEqualRecord(prev, lengths) ? prev : lengths))
  }

  const measureCurrentPreviewLengths = useEffectEvent(() => {
    measurePreviewLengths()
  })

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

  useLayoutEffect(() => {
    const aside = inspectorRef.current
    if (!aside || typeof MutationObserver === "undefined") return
    const hasUnmeasuredLength = (node: Node): boolean => {
      if (!(node instanceof Element)) return false
      if (node.hasAttribute("data-length")) {
        const expr = node.getAttribute("data-length") ?? ""
        if (expr && !Object.hasOwn(measuredPixelsRef.current, expr)) {
          return true
        }
      }
      for (const el of node.querySelectorAll("[data-length]")) {
        const expr = el.getAttribute("data-length") ?? ""
        if (expr && !Object.hasOwn(measuredPixelsRef.current, expr)) {
          return true
        }
      }
      return false
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (hasUnmeasuredLength(node)) {
            measureCurrentPreviewLengths()
            return
          }
        }
      }
    })
    observer.observe(aside, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  const closeDrawer = useCallback((restoreFocus = false) => {
    hide(true)
    if (restoreFocus) {
      requestAnimationFrame(() => toggleInspectorRef.current?.focus())
    }
  }, [])

  useStudioShortcuts({
    frame,
    host,
    loadTick,
    hasModalOpen: exportOpen || importOpen,
    inspecting,
    searchOpen,
    hidden,
    browsing,
    expanded,
    undo: handleUndo,
    redo: handleRedo,
    onExitInspect: () => setInspecting(false),
    onCloseSearch: closeSearch,
    onCloseDrawer: () => closeDrawer(true),
    onExitFullscreen: () => enlarge(false),
    onOpenSearch: () => {
      if (browsing) returnToDemo()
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
    },
    onAnnounce: announce,
  })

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

  function changeTheme(next: string) {
    if (browsing) returnToDemo()
    if (!themeNameSet.has(next)) return
    if (next === presetName) {
      if (!Object.hasOwn(themeCatalog, next)) ensureThemeCatalog()
      return
    }
    if (!Object.hasOwn(themeCatalog, next)) ensureThemeCatalog()
    compare(false)
    const applied: Draft = {
      ...emptyDraft(),
      mode,
      source: { kind: "preset", name: next },
    }
    setDraft(applied, { newStep: true })
    // With edits to lose, the visible notice's live region carries the
    // sentence: saying it here too would read it twice. Emptying this one
    // makes the next announcement a change, even one that repeats the last.
    const replacesEdits = count > 0 || imported
    setSwitchNoticeDraft(replacesEdits ? applied : null)
    announce(replacesEdits ? "" : `Applied ${next}.`)
  }

  // "Imported" joins the list in the render that selects it, so the picker's
  // value is always one of its items, and leaves one render after the
  // selection moves off it. Base UI's Select otherwise sees its selected item
  // unmount in the commit that changes the value and reports its mount-time
  // value as a new choice.
  const deferredImported = useDeferredValue(imported)
  const listImported = imported || deferredImported
  const themeChoices = useMemo(
    () =>
      choices([
        ...(listImported ? [IMPORTED_THEME_LABEL] : []),
        ...originals,
        ...featured,
      ]),
    [listImported]
  )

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
            if (browsing) returnToDemo()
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
            value={themeLabel}
            onChange={changeTheme}
            triggerRef={themeTriggerRef}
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
            onPressedChange={(open) => {
              if (open) {
                ensureThemeCatalog()
                navigate("Themes")
              } else {
                returnToDemo()
              }
            }}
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
            {MODES.map((m) => (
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
                if (handleUndo) {
                  handleUndo()
                  announce("Undid change.")
                }
              }}
              disabled={!handleUndo}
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
                if (handleRedo) {
                  handleRedo()
                  announce("Redid change.")
                }
              }}
              disabled={!handleRedo}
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
                compare(false)
                setDraft((prev) => ({
                  ...prev,
                  edits: empty(),
                  palette: "",
                  recipes: undefined,
                  links: undefined,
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
                    onClick={() => {
                      setStatusNotice("")
                      themeTriggerRef.current?.focus()
                    }}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              )}
              {switchNoticeDraft === draft && handleUndo && (
                <div className="studio-notice studio-notice-status">
                  <span className="studio-notice-text">
                    {`Applied ${themeLabel}. Undo restores your previous edits.`}
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    type="button"
                    className="studio-notice-action"
                    onClick={() => {
                      handleUndo()
                      announce("Restored your previous edits.")
                      themeTriggerRef.current?.focus()
                    }}
                  >
                    Restore edits
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    type="button"
                    className="studio-notice-dismiss"
                    aria-label="Dismiss Preset switch notice"
                    onClick={() => {
                      setSwitchNoticeDraft(null)
                      themeTriggerRef.current?.focus()
                    }}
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
                  {themesFailed && !browsing && error === themesError && (
                    <Button
                      variant="outline"
                      size="xs"
                      type="button"
                      className="studio-notice-action"
                      onClick={() => {
                        ensureThemeCatalog()
                        themeTriggerRef.current?.focus()
                      }}
                    >
                      Retry
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    type="button"
                    className="studio-notice-dismiss"
                    aria-label="Dismiss error notice"
                    onClick={() => {
                      warn("")
                      themeTriggerRef.current?.focus()
                    }}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          </>
        }
        collection={
          browsing &&
          (themesLoaded ? (
            <Suspense
              fallback={
                <div className="collection-loading">Loading themes…</div>
              }
            >
              <Collection
                mode={mode}
                current={themeLabel}
                onPick={changeTheme}
                themes={themeCatalog}
                featured={featured}
                originals={originals}
                page={page}
              />
            </Suspense>
          ) : themesFailed ? (
            <div className="collection-loading">
              <div className="flex flex-col items-center gap-2">
                <span>Failed to load theme catalog.</span>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => ensureThemeCatalog()}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : (
            <div className="collection-loading">Loading themes…</div>
          ))
        }
      >
        <iframe
          key={previewKey}
          title="Live preview"
          ref={frame}
          onLoad={(event) => {
            syncPreviewStyle()
            measurePreviewLengths()
            sendPreviewFonts()
            setLoadTick((n) => n + 1)
            if (page === "Colors") {
              const doc = event.currentTarget.contentDocument
              const win = event.currentTarget.contentWindow
              const root = doc?.getElementById("root") ?? null
              if (root?.dataset.colorsReady === "true") {
                mount(root)
              } else if (root && win) {
                win.addEventListener(
                  "themattic:colors-ready",
                  () => {
                    if (frame.current?.contentDocument === doc) {
                      mount(root)
                    }
                  },
                  { once: true }
                )
              } else {
                mount(null)
              }
            }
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

      <aside
        id="studio-inspector"
        ref={inspectorRef}
        tabIndex={-1}
        aria-label="Theme inspector"
      >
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
            onClick={() => closeDrawer(window.innerWidth <= BREAKPOINT_DRAWER)}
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
                themeName={themeLabel}
                colorSystem={{
                  palette: draft.palette || "",
                  paletteNames,
                  onPaletteChange: (palette) => {
                    if (palette) ensurePaletteCatalog()
                    compare(false)
                    setDraft((prev) => ({ ...prev, palette }))
                  },
                  enabled,
                  hasMaterial,
                  tokensAudit,
                  generatedAudit,
                  onApplyContrastTokens: handleApplyContrastTokens,
                  onApplyContrastPlan: handleApplyContrastPlan,
                  onJumpSurfaceRole: inspectColor,
                  pendingTokenJump,
                  onTokenJumpHandled: handleTokenJumpHandled,
                  plan: plans[mode],
                  initialPlan: seeds[mode],
                  otherPlan: plans[otherMode],
                  onColorChange: (plan) => colorChange({ [mode]: plan }),
                  onUpdateOther: (plan) => colorChange({ [otherMode]: plan }),
                  onToggleContextual: (nextEnabled) =>
                    colorChange({ enabled: nextEnabled }),
                  selection,
                  onSelectColor: (zone, key) => choose({ zone, key }),
                  page,
                  onCompareSurfaces: () => navigate("Colors"),
                  surfaceOverridesOpen,
                  onSurfaceOverridesOpenChange: setSurfaceOverridesOpen,
                }}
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
                themeName={themeLabel}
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
            hasColorOverrides={MODES.some((m) =>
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
                incoming.source.kind === "preset" &&
                !Object.hasOwn(themeCatalog, incoming.source.name)
              ) {
                ensureThemeCatalog(
                  "Failed to load theme catalog. Try re-importing or switching themes."
                )
              }
              if (
                incoming.palette &&
                !Object.hasOwn(paletteCatalog, incoming.palette)
              ) {
                ensurePaletteCatalog()
              }
              setDraft(incoming, { newStep: true })
              compare(false)
              warn("")
              announce(`Imported project ${filename}.`)
              if (browsing) returnToDemo()
            }}
            onImportCss={(payload: CssImportCommit) => {
              if (payload.merge) {
                setDraft(
                  (prev) => ({
                    ...prev,
                    edits: mergeImportedEdits({
                      prevEdits: prev.edits,
                      incoming: payload.theme,
                      sourceDark: source.dark,
                    }),
                  }),
                  { newStep: true }
                )
                announce(
                  `Merged ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              } else {
                setDraft(
                  (prev) => ({
                    source: { kind: "imported", theme: payload.importedBase },
                    palette: "",
                    mode:
                      payload.lightCount > 0 && payload.darkCount === 0
                        ? "light"
                        : payload.darkCount > 0 && payload.lightCount === 0
                          ? "dark"
                          : prev.mode,
                    edits: empty(),
                  }),
                  { newStep: true }
                )
                announce(
                  `Imported ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              }
              compare(false)
              warn("")
              if (browsing) returnToDemo()
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

const rootEl = document.getElementById("root")
if (rootEl) {
  createRoot(rootEl).render(<Studio />)
}
