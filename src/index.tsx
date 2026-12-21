import {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"
import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  activeEditedKeys,
  backdropRules,
  countDraftEdits,
  isTokenResettable,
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
  featuredThemeNames as bootFeaturedThemeNames,
  paletteNames as bootPaletteNames,
  themeNames as bootThemeNames,
  typefaces as bootTypefaces,
} from "virtual:themattic-bootstrap"
import type { InspectorHelpers } from "./inspector/types"
import { browserCssCheck } from "./lib/browserCssCheck"
import { createRetryableLazy, LazyErrorBoundary } from "./lib/lazy"
import { choices } from "@/components/Picker"
import { formatPreviewUrl } from "./routeCodec"
import { createBrowserGestureAdapter } from "./shell/browserGestureAdapter"
import {
  ColorWorkspaceProvider,
  type ColorWorkspaceInput,
} from "./shell/ColorWorkspaceProvider"
import { DemoNavigation } from "./shell/DemoNavigation"
import {
  IMPORTED_THEME_LABEL,
  REDO_ANNOUNCEMENT,
  UNDO_ANNOUNCEMENT,
  createDraftSession,
  draftThemeLabel,
} from "./shell/draftSession"
import { LazyChunkFallback } from "./shell/LazyChunkFallback"
import { usePreviewSession } from "./shell/previewSession"
import { PreviewStage } from "./shell/PreviewStage"
import {
  CATALOG_ERROR_MESSAGES,
  createStudioCatalogs,
  deriveCatalogReadiness,
} from "./shell/studioCatalogs"
import { StudioDialogs } from "./shell/StudioDialogs"
import { StudioHeader } from "./shell/StudioHeader"
import { StudioInspector } from "./shell/StudioInspector"
import { StudioNotices } from "./shell/StudioNotices"
import { catalogProfiles, partitionPresetNames } from "./shell/themeResolution"
import { useStudioThemePref } from "./shell/useStudioThemePref"
import {
  shallowEqual,
  WorkspaceNavigationContext,
  useBrowserHistory,
  useWorkspaceSelector,
  useWorkspaceShortcuts,
} from "./shell/workspaceAdapters"
import { createWorkspaceNavigation } from "./shell/workspaceNavigation"
import { createBrowserDraftStorage } from "./shell/storage"
import "./studio.css"

const collectionLazy = createRetryableLazy(() =>
  import("./collection/Collection").then((m) => ({ default: m.Collection }))
)
const Collection = collectionLazy.Component

const colorDemoLazy = createRetryableLazy(() =>
  import("./workbench/ColorDemo").then((m) => ({ default: m.ColorDemo }))
)
const ColorDemo = colorDemoLazy.Component

const { themeNameSet, featured, originals } = partitionPresetNames(
  bootThemeNames,
  defaultThemeName,
  bootFeaturedThemeNames
)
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
  const {
    draft,
    canUndo,
    canRedo,
    statusNotice,
    switchNotice,
    validationError,
    compareOriginal,
  } = snapshot
  const { source: draftSource, edits, mode } = draft
  const imported = draftSource.kind === "imported"
  const presetName = draftSource.kind === "preset" ? draftSource.name : null
  const themeLabel = draftThemeLabel(draftSource)

  const { studioThemePref, resolvedStudioTheme, handleStudioThemePrefChange } =
    useStudioThemePref(mode)

  const [statusMessage, announce] = useState("")

  const [navigation] = useState(() =>
    createWorkspaceNavigation({
      initialLocation: location,
      getViewportWidth: () => window.innerWidth,
    })
  )
  const { route, previewKey, page, browsing, hidden, expanded, inspecting } =
    useWorkspaceSelector(
      navigation,
      (s) => ({
        route: s.route,
        previewKey: s.previewKey,
        page: s.page,
        browsing: s.browsing,
        hidden: s.hidden,
        expanded: s.expanded,
        inspecting: s.inspecting,
      }),
      shallowEqual
    )
  useBrowserHistory(navigation)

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
  const catalogDemand = useMemo(
    () => ({
      activePresetName: presetName,
      activePaletteName: draft.palette,
      needFullThemes: browsing,
    }),
    [presetName, draft.palette, browsing]
  )
  useEffect(() => {
    catalogs.ensureDemand(catalogDemand)
  }, [catalogs, catalogDemand])

  const catalogReadiness = useMemo(
    () => deriveCatalogReadiness(catalog, catalogDemand, catalogs),
    [catalog, catalogDemand, catalogs]
  )

  const themeLoaded =
    presetName === null || Object.hasOwn(catalog.themes, presetName)
  const source =
    draftSource.kind === "imported"
      ? draftSource.theme
      : catalog.themes[draftSource.name] || defaultTheme
  const colors = draft.palette ? catalog.palettes[draft.palette] : undefined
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
    surfacePlanEdited: activeSurfacePlanEdited,
    theme: t,
    actual,
    otherMode,
  } = resolved

  const sheet = useMemo(() => serializeThemeCss(t), [t])
  const previewSheet = useMemo(() => {
    if (page === "Colors" && (compareOriginal || !enabled)) {
      return serializeThemeCss(
        resolveTheme(
          base,
          { light: {}, dark: {} },
          compareOriginal ? seeds : plans
        )
      )
    }
    if (page === "Primitives" && enabled) {
      return sheet + "\n" + backdropRules(plans[mode], mode, actual)
    }
    return sheet
  }, [page, compareOriginal, enabled, base, seeds, plans, sheet, mode, actual])

  const previewSession = usePreviewSession({
    navigation,
    previewSheet,
    actual,
    mode,
    enabled,
    studioTheme: resolvedStudioTheme,
    onAnnounce: announce,
  })
  const {
    attachFrame,
    attachInspector,
    colorsPortalHost,
    pixels,
    onFrameLoad,
  } = previewSession

  const restoreDrawerFocus = useCallback(() => {
    requestAnimationFrame(() => toggleInspectorRef.current?.focus())
  }, [])

  useWorkspaceShortcuts(navigation, session, {
    preview: previewSession,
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
  const count = countDraftEdits(draft)

  const write = useCallback(
    (changes: Record<string, string>, options?: { silent?: boolean }) => {
      const result = session.editTokens(changes, { source, base, actual })
      if (!result.ok) {
        if (!options?.silent) session.setValidationError(result.error)
        return false
      }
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
          session.setValidationError(result.error)
          return
        }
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
          homeHref={navigation.homeHref}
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
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={() => {
            if (session.undo()) {
              announce(UNDO_ANNOUNCEMENT)
            }
          }}
          onRedo={() => {
            if (session.redo()) {
              announce(REDO_ANNOUNCEMENT)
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
                catalogAlert={catalogReadiness.catalogAlert}
                onDismissCatalogAlert={() => {
                  if (catalogReadiness.catalogAlert) {
                    catalogs.dismissCatalogAlert(
                      catalogReadiness.catalogAlert.kind
                    )
                  }
                }}
                error={validationError}
                onDismissError={session.clearValidationError}
                returnFocusRef={themeTriggerRef}
              />
            }
            collection={
              browsing &&
              (catalog.presetsStatus === "ready" ? (
                <LazyErrorBoundary
                  onError={() => {
                    collectionLazy.reset()
                  }}
                  onRetry={() => {
                    collectionLazy.reset()
                  }}
                  fallback={({ retry }) => (
                    <LazyChunkFallback
                      className="collection-loading"
                      label="themes gallery"
                      onRetry={retry}
                    />
                  )}
                >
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
                </LazyErrorBoundary>
              ) : catalog.presetsStatus === "error" ? (
                <div className="collection-loading" role="alert">
                  <div className="flex flex-col items-center gap-2">
                    <span>{CATALOG_ERROR_MESSAGES.presets}</span>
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
                <LazyErrorBoundary
                  resetKey={previewKey}
                  onError={() => {
                    colorDemoLazy.reset()
                  }}
                  onRetry={() => {
                    colorDemoLazy.reset()
                  }}
                  fallback={({ retry }) => (
                    <div
                      className="flex flex-col items-start gap-2 p-4"
                      role="alert"
                    >
                      <p className="text-sm">Failed to load color workbench.</p>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={retry}
                      >
                        Retry
                      </Button>
                    </div>
                  )}
                >
                  <Suspense
                    fallback={<div className="p-4">Loading colors…</div>}
                  >
                    <ColorDemo />
                  </Suspense>
                </LazyErrorBoundary>,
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

          <StudioInspector
            attachInspector={attachInspector}
            helpers={helpers}
            themeName={themeLabel}
            themeKeys={themeKeys}
            modifiedKeys={modifiedKeys}
            otherModeModifiedCount={otherModeModifiedCount}
            hasColorSystemEdits={Boolean(colors || activeSurfacePlanEdited)}
            links={draft.links ?? {}}
            onLinkChange={session.setLink}
            typefaces={typefaces}
            onCloseDrawer={closeDrawer}
          />
        </ColorWorkspaceProvider>

        <StudioDialogs
          session={session}
          resolved={resolved}
          sourceDark={source.dark}
          catalogReadiness={catalogReadiness}
          knownThemes={themeNameSet}
          knownPalettes={paletteNameSet}
          onAnnounce={announce}
        />
      </div>
    </WorkspaceNavigationContext>
  )
}

const rootEl = document.getElementById("root")
if (rootEl) {
  createRoot(rootEl).render(<Studio />)
}
