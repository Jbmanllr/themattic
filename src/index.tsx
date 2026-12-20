import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { RotateCcw, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import {
  DEFAULT_RECIPE_ID,
  auditGeneratedMode,
  auditTokensMode,
  backdropRules,
  countDraftEdits,
  isAxis,
  isColorToken,
  modes,
  otherMode as flipMode,
  resolveTheme,
  serializeThemeCss,
  validateTokenValue,
  type ControlSize,
  type Draft,
  type DraftRecipe,
  type Role,
  type Surface,
  type SurfacePlan,
  type Tokens,
} from "@themattic/theme"
import {
  defaultTheme,
  defaultThemeName,
  paletteNames as bootPaletteNames,
  themeNames as bootThemeNames,
  typefaces as bootTypefaces,
} from "virtual:themattic-bootstrap"
import type { Selection } from "./ColorDemo"
import {
  IMPORTED_THEME_LABEL,
  activeEditedKeys,
  browserCssCheck,
  draftThemeLabel,
  empty,
  hasActiveMaterial,
  normalizeTokenChanges,
} from "./editor"
import type { CssImportCommit } from "./inspector/ImportDialog"
import type {
  ComponentFamily,
  FoundationSection,
  InspectMatch,
  InspectorHelpers,
  InspectorTab,
} from "./inspector/types"
import { useElementInspect } from "./inspector/useElementInspect"
import { LegalFooter } from "./LegalFooter"
import { choices } from "./Picker"
import { formatPreviewUrl, type DemoPage } from "./routeCodec"
import { Segments } from "./Segments"
import { DemoNavigation } from "./shell/DemoNavigation"
import { PreviewStage } from "./shell/PreviewStage"
import { StudioHeader } from "./shell/StudioHeader"
import { StudioNotices } from "./shell/StudioNotices"
import {
  catalogProfiles,
  diffRecipe,
  mergeImportedEdits,
  partitionPresetNames,
  resolveStudioTheme,
  tokenTargetMode,
} from "./shell/themeResolution"
import { usePreviewBridge } from "./shell/usePreviewBridge"
import { useStudioCatalogs } from "./shell/useStudioCatalogs"
import { useStudioPersistence } from "./shell/useStudioPersistence"
import { useStudioRouting } from "./shell/useStudioRouting"
import {
  BREAKPOINT_DRAWER,
  useStudioShortcuts,
} from "./shell/useStudioShortcuts"
import { useStudioThemePref } from "./shell/useStudioThemePref"
import "./studio.css"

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

function inspectorTargetForPage(
  page: DemoPage,
  { openSurfaces = false, openMaterials = false } = {}
): {
  tab: InspectorTab
  section: FoundationSection
  family: ComponentFamily
  surfaceOverridesOpen: boolean
} {
  if (openMaterials) {
    return {
      tab: "foundations",
      section: "materials",
      family: "buttons",
      surfaceOverridesOpen: false,
    }
  }
  if (openSurfaces) {
    return {
      tab: "components",
      section: "colors",
      family: "cards",
      surfaceOverridesOpen: false,
    }
  }
  if (page === "Motifs") {
    return {
      tab: "components",
      section: "colors",
      family: "segmented",
      surfaceOverridesOpen: false,
    }
  }
  return {
    tab: "foundations",
    section: "colors",
    family: "buttons",
    surfaceOverridesOpen: page === "Colors",
  }
}

export function Studio() {
  const frame = useRef<HTMLIFrameElement>(null)
  const inspectorRef = useRef<HTMLElement>(null)
  const toggleInspectorRef = useRef<HTMLButtonElement>(null)
  const themeTriggerRef = useRef<HTMLButtonElement>(null)

  const {
    draft,
    setDraft,
    undo,
    redo,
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

  const { studioThemePref, resolvedStudioTheme, handleStudioThemePrefChange } =
    useStudioThemePref(mode)

  const [selection, choose] = useState<Selection>({
    zone: "page",
    key: "control",
  })
  const [compareDraft, setCompareDraft] = useState<Draft | null>(null)
  const original = compareDraft === draft
  const compare = useCallback(
    (next: boolean) => setCompareDraft(next ? draft : null),
    [draft]
  )

  const [searchOpen, setSearchOpen] = useState(false)
  const [term, search] = useState("")
  const [modifiedOnly, setModifiedOnly] = useState(false)
  const [expanded, enlarge] = useState(false)
  const [inspecting, setInspecting] = useState(false)
  const [buttonSize, setButtonSize] = useState<ControlSize>("default")
  const [inputKind, setInputKind] = useState<"Input" | "Select">("Input")
  const [selectSize, setSelectSize] = useState<"sm" | "default">("default")
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [error, warn] = useState("")
  const [statusMessage, announce] = useState("")
  // Visible only while the post-switch Draft is current; any edit or Undo ends it.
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
    onTargetChange: (target) => {
      setInspecting(false)
      if (target.kind === "themes") return
      if (target.page === "Motifs" || target.page === "Colors") {
        const next = inspectorTargetForPage(target.page)
        setInspectorTab(next.tab)
        if (target.page === "Motifs") {
          setComponentFamily(next.family)
        } else {
          setFoundationSection(next.section)
          setSurfaceOverridesOpen(true)
          if (innerWidth > BREAKPOINT_DRAWER) hide(false)
        }
        closeSearch()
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

  const initialInspector = inspectorTargetForPage(page, {
    openSurfaces,
    openMaterials,
  })
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(
    initialInspector.tab
  )
  const [foundationSection, setFoundationSection] = useState<
    FoundationSection | ""
  >(initialInspector.section)
  const [componentFamily, setComponentFamily] = useState<ComponentFamily>(
    initialInspector.family
  )
  const [cardsShadowOpen, setCardsShadowOpen] = useState(openSurfaces)
  const [surfaceOverridesOpen, setSurfaceOverridesOpen] = useState(
    initialInspector.surfaceOverridesOpen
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
  const recipeId = draft.palette || DEFAULT_RECIPE_ID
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

  const directColors = useMemo(
    () => Object.keys(edits[mode]).filter(isColorToken),
    [edits, mode]
  )
  const hasMaterial = useMemo(() => hasActiveMaterial(actual), [actual])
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

  const scaleVisible =
    !searchOpen &&
    inspectorTab === "foundations" &&
    foundationSection === "scale"

  const { host, pixels, loadTick, onFrameLoad } = usePreviewBridge({
    frame,
    inspectorRef,
    previewKey,
    previewSheet,
    actual,
    mode,
    enabled,
    page,
    scaleVisible,
    measureKey: [
      inspectorTab,
      foundationSection,
      componentFamily,
      buttonSize,
      inputKind,
      selectSize,
      searchOpen,
      term,
      modifiedOnly,
    ].join("\0"),
    sendToPreview,
  })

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

  const write = useCallback(
    (changes: Record<string, string>, options?: { silent?: boolean }) => {
      const normalized = normalizeTokenChanges(changes, actual)
      const next = empty()
      for (const [key, value] of Object.entries(normalized)) {
        const checked = value
          ? validateTokenValue(key, value, {
              fromField: true,
              browserCheck: browserCssCheck,
            })
          : ""
        if (checked === undefined) {
          if (!options?.silent) warn("Invalid CSS value for --" + key)
          return false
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
      return true
    },
    [actual, targetMode, base, setDraft]
  )

  const edit = useCallback(
    (k: string, v: string, options?: { silent?: boolean }) =>
      write({ [k]: v }, options),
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
      edit,
      write,
      reset,
    }),
    [actual, base, source, edits, mode, pixels, edit, write, reset]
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
  }

  function inspectColor(zone: Surface, key: Role) {
    choose({ zone, key })
    if (!enabled) return
    setInspectorTab("foundations")
    setFoundationSection("colors")
    setSurfaceOverridesOpen(true)
    closeSearch()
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

  const handleJumpTokenFromStage = useCallback(
    (token: string) => {
      setInspectorTab("foundations")
      setFoundationSection("colors")
      closeSearch()
      hide(false)
      enlarge(false)
      setPendingTokenJump((prev) => ({
        token,
        tick: (prev?.tick ?? 0) + 1,
      }))
    },
    [closeSearch]
  )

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
    nextPlan: SurfacePlan,
    focusRole: Role | undefined,
    summary: string
  ) {
    colorChange({ [mode]: nextPlan })
    if (focusRole) choose({ zone: selection.zone, key: focusRole })
    announce(summary)
  }

  const closeDrawer = useCallback((restoreFocus = false) => {
    hide(true)
    if (restoreFocus) {
      requestAnimationFrame(() => toggleInspectorRef.current?.focus())
    }
  }, [])

  useStudioShortcuts({
    frame,
    loadTick,
    hasModalOpen: exportOpen || importOpen,
    inspecting,
    searchOpen,
    hidden,
    browsing,
    expanded,
    undo,
    redo,
    onExitInspect: () => setInspecting(false),
    onCloseSearch: closeSearch,
    onCloseDrawer: () => closeDrawer(true),
    onExitFullscreen: () => enlarge(false),
    onOpenSearch: () => {
      if (browsing) returnToDemo()
      if (expanded) enlarge(false)
      if (hidden) hide(false)
      if (searchOpen) {
        const input = document.querySelector<HTMLInputElement>(
          '[data-studio-search="true"]'
        )
        input?.focus()
        input?.select()
      } else {
        setSearchOpen(true)
      }
    },
    onAnnounce: announce,
  })

  const handleInspectSelect = useCallback(
    (match: InspectMatch) => {
      setInspecting(false)
      closeSearch()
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
    },
    [closeSearch]
  )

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

      <StudioHeader
        homeHref={homeHref}
        onNavigateHome={() => navigate("Overview")}
        themeLabel={themeLabel}
        themeChoices={themeChoices}
        onThemeChange={changeTheme}
        themeTriggerRef={themeTriggerRef}
        primaryColor={actual.primary}
        editCount={count}
        browsing={browsing}
        onToggleBrowsing={(open) => {
          if (open) {
            ensureThemeCatalog()
            navigate("Themes")
          } else {
            returnToDemo()
          }
        }}
        mode={mode}
        onModeChange={(next) => {
          setDraft((prev) => ({ ...prev, mode: next }))
          announce(`Switched preview to ${next} mode.`)
        }}
        undo={undo}
        redo={redo}
        onUndo={() => {
          if (undo) {
            undo()
            announce("Undid change.")
          }
        }}
        onRedo={() => {
          if (redo) {
            redo()
            announce("Redid change.")
          }
        }}
        onReset={() => {
          setDraft((prev) => ({
            ...prev,
            edits: empty(),
            palette: "",
            recipes: undefined,
            links: undefined,
          }))
          announce("Reset edits to preset defaults.")
        }}
        studioThemePref={studioThemePref}
        onStudioThemePrefChange={handleStudioThemePrefChange}
        onOpenImport={() => setImportOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        inspectorHidden={hidden}
        onToggleInspector={(visible) => hide(!visible)}
        toggleInspectorRef={toggleInspectorRef}
      />

      <PreviewStage
        navigation={
          <DemoNavigation
            page={browsing ? "Themes" : page}
            navigate={navigate}
          />
        }
        expanded={expanded}
        enlarge={enlarge}
        inspecting={inspecting}
        onToggleInspect={setInspecting}
        notice={
          <StudioNotices
            statusNotice={statusNotice}
            onDismissStatus={() => setStatusNotice("")}
            showSwitchNotice={switchNoticeDraft === draft && Boolean(undo)}
            themeLabel={themeLabel}
            onRestoreEdits={() => {
              undo?.()
              announce("Restored your previous edits.")
            }}
            onDismissSwitchNotice={() => setSwitchNoticeDraft(null)}
            error={error}
            showRetryThemes={themesFailed && !browsing && error === themesError}
            onRetryThemes={() => ensureThemeCatalog()}
            onDismissError={() => warn("")}
            returnFocusRef={themeTriggerRef}
          />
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
          onLoad={onFrameLoad}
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
                    mode: flipMode(prev.mode),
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
            items={["Foundations", "Components"] as const}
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

          <LegalFooter className="inspector-footer" />
        </div>
      </aside>

      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog
            open={exportOpen}
            onOpenChange={setExportOpen}
            draft={draft}
            theme={t}
            activeTokens={actual}
            plans={enabled ? plans : null}
            selectedZone={selection.zone}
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
