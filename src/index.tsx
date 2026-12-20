import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { RotateCcw, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import {
  DEFAULT_SURFACE_PLAN_KEY,
  activeEditedKeys,
  auditGeneratedMode,
  auditTokensMode,
  backdropRules,
  countDraftEdits,
  isColorToken,
  isTokenResettable,
  modes,
  resolveDraft,
  resolveTheme,
  serializeThemeCss,
  themeCatalogSchema,
  type ControlSize,
  type Mode,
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
  browserCssCheck,
  draftThemeLabel,
  empty,
  hasActiveMaterial,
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
import {
  createBrowserDraftStorage,
  createBrowserGestureAdapter,
} from "./shell/browserGestureAdapter"
import { DemoNavigation } from "./shell/DemoNavigation"
import { createDraftSession } from "./shell/draftSession"
import { PreviewStage } from "./shell/PreviewStage"
import { StudioHeader } from "./shell/StudioHeader"
import { StudioNotices } from "./shell/StudioNotices"
import { catalogProfiles, partitionPresetNames } from "./shell/themeResolution"
import { usePreviewBridge } from "./shell/usePreviewBridge"
import { createStudioCatalogs } from "./shell/studioCatalogs"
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

  const [{ session, gesture }] = useState(() => {
    const gesture = createBrowserGestureAdapter()
    const session = createDraftSession({
      defaultName,
      knownThemes: themeNameSet,
      knownPalettes: paletteNameSet,
      storage: createBrowserDraftStorage(),
      getCoalesceKey: gesture.getCoalesceKey,
      browserCheck: browserCssCheck,
    })
    return { session, gesture }
  })
  useEffect(() => gesture.attach(), [gesture])

  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const { draft, statusNotice, switchNotice, compareOriginal } = snapshot
  const undo = snapshot.canUndo ? session.undo : undefined
  const redo = snapshot.canRedo ? session.redo : undefined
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

  const [catalogs] = useState(() =>
    createStudioCatalogs({
      defaultThemeName,
      defaultTheme,
      loadThemes: () =>
        import("./generated/themes.json").then((mod) =>
          themeCatalogSchema.parse(mod.default)
        ),
      loadPalettes: () =>
        import("virtual:themattic-palettes").then((mod) => mod.default),
    })
  )
  const catalog = useSyncExternalStore(catalogs.subscribe, catalogs.getSnapshot)

  useLayoutEffect(() => {
    catalogs.setDemand({
      activePresetName: presetName,
      activePaletteName: draft.palette,
      needFullThemes: browsing,
    })
  }, [catalogs, presetName, draft.palette, browsing])

  const exportCatalogReadiness = useMemo(
    () => ({
      presetsStatus: catalog.presetsStatus,
      palettesStatus: catalog.palettesStatus,
      activePresetReady: catalog.activePresetReady,
      activePaletteReady: catalog.activePaletteReady,
      isResolvedReady: catalog.isResolvedReady,
      onRetryPresets: catalogs.retryPresets,
      onRetryPalettes: catalogs.retryPalettes,
      onRetryAll: catalogs.retryAll,
    }),
    [
      catalog.presetsStatus,
      catalog.palettesStatus,
      catalog.activePresetReady,
      catalog.activePaletteReady,
      catalog.isResolvedReady,
      catalogs,
    ]
  )

  const themeLoaded =
    presetName === null || Object.hasOwn(catalog.themes, presetName)
  const source =
    draftSource.kind === "imported"
      ? draftSource.theme
      : catalog.themes[draftSource.name] || defaultTheme
  const colors = draft.palette ? catalog.palettes[draft.palette] : undefined
  const surfacePlanKey = draft.palette || DEFAULT_SURFACE_PLAN_KEY
  const surfacePlan = draft.surfacePlans?.[surfacePlanKey]
  const profile =
    draft.palette || presetName === null
      ? undefined
      : catalogProfiles[themeLoaded ? presetName : defaultName]

  const resolved = useMemo(
    () =>
      resolveDraft({
        draft,
        source,
        paletteColors: colors,
        profile,
      }),
    [draft, source, colors, profile]
  )
  const {
    base,
    seeds,
    plans,
    contextual,
    enabled,
    theme: t,
    actual,
    otherMode,
  } = resolved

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
    if (page === "Colors" && (compareOriginal || !enabled)) {
      return serializeThemeCss(
        resolveTheme(base, empty(), compareOriginal ? seeds : plans)
      )
    }
    if (page === "Primitives" && enabled) {
      return sheet + "\n" + backdropRules(plans[mode], mode, actual)
    }
    return sheet
  }, [page, compareOriginal, enabled, base, seeds, plans, sheet, mode, actual])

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
  const activeSurfacePlanEdited = Boolean(
    surfacePlan &&
    (surfacePlan.enabled !== contextual ||
      surfacePlan.light ||
      surfacePlan.dark)
  )
  const count = countDraftEdits(draft)

  const write = useCallback(
    (changes: Record<string, string>, options?: { silent?: boolean }) => {
      const result = session.editTokens(changes, { source, base, actual })
      if (!result.ok) {
        if (!options?.silent) warn(result.error)
        return false
      }
      warn("")
      return true
    },
    [session, source, base, actual]
  )

  const edit = useCallback(
    (k: string, v: string, options?: { silent?: boolean }) =>
      write({ [k]: v }, options),
    [write]
  )

  const reset = useCallback(
    (k: string) => {
      return isTokenResettable({
        key: k,
        edits,
        mode,
        sourceDark: source.dark,
        actual,
      }) ? (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={"Reset --" + k}
          title={"Reset --" + k}
          className="revert"
          onClick={() => {
            session.resetToken(k, { source, base, actual })
            warn("")
          }}
        >
          <RotateCcw />
        </Button>
      ) : null
    },
    [session, edits, mode, source, base, actual]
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
      const result = session.applyContrastFix({
        kind: "tokens",
        changes: tokenEdits,
        source,
        base,
        actual,
      })
      if (!result.ok) {
        warn(result.error)
        return
      }
      warn("")
      announce(summary)
    },
    [session, source, base, actual]
  )

  function handleApplyContrastPlan(
    nextPlan: SurfacePlan,
    focusRole: Role | undefined,
    summary: string
  ) {
    session.applyContrastFix({
      kind: "surfacePlan",
      mode,
      plan: nextPlan,
      contextual,
      seeds,
    })
    if (focusRole) choose({ zone: selection.zone, key: focusRole })
    announce(summary)
  }

  const handleSetMode = useCallback(
    (next: Mode) => {
      if (session.setMode(next)) {
        announce(`Switched preview to ${next} mode.`)
      }
    },
    [session]
  )

  const handleToggleMode = useCallback(() => {
    const next = session.toggleMode()
    announce(`Switched preview to ${next} mode.`)
  }, [session])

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
    const { changed, replacesEdits } = session.switchPreset(next)
    if (!changed) return
    // With edits to lose, the visible notice's live region carries the
    // sentence: saying it here too would read it twice. Emptying this one
    // makes the next announcement a change, even one that repeats the last.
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
            navigate("Themes")
          } else {
            returnToDemo()
          }
        }}
        mode={mode}
        onModeChange={handleSetMode}
        undo={undo}
        redo={redo}
        onUndo={() => {
          if (session.undo()) {
            announce("Undid change.")
          }
        }}
        onRedo={() => {
          if (session.redo()) {
            announce("Redid change.")
          }
        }}
        onReset={() => {
          if (session.reset()) {
            announce("Reset edits to preset defaults.")
          }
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
            onDismissStatus={session.dismissStatusNotice}
            showSwitchNotice={switchNotice}
            themeLabel={themeLabel}
            onRestoreEdits={() => {
              if (session.undo()) {
                announce("Restored your previous edits.")
              }
            }}
            onDismissSwitchNotice={session.dismissSwitchNotice}
            catalogAlert={catalog.catalogAlert}
            onDismissCatalogAlert={catalogs.dismissCatalogAlert}
            error={error}
            onDismissError={() => warn("")}
            returnFocusRef={themeTriggerRef}
          />
        }
        collection={
          browsing &&
          (catalog.presetsStatus === "ready" ? (
            <Suspense
              fallback={
                <div className="collection-loading">Loading themes…</div>
              }
            >
              <Collection
                mode={mode}
                current={themeLabel}
                onPick={changeTheme}
                themes={catalog.themes}
                featured={featured}
                originals={originals}
                page={page}
              />
            </Suspense>
          ) : catalog.presetsStatus === "error" ? (
            <div className="collection-loading" role="alert">
              <div className="flex flex-col items-center gap-2">
                <span>Failed to load the Preset catalog.</span>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={catalogs.retryPresets}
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
                original={compareOriginal}
                compare={session.setCompareOriginal}
                enabled={enabled}
                enable={() => session.toggleContextual(true, resolved)}
                other={plans[otherMode]}
                otherSeed={seeds[otherMode]}
                switchMode={handleToggleMode}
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
                hasColorSystemEdits={Boolean(colors || activeSurfacePlanEdited)}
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
                    session.setPalette(palette)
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
                  onColorChange: (plan) =>
                    session.updateSurfacePlan(mode, plan, resolved),
                  onUpdateOther: (plan) =>
                    session.updateSurfacePlan(otherMode, plan, resolved),
                  onToggleContextual: (nextEnabled) =>
                    session.toggleContextual(nextEnabled, resolved),
                  selection,
                  onSelectColor: (zone, key) => choose({ zone, key }),
                  page,
                  onCompareSurfaces: () => navigate("Colors"),
                  surfaceOverridesOpen,
                  onSurfaceOverridesOpenChange: setSurfaceOverridesOpen,
                }}
                links={draft.links ?? {}}
                onLinkChange={session.setLink}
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
            catalogReadiness={exportCatalogReadiness}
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
              session.importProject(incoming)
              warn("")
              announce(`Imported project ${filename}.`)
              if (browsing) returnToDemo()
            }}
            onImportCss={(payload: CssImportCommit) => {
              if (payload.merge) {
                session.importCss({
                  merge: true,
                  theme: payload.theme,
                  sourceDark: source.dark,
                })
                announce(
                  `Merged ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              } else {
                session.importCss({
                  merge: false,
                  importedBase: payload.importedBase,
                  lightCount: payload.lightCount,
                  darkCount: payload.darkCount,
                })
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
