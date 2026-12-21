import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  BREAKPOINT_DRAWER,
  createCachedSelector,
  createWorkspaceNavigation,
  dispatchWorkspaceShortcut,
  isEditableTarget,
  shallowEqual,
  type HistoryIntent,
  type ShortcutDraftController,
  type ShortcutKeyEvent,
} from "../../src/shell/workspaceNavigation.ts"

function keyEvent(
  overrides: Partial<Omit<ShortcutKeyEvent, "preventDefault">> & {
    readonly key: string
  }
): { readonly event: ShortcutKeyEvent; readonly wasPrevented: () => boolean } {
  let prevented = false
  const event: ShortcutKeyEvent = {
    key: overrides.key,
    metaKey: overrides.metaKey ?? false,
    ctrlKey: overrides.ctrlKey ?? false,
    shiftKey: overrides.shiftKey ?? false,
    altKey: overrides.altKey ?? false,
    defaultPrevented: overrides.defaultPrevented ?? false,
    isEditableTarget: overrides.isEditableTarget ?? false,
    popupOpen: overrides.popupOpen ?? false,
    preventDefault() {
      prevented = true
    },
  }
  return { event, wasPrevented: () => prevented }
}

describe("WorkspaceNavigation — boot defaults, routing, and previewEpoch sync", () => {
  it("computes desktop and mobile boot defaults including /colors closed on mobile and ?panel= overrides", () => {
    const desktopColors = createWorkspaceNavigation({
      initialLocation: { pathname: "/colors", search: "" },
      getViewportWidth: () => BREAKPOINT_DRAWER + 1,
    })
    assert.equal(desktopColors.getState().page, "Colors")
    assert.equal(desktopColors.getState().route, "Colors")
    assert.equal(desktopColors.getState().syncedRoute, "Colors")
    assert.equal(desktopColors.getState().previewEpoch, 0)
    assert.equal(desktopColors.getState().previewKey, "Colors#0")
    assert.equal(desktopColors.getState().browsing, false)
    assert.equal(desktopColors.getState().hidden, false)
    assert.equal(desktopColors.getState().inspectorTab, "foundations")
    assert.equal(desktopColors.getState().foundationSection, "colors")
    assert.equal(desktopColors.getState().surfaceOverridesOpen, true)
    assert.deepEqual(desktopColors.getState().selection, {
      zone: "page",
      key: "control",
    })
    assert.equal(desktopColors.initialNeedsReplace, false)
    assert.equal(desktopColors.initialOpenMaterials, false)
    assert.equal(desktopColors.homeHref, "/")

    // Mobile (<= 820px) /colors boots with inspector closed
    const mobileColors = createWorkspaceNavigation({
      initialLocation: { pathname: "/colors", search: "" },
      getViewportWidth: () => BREAKPOINT_DRAWER,
    })
    assert.equal(mobileColors.getState().page, "Colors")
    assert.equal(mobileColors.getState().hidden, true)
    assert.equal(mobileColors.getState().surfaceOverridesOpen, true)

    // ?panel=surfaces and ?panel=materials open the drawer even on mobile
    const mobileSurfaces = createWorkspaceNavigation({
      initialLocation: { pathname: "/overview", search: "?panel=surfaces" },
      getViewportWidth: () => 390,
    })
    assert.equal(mobileSurfaces.initialNeedsReplace, true)
    assert.equal(mobileSurfaces.initialCanonicalUrl, "/?panel=surfaces")
    assert.equal(mobileSurfaces.homeHref, "/?panel=surfaces")
    assert.equal(mobileSurfaces.initialOpenMaterials, false)
    assert.equal(mobileSurfaces.getState().hidden, false)
    assert.equal(mobileSurfaces.getState().inspectorTab, "components")
    assert.equal(mobileSurfaces.getState().componentFamily, "cards")
    assert.equal(mobileSurfaces.getState().cardsShadowOpen, true)

    const mobileMaterials = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "?panel=materials" },
      getViewportWidth: () => 390,
    })
    assert.equal(mobileMaterials.getState().hidden, false)
    assert.equal(mobileMaterials.initialOpenMaterials, true)
    assert.equal(mobileMaterials.homeHref, "/?panel=materials")
    assert.equal(mobileMaterials.getState().inspectorTab, "foundations")
    assert.equal(mobileMaterials.getState().foundationSection, "materials")

    // Booting on /themes sets browsing=true and keeps fallback demo route Overview
    const bootThemes = createWorkspaceNavigation({
      initialLocation: { pathname: "/themes", search: "" },
      getViewportWidth: () => 1440,
    })
    assert.equal(bootThemes.getState().browsing, true)
    assert.equal(bootThemes.getState().route, "Overview")
    assert.equal(bootThemes.getState().documentTitle, "Themes · Themattic")
  })

  it("bumps previewEpoch when returning to a route after an in-frame sync-url move and /themes visit", () => {
    const intents: HistoryIntent[] = []
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/charts", search: "" },
      getViewportWidth: () => 1440,
    })
    nav.subscribeHistory((intent) => intents.push(intent))

    assert.equal(nav.getState().route, "Charts")
    assert.equal(nav.getState().syncedRoute, "Charts")
    assert.equal(nav.getState().previewEpoch, 0)
    assert.equal(nav.getState().previewKey, "Charts#0")

    // In-frame chart category switch updates syncedRoute + replaceState without changing route/previewEpoch
    nav.syncPreviewRoute("Charts/radar")
    assert.equal(nav.getState().route, "Charts")
    assert.equal(nav.getState().syncedRoute, "Charts/radar")
    assert.equal(nav.getState().previewEpoch, 0)
    assert.equal(nav.getState().previewKey, "Charts#0")
    assert.deepEqual(intents.at(-1), {
      mode: "replace",
      target: {
        kind: "demo",
        page: "Charts",
        detail: "radar",
        route: "Charts/radar",
      },
    })

    // Visit /themes
    nav.navigate("Themes")
    assert.equal(nav.getState().browsing, true)
    assert.equal(nav.getState().route, "Charts")
    assert.equal(nav.getState().syncedRoute, "Charts/radar")
    assert.equal(nav.getState().documentTitle, "Themes · Themattic")
    assert.deepEqual(intents.at(-1), {
      mode: "push",
      target: { kind: "themes" },
    })

    // In-frame sync-url while hidden in /themes still updates syncedRoute, but emits no history replace
    const countBeforeHiddenSync = intents.length
    nav.syncPreviewRoute("Charts/pie")
    assert.equal(nav.getState().syncedRoute, "Charts/pie")
    assert.equal(intents.length, countBeforeHiddenSync)
    assert.equal(nav.getState().documentTitle, "Themes · Themattic")

    // Hidden preview navigate messages are ignored while browsing
    nav.followPreviewRoute("Overview")
    assert.equal(nav.getState().browsing, true)
    assert.equal(nav.getState().route, "Charts")

    // Returning explicitly to "Charts" sees route==="Charts" !== syncedRoute==="Charts/pie" -> bumps previewEpoch!
    nav.navigate("Charts")
    assert.equal(nav.getState().browsing, false)
    assert.equal(nav.getState().route, "Charts")
    assert.equal(nav.getState().syncedRoute, "Charts")
    assert.equal(nav.getState().previewEpoch, 1)
    assert.equal(nav.getState().previewKey, "Charts#1")
    assert.equal(nav.getState().documentTitle, "Charts · Themattic")

    // Re-navigating to "Charts" with no drift does NOT bump previewEpoch
    nav.navigate("Themes")
    nav.navigate("Charts")
    assert.equal(nav.getState().previewEpoch, 1)
    assert.equal(nav.getState().previewKey, "Charts#1")

    // returnToDemo() returns to the latest syncedRoute when browsing
    nav.syncPreviewRoute("Charts/bar")
    nav.navigate("Themes")
    nav.returnToDemo()
    assert.equal(nav.getState().browsing, false)
    assert.equal(nav.getState().route, "Charts/bar")
    assert.equal(nav.getState().syncedRoute, "Charts/bar")
    assert.equal(nav.getState().previewKey, "Charts/bar#1")
  })
})

describe("WorkspaceNavigation — Invariant 1 (unified reveal) and Invariant 2 (route defaults)", () => {
  it("unconditionally clears browsing, inspecting, expanded, and search and opens drawer on every explicit reveal", () => {
    const setupDirty = () => {
      const intents: HistoryIntent[] = []
      const nav = createWorkspaceNavigation({
        initialLocation: { pathname: "/colors", search: "" },
        getViewportWidth: () => 390,
      })
      nav.subscribeHistory((intent) => intents.push(intent))
      nav.setSearchOpen(true)
      nav.setSearchTerm("ring")
      nav.setModifiedOnly(true)
      nav.setInspecting(true)
      nav.setExpanded(true)
      nav.setInspectorHidden(true)
      nav.navigate("Themes")
      // Restore inspecting after Themes cleared it to prove reveal clears all 4 modes simultaneously
      nav.setInspecting(true)
      intents.length = 0
      return { nav, intents }
    }

    // 1. Token jump
    {
      const { nav, intents } = setupDirty()
      nav.revealToken("ring")
      const s = nav.getState()
      assert.equal(s.browsing, false)
      assert.equal(s.inspecting, false)
      assert.equal(s.expanded, false)
      assert.equal(s.searchOpen, false)
      assert.equal(s.searchTerm, "")
      assert.equal(s.modifiedOnly, false)
      assert.equal(s.hidden, false)
      assert.equal(s.inspectorTab, "foundations")
      assert.equal(s.foundationSection, "colors")
      assert.equal(s.pendingJump?.kind, "token")
      if (s.pendingJump?.kind === "token") {
        assert.equal(s.pendingJump.token, "ring")
      }
      assert.deepEqual(intents, [
        {
          mode: "push",
          target: { kind: "demo", page: "Colors", route: "Colors" },
        },
      ])
    }

    // 2. Surface / Role jump
    {
      const { nav } = setupDirty()
      nav.setInspectorTab("components")
      nav.setSurfaceOverridesOpen(false)
      nav.revealSurfaceRole("dialog", "primary")
      const s = nav.getState()
      assert.equal(s.browsing, false)
      assert.equal(s.inspecting, false)
      assert.equal(s.expanded, false)
      assert.equal(s.searchOpen, false)
      assert.equal(s.hidden, false)
      assert.equal(s.inspectorTab, "foundations")
      assert.equal(s.foundationSection, "colors")
      assert.equal(s.surfaceOverridesOpen, true)
      assert.deepEqual(s.selection, { zone: "dialog", key: "primary" })
      assert.equal(s.pendingJump?.kind, "surface-role")
      if (s.pendingJump?.kind === "surface-role") {
        assert.equal(s.pendingJump.zone, "dialog")
        assert.equal(s.pendingJump.role, "primary")
      }
    }

    // 3. Button-size jump (from Primitives iframe message)
    {
      const { nav } = setupDirty()
      nav.revealButtonSize("sm")
      const s = nav.getState()
      assert.equal(s.browsing, false)
      assert.equal(s.inspecting, false)
      assert.equal(s.expanded, false)
      assert.equal(s.searchOpen, false)
      assert.equal(s.hidden, false)
      assert.equal(s.inspectorTab, "components")
      assert.equal(s.componentFamily, "buttons")
      assert.equal(s.buttonSize, "sm")
      assert.equal(s.pendingJump, null)
    }

    // 4. Element-inspect match (buttons, inputs/Select, and other families)
    {
      const { nav } = setupDirty()
      const res = nav.revealInspectMatch({
        family: "inputs",
        inputKind: "Select",
        size: "sm",
        label: "Select · sm",
      })
      assert.equal(res.announcement, "Inspecting Select · sm.")
      const s = nav.getState()
      assert.equal(s.browsing, false)
      assert.equal(s.inspecting, false)
      assert.equal(s.expanded, false)
      assert.equal(s.searchOpen, false)
      assert.equal(s.hidden, false)
      assert.equal(s.inspectorTab, "components")
      assert.equal(s.componentFamily, "inputs")
      assert.equal(s.inputKind, "Select")
      assert.equal(s.selectSize, "sm")
      assert.equal(s.pendingJump, null)

      const btnRes = nav.revealInspectMatch({
        family: "buttons",
        size: "lg",
        label: "Button · lg",
      })
      assert.equal(btnRes.announcement, "Inspecting Button · lg.")
      assert.equal(nav.getState().componentFamily, "buttons")
      assert.equal(nav.getState().buttonSize, "lg")
    }
  })

  it("enforces route defaults: clears inspecting, preserves expanded, closes search on Motifs/Colors, and opens /colors drawer only on desktop", () => {
    let viewportWidth = 1440
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => viewportWidth,
    })

    // Ordinary demo navigation preserves expanded and search while clearing inspecting
    nav.setExpanded(true)
    nav.setInspecting(true)
    nav.setSearchOpen(true)
    nav.setSearchTerm("radius")
    nav.setInspectorHidden(true)

    nav.navigate("Primitives")
    assert.equal(nav.getState().page, "Primitives")
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().expanded, true)
    assert.equal(nav.getState().searchOpen, true)
    assert.equal(nav.getState().searchTerm, "radius")
    assert.equal(nav.getState().hidden, true)

    // Motifs switches to Components -> Segmented, closes search, preserves expanded and hidden
    nav.setInspecting(true)
    nav.navigate("Motifs")
    assert.equal(nav.getState().page, "Motifs")
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().expanded, true)
    assert.equal(nav.getState().searchOpen, false)
    assert.equal(nav.getState().searchTerm, "")
    assert.equal(nav.getState().inspectorTab, "components")
    assert.equal(nav.getState().componentFamily, "segmented")
    assert.equal(nav.getState().hidden, true)

    // Desktop (> 820px) navigation to Colors auto-opens drawer, switches to Foundations -> Colors, opens Surface overrides, closes search, preserves expanded
    nav.setSearchOpen(true)
    nav.setInspecting(true)
    nav.setSurfaceOverridesOpen(false)
    nav.navigate("Colors")
    assert.equal(nav.getState().page, "Colors")
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().expanded, true)
    assert.equal(nav.getState().searchOpen, false)
    assert.equal(nav.getState().inspectorTab, "foundations")
    assert.equal(nav.getState().foundationSection, "colors")
    assert.equal(nav.getState().surfaceOverridesOpen, true)
    assert.equal(nav.getState().hidden, false)

    // Mobile (<= 820px) navigation to Colors does NOT auto-open a closed drawer
    viewportWidth = BREAKPOINT_DRAWER
    nav.navigate("Overview")
    nav.setInspectorHidden(true)
    nav.navigate("Colors")
    assert.equal(nav.getState().page, "Colors")
    assert.equal(nav.getState().hidden, true)
    assert.equal(nav.getState().expanded, true)

    // Embedded preview navigate works when not browsing, and popstate syncFromLocation avoids pushState
    const intents: HistoryIntent[] = []
    nav.subscribeHistory((intent) => intents.push(intent))
    nav.followPreviewRoute("Rental/villa-sol")
    assert.equal(nav.getState().route, "Rental/villa-sol")
    assert.equal(nav.getState().page, "Rental")
    assert.deepEqual(intents.at(-1), {
      mode: "push",
      target: {
        kind: "demo",
        page: "Rental",
        detail: "villa-sol",
        route: "Rental/villa-sol",
      },
    })

    const countBeforePop = intents.length
    nav.syncFromLocation({ pathname: "/primitives", search: "" })
    assert.equal(nav.getState().page, "Primitives")
    assert.equal(intents.length, countBeforePop)

    nav.syncFromLocation({ pathname: "/Overview", search: "" })
    assert.equal(nav.getState().page, "Overview")
    assert.deepEqual(intents.at(-1), {
      mode: "replace",
      target: { kind: "demo", page: "Overview", route: "Overview" },
    })
  })
})

describe("WorkspaceNavigation — Invariant 3 (orthogonal toggles, 5-level Escape, and 2-controller shortcuts)", () => {
  it("keeps toolbar toggles orthogonal and dismisses strictly one level per Escape press across all 5 levels", () => {
    let viewportWidth = 768 // mobile <= 820px
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => viewportWidth,
    })

    // Stack orthogonal toolbar modes: inspect + open drawer + search + fullscreen + active dialog
    nav.setExpanded(true)
    nav.setInspecting(true)
    nav.toggleInspector(true)
    nav.setSearchOpen(true)
    nav.setSearchTerm("border")
    nav.setExportOpen(true)

    assert.equal(nav.getState().expanded, true)
    assert.equal(nav.getState().inspecting, true)
    assert.equal(nav.getState().hidden, false)
    assert.equal(nav.getState().searchOpen, true)
    assert.equal(nav.getState().activeDialog, "export")

    // Level 0: defaultPrevented (inline inspector field) leaves everything intact
    assert.deepEqual(nav.handleEscape({ defaultPrevented: true }), {
      kind: "ignored",
    })
    assert.equal(nav.getState().inspecting, true)

    // Level 1a: open modal dialog in Studio leaves stacked modes intact, and closing an inactive dialog does not clear the active one
    nav.setImportOpen(false)
    assert.equal(nav.getState().activeDialog, "export")
    assert.deepEqual(nav.handleEscape({ popupOpen: false }), {
      kind: "ignored",
    })
    assert.equal(nav.getState().inspecting, true)
    nav.setExportOpen(false)
    assert.equal(nav.getState().activeDialog, null)
    nav.setImportOpen(true)
    assert.equal(nav.getState().activeDialog, "import")
    assert.deepEqual(nav.handleEscape({ popupOpen: false }), {
      kind: "ignored",
    })
    nav.setImportOpen(false)

    // Level 1b: open Base UI popup in Studio or preview leaves stacked modes intact
    assert.deepEqual(nav.handleEscape({ popupOpen: true }), {
      kind: "ignored",
    })
    assert.equal(nav.getState().inspecting, true)
    assert.equal(nav.getState().searchOpen, true)

    // Level 2: exits element inspect only
    assert.deepEqual(nav.handleEscape(), {
      kind: "exited-inspect",
      announcement: "Exited element inspect mode.",
    })
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().searchOpen, true)
    assert.equal(nav.getState().hidden, false)
    assert.equal(nav.getState().expanded, true)

    // Level 5 (when fullscreen hides the inspector): exits fullscreen before touching hidden search/drawer
    assert.deepEqual(nav.handleEscape(), {
      kind: "exited-fullscreen",
      announcement: "Exited full screen preview.",
    })
    assert.equal(nav.getState().expanded, false)
    assert.equal(nav.getState().searchOpen, true)
    assert.equal(nav.getState().hidden, false)

    // Level 3: closes now-visible token search only
    assert.deepEqual(nav.handleEscape(), {
      kind: "closed-search",
      announcement: "Closed token search.",
    })
    assert.equal(nav.getState().searchOpen, false)
    assert.equal(nav.getState().searchTerm, "")
    assert.equal(nav.getState().hidden, false)

    // Level 4: closes now-visible mobile drawer (<= 820px) with restoreFocus: true
    assert.deepEqual(nav.handleEscape(), {
      kind: "closed-drawer",
      announcement: "Closed inspector.",
      restoreFocus: true,
    })
    assert.equal(nav.getState().hidden, true)

    // Subsequent Escape is ignored
    assert.deepEqual(nav.handleEscape(), { kind: "ignored" })

    // On desktop (> 820px), Escape skips Level 4 (keeps drawer open) and exits fullscreen directly
    viewportWidth = 1440
    nav.setInspectorHidden(false)
    nav.setExpanded(true)
    assert.deepEqual(nav.handleEscape(), {
      kind: "exited-fullscreen",
      announcement: "Exited full screen preview.",
    })
    assert.equal(nav.getState().hidden, false)
    assert.equal(nav.getState().expanded, false)
  })

  it("clears inspecting on Cmd/Ctrl+K and Skip to inspector and delegates Undo/Redo to DraftSession", () => {
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 1440,
    })
    let canUndo = true
    let canRedo = false
    let undoCalls = 0
    let redoCalls = 0
    const draftSession: ShortcutDraftController = {
      getSnapshot: () => ({ canUndo, canRedo }),
      undo: () => {
        undoCalls++
        canUndo = false
        canRedo = true
      },
      redo: () => {
        redoCalls++
        canUndo = true
        canRedo = false
      },
    }

    // Cmd/Ctrl+K clears inspecting, browsing, expanded, opens drawer + search
    nav.setInspecting(true)
    nav.setExpanded(true)
    nav.setInspectorHidden(true)
    nav.navigate("Themes")
    nav.setInspecting(true)

    const k1 = keyEvent({ key: "k", ctrlKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(k1.event, nav, draftSession), {
      kind: "opened-search",
      alreadyOpen: false,
    })
    assert.equal(k1.wasPrevented(), true)
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().browsing, false)
    assert.equal(nav.getState().expanded, false)
    assert.equal(nav.getState().hidden, false)
    assert.equal(nav.getState().searchOpen, true)

    // Repeating Cmd+K while search is already open reports alreadyOpen: true and preserves query
    nav.setSearchTerm("primary")
    const k2 = keyEvent({ key: "K", metaKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(k2.event, nav, draftSession), {
      kind: "opened-search",
      alreadyOpen: true,
    })
    assert.equal(nav.getState().searchTerm, "primary")

    // Skip to inspector clears inspecting, browsing, expanded, and opens drawer
    nav.setInspecting(true)
    nav.setExpanded(true)
    nav.setInspectorHidden(true)
    nav.skipToInspector()
    assert.equal(nav.getState().inspecting, false)
    assert.equal(nav.getState().expanded, false)
    assert.equal(nav.getState().hidden, false)

    // Ctrl+Z -> Undo, Ctrl+Y -> Redo, Shift+Cmd+Z -> Redo
    const z1 = keyEvent({ key: "z", ctrlKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(z1.event, nav, draftSession), {
      kind: "undid",
      announcement: "Undid change.",
    })
    assert.equal(z1.wasPrevented(), true)
    assert.equal(undoCalls, 1)

    // Second Undo when canUndo=false still prevents default but ignores without calling undo
    const z2 = keyEvent({ key: "z", metaKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(z2.event, nav, draftSession), {
      kind: "ignored",
    })
    assert.equal(z2.wasPrevented(), true)
    assert.equal(undoCalls, 1)

    const y1 = keyEvent({ key: "y", ctrlKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(y1.event, nav, draftSession), {
      kind: "redid",
      announcement: "Redid change.",
    })
    assert.equal(redoCalls, 1)

    // Undo again then Shift+Meta+Z to Redo
    dispatchWorkspaceShortcut(
      keyEvent({ key: "z", metaKey: true }).event,
      nav,
      draftSession
    )
    const sz = keyEvent({ key: "Z", metaKey: true, shiftKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(sz.event, nav, draftSession), {
      kind: "redid",
      announcement: "Redid change.",
    })
    assert.equal(redoCalls, 2)

    // Editable targets and Alt-modified combos suppress shortcuts, while Escape still works when not defaultPrevented
    const editableUndo = keyEvent({
      key: "z",
      ctrlKey: true,
      isEditableTarget: true,
    })
    assert.deepEqual(
      dispatchWorkspaceShortcut(editableUndo.event, nav, draftSession),
      { kind: "ignored" }
    )
    assert.equal(editableUndo.wasPrevented(), false)

    const altK = keyEvent({ key: "k", ctrlKey: true, altKey: true })
    assert.deepEqual(dispatchWorkspaceShortcut(altK.event, nav, draftSession), {
      kind: "ignored",
    })
    assert.equal(altK.wasPrevented(), false)

    // Escape in an editable target that did NOT preventDefault (e.g. search box) still closes search
    const escInSearch = keyEvent({
      key: "Escape",
      isEditableTarget: true,
    })
    assert.deepEqual(
      dispatchWorkspaceShortcut(escInSearch.event, nav, draftSession),
      { kind: "closed-search", announcement: "Closed token search." }
    )
    assert.equal(escInSearch.wasPrevented(), true)
  })

  it("ignores invisible search or mobile drawer states in handleEscape when hidden, browsing, or fullscreen", () => {
    // 1. Search open while inspector is hidden must NOT consume Escape
    const navHidden = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 1440,
    })
    navHidden.setSearchOpen(true)
    navHidden.setSearchTerm("accent")
    navHidden.setInspectorHidden(true)
    assert.deepEqual(navHidden.handleEscape(), { kind: "ignored" })
    assert.equal(navHidden.getState().searchOpen, true)
    assert.equal(navHidden.getState().searchTerm, "accent")

    // 2. Search open while browsing /themes must NOT consume Escape
    const navBrowsing = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 1440,
    })
    navBrowsing.setSearchOpen(true)
    navBrowsing.navigate("Themes")
    assert.deepEqual(navBrowsing.handleEscape(), { kind: "ignored" })
    assert.equal(navBrowsing.getState().searchOpen, true)

    // 3. Fullscreen with search + open mobile drawer exits fullscreen first without closing invisible states
    const navFull = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 768,
    })
    navFull.toggleInspector(true)
    navFull.setSearchOpen(true)
    navFull.setExpanded(true)
    assert.deepEqual(navFull.handleEscape(), {
      kind: "exited-fullscreen",
      announcement: "Exited full screen preview.",
    })
    assert.equal(navFull.getState().expanded, false)
    assert.equal(navFull.getState().searchOpen, true)
    assert.equal(navFull.getState().hidden, false)
  })

  it("blocks global Cmd/Ctrl shortcuts behind open dialogs or popups and ignores Shift+Cmd/Ctrl+K", () => {
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 1440,
    })
    let undoCalls = 0
    let redoCalls = 0
    const draftSession: ShortcutDraftController = {
      getSnapshot: () => ({ canUndo: true, canRedo: true }),
      undo: () => {
        undoCalls += 1
        return true
      },
      redo: () => {
        redoCalls += 1
        return true
      },
    }

    // Shift+Cmd+K and Ctrl+Shift+K must not open search or preventDefault (DevTools console)
    for (const shiftK of [
      keyEvent({ key: "K", metaKey: true, shiftKey: true }),
      keyEvent({ key: "k", ctrlKey: true, shiftKey: true }),
    ]) {
      assert.deepEqual(
        dispatchWorkspaceShortcut(shiftK.event, nav, draftSession),
        { kind: "ignored" }
      )
      assert.equal(shiftK.wasPrevented(), false)
    }
    assert.equal(nav.getState().searchOpen, false)

    // Open dialog suppresses Cmd+K, Cmd+Z, Shift+Cmd+Z, and Ctrl+Y without preventDefault
    nav.setExportOpen(true)
    for (const ev of [
      keyEvent({ key: "k", metaKey: true }),
      keyEvent({ key: "z", metaKey: true }),
      keyEvent({ key: "Z", metaKey: true, shiftKey: true }),
      keyEvent({ key: "y", ctrlKey: true }),
    ]) {
      assert.deepEqual(dispatchWorkspaceShortcut(ev.event, nav, draftSession), {
        kind: "ignored",
      })
      assert.equal(ev.wasPrevented(), false)
    }
    nav.setExportOpen(false)

    // Open popup suppresses Cmd+K, Cmd+Z, Shift+Cmd+Z, and Ctrl+Y without preventDefault
    for (const ev of [
      keyEvent({ key: "k", ctrlKey: true, popupOpen: true }),
      keyEvent({ key: "z", ctrlKey: true, popupOpen: true }),
      keyEvent({ key: "z", metaKey: true, shiftKey: true, popupOpen: true }),
      keyEvent({ key: "y", ctrlKey: true, popupOpen: true }),
    ]) {
      assert.deepEqual(dispatchWorkspaceShortcut(ev.event, nav, draftSession), {
        kind: "ignored",
      })
      assert.equal(ev.wasPrevented(), false)
    }
    assert.equal(nav.getState().searchOpen, false)
    assert.equal(undoCalls, 0)
    assert.equal(redoCalls, 0)
  })

  it("classifies non-text inputs and nested contenteditable=false accurately in isEditableTarget", () => {
    type FakeEl = {
      readonly tag: string
      readonly attrs: Record<string, string>
      readonly parent: FakeEl | null
      readonly isContentEditable?: boolean
      readonly type?: string
      getAttribute(name: string): string | null
      closest(selector: string): FakeEl | null
    }

    const makeEl = (
      tag: string,
      attrs: Record<string, string> = {},
      parent: FakeEl | null = null,
      extra: { isContentEditable?: boolean; type?: string } = {}
    ): FakeEl => {
      const el: FakeEl = {
        tag: tag.toLowerCase(),
        attrs,
        parent,
        ...extra,
        getAttribute(name: string) {
          return Object.hasOwn(attrs, name) ? attrs[name] : null
        },
        closest(selector: string) {
          const parts = selector.split(",").map((s) => s.trim())
          let cur: FakeEl | null = el
          while (cur) {
            for (const part of parts) {
              if (part === "[contenteditable]") {
                if (Object.hasOwn(cur.attrs, "contenteditable")) return cur
              } else if (cur.tag === part) {
                return cur
              }
            }
            cur = cur.parent
          }
          return null
        },
      }
      return el
    }

    // Non-text inputs allow global shortcuts
    for (const nonTextType of [
      "color",
      "COLOR",
      "checkbox",
      "radio",
      "range",
      "button",
      "submit",
      "reset",
      "file",
      "hidden",
      "image",
    ]) {
      assert.equal(
        isEditableTarget(
          makeEl("input", { type: nonTextType }, null, {
            isContentEditable: false,
          })
        ),
        false,
        `expected <input type="${nonTextType}"> not to block shortcuts`
      )
    }

    // Text inputs, default input (no type), textarea, and select remain editable
    for (const textEl of [
      makeEl("input", {}),
      makeEl("input", { type: "text" }),
      makeEl("input", { type: "search" }),
      makeEl("input", { type: "number" }),
      makeEl("textarea", {}),
      makeEl("select", {}),
    ]) {
      assert.equal(isEditableTarget(textEl), true)
    }

    // Nested contenteditable="false" (and uppercase "FALSE") inside contenteditable="true" is NOT editable
    const outerEditable = makeEl("div", { contenteditable: "true" })
    const innerFalse = makeEl(
      "div",
      { contenteditable: "FALSE" },
      outerEditable
    )
    const nestedBtn = makeEl("button", {}, innerFalse)
    assert.equal(isEditableTarget(nestedBtn), false)

    // Direct child of contenteditable="true" (and plaintext-only / empty attribute) IS editable
    const innerSpan = makeEl("span", {}, outerEditable)
    assert.equal(isEditableTarget(innerSpan), true)
    const plainHost = makeEl("div", { contenteditable: "plaintext-only" })
    assert.equal(isEditableTarget(plainHost), true)
    const emptyHost = makeEl("div", { contenteditable: "" })
    assert.equal(isEditableTarget(emptyHost), true)

    // Explicit isContentEditable boolean takes precedence when present
    const nonEditableWithProp = makeEl("span", {}, outerEditable, {
      isContentEditable: false,
    })
    assert.equal(isEditableTarget(nonEditableWithProp), false)
    const editableWithProp = makeEl("div", {}, null, {
      isContentEditable: true,
    })
    assert.equal(isEditableTarget(editableWithProp), true)

    // Text-node-like target with parentElement unwraps cleanly
    assert.equal(isEditableTarget({ parentElement: innerSpan }), true)
    assert.equal(isEditableTarget(null), false)
  })
})

describe("WorkspaceNavigation — Invariant 4 (pendingJump lifecycle, selection survival, and scaleVisible)", () => {
  it("supersedes rapid jumps with monotonic IDs, ignores stale completions, preserves selection across tab switches, and auto-cancels on conflicts", () => {
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/colors", search: "" },
      getViewportWidth: () => 1440,
    })

    // Rapid successive Surface/Role jumps supersede earlier IDs monotonically
    nav.revealSurfaceRole("page", "control")
    const jump1 = nav.getState().pendingJump
    assert.ok(jump1 && jump1.kind === "surface-role")

    nav.revealSurfaceRole("dialog", "primary")
    const jump2 = nav.getState().pendingJump
    assert.ok(jump2 && jump2.kind === "surface-role")
    assert.ok(jump2.id > jump1.id)
    assert.deepEqual(nav.getState().selection, {
      zone: "dialog",
      key: "primary",
    })

    // Stale completion with jump1.id is rejected without clearing jump2
    assert.equal(nav.completePendingJump(jump1.id), false)
    assert.equal(nav.getState().pendingJump?.id, jump2.id)

    // Matching completion clears pendingJump
    assert.equal(nav.completePendingJump(jump2.id), true)
    assert.equal(nav.getState().pendingJump, null)

    // Selection survives inspector tab switches
    nav.setInspectorTab("components")
    assert.deepEqual(nav.getState().selection, {
      zone: "dialog",
      key: "primary",
    })
    nav.setInspectorTab("foundations")
    assert.deepEqual(nav.getState().selection, {
      zone: "dialog",
      key: "primary",
    })

    // Auto-cancellation on every conflicting transition:
    // 1. Manual drawer close
    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.setInspectorHidden(true)
    assert.equal(nav.getState().pendingJump, null)

    // 2. Inspector tab switch
    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.setInspectorTab("components")
    assert.equal(nav.getState().pendingJump, null)

    // 3. Section collapse and switch away from colors
    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.setFoundationSection("")
    assert.equal(nav.getState().pendingJump, null)

    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.setFoundationSection("focus")
    assert.equal(nav.getState().pendingJump, null)

    // 3b. Collapsing Surface overrides cancels surface-role jump
    nav.revealSurfaceRole("card", "border")
    assert.equal(nav.getState().pendingJump?.kind, "surface-role")
    nav.setSurfaceOverridesOpen(false)
    assert.equal(nav.getState().pendingJump, null)

    // 4. Search open
    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.setSearchOpen(true)
    assert.equal(nav.getState().pendingJump, null)

    // 5. /themes navigation
    nav.revealToken("ring")
    assert.ok(nav.getState().pendingJump !== null)
    nav.navigate("Themes")
    assert.equal(nav.getState().pendingJump, null)

    // 6. Tokens <-> Generated switch via cancelPendingJump()
    nav.revealSurfaceRole("menu", "hover")
    assert.ok(nav.getState().pendingJump !== null)
    nav.cancelPendingJump()
    assert.equal(nav.getState().pendingJump, null)
  })

  it("derives scaleVisible internally, skips notifications on no-op transitions, and compares slices with shallowEqual", () => {
    const nav = createWorkspaceNavigation({
      initialLocation: { pathname: "/", search: "" },
      getViewportWidth: () => 1440,
    })

    let notifications = 0
    const unsubscribe = nav.subscribe(() => {
      notifications++
    })

    const initialSnapshot = nav.getState()
    assert.equal(initialSnapshot.scaleVisible, false)

    // No-op transition does not replace snapshot or notify listeners
    nav.setButtonSize("default")
    nav.selectColor("page", "control")
    nav.setExpanded(false)
    assert.equal(notifications, 0)
    assert.equal(nav.getState(), initialSnapshot)

    // scaleVisible tracks Foundations -> Scale & Radius with Search closed
    nav.setFoundationSection("scale")
    assert.equal(nav.getState().scaleVisible, true)
    assert.equal(notifications, 1)

    nav.setSearchOpen(true)
    assert.equal(nav.getState().scaleVisible, false)

    nav.closeSearch()
    assert.equal(nav.getState().scaleVisible, true)

    nav.setInspectorTab("components")
    assert.equal(nav.getState().scaleVisible, false)

    // shallowEqual handles primitives, matching objects, mismatched keys, arrays vs objects, and NaN
    assert.equal(shallowEqual({ a: 1, b: "x" }, { a: 1, b: "x" }), true)
    assert.equal(shallowEqual({ a: 1, b: "x" }, { a: 1, b: "y" }), false)
    assert.equal(shallowEqual({ a: 1 }, { a: 1, b: undefined }), false)
    assert.equal(shallowEqual(NaN, NaN), true)
    assert.equal(shallowEqual(null, {}), false)
    assert.equal(shallowEqual<unknown>([], {}), false)
    assert.equal(shallowEqual<unknown>([1], { 0: 1 }), false)
    assert.equal(shallowEqual([1, 2], [1, 2]), true)

    // createCachedSelector preserves referential identity on memo hits, inline selector recreation, and unrelated updates
    const readSlice = createCachedSelector<{
      readonly page: string
      readonly expanded: boolean
    }>()
    let selectorCalls = 0
    const stableSelector = (s: ReturnType<typeof nav.getState>) => {
      selectorCalls += 1
      return { page: s.page, expanded: s.expanded }
    }
    const first = readSlice(nav.getState(), stableSelector, shallowEqual)
    const second = readSlice(nav.getState(), stableSelector, shallowEqual)
    assert.equal(second, first)
    assert.equal(selectorCalls, 1)

    // Fresh inline selector returning equal fields keeps cached reference
    const third = readSlice(
      nav.getState(),
      (s) => ({ page: s.page, expanded: s.expanded }),
      shallowEqual
    )
    assert.equal(third, first)

    // Unrelated navigation update changes state identity but keeps cached slice reference
    nav.setSearchTerm("border")
    const afterUnrelated = readSlice(
      nav.getState(),
      (s) => ({ page: s.page, expanded: s.expanded }),
      shallowEqual
    )
    assert.equal(afterUnrelated, first)

    // Relevant navigation update produces a new slice reference
    nav.setExpanded(true)
    const afterRelevant = readSlice(
      nav.getState(),
      (s) => ({ page: s.page, expanded: s.expanded }),
      shallowEqual
    )
    assert.notEqual(afterRelevant, first)
    assert.deepEqual(afterRelevant, { page: "Overview", expanded: true })

    unsubscribe()
  })
})
