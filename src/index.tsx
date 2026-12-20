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
  backdropRules,
  countDraftEdits,
  isColorToken,
  isTokenResettable,
  modes,
  resolveDraft,
  resolveTheme,
  serializeThemeCss,
  themeCatalogSchema,
  type Mode,
  type Role,
  type SurfacePlan,
} from "@themattic/theme"
import type {
  ContrastColorMode,
  ContrastPatch,
} from "@themattic/theme/contrast"
import {
  defaultTheme,
  defaultThemeName,
  paletteNames as bootPaletteNames,
  themeNames as bootThemeNames,
  typefaces as bootTypefaces,
} from "virtual:themattic-bootstrap"
import {
  IMPORTED_THEME_LABEL,
  browserCssCheck,
  draftThemeLabel,
  empty,
} from "./editor"
import type { CssImportCommit } from "./inspector/ImportDialog"
import type { InspectorHelpers } from "./inspector/types"
import { LegalFooter } from "./LegalFooter"
import { choices } from "./Picker"
import { formatPreviewUrl, formatStudioUrl } from "./routeCodec"
import { Segments } from "./Segments"
import {
  createBrowserDraftStorage,
  createBrowserGestureAdapter,
} from "./shell/browserGestureAdapter"
import {
  ColorWorkspaceProvider,
  type ColorWorkspaceInput,
} from "./shell/ColorWorkspaceProvider"
import { DemoNavigation } from "./shell/DemoNavigation"
import { createDraftSession } from "./shell/draftSession"
import { usePreviewSession } from "./shell/previewSession"
import { PreviewStage } from "./shell/PreviewStage"
import { createStudioCatalogs } from "./shell/studioCatalogs"
import { StudioHeader } from "./shell/StudioHeader"
import { StudioNotices } from "./shell/StudioNotices"
import { catalogProfiles, partitionPresetNames } from "./shell/themeResolution"
import { useStudioThemePref } from "./shell/useStudioThemePref"
import {
  WorkspaceNavigationContext,
  useBrowserHistory,
  useWorkspaceNavigationState,
  useWorkspaceShortcuts,
} from "./shell/workspaceAdapters"
import {
  BREAKPOINT_DRAWER,
  createWorkspaceNavigation,
} from "./shell/workspaceNavigation"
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

export function Studio() {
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

  const [error, warn] = useState("")
  const [statusMessage, announce] = useState("")

  const [navigation] = useState(() =>
    createWorkspaceNavigation({
      initialLocation: location,
      getViewportWidth: () => window.innerWidth,
    })
  )
  const nav = useWorkspaceNavigationState(navigation)
  useBrowserHistory(navigation)

  const {
    route,
    previewKey,
    page,
    browsing,
    openMaterials,
    hidden,
    expanded,
    inspecting,
    searchOpen,
    searchTerm,
    modifiedOnly,
    activeDialog,
    inspectorTab,
    foundationSection,
    componentFamily,
    buttonSize,
    inputKind,
    selectSize,
    cardsShadowOpen,
    selection,
  } = nav
  const exportOpen = activeDialog === "export"
  const importOpen = activeDialog === "import"
  const homeHref = formatStudioUrl("Overview", location.search)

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

  const {
    attachFrame,
    attachInspector,
    colorsPortalHost,
    pixels,
    onFrameLoad,
    subscribeKeyDown,
  } = usePreviewSession({
    navigation,
    previewSheet,
    actual,
    mode,
    enabled,
    studioTheme: resolvedStudioTheme,
    onAnnounce: announce,
  })

  const restoreDrawerFocus = useCallback(() => {
    requestAnimationFrame(() => toggleInspectorRef.current?.focus())
  }, [])

  const keyDownSource = useMemo(
    () => ({ subscribeKeyDown }),
    [subscribeKeyDown]
  )

  useWorkspaceShortcuts(navigation, session, {
    preview: keyDownSource,
    onAnnounce: announce,
    onRestoreDrawerFocus: restoreDrawerFocus,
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

  const applyContrastFix = useCallback(
    (
      patch: ContrastPatch,
      { focusRole, summary }: { focusRole?: Role; summary: string }
    ) => {
      if (patch.colorMode === "tokens") {
        const result = session.applyContrastFix({
          kind: "tokens",
          changes: patch.edits,
          source,
          base,
          actual,
        })
        if (!result.ok) {
          warn(result.error)
          return
        }
        warn("")
      } else {
        session.applyContrastFix({
          kind: "surfacePlan",
          mode: patch.mode,
          plan: patch.plan,
          contextual,
          seeds,
        })
        if (focusRole) {
          navigation.selectColor(
            navigation.getState().selection.zone,
            focusRole
          )
        }
      }
      announce(summary)
    },
    [navigation, session, source, base, actual, contextual, seeds]
  )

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

  const setColorMode = useCallback(
    (nextColorMode: ContrastColorMode) => {
      navigation.cancelPendingJump()
      session.toggleContextual(nextColorMode === "generated", resolved)
    },
    [navigation, session, resolved]
  )

  const setSurfacePlan = useCallback(
    (targetMode: Mode, nextPlan: SurfacePlan) => {
      session.updateSurfacePlan(targetMode, nextPlan, resolved)
    },
    [session, resolved]
  )

  const colorWorkspace = useMemo<ColorWorkspaceInput>(
    () => ({
      resolved,
      paletteNames,
      compareOriginal,
      setPalette: session.setPalette,
      setColorMode,
      setSurfacePlan,
      toggleMode: handleToggleMode,
      setCompareOriginal: session.setCompareOriginal,
      applyContrastFix,
    }),
    [
      resolved,
      compareOriginal,
      session.setPalette,
      setColorMode,
      setSurfacePlan,
      handleToggleMode,
      session.setCompareOriginal,
      applyContrastFix,
    ]
  )

  const closeDrawer = useCallback(
    (restoreFocus = false) => {
      navigation.setInspectorHidden(true)
      if (restoreFocus) {
        restoreDrawerFocus()
      }
    },
    [navigation, restoreDrawerFocus]
  )

  function changeTheme(next: string) {
    navigation.returnToDemo()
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
    <WorkspaceNavigationContext value={navigation}>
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
              navigation.skipToInspector()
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
          onNavigateHome={() => navigation.navigate("Overview")}
          themeLabel={themeLabel}
          themeChoices={themeChoices}
          onThemeChange={changeTheme}
          themeTriggerRef={themeTriggerRef}
          primaryColor={actual.primary}
          editCount={count}
          browsing={browsing}
          onToggleBrowsing={(open) => {
            if (open) {
              navigation.navigate("Themes")
            } else {
              navigation.returnToDemo()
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
          onOpenImport={() => navigation.setImportOpen(true)}
          onOpenExport={() => navigation.setExportOpen(true)}
          inspectorHidden={hidden}
          onToggleInspector={navigation.toggleInspector}
          toggleInspectorRef={toggleInspectorRef}
        />

        <ColorWorkspaceProvider value={colorWorkspace}>
          <PreviewStage
            navigation={
              <DemoNavigation
                page={browsing ? "Themes" : page}
                navigate={navigation.navigate}
              />
            }
            expanded={expanded}
            enlarge={navigation.setExpanded}
            inspecting={inspecting}
            onToggleInspect={navigation.setInspecting}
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
              ref={attachFrame}
              onLoad={onFrameLoad}
              src={formatPreviewUrl(route)}
            />
            {page === "Colors" &&
              colorsPortalHost &&
              createPortal(
                <Suspense fallback={<div className="p-4">Loading colors…</div>}>
                  <ColorDemo />
                </Suspense>,
                colorsPortalHost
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
            ref={attachInspector}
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
                onChange={(next) =>
                  navigation.setInspectorTab(
                    next === "Foundations" ? "foundations" : "components"
                  )
                }
              />
              <Toggle
                size="sm"
                className="icon search-toggle"
                aria-label="Find a token"
                title="Find a token (⌘K)"
                pressed={searchOpen}
                onPressedChange={navigation.setSearchOpen}
              >
                <Search />
              </Toggle>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close inspector"
                className="mobileClose"
                onClick={() =>
                  closeDrawer(window.innerWidth <= BREAKPOINT_DRAWER)
                }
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
                    hasColorSystemEdits={Boolean(
                      colors || activeSurfacePlanEdited
                    )}
                    term={searchTerm}
                    onTermChange={navigation.setSearchTerm}
                    modifiedOnly={modifiedOnly}
                    onModifiedOnlyChange={navigation.setModifiedOnly}
                    onClose={navigation.closeSearch}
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
                    setSection={navigation.setFoundationSection}
                    themeName={themeLabel}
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
                    setFamily={navigation.setComponentFamily}
                    buttonSize={buttonSize}
                    setButtonSize={navigation.setButtonSize}
                    inputKind={inputKind}
                    setInputKind={navigation.setInputKind}
                    selectSize={selectSize}
                    setSelectSize={navigation.setSelectSize}
                    cardsShadowOpen={cardsShadowOpen}
                    setCardsShadowOpen={navigation.setCardsShadowOpen}
                  />
                </Suspense>
              )}

              <LegalFooter className="inspector-footer" />
            </div>
          </aside>
        </ColorWorkspaceProvider>

        {exportOpen && (
          <Suspense fallback={null}>
            <ExportDialog
              open={exportOpen}
              onOpenChange={navigation.setExportOpen}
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
              onOpenChange={navigation.setImportOpen}
              knownThemes={themeNameSet}
              knownPalettes={paletteNameSet}
              generatedMode={enabled}
              onImportProject={(incoming, filename) => {
                session.importProject(incoming)
                warn("")
                announce(`Imported project ${filename}.`)
                navigation.returnToDemo()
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
                navigation.returnToDemo()
              }}
            />
          </Suspense>
        )}
      </div>
    </WorkspaceNavigationContext>
  )
}

const rootEl = document.getElementById("root")
if (rootEl) {
  createRoot(rootEl).render(<Studio />)
}
