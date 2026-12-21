import type { ControlSize, Role, Surface } from "@themattic/theme"
import type {
  ComponentFamily,
  FoundationSection,
  InspectMatch,
  InspectorTab,
} from "../inspector/types.ts"
import {
  OVERVIEW_TARGET,
  formatStudioUrl,
  parseStudioLocation,
  parseStudioTarget,
  studioDocumentTitle,
  type DemoPage,
  type StudioTarget,
} from "../routeCodec.ts"
import { REDO_ANNOUNCEMENT, UNDO_ANNOUNCEMENT } from "./draftSession.ts"

export const BREAKPOINT_DRAWER = 820

export function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true
  if (
    typeof a !== "object" ||
    a === null ||
    typeof b !== "object" ||
    b === null
  ) {
    return false
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (
      !Object.hasOwn(b, key) ||
      !Object.is(Reflect.get(a, key), Reflect.get(b, key))
    ) {
      return false
    }
  }
  return true
}

type SelectorCache<T> =
  | { readonly hasValue: false }
  | {
      readonly hasValue: true
      readonly state: WorkspaceNavigationState
      readonly selector: (state: WorkspaceNavigationState) => T
      readonly isEqual: (a: T, b: T) => boolean
      readonly value: T
    }

export function createCachedSelector<T>() {
  let cached: SelectorCache<T> = { hasValue: false }
  return (
    state: WorkspaceNavigationState,
    selector: (state: WorkspaceNavigationState) => T,
    isEqual: (a: T, b: T) => boolean = Object.is
  ): T => {
    if (
      cached.hasValue &&
      cached.state === state &&
      cached.selector === selector &&
      cached.isEqual === isEqual
    ) {
      return cached.value
    }
    const nextValue = selector(state)
    if (cached.hasValue && isEqual(cached.value, nextValue)) {
      cached = {
        hasValue: true,
        state,
        selector,
        isEqual,
        value: cached.value,
      }
      return cached.value
    }
    cached = {
      hasValue: true,
      state,
      selector,
      isEqual,
      value: nextValue,
    }
    return nextValue
  }
}

type HistoryMode = "push" | "replace" | "none"

export type HistoryIntent = {
  readonly mode: "push" | "replace"
  readonly target: StudioTarget
}

export type ColorSelection = {
  readonly zone: Surface
  readonly key: Role
}

export type PendingJump =
  | {
      readonly id: number
      readonly kind: "token"
      readonly token: string
    }
  | {
      readonly id: number
      readonly kind: "surface-role"
      readonly zone: Surface
      readonly role: Role
    }

export type ActiveDialog = "export" | "import" | null

export type EscapeOutcome =
  | { readonly kind: "ignored" }
  | { readonly kind: "exited-inspect"; readonly announcement: string }
  | { readonly kind: "closed-search"; readonly announcement: string }
  | {
      readonly kind: "closed-drawer"
      readonly announcement: string
      readonly restoreFocus: true
    }
  | { readonly kind: "exited-fullscreen"; readonly announcement: string }

export type WorkspaceNavigationState = {
  readonly route: string
  readonly page: DemoPage
  readonly syncedRoute: string
  readonly previewEpoch: number
  readonly previewKey: string
  readonly browsing: boolean

  readonly hidden: boolean
  readonly expanded: boolean
  readonly inspecting: boolean
  readonly searchOpen: boolean
  readonly searchTerm: string
  readonly modifiedOnly: boolean
  readonly activeDialog: ActiveDialog

  readonly inspectorTab: InspectorTab
  readonly foundationSection: FoundationSection | ""
  readonly componentFamily: ComponentFamily
  readonly buttonSize: ControlSize
  readonly inputKind: "Input" | "Select"
  readonly selectSize: "sm" | "default"
  readonly cardsShadowOpen: boolean
  readonly surfaceOverridesOpen: boolean

  readonly selection: ColorSelection
  readonly pendingJump: PendingJump | null

  readonly scaleVisible: boolean
  readonly documentTitle: string
}

export type WorkspaceNavigationOptions = {
  readonly initialLocation?: {
    readonly pathname: string
    readonly search: string
  }
  readonly getViewportWidth?: () => number
}

type CoreState = Omit<
  WorkspaceNavigationState,
  "page" | "previewKey" | "scaleVisible" | "documentTitle"
>

function inspectorTargetForPage(
  page: DemoPage,
  { openSurfaces = false, openMaterials = false } = {}
): {
  readonly tab: InspectorTab
  readonly section: FoundationSection
  readonly family: ComponentFamily
  readonly surfaceOverridesOpen: boolean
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

function derivePage(route: string): DemoPage {
  const parsed = parseStudioTarget(route)
  return parsed?.kind === "demo" ? parsed.page : "Overview"
}

function deriveSnapshot(core: CoreState): WorkspaceNavigationState {
  const page = derivePage(core.route)
  const scaleVisible =
    !core.searchOpen &&
    core.inspectorTab === "foundations" &&
    core.foundationSection === "scale"
  return {
    ...core,
    page,
    previewKey: `${core.route}#${core.previewEpoch}`,
    scaleVisible,
    documentTitle: studioDocumentTitle(
      core.browsing ? "Themes" : core.syncedRoute
    ),
  }
}

export type WorkspaceNavigation = {
  readonly initialCanonicalUrl: string
  readonly initialNeedsReplace: boolean
  readonly initialOpenMaterials: boolean
  readonly homeHref: string
  getState(): WorkspaceNavigationState
  subscribe(listener: () => void): () => void
  subscribeHistory(listener: (intent: HistoryIntent) => void): () => void
  navigate(raw: string): HistoryIntent | null
  returnToDemo(): HistoryIntent | null
  syncFromLocation(loc: {
    readonly pathname: string
    readonly search: string
  }): HistoryIntent | null
  followPreviewRoute(raw: string): HistoryIntent | null
  syncPreviewRoute(raw: string): HistoryIntent | null
  revealToken(token: string): HistoryIntent | null
  revealSurfaceRole(zone: Surface, role: Role): HistoryIntent | null
  revealButtonSize(size: ControlSize): HistoryIntent | null
  revealInspectMatch(match: InspectMatch): {
    readonly announcement: string
    readonly historyIntent: HistoryIntent | null
  }
  completePendingJump(id: number): boolean
  cancelPendingJump(): void
  selectColor(zone: Surface, key: Role): void
  selectSurface(zone: Surface): void
  setInspectorHidden(hidden: boolean): void
  toggleInspector(visible: boolean): void
  setExpanded(expanded: boolean): void
  setInspecting(inspecting: boolean): void
  setSearchOpen(open: boolean): void
  setSearchTerm(term: string): void
  setModifiedOnly(modifiedOnly: boolean): void
  closeSearch(): void
  openSearchFromShortcut(): {
    readonly alreadyOpen: boolean
    readonly historyIntent: HistoryIntent | null
  }
  skipToInspector(): { readonly historyIntent: HistoryIntent | null }
  handleEscape(context?: {
    readonly defaultPrevented?: boolean
    readonly popupOpen?: boolean
  }): EscapeOutcome
  setExportOpen(open: boolean): void
  setImportOpen(open: boolean): void
  setInspectorTab(tab: InspectorTab): void
  setFoundationSection(section: FoundationSection | ""): void
  setComponentFamily(family: ComponentFamily): void
  setButtonSize(size: ControlSize): void
  setInputKind(kind: "Input" | "Select"): void
  setSelectSize(size: "sm" | "default"): void
  setCardsShadowOpen(open: boolean): void
  setSurfaceOverridesOpen(open: boolean): void
}

export function createWorkspaceNavigation(
  options: WorkspaceNavigationOptions = {}
): WorkspaceNavigation {
  const getViewportWidth = options.getViewportWidth ?? (() => 1440)
  const initialLocation = parseStudioLocation(
    options.initialLocation ?? { pathname: "/", search: "" }
  )
  const openSurfaces = initialLocation.panel === "surfaces"
  const openMaterials = initialLocation.panel === "materials"
  const homeHref = formatStudioUrl(
    OVERVIEW_TARGET,
    initialLocation.panel ? `?panel=${initialLocation.panel}` : ""
  )
  const initialBrowsing = initialLocation.target.kind === "themes"
  const initialRoute =
    initialLocation.target.kind === "demo"
      ? initialLocation.target.route
      : "Overview"
  const initialPage = derivePage(initialRoute)
  const initialInspector = inspectorTargetForPage(initialPage, {
    openSurfaces,
    openMaterials,
  })

  let core: CoreState = {
    route: initialRoute,
    syncedRoute: initialRoute,
    previewEpoch: 0,
    browsing: initialBrowsing,
    hidden:
      getViewportWidth() <= BREAKPOINT_DRAWER &&
      !openSurfaces &&
      !openMaterials,
    expanded: false,
    inspecting: false,
    searchOpen: false,
    searchTerm: "",
    modifiedOnly: false,
    activeDialog: null,
    inspectorTab: initialInspector.tab,
    foundationSection: initialInspector.section,
    componentFamily: initialInspector.family,
    buttonSize: "default",
    inputKind: "Input",
    selectSize: "default",
    cardsShadowOpen: openSurfaces,
    surfaceOverridesOpen: initialInspector.surfaceOverridesOpen,
    selection: { zone: "page", key: "control" },
    pendingJump: null,
  }
  let snapshot = deriveSnapshot(core)
  let nextJumpId = 0

  const listeners = new Set<() => void>()
  const historyListeners = new Set<(intent: HistoryIntent) => void>()

  function commit(next: CoreState): void {
    if (shallowEqual(core, next)) return
    core = next
    snapshot = deriveSnapshot(core)
    for (const listener of listeners) listener()
  }

  function dispatchHistory(intent: HistoryIntent | null): HistoryIntent | null {
    if (!intent) return null
    for (const listener of historyListeners) listener(intent)
    return intent
  }

  function emitHistory(
    target: StudioTarget,
    mode: HistoryMode
  ): HistoryIntent | null {
    if (mode === "none") return null
    return dispatchHistory({ mode, target })
  }

  function clearedSearch(base: CoreState): CoreState {
    if (!base.searchOpen && !base.searchTerm && !base.modifiedOnly) return base
    return {
      ...base,
      searchOpen: false,
      searchTerm: "",
      modifiedOnly: false,
    }
  }

  function exitBrowsingForAction(base: CoreState): {
    readonly state: CoreState
    readonly historyIntent: HistoryIntent | null
  } {
    if (!base.browsing) {
      return { state: base, historyIntent: null }
    }
    const demoTarget = parseStudioTarget(base.syncedRoute) ?? OVERVIEW_TARGET
    const targetRoute =
      demoTarget.kind === "demo" ? demoTarget.route : "Overview"
    const nextState: CoreState = {
      ...base,
      browsing: false,
      route: targetRoute,
      syncedRoute: targetRoute,
    }
    return {
      state: nextState,
      historyIntent: { mode: "push", target: demoTarget },
    }
  }

  function applyReveal(
    base: CoreState,
    { clearSearch = true }: { readonly clearSearch?: boolean } = {}
  ): {
    readonly state: CoreState
    readonly historyIntent: HistoryIntent | null
  } {
    const exited = exitBrowsingForAction(base)
    const prepared = clearSearch ? clearedSearch(exited.state) : exited.state
    return {
      state: {
        ...prepared,
        browsing: false,
        inspecting: false,
        expanded: false,
        hidden: false,
      },
      historyIntent: exited.historyIntent,
    }
  }

  function applyTarget(
    target: StudioTarget,
    historyMode: HistoryMode = "push"
  ): HistoryIntent | null {
    if (target.kind === "themes") {
      commit({
        ...core,
        browsing: true,
        inspecting: false,
        pendingJump: null,
      })
      return emitHistory(target, historyMode)
    }

    const nextRoute = target.route
    // The preview reports in-frame sub-route moves (e.g., chart categories)
    // without changing `route`. Returning to that same `route` must bump
    // `previewEpoch` so the iframe reloads cleanly to the URL's exact route.
    const previewMoved =
      nextRoute === core.route && nextRoute !== core.syncedRoute
    let next: CoreState = {
      ...core,
      browsing: false,
      route: nextRoute,
      syncedRoute: nextRoute,
      previewEpoch: previewMoved ? core.previewEpoch + 1 : core.previewEpoch,
      inspecting: false,
    }

    if (target.page === "Motifs") {
      const defaults = inspectorTargetForPage("Motifs")
      next = {
        ...clearedSearch(next),
        inspectorTab: defaults.tab,
        componentFamily: defaults.family,
        pendingJump: null,
      }
    } else if (target.page === "Colors") {
      const defaults = inspectorTargetForPage("Colors")
      next = {
        ...clearedSearch(next),
        inspectorTab: defaults.tab,
        foundationSection: defaults.section,
        surfaceOverridesOpen: true,
        hidden: getViewportWidth() > BREAKPOINT_DRAWER ? false : next.hidden,
      }
    }

    commit(next)
    return emitHistory(target, historyMode)
  }

  function navigate(raw: string): HistoryIntent | null {
    const target = parseStudioTarget(raw) ?? OVERVIEW_TARGET
    return applyTarget(target, "push")
  }

  function returnToDemo(): HistoryIntent | null {
    if (!core.browsing) return null
    return navigate(core.syncedRoute)
  }

  function syncFromLocation(loc: {
    readonly pathname: string
    readonly search: string
  }): HistoryIntent | null {
    const parsed = parseStudioLocation(loc)
    return applyTarget(parsed.target, parsed.needsReplace ? "replace" : "none")
  }

  function followPreviewRoute(raw: string): HistoryIntent | null {
    if (core.browsing) return null
    const parsed = parseStudioTarget(raw)
    if (!parsed) return null
    return applyTarget(parsed, "push")
  }

  function syncPreviewRoute(raw: string): HistoryIntent | null {
    const parsed = parseStudioTarget(raw)
    if (!parsed || parsed.kind !== "demo") return null
    commit({
      ...core,
      syncedRoute: parsed.route,
    })
    if (core.browsing) return null
    return emitHistory(parsed, "replace")
  }

  function revealToken(token: string): HistoryIntent | null {
    const { state, historyIntent } = applyReveal(core)
    const id = ++nextJumpId
    commit({
      ...state,
      inspectorTab: "foundations",
      foundationSection: "colors",
      pendingJump: { id, kind: "token", token },
    })
    return dispatchHistory(historyIntent)
  }

  function revealSurfaceRole(zone: Surface, role: Role): HistoryIntent | null {
    const { state, historyIntent } = applyReveal(core)
    const id = ++nextJumpId
    commit({
      ...state,
      selection:
        state.selection.zone === zone && state.selection.key === role
          ? state.selection
          : { zone, key: role },
      inspectorTab: "foundations",
      foundationSection: "colors",
      surfaceOverridesOpen: true,
      pendingJump: { id, kind: "surface-role", zone, role },
    })
    return dispatchHistory(historyIntent)
  }

  function revealButtonSize(size: ControlSize): HistoryIntent | null {
    const { state, historyIntent } = applyReveal(core)
    commit({
      ...state,
      inspectorTab: "components",
      componentFamily: "buttons",
      buttonSize: size,
      pendingJump: null,
    })
    return dispatchHistory(historyIntent)
  }

  function revealInspectMatch(match: InspectMatch): {
    readonly announcement: string
    readonly historyIntent: HistoryIntent | null
  } {
    const { state, historyIntent } = applyReveal(core)
    let next: CoreState = {
      ...state,
      inspectorTab: "components",
      componentFamily: match.family,
      pendingJump: null,
    }
    if (match.family === "buttons" && match.size) {
      next = { ...next, buttonSize: match.size }
    }
    if (match.family === "inputs") {
      if (match.inputKind) {
        next = { ...next, inputKind: match.inputKind }
      }
      if (
        match.inputKind === "Select" &&
        (match.size === "sm" || match.size === "default")
      ) {
        next = { ...next, selectSize: match.size }
      }
    }
    commit(next)
    return {
      announcement: `Inspecting ${match.label}.`,
      historyIntent: dispatchHistory(historyIntent),
    }
  }

  function completePendingJump(id: number): boolean {
    if (core.pendingJump === null || core.pendingJump.id !== id) {
      return false
    }
    commit({ ...core, pendingJump: null })
    return true
  }

  function cancelPendingJump(): void {
    if (core.pendingJump === null) return
    commit({ ...core, pendingJump: null })
  }

  function selectColor(zone: Surface, key: Role): void {
    if (core.selection.zone === zone && core.selection.key === key) return
    commit({ ...core, selection: { zone, key } })
  }

  function selectSurface(zone: Surface): void {
    selectColor(zone, core.selection.key)
  }

  function setInspectorHidden(hidden: boolean): void {
    commit({
      ...core,
      hidden,
      pendingJump: hidden ? null : core.pendingJump,
    })
  }

  function toggleInspector(visible: boolean): void {
    setInspectorHidden(!visible)
  }

  function setExpanded(expanded: boolean): void {
    commit({ ...core, expanded })
  }

  function setInspecting(inspecting: boolean): void {
    commit({ ...core, inspecting })
  }

  function closeSearch(): void {
    commit(clearedSearch(core))
  }

  function setSearchOpen(open: boolean): void {
    if (open) {
      commit({
        ...core,
        searchOpen: true,
        pendingJump: null,
      })
    } else {
      closeSearch()
    }
  }

  function setSearchTerm(searchTerm: string): void {
    commit({ ...core, searchTerm })
  }

  function setModifiedOnly(modifiedOnly: boolean): void {
    commit({ ...core, modifiedOnly })
  }

  function openSearchFromShortcut(): {
    readonly alreadyOpen: boolean
    readonly historyIntent: HistoryIntent | null
  } {
    const alreadyOpen = core.searchOpen
    const { state, historyIntent } = applyReveal(core, { clearSearch: false })
    commit({
      ...state,
      searchOpen: true,
      pendingJump: null,
    })
    return { alreadyOpen, historyIntent: dispatchHistory(historyIntent) }
  }

  function skipToInspector(): {
    readonly historyIntent: HistoryIntent | null
  } {
    const { state, historyIntent } = applyReveal(core, { clearSearch: false })
    commit(state)
    return { historyIntent: dispatchHistory(historyIntent) }
  }

  function handleEscape(
    context: {
      readonly defaultPrevented?: boolean
      readonly popupOpen?: boolean
    } = {}
  ): EscapeOutcome {
    if (context.defaultPrevented) {
      return { kind: "ignored" }
    }
    if (context.popupOpen || core.activeDialog !== null) {
      return { kind: "ignored" }
    }
    if (core.inspecting) {
      commit({ ...core, inspecting: false })
      return {
        kind: "exited-inspect",
        announcement: "Exited element inspect mode.",
      }
    }
    if (core.searchOpen && !core.hidden && !core.browsing && !core.expanded) {
      commit(clearedSearch(core))
      return {
        kind: "closed-search",
        announcement: "Closed token search.",
      }
    }
    if (
      getViewportWidth() <= BREAKPOINT_DRAWER &&
      !core.hidden &&
      !core.browsing &&
      !core.expanded
    ) {
      commit({ ...core, hidden: true, pendingJump: null })
      return {
        kind: "closed-drawer",
        announcement: "Closed inspector.",
        restoreFocus: true,
      }
    }
    if (core.expanded) {
      commit({ ...core, expanded: false })
      return {
        kind: "exited-fullscreen",
        announcement: "Exited full screen preview.",
      }
    }
    return { kind: "ignored" }
  }

  function setActiveDialog(activeDialog: ActiveDialog): void {
    commit({ ...core, activeDialog })
  }

  function setExportOpen(open: boolean): void {
    if (open) {
      setActiveDialog("export")
    } else if (core.activeDialog === "export") {
      setActiveDialog(null)
    }
  }

  function setImportOpen(open: boolean): void {
    if (open) {
      setActiveDialog("import")
    } else if (core.activeDialog === "import") {
      setActiveDialog(null)
    }
  }

  function setInspectorTab(inspectorTab: InspectorTab): void {
    const tabChanged = inspectorTab !== core.inspectorTab
    commit({
      ...clearedSearch(core),
      inspectorTab,
      pendingJump: tabChanged ? null : core.pendingJump,
    })
  }

  function setFoundationSection(
    foundationSection: FoundationSection | ""
  ): void {
    commit({
      ...core,
      foundationSection,
      pendingJump: foundationSection === "colors" ? core.pendingJump : null,
    })
  }

  function setComponentFamily(componentFamily: ComponentFamily): void {
    commit({
      ...core,
      componentFamily,
      pendingJump: null,
    })
  }

  function setButtonSize(buttonSize: ControlSize): void {
    commit({ ...core, buttonSize })
  }

  function setInputKind(inputKind: "Input" | "Select"): void {
    commit({ ...core, inputKind })
  }

  function setSelectSize(selectSize: "sm" | "default"): void {
    commit({ ...core, selectSize })
  }

  function setCardsShadowOpen(cardsShadowOpen: boolean): void {
    commit({ ...core, cardsShadowOpen })
  }

  function setSurfaceOverridesOpen(surfaceOverridesOpen: boolean): void {
    commit({
      ...core,
      surfaceOverridesOpen,
      pendingJump:
        !surfaceOverridesOpen && core.pendingJump?.kind === "surface-role"
          ? null
          : core.pendingJump,
    })
  }

  return {
    initialCanonicalUrl: initialLocation.canonicalUrl,
    initialNeedsReplace: initialLocation.needsReplace,
    initialOpenMaterials: openMaterials,
    homeHref,
    getState: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    subscribeHistory(listener) {
      historyListeners.add(listener)
      return () => {
        historyListeners.delete(listener)
      }
    },
    navigate,
    returnToDemo,
    syncFromLocation,
    followPreviewRoute,
    syncPreviewRoute,
    revealToken,
    revealSurfaceRole,
    revealButtonSize,
    revealInspectMatch,
    completePendingJump,
    cancelPendingJump,
    selectColor,
    selectSurface,
    setInspectorHidden,
    toggleInspector,
    setExpanded,
    setInspecting,
    setSearchOpen,
    setSearchTerm,
    setModifiedOnly,
    closeSearch,
    openSearchFromShortcut,
    skipToInspector,
    handleEscape,
    setExportOpen,
    setImportOpen,
    setInspectorTab,
    setFoundationSection,
    setComponentFamily,
    setButtonSize,
    setInputKind,
    setSelectSize,
    setCardsShadowOpen,
    setSurfaceOverridesOpen,
  }
}

export type ShortcutDraftController = {
  readonly getSnapshot: () => {
    readonly canUndo: boolean
    readonly canRedo: boolean
  }
  readonly undo: () => boolean | void
  readonly redo: () => boolean | void
}

export type ShortcutKeyEvent = {
  readonly key: string
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
  readonly defaultPrevented: boolean
  readonly isEditableTarget: boolean
  readonly popupOpen: boolean
  preventDefault(): void
}

export type ShortcutOutcome =
  | EscapeOutcome
  | { readonly kind: "opened-search"; readonly alreadyOpen: boolean }
  | { readonly kind: "undid"; readonly announcement: string }
  | { readonly kind: "redid"; readonly announcement: string }

const NON_TEXT_INPUT_TYPES = new Set([
  "color",
  "checkbox",
  "radio",
  "range",
  "button",
  "submit",
  "reset",
  "file",
  "hidden",
  "image",
])

type EditableElementLike = {
  readonly isContentEditable?: unknown
  readonly type?: unknown
  getAttribute?: (name: string) => string | null
  closest: (selector: string) => EditableElementLike | null
}

function isEditableElementLike(value: unknown): value is EditableElementLike {
  return (
    value !== null &&
    typeof value === "object" &&
    "closest" in value &&
    typeof value.closest === "function"
  )
}

export function isEditableTarget(target: unknown): boolean {
  if (target === null || typeof target !== "object") {
    return false
  }
  let element: EditableElementLike | null = null
  if (isEditableElementLike(target)) {
    element = target
  } else if (
    "parentElement" in target &&
    isEditableElementLike(target.parentElement)
  ) {
    element = target.parentElement
  }
  if (!element) {
    return false
  }
  if (element.closest("textarea, select")) {
    return true
  }
  const input = element.closest("input")
  if (input) {
    const rawType =
      (typeof input.getAttribute === "function"
        ? input.getAttribute("type")
        : null) ?? (typeof input.type === "string" ? input.type : "")
    if (!NON_TEXT_INPUT_TYPES.has(rawType.trim().toLowerCase())) {
      return true
    }
  }
  if (typeof element.isContentEditable === "boolean") {
    return element.isContentEditable
  }
  const editableHost = element.closest("[contenteditable]")
  if (!editableHost) {
    return false
  }
  const attr =
    typeof editableHost.getAttribute === "function"
      ? editableHost.getAttribute("contenteditable")
      : null
  if (attr === null) {
    return false
  }
  const normalized = attr.trim().toLowerCase()
  return (
    normalized === "" ||
    normalized === "true" ||
    normalized === "plaintext-only"
  )
}

export function dispatchWorkspaceShortcut(
  event: ShortcutKeyEvent,
  navigation: WorkspaceNavigation,
  draft: ShortcutDraftController
): ShortcutOutcome {
  if (event.defaultPrevented) {
    return { kind: "ignored" }
  }

  if (event.key === "Escape") {
    const outcome = navigation.handleEscape({
      defaultPrevented: event.defaultPrevented,
      popupOpen: event.popupOpen,
    })
    if (outcome.kind !== "ignored") {
      event.preventDefault()
    }
    return outcome
  }

  if (event.altKey) return { kind: "ignored" }
  if (!(event.metaKey || event.ctrlKey)) return { kind: "ignored" }
  if (event.isEditableTarget) return { kind: "ignored" }
  if (event.popupOpen || navigation.getState().activeDialog !== null) {
    return { kind: "ignored" }
  }

  const lower = event.key.toLowerCase()
  if (!event.shiftKey && lower === "k") {
    event.preventDefault()
    const { alreadyOpen } = navigation.openSearchFromShortcut()
    return { kind: "opened-search", alreadyOpen }
  }
  if (lower === "z") {
    event.preventDefault()
    if (event.shiftKey) {
      if (draft.getSnapshot().canRedo && draft.redo() !== false) {
        return { kind: "redid", announcement: REDO_ANNOUNCEMENT }
      }
      return { kind: "ignored" }
    }
    if (draft.getSnapshot().canUndo && draft.undo() !== false) {
      return { kind: "undid", announcement: UNDO_ANNOUNCEMENT }
    }
    return { kind: "ignored" }
  }
  if (event.ctrlKey && !event.metaKey && !event.shiftKey && lower === "y") {
    event.preventDefault()
    if (draft.getSnapshot().canRedo && draft.redo() !== false) {
      return { kind: "redid", announcement: REDO_ANNOUNCEMENT }
    }
    return { kind: "ignored" }
  }

  return { kind: "ignored" }
}
