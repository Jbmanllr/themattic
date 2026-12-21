import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  createPresetDraft,
  dots,
  resolveDraft,
  sameDraft,
  serializeStoredDraft,
  updatePlanRule,
  type Draft,
  type SurfacePlan,
  type Theme,
} from "@themattic/theme"
import {
  IMPORTED_THEME_LABEL,
  createDraftSession,
  draftThemeLabel,
  type CoalesceKey,
  type DraftStorage,
} from "../../src/shell/draftSession.ts"
import {
  createBrowserGestureAdapter,
  type GestureElementLike,
  type GestureFocusEventLike,
  type GesturePointerEventLike,
} from "../../src/shell/browserGestureAdapter.ts"

const knownThemes = new Set(["Linear", "Nova", "Luma", "Clay"])
const knownPalettes = new Set(["Default", "Bubblegum", "Amber Minimal"])

const samplePreset: Theme = {
  light: {
    background: "#ffffff",
    foreground: "#111111",
    primary: "#2563eb",
    "primary-foreground": "#ffffff",
    secondary: "#f3f4f6",
    "secondary-foreground": "#111111",
    muted: "#f3f4f6",
    "muted-foreground": "#525252",
    accent: "#eef2ff",
    "accent-foreground": "#1e3a8a",
    destructive: "#dc2626",
    "destructive-foreground": "#ffffff",
    card: "#fafafa",
    "card-foreground": "#111111",
    popover: "#ffffff",
    "popover-foreground": "#111111",
    border: "#d4d4d8",
    input: "#d4d4d8",
    ring: "#2563eb",
    radius: "0.5rem",
    "tm-spacing-x": "4px",
  },
  dark: {
    background: "#09090b",
    foreground: "#fafafa",
    primary: "#60a5fa",
    "primary-foreground": "#09090b",
    secondary: "#18181b",
    "secondary-foreground": "#fafafa",
    muted: "#18181b",
    "muted-foreground": "#a1a1aa",
    accent: "#27272a",
    "accent-foreground": "#fafafa",
    destructive: "#f87171",
    "destructive-foreground": "#09090b",
    card: "#111113",
    "card-foreground": "#fafafa",
    popover: "#18181b",
    "popover-foreground": "#fafafa",
    border: "#27272a",
    input: "#27272a",
    ring: "#60a5fa",
  },
}

const sampleCurve = {
  light: {
    control: [-3, 0] as [number, number],
    hover: [-4, 0] as [number, number],
    ink: [20, 0] as [number, number],
    muted: [40, 0] as [number, number],
    border: [-8, 0] as [number, number],
    actionHover: [-6, 0] as [number, number],
    field: [2, 0] as [number, number],
    fieldEdge: [-12, 0] as [number, number],
    fieldHover: [-8, 0] as [number, number],
    active: [-3, 0] as [number, number],
  },
  dark: {
    control: [5, 0] as [number, number],
    hover: [5, 0] as [number, number],
    ink: [90, 0] as [number, number],
    muted: [65, 0] as [number, number],
    border: [8, 0] as [number, number],
    actionHover: [5, 0] as [number, number],
    field: [7, 0] as [number, number],
    fieldEdge: [16, 0] as [number, number],
    fieldHover: [6, 0] as [number, number],
    active: [15, 0] as [number, number],
  },
}

function createHarness({
  initialRaw = null,
  readThrows = false,
  writeDraftThrows = false,
  writeRecoveryThrows = false,
}: {
  initialRaw?: string | null
  readThrows?: boolean
  writeDraftThrows?: boolean
  writeRecoveryThrows?: boolean
} = {}) {
  let storedDraft: string | null = initialRaw
  let storedRecovery: string | null = null
  let failRead = readThrows
  let failWriteDraft = writeDraftThrows
  let failWriteRecovery = writeRecoveryThrows
  const writes: Array<{ kind: "draft" | "recovery"; payload: string }> = []
  let now = 1_000
  let coalesceKey: CoalesceKey = null

  const storage: DraftStorage = {
    readDraft: () => {
      if (failRead) throw new Error("SecurityError: storage unavailable")
      return storedDraft
    },
    writeDraft: (payload) => {
      if (failWriteDraft) throw new Error("QuotaExceededError")
      storedDraft = payload
      writes.push({ kind: "draft", payload })
    },
    writeRecovery: (payload) => {
      if (failWriteRecovery) throw new Error("QuotaExceededError")
      storedRecovery = payload
      writes.push({ kind: "recovery", payload })
    },
  }

  const session = createDraftSession({
    defaultName: "Linear",
    knownThemes,
    knownPalettes,
    storage,
    clock: () => now,
    getCoalesceKey: () => coalesceKey,
  })

  const resolveCurrent = (profile = sampleCurve) =>
    resolveDraft({
      draft: session.getSnapshot().draft,
      source: samplePreset,
      profile,
    })

  return {
    session,
    resolveCurrent,
    getStoredDraft: () => storedDraft,
    getStoredRecovery: () => storedRecovery,
    writes,
    setNow: (ms: number) => {
      now = ms
    },
    advance: (ms: number) => {
      now += ms
    },
    setCoalesceKey: (key: CoalesceKey) => {
      coalesceKey = key
    },
    setFailRead: (v: boolean) => {
      failRead = v
    },
    setFailWriteDraft: (v: boolean) => {
      failWriteDraft = v
    },
    setFailWriteRecovery: (v: boolean) => {
      failWriteRecovery = v
    },
  }
}

describe("Studio createDraftSession store", () => {
  it("initializes cleanly, preserves snapshot identity across reads, and notifies subscribers only on change", () => {
    const { session, getStoredDraft } = createHarness()
    const snap0 = session.getSnapshot()
    assert.deepEqual(snap0.draft, createPresetDraft("Linear", "dark"))
    assert.equal(snap0.canUndo, false)
    assert.equal(snap0.canRedo, false)
    assert.equal(snap0.statusNotice, "")
    assert.equal(snap0.switchNotice, false)
    assert.equal(snap0.validationError, "")
    assert.equal(snap0.compareOriginal, false)
    assert.equal(session.getSnapshot(), snap0)
    assert.ok(getStoredDraft()?.includes('"Linear"'))

    let notifications = 0
    const unsubscribe = session.subscribe(() => {
      notifications += 1
    })

    // No-op calls do not notify or change snapshot
    assert.equal(session.setMode("dark"), false)
    assert.equal(session.setPalette(""), false)
    assert.equal(session.undo(), false)
    assert.equal(session.redo(), false)
    session.dismissStatusNotice()
    session.dismissSwitchNotice()
    session.clearValidationError()
    session.setCompareOriginal(false)
    assert.equal(notifications, 0)
    assert.equal(session.getSnapshot(), snap0)

    // Mutating call notifies once and replaces snapshot
    assert.equal(session.setMode("light"), true)
    assert.equal(notifications, 1)
    assert.notEqual(session.getSnapshot(), snap0)
    assert.equal(session.getSnapshot().draft.mode, "light")

    unsubscribe()
    session.setMode("dark")
    assert.equal(notifications, 1)
  })

  it("forces every discrete command onto a standalone Undo step even during an active slider gesture", () => {
    const discreteCommands: Array<{
      name: string
      run: (h: ReturnType<typeof createHarness>) => void
    }> = [
      {
        name: "switchPreset",
        run: (h) => {
          assert.equal(h.session.switchPreset("Nova").changed, true)
        },
      },
      {
        name: "importProject",
        run: (h) => {
          assert.equal(
            h.session.importProject(createPresetDraft("Luma", "light")),
            true
          )
        },
      },
      {
        name: "importCss (Replace)",
        run: (h) => {
          assert.equal(
            h.session.importCss({
              merge: false,
              importedBase: { light: { primary: "#0f766e" }, dark: {} },
              lightCount: 1,
              darkCount: 0,
            }),
            true
          )
        },
      },
      {
        name: "importCss (Merge)",
        run: (h) => {
          assert.equal(
            h.session.importCss({
              merge: true,
              theme: { light: { primary: "#0f766e" }, dark: {} },
              sourceDark: samplePreset.dark,
            }),
            true
          )
        },
      },
      {
        name: "setMode",
        run: (h) => {
          assert.equal(h.session.setMode("light"), true)
        },
      },
      {
        name: "toggleMode",
        run: (h) => {
          assert.equal(h.session.toggleMode(), "light")
        },
      },
      {
        name: "setPalette",
        run: (h) => {
          assert.equal(h.session.setPalette("Bubblegum"), true)
        },
      },
      {
        name: "setLink",
        run: (h) => {
          assert.equal(h.session.setLink("padding", false), true)
        },
      },
      {
        name: "reset",
        run: (h) => {
          assert.equal(h.session.reset(), true)
        },
      },
      {
        name: "resetToken",
        run: (h) => {
          const ctx = h.resolveCurrent()
          assert.equal(
            h.session.resetToken("radius", {
              source: samplePreset,
              base: ctx.base,
              actual: ctx.actual,
            }),
            true
          )
        },
      },
      {
        name: "resetToken (axis initial)",
        run: (h) => {
          const ctx = h.resolveCurrent()
          assert.equal(
            h.session.resetToken("tm-spacing-x", {
              source: samplePreset,
              base: ctx.base,
              actual: ctx.actual,
            }),
            true
          )
          assert.equal(
            h.session.getSnapshot().draft.edits.light["tm-spacing-x"],
            "initial"
          )
        },
      },
      {
        name: "toggleContextual",
        run: (h) => {
          const ctx = h.resolveCurrent()
          assert.equal(h.session.toggleContextual(false, ctx), true)
        },
      },
      {
        name: "applyContrastFix (tokens)",
        run: (h) => {
          const ctx = h.resolveCurrent()
          const res = h.session.applyContrastFix({
            kind: "tokens",
            changes: { primary: "#111111" },
            source: samplePreset,
            base: ctx.base,
            actual: ctx.actual,
          })
          assert.equal(res.ok && res.changed, true)
        },
      },
      {
        name: "applyContrastFix (surfacePlan)",
        run: (h) => {
          const ctx = h.resolveCurrent()
          const updated = updatePlanRule(ctx.plans.dark, "page", "onPrimary", {
            kind: "fixed",
            value: [100, 0, 0, 1],
          })
          assert.equal(updated.ok, true)
          const res = h.session.applyContrastFix({
            kind: "surfacePlan",
            mode: "dark",
            plan: updated.plan,
            contextual: ctx.contextual,
            seeds: ctx.seeds,
          })
          assert.equal(res.ok && res.changed, true)
        },
      },
    ]

    for (const cmd of discreteCommands) {
      const h = createHarness()
      const dragSymbol = Symbol("slider-drag")
      h.setCoalesceKey({ kind: "gesture", token: dragSymbol })

      // Step 1: start a continuous slider edit while holding the pointer drag
      const ctx0 = h.resolveCurrent()
      const drag1 = h.session.editTokens(
        { radius: "12px" },
        { source: samplePreset, base: ctx0.base, actual: ctx0.actual }
      )
      assert.equal(drag1.ok && drag1.changed, true, cmd.name)
      const afterDrag1 = h.session.getSnapshot().draft

      // Step 2: run discrete command while the EXACT same gesture symbol is still active
      cmd.run(h)
      const afterDiscrete = h.session.getSnapshot().draft
      assert.equal(
        sameDraft(afterDiscrete, afterDrag1),
        false,
        `${cmd.name} should mutate draft`
      )

      // Step 3: continue moving slider under the same gesture symbol — must NOT join step 2
      const ctx2 = h.resolveCurrent()
      const drag2 = h.session.editTokens(
        { radius: "24px" },
        { source: samplePreset, base: ctx2.base, actual: ctx2.actual }
      )
      assert.equal(drag2.ok && drag2.changed, true, cmd.name)

      // Undo #1 reverts step 3 -> lands on discrete result
      assert.equal(h.session.undo(), true, `${cmd.name} undo #1`)
      assert.equal(
        sameDraft(h.session.getSnapshot().draft, afterDiscrete),
        true,
        `${cmd.name} undo #1 lands on discrete result`
      )

      // Undo #2 reverts step 2 -> lands on pre-discrete drag result
      assert.equal(h.session.undo(), true, `${cmd.name} undo #2`)
      assert.equal(
        sameDraft(h.session.getSnapshot().draft, afterDrag1),
        true,
        `${cmd.name} undo #2 lands on pre-discrete drag`
      )

      // Undo #3 reverts step 1 -> lands on pristine initial draft
      assert.equal(h.session.undo(), true, `${cmd.name} undo #3`)
      assert.equal(
        h.session.getSnapshot().canUndo,
        false,
        `${cmd.name} undo #3 reaches initial draft`
      )
    }

    // Dedicated check: resetToken("tm-page-image") clears tm-page-period in one discrete step
    const hDots = createHarness()
    const input = { id: "page-texture" }
    hDots.setCoalesceKey({ kind: "input", token: input })
    const ctxDots0 = hDots.resolveCurrent()
    hDots.session.editTokens(
      { "tm-page-image": dots },
      { source: samplePreset, base: ctxDots0.base, actual: ctxDots0.actual }
    )
    const ctxDots1 = hDots.resolveCurrent()
    assert.equal(ctxDots1.actual["tm-page-period"], "4px")
    assert.equal(
      hDots.session.resetToken("tm-page-image", {
        source: samplePreset,
        base: ctxDots1.base,
        actual: ctxDots1.actual,
      }),
      true
    )
    assert.equal(
      hDots.session.getSnapshot().draft.edits.dark["tm-page-image"],
      undefined
    )
    assert.equal(
      hDots.session.getSnapshot().draft.edits.dark["tm-page-period"],
      undefined
    )
    // Undo #1 restores both dots and tm-page-period, proving resetToken did NOT coalesce with editTokens
    assert.equal(hDots.session.undo(), true)
    assert.equal(
      hDots.session.getSnapshot().draft.edits.dark["tm-page-image"],
      dots
    )
    assert.equal(
      hDots.session.getSnapshot().draft.edits.dark["tm-page-period"],
      "4px"
    )
  })

  it("coalesces continuous editTokens and updateSurfacePlan by gesture symbol or <650ms input window, drops empty away-and-back steps, and caps history at 80 steps", () => {
    const h = createHarness()

    // 1. Active gesture symbol coalesces across long pauses (> 650ms)
    const dragA = Symbol("drag-a")
    h.setCoalesceKey({ kind: "gesture", token: dragA })
    const ctx = h.resolveCurrent()
    h.session.editTokens(
      { radius: "10px" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    h.advance(10_000)
    h.session.editTokens(
      { radius: "16px" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, "16px")
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, undefined)
    assert.equal(h.session.getSnapshot().canUndo, false)

    // 2. Separate gesture symbols (< 650ms apart) stay distinct Undo steps
    h.setCoalesceKey({ kind: "gesture", token: Symbol("drag-1") })
    h.session.editTokens(
      { radius: "10px" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    h.advance(50)
    h.setCoalesceKey({ kind: "gesture", token: Symbol("drag-2") })
    h.session.editTokens(
      { radius: "20px" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, "10px")
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, undefined)

    // 3. Same input object coalesces strictly under 650ms, splits at >= 650ms, and splits across objects
    const inputA = { id: "contrast" }
    const inputB = { id: "radius" }
    h.setCoalesceKey({ kind: "input", token: inputA })
    const r0 = h.resolveCurrent()
    const plan99: SurfacePlan = { ...r0.seeds.dark, contrast: 99 }
    const plan98: SurfacePlan = { ...r0.seeds.dark, contrast: 98 }
    const plan97: SurfacePlan = { ...r0.seeds.dark, contrast: 97 }

    assert.equal(h.session.updateSurfacePlan("dark", plan99, r0), true)
    h.advance(649)
    assert.equal(h.session.updateSurfacePlan("dark", plan98, r0), true)
    h.advance(650) // Exact 650ms boundary starts a new step
    assert.equal(h.session.updateSurfacePlan("dark", plan97, r0), true)

    // Undo #1 reverts 97 -> 98 (split at 650ms)
    assert.equal(h.session.undo(), true)
    assert.equal(
      h.session.getSnapshot().draft.surfacePlans?.default?.dark?.contrast,
      98
    )
    // Undo #2 reverts coalesced 99+98 -> pristine
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().draft.surfacePlans, undefined)
    assert.equal(h.session.getSnapshot().canUndo, false)

    // Different input objects split even at 10ms
    h.setCoalesceKey({ kind: "input", token: inputA })
    h.session.updateSurfacePlan("dark", plan99, r0)
    h.advance(10)
    h.setCoalesceKey({ kind: "input", token: inputB })
    h.session.editTokens(
      { radius: "14px" },
      { source: samplePreset, base: r0.base, actual: r0.actual }
    )
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, undefined)
    assert.equal(
      h.session.getSnapshot().draft.surfacePlans?.default?.dark?.contrast,
      99
    )
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().canUndo, false)

    // 4. Away-and-back returns to step start -> drops empty step, clears coalesce key, notifies twice
    h.setCoalesceKey({ kind: "input", token: inputA })
    let awayNotifications = 0
    const unsubAway = h.session.subscribe(() => {
      awayNotifications += 1
    })
    assert.equal(h.session.updateSurfacePlan("dark", plan99, r0), true)
    assert.equal(h.session.getSnapshot().canUndo, true)
    h.advance(50)
    assert.equal(h.session.updateSurfacePlan("dark", r0.seeds.dark, r0), true)
    assert.equal(h.session.getSnapshot().canUndo, false)
    assert.equal(h.session.getSnapshot().canRedo, false)
    assert.equal(awayNotifications, 2)
    unsubAway()

    // Very next move in the same input run starts a fresh step
    h.advance(50)
    assert.equal(h.session.updateSurfacePlan("dark", plan99, r0), true)
    assert.equal(h.session.getSnapshot().canUndo, true)
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().canUndo, false)

    // 5. 80-step Undo cap
    h.setCoalesceKey(null)
    for (let i = 1; i <= 85; i++) {
      h.session.editTokens(
        { radius: `${i}px` },
        { source: samplePreset, base: r0.base, actual: r0.actual }
      )
    }
    let undoCount = 0
    while (h.session.undo()) undoCount += 1
    assert.equal(undoCount, 80)
    assert.equal(h.session.getSnapshot().draft.edits.light.radius, "5px")
  })

  it("preserves Redo stack and snapshot identity on no-op transitions including unchanged Project re-imports across Live Bug 1 triggers", () => {
    const h = createHarness()
    const ctx = h.resolveCurrent()

    // Set up a Draft with edits, unlinked axis, and edited Surface plan
    h.session.editTokens(
      { primary: "#2563eb", radius: "0.75rem" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    h.session.setLink("padding", false)
    const editedPlan: SurfacePlan = { ...ctx.seeds.dark, contrast: 112 }
    h.session.updateSurfacePlan("dark", editedPlan, ctx)

    // Make one more edit and Undo so Redo is populated
    h.session.setMode("light")
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().canRedo, true)

    const beforeNoOps = h.session.getSnapshot()
    const current = beforeNoOps.draft

    // 1. Live Bug 1: Re-import structurally identical Project with permuted keys, explicit true links, and curve metadata
    const permutedReimport: Draft = {
      links: { gap: true, spacing: true, padding: false },
      surfacePlans: {
        default: {
          dark: {
            ...editedPlan,
            curve: sampleCurve,
          },
          enabled: true,
        },
      },
      edits: {
        dark: { ...current.edits.dark },
        light: { radius: "0.75rem" },
      },
      mode: "dark",
      palette: "",
      source: { name: "Linear", kind: "preset" },
    }
    assert.equal(h.session.importProject(permutedReimport), false)
    assert.equal(h.session.getSnapshot().canRedo, true)
    assert.equal(h.session.getSnapshot(), beforeNoOps)

    // 2. Same-Preset pick preserves edits, Redo, and snapshot identity
    assert.deepEqual(h.session.switchPreset("Linear"), {
      changed: false,
      replacesEdits: false,
    })
    assert.equal(h.session.getSnapshot().canRedo, true)
    assert.equal(h.session.getSnapshot(), beforeNoOps)

    // 3. Unchanged CSS merge re-import preserves Redo and snapshot identity
    assert.equal(
      h.session.importCss({
        merge: true,
        theme: { light: { radius: "0.75rem" }, dark: { primary: "#2563eb" } },
        sourceDark: samplePreset.dark,
      }),
      false
    )
    assert.equal(h.session.getSnapshot().canRedo, true)
    assert.equal(h.session.getSnapshot(), beforeNoOps)

    // 4. Unchanged mode, palette, link, invalid editTokens, and unknown preset/palette are no-ops
    assert.equal(h.session.setMode("dark"), false)
    assert.equal(h.session.setPalette(""), false)
    assert.equal(h.session.setPalette("NoSuchPalette"), false)
    assert.equal(h.session.switchPreset("NoSuchPreset").changed, false)
    assert.equal(h.session.setLink("spacing", true), false)
    const bad = h.session.editTokens(
      { primary: "not-a-color(" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    assert.equal(bad.ok, false)
    assert.equal(h.session.getSnapshot().canRedo, true)
    assert.equal(h.session.getSnapshot(), beforeNoOps)

    // 5. Canonical setLink re-link removes key and collapses links to undefined
    assert.equal(h.session.setLink("padding", true), true)
    assert.equal(h.session.getSnapshot().draft.links, undefined)
  })

  it("manages switchNotice and compareOriginal lifecycles cleanly without altering draft on UI-only toggles", () => {
    const h = createHarness()
    const ctx = h.resolveCurrent()

    // Switching from pristine Preset shows NO switchNotice
    assert.deepEqual(h.session.switchPreset("Nova"), {
      changed: true,
      replacesEdits: false,
    })
    assert.equal(h.session.getSnapshot().switchNotice, false)

    // Toggle compareOriginal keeps draft unchanged, and clears on any mutation, Undo, or Redo
    const draftBeforeCompare = h.session.getSnapshot().draft
    h.session.setCompareOriginal(true)
    assert.equal(h.session.getSnapshot().compareOriginal, true)
    assert.equal(h.session.getSnapshot().draft, draftBeforeCompare)

    // Mutation clears compareOriginal
    h.session.editTokens(
      { primary: "#0f766e" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )
    assert.equal(h.session.getSnapshot().compareOriginal, false)

    // Switching away from edited Preset shows switchNotice
    assert.deepEqual(h.session.switchPreset("Luma"), {
      changed: true,
      replacesEdits: true,
    })
    assert.equal(h.session.getSnapshot().switchNotice, true)

    // Dismissing switchNotice clears it without altering draft
    const draftBeforeDismiss = h.session.getSnapshot().draft
    h.session.dismissSwitchNotice()
    assert.equal(h.session.getSnapshot().switchNotice, false)
    assert.equal(h.session.getSnapshot().draft, draftBeforeDismiss)

    // Undo restores Nova + edits; switching again re-shows switchNotice; Undo clears switchNotice and compareOriginal
    h.session.setCompareOriginal(true)
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().compareOriginal, false)
    assert.deepEqual(h.session.switchPreset("Luma"), {
      changed: true,
      replacesEdits: true,
    })
    assert.equal(h.session.getSnapshot().switchNotice, true)
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().switchNotice, false)

    // Redo clears compareOriginal too
    h.session.setCompareOriginal(true)
    assert.equal(h.session.redo(), true)
    assert.equal(h.session.getSnapshot().compareOriginal, false)
    assert.equal(h.session.getSnapshot().switchNotice, false)

    // Switching away from an Imported Theme shows switchNotice, while importProject/importCss do not
    h.session.importCss({
      merge: false,
      importedBase: { light: { primary: "#1a56db" }, dark: {} },
      lightCount: 1,
      darkCount: 0,
    })
    assert.equal(h.session.getSnapshot().switchNotice, false)
    assert.deepEqual(h.session.switchPreset("Nova"), {
      changed: true,
      replacesEdits: true,
    })
    assert.equal(h.session.getSnapshot().switchNotice, true)
    // Any subsequent mutation clears switchNotice
    h.session.setMode("dark")
    assert.equal(h.session.getSnapshot().switchNotice, false)
  })

  it("backs up corrupt payloads without clobbering on quota failure, pauses autosave until first mutation, and persists after Undo back to initial", () => {
    // 1. Corrupt draft with working recovery storage
    const corruptRaw = "{not-valid-json!!!"
    const h1 = createHarness({ initialRaw: corruptRaw })
    assert.deepEqual(
      h1.session.getSnapshot().draft,
      createPresetDraft("Linear", "dark")
    )
    assert.match(
      h1.session.getSnapshot().statusNotice,
      /saved to recovery storage/i
    )
    assert.equal(h1.getStoredRecovery(), corruptRaw)
    // Autosave paused: corrupt main slot untouched on boot, dismiss, and no-op
    assert.equal(h1.getStoredDraft(), corruptRaw)
    h1.session.dismissStatusNotice()
    assert.equal(h1.session.getSnapshot().statusNotice, "")
    assert.equal(h1.session.setMode("dark"), false)
    assert.equal(h1.getStoredDraft(), corruptRaw)

    // First mutating edit resumes autosave
    assert.equal(h1.session.setMode("light"), true)
    assert.notEqual(h1.getStoredDraft(), corruptRaw)
    assert.ok(h1.getStoredDraft()?.includes('"mode":"light"'))
    assert.equal(h1.getStoredRecovery(), corruptRaw)

    // Undoing back to initial draft MUST still persist the undone dark state
    assert.equal(h1.session.undo(), true)
    assert.ok(h1.getStoredDraft()?.includes('"mode":"dark"'))
    assert.equal(h1.getStoredRecovery(), corruptRaw)

    // 2. Quota-blocked recovery latch: corrupt main slot is NEVER overwritten until backup succeeds
    const h2 = createHarness({
      initialRaw: corruptRaw,
      writeRecoveryThrows: true,
    })
    assert.match(h2.session.getSnapshot().statusNotice, /could not/i)
    assert.doesNotMatch(
      h2.session.getSnapshot().statusNotice,
      /saved to recovery storage/i
    )
    assert.equal(h2.getStoredRecovery(), null)
    assert.equal(h2.getStoredDraft(), corruptRaw)

    // Edit #1 while recovery still fails keeps edit in memory and leaves corrupt payload intact
    assert.equal(h2.session.setMode("light"), true)
    assert.equal(h2.session.getSnapshot().draft.mode, "light")
    assert.equal(h2.getStoredDraft(), corruptRaw)
    assert.equal(h2.getStoredRecovery(), null)

    // Once quota frees, Edit #2 backs up recovery FIRST, updates notice, THEN writes draft
    h2.setFailWriteRecovery(false)
    assert.equal(h2.session.setMode("dark"), true)
    assert.equal(h2.getStoredRecovery(), corruptRaw)
    assert.ok(h2.getStoredDraft()?.includes('"mode":"dark"'))
    assert.match(
      h2.session.getSnapshot().statusNotice,
      /saved to recovery storage/i
    )
    assert.deepEqual(
      h2.writes.map((w) => w.kind),
      ["recovery", "draft"]
    )

    // 3. Oversized corrupt payload is truncated to <= 256 KiB UTF-8 before backup
    const oversized = "🎨".repeat(100_000)
    const h3 = createHarness({ initialRaw: oversized })
    const savedRecovery = h3.getStoredRecovery()
    assert.ok(savedRecovery)
    assert.equal(Buffer.byteLength(savedRecovery, "utf8"), 256 * 1024)
  })

  it("handles sanitized stored Drafts, storage unavailability, and write quota failures without losing in-memory editing", () => {
    // 1. Sanitized stored Draft prunes invalid tokens and unknown palette / surfacePlans keys
    const dirtyRaw = serializeStoredDraft({
      source: { kind: "preset", name: "Linear" },
      palette: "RetiredPalette",
      mode: "light",
      edits: {
        light: {
          primary: "#2563eb",
          radius: "12px; color:red",
        },
        dark: {},
      },
      surfacePlans: {
        RetiredPalette: { enabled: true },
        default: { enabled: true },
      },
    })
    const h1 = createHarness({ initialRaw: dirtyRaw })
    assert.equal(h1.session.getSnapshot().draft.palette, "")
    assert.deepEqual(h1.session.getSnapshot().draft.edits.light, {
      primary: "#2563eb",
    })
    assert.deepEqual(
      Object.keys(h1.session.getSnapshot().draft.surfacePlans ?? {}),
      ["default"]
    )
    assert.match(
      h1.session.getSnapshot().statusNotice,
      /Removed 1 invalid CSS declaration.*Unknown palette was reset/
    )
    const draftBeforeDismiss = h1.session.getSnapshot().draft
    h1.session.dismissStatusNotice()
    assert.equal(h1.session.getSnapshot().statusNotice, "")
    assert.equal(h1.session.getSnapshot().draft, draftBeforeDismiss)

    // 2. Storage unavailable at boot warns once and keeps editing working in memory
    const h2 = createHarness({ readThrows: true, writeDraftThrows: true })
    assert.match(
      h2.session.getSnapshot().statusNotice,
      /Browser storage is unavailable.*themattic\.json/i
    )
    h2.session.dismissStatusNotice()
    assert.equal(h2.session.setMode("light"), true)
    assert.equal(h2.session.getSnapshot().draft.mode, "light")
    assert.equal(h2.session.getSnapshot().statusNotice, "")

    // 3. Write quota failure during an edit warns once and keeps in-memory editing active
    const h3 = createHarness()
    h3.setFailWriteDraft(true)
    assert.equal(h3.session.setMode("light"), true)
    assert.match(
      h3.session.getSnapshot().statusNotice,
      /Browser storage is full or unavailable.*themattic\.json/i
    )
    h3.session.dismissStatusNotice()
    assert.equal(h3.session.setMode("dark"), true)
    assert.equal(h3.session.getSnapshot().draft.mode, "dark")
    assert.equal(h3.session.getSnapshot().statusNotice, "")
  })

  it("auto-clears validationError on undo, redo, reset, preset switch, mode/palette change, and valid edits", () => {
    const h = createHarness()
    const ctx = h.resolveCurrent()

    // Create a baseline edit so undo/redo/reset have history
    h.session.editTokens(
      { primary: "#0f766e" },
      { source: samplePreset, base: ctx.base, actual: ctx.actual }
    )

    // 1. Undo clears validationError
    h.session.setValidationError("Invalid color value.")
    assert.equal(
      h.session.getSnapshot().validationError,
      "Invalid color value."
    )
    assert.equal(h.session.undo(), true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 2. Redo clears validationError
    h.session.setValidationError("Invalid color value.")
    assert.equal(h.session.redo(), true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 3. Reset clears validationError
    h.session.setValidationError("Invalid color value.")
    assert.equal(h.session.reset(), true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 4. Preset switch clears validationError
    h.session.setValidationError("Invalid color value.")
    assert.equal(h.session.switchPreset("Nova").changed, true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 5. Palette & mode changes clear validationError
    h.session.setValidationError("Invalid color value.")
    assert.equal(h.session.setPalette("Bubblegum"), true)
    assert.equal(h.session.getSnapshot().validationError, "")

    h.session.setValidationError("Invalid color value.")
    assert.equal(h.session.setMode("light"), true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 6. Rejected invalid editTokens leaves validationError intact
    const ctxNow = h.resolveCurrent()
    h.session.setValidationError("Invalid color value.")
    const rejected = h.session.editTokens(
      { primary: "not-a-color(" },
      { source: samplePreset, base: ctxNow.base, actual: ctxNow.actual }
    )
    assert.equal(rejected.ok, false)
    assert.equal(
      h.session.getSnapshot().validationError,
      "Invalid color value."
    )

    // 7. Valid edit returning to unchanged value still clears validationError
    const okUnchanged = h.session.editTokens(
      { radius: samplePreset.light.radius },
      { source: samplePreset, base: ctxNow.base, actual: ctxNow.actual }
    )
    assert.equal(okUnchanged.ok, true)
    assert.equal(h.session.getSnapshot().validationError, "")

    // 8. importProject and importCss clear validationError (both mutating and no-op)
    h.session.setValidationError("Invalid color value.")
    assert.equal(
      h.session.importProject(createPresetDraft("Luma", "light")),
      true
    )
    assert.equal(h.session.getSnapshot().validationError, "")

    h.session.setValidationError("Invalid color value.")
    assert.equal(
      h.session.importProject(createPresetDraft("Luma", "light")),
      false
    )
    assert.equal(h.session.getSnapshot().validationError, "")

    h.session.setValidationError("Invalid color value.")
    assert.equal(
      h.session.importCss({
        merge: false,
        importedBase: { light: { primary: "#0f766e" }, dark: {} },
        lightCount: 1,
        darkCount: 0,
      }),
      true
    )
    assert.equal(h.session.getSnapshot().validationError, "")

    h.session.setValidationError("Invalid color value.")
    assert.equal(
      h.session.importCss({
        merge: false,
        importedBase: { light: { primary: "#0f766e" }, dark: {} },
        lightCount: 1,
        darkCount: 0,
      }),
      false
    )
    assert.equal(h.session.getSnapshot().validationError, "")

    // 9. Manual clearValidationError clears and is idempotent
    h.session.setValidationError("Copy manually.")
    assert.equal(h.session.getSnapshot().validationError, "Copy manually.")
    h.session.clearValidationError()
    const clearedSnap = h.session.getSnapshot()
    assert.equal(clearedSnap.validationError, "")
    h.session.clearValidationError()
    assert.equal(h.session.getSnapshot(), clearedSnap)
  })

  it("draftThemeLabel returns the Preset name or IMPORTED_THEME_LABEL for imported Draft sources", () => {
    assert.equal(IMPORTED_THEME_LABEL, "Imported")
    assert.equal(draftThemeLabel({ kind: "preset", name: "Linear" }), "Linear")
    assert.equal(
      draftThemeLabel({
        kind: "imported",
        theme: { light: { primary: "#2563eb" }, dark: {} },
      }),
      IMPORTED_THEME_LABEL
    )
  })

  it("treats whitespace-only stored drafts as empty, warns on edit after dismissing quota-failed recovery, and omits wrong preset name on late recovery", () => {
    // 1. Whitespace-only stored draft boots cleanly without recovery backup or error notice
    const hEmpty = createHarness({ initialRaw: "   \n\t  " })
    assert.deepEqual(
      hEmpty.session.getSnapshot().draft,
      createPresetDraft("Linear", "dark")
    )
    assert.equal(hEmpty.session.getSnapshot().statusNotice, "")
    assert.equal(hEmpty.getStoredRecovery(), null)

    // 2. Corrupt draft + quota-blocked recovery: dismissing boot notice must NOT silence edit save warnings
    const corruptRaw = "{corrupt-json"
    const hQuota = createHarness({
      initialRaw: corruptRaw,
      writeRecoveryThrows: true,
    })
    assert.match(hQuota.session.getSnapshot().statusNotice, /could not/i)
    hQuota.session.dismissStatusNotice()
    assert.equal(hQuota.session.getSnapshot().statusNotice, "")

    // Switching presets while recovery still fails surfaces storage-full warning instead of silent failure
    assert.equal(hQuota.session.switchPreset("Nova").changed, true)
    assert.match(
      hQuota.session.getSnapshot().statusNotice,
      /Browser storage is full or unavailable/i
    )
    assert.equal(hQuota.getStoredDraft(), corruptRaw)
    assert.equal(hQuota.getStoredRecovery(), null)

    // Once quota frees after switching to Nova, late recovery must NOT claim "Previewing Linear"
    hQuota.setFailWriteRecovery(false)
    assert.equal(hQuota.session.setMode("light"), true)
    assert.equal(hQuota.getStoredRecovery(), corruptRaw)
    assert.ok(hQuota.getStoredDraft()?.includes('"Nova"'))
    assert.match(
      hQuota.session.getSnapshot().statusNotice,
      /saved to recovery storage/i
    )
    assert.doesNotMatch(
      hQuota.session.getSnapshot().statusNotice,
      /Previewing Linear/i
    )
  })

  it("clears validationError consistently on no-op updateSurfacePlan, toggleContextual, switchPreset, setMode, setPalette, setLink, and reset", () => {
    const h = createHarness()
    const ctx = h.resolveCurrent()

    const assertNoOpClearsError = (label: string, run: () => void) => {
      h.session.setValidationError(`stale error before ${label}`)
      assert.equal(
        h.session.getSnapshot().validationError,
        `stale error before ${label}`
      )
      run()
      assert.equal(
        h.session.getSnapshot().validationError,
        "",
        `${label} no-op should clear validationError`
      )
    }

    assertNoOpClearsError("updateSurfacePlan", () => {
      assert.equal(
        h.session.updateSurfacePlan("dark", ctx.seeds.dark, ctx),
        false
      )
    })
    assertNoOpClearsError("toggleContextual", () => {
      assert.equal(h.session.toggleContextual(ctx.contextual, ctx), false)
    })
    assertNoOpClearsError("switchPreset", () => {
      assert.deepEqual(h.session.switchPreset("Linear"), {
        changed: false,
        replacesEdits: false,
      })
    })
    assertNoOpClearsError("setMode", () => {
      assert.equal(h.session.setMode("dark"), false)
    })
    assertNoOpClearsError("setPalette", () => {
      assert.equal(h.session.setPalette(""), false)
    })
    assertNoOpClearsError("setLink", () => {
      assert.equal(h.session.setLink("spacing", true), false)
    })
    assertNoOpClearsError("reset", () => {
      assert.equal(h.session.reset(), false)
    })
  })

  it("uses opaque WeakMap symbols for focused inputs and clears detached slider gestures in createBrowserGestureAdapter", () => {
    const listeners = new Map<string, Set<(event: unknown) => void>>()
    let activeElement: GestureElementLike | null = null
    const body = { contains: () => false }

    const makeFakeElement = ({
      matchesSelector = false,
      sliderAncestor = null as GestureElementLike | null,
    } = {}): GestureElementLike & { isConnected: boolean } => {
      const el: GestureElementLike & { isConnected: boolean } = {
        isConnected: true,
        contains(other: unknown) {
          return other === el
        },
        closest(selector: string) {
          if (selector === '[data-slot="slider"]') {
            return sliderAncestor ?? (matchesSelector ? el : null)
          }
          return null
        },
        matches() {
          return matchesSelector
        },
      }
      return el
    }

    const adapter = createBrowserGestureAdapter({
      doc: {
        get activeElement() {
          return activeElement
        },
        body,
      },
      win: {
        addEventListener(type, listener) {
          let set = listeners.get(type)
          if (!set) {
            set = new Set()
            listeners.set(type, set)
          }
          set.add(listener as (event: unknown) => void)
        },
        removeEventListener(type, listener) {
          listeners.get(type)?.delete(listener as (event: unknown) => void)
        },
      },
    })

    const detach = adapter.attach()
    try {
      const emit = (type: string, event: unknown) => {
        for (const fn of listeners.get(type) ?? []) fn(event)
      }

      // 1. Focused input returns an opaque symbol (never the DOM Element), stable per element
      const inputA = makeFakeElement({ matchesSelector: true })
      const inputB = makeFakeElement({ matchesSelector: true })
      activeElement = inputA
      const keyA1 = adapter.getCoalesceKey()
      const keyA2 = adapter.getCoalesceKey()
      assert.equal(keyA1?.kind, "input")
      assert.equal(typeof keyA1?.token, "symbol")
      assert.notEqual(keyA1?.token, inputA)
      assert.equal(keyA2?.token, keyA1?.token)

      activeElement = inputB
      const keyB = adapter.getCoalesceKey()
      assert.equal(keyB?.kind, "input")
      assert.equal(typeof keyB?.token, "symbol")
      assert.notEqual(keyB?.token, keyA1?.token)

      // 2. Active slider gesture returns gesture symbol while connected, then clears when slider detaches
      const slider = makeFakeElement({ matchesSelector: true })
      activeElement = slider
      const pointerDown: GesturePointerEventLike = {
        isPrimary: true,
        target: slider,
      }
      emit("pointerdown", pointerDown)

      const gestureKey = adapter.getCoalesceKey()
      assert.equal(gestureKey?.kind, "gesture")
      assert.equal(typeof gestureKey?.token, "symbol")

      // Detach slider before pointerup -> gesture clears and falls back cleanly without retaining slider
      slider.isConnected = false
      activeElement = null
      assert.equal(adapter.getCoalesceKey(), null)

      // Re-attach another slider, detach it, and confirm focusin also clears detached gesture safely
      const slider2 = makeFakeElement({ matchesSelector: true })
      activeElement = slider2
      emit("pointerdown", { isPrimary: true, target: slider2 })
      assert.equal(adapter.getCoalesceKey()?.kind, "gesture")
      slider2.isConnected = false
      const focusEvent: GestureFocusEventLike = { target: inputA }
      emit("focusin", focusEvent)
      activeElement = inputA
      const afterDetach = adapter.getCoalesceKey()
      assert.equal(afterDetach?.kind, "input")
      assert.equal(afterDetach?.token, keyA1?.token)
    } finally {
      detach()
    }
  })
})
