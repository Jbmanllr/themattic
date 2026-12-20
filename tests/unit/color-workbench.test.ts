import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  seedPlans,
  updatePlanRule,
  type Mode,
  type SurfacePlan,
  type Tokens,
} from "@themattic/theme"
import {
  auditContrast,
  solveContrastFix,
  type ContrastAudit,
  type ContrastTarget,
} from "@themattic/theme/contrast"
import {
  INITIAL_CONTRAST_PREVIEW_STATE,
  applyContrastPreview,
  cancelContrastPreview,
  invalidateContrastPreview,
  openContrastPreview,
  resolveActivePreview,
  resolveActiveUnsolvable,
  sameContrastSnapshot,
  setContrastPanelOpen,
  setContrastUnsolvable,
  type ContrastSnapshot,
} from "../../src/shell/contrastPreview.ts"
import {
  countPlanContrastIssues,
  createContrastAuditCache,
  createSurfaceMatrixCache,
  summarizeTransferContrast,
} from "../../src/colorWorkbench.ts"

const lightTokens: Tokens = {
  background: "#ffffff",
  foreground: "#111111",
  card: "#ffffff",
  "card-foreground": "#111111",
  popover: "#ffffff",
  "popover-foreground": "#111111",
  primary: "#1d4ed8",
  "primary-foreground": "#93c5fd",
  secondary: "#e5e7eb",
  "secondary-foreground": "#111111",
  muted: "#f3f4f6",
  "muted-foreground": "#525252",
  accent: "#e0e7ff",
  "accent-foreground": "#1e3a8a",
  destructive: "#b91c1c",
  "destructive-foreground": "#ffffff",
  border: "#737373",
  input: "#737373",
  ring: "#1d4ed8",
  sidebar: "#f5f5f5",
  "sidebar-foreground": "#111111",
  "sidebar-primary": "#1d4ed8",
  "sidebar-primary-foreground": "#ffffff",
  "sidebar-accent": "#e0e7ff",
  "sidebar-accent-foreground": "#1e3a8a",
  "sidebar-border": "#737373",
  "sidebar-ring": "#1d4ed8",
}

const darkTokens: Tokens = {
  background: "#09090b",
  foreground: "#fafafa",
  card: "#111113",
  "card-foreground": "#fafafa",
  popover: "#18181b",
  "popover-foreground": "#fafafa",
  primary: "#60a5fa",
  "primary-foreground": "#09090b",
  secondary: "#27272a",
  "secondary-foreground": "#fafafa",
  muted: "#27272a",
  "muted-foreground": "#a1a1aa",
  accent: "#27272a",
  "accent-foreground": "#fafafa",
  destructive: "#f87171",
  "destructive-foreground": "#09090b",
  border: "#71717a",
  input: "#71717a",
  ring: "#60a5fa",
  sidebar: "#111113",
  "sidebar-foreground": "#fafafa",
  "sidebar-primary": "#60a5fa",
  "sidebar-primary-foreground": "#09090b",
  "sidebar-accent": "#27272a",
  "sidebar-accent-foreground": "#fafafa",
  "sidebar-border": "#71717a",
  "sidebar-ring": "#60a5fa",
}

const samplePlans = seedPlans({ light: lightTokens, dark: darkTokens })

function makeGeneratedBrokenPlan(base: SurfacePlan): SurfacePlan {
  const res = updatePlanRule(base, "page", "muted", {
    kind: "fixed",
    value: [85, 0, 0, 1],
  })
  assert.equal(res.ok, true)
  return res.plan
}

describe("ContrastPreview pure state machine", () => {
  it("synchronizes Fix preview across dual panels, retains on sibling collapse, and clears when the last open panel closes", () => {
    const plan = makeGeneratedBrokenPlan(samplePlans.light)
    const edits: Tokens = {}
    const resolvedTokens: Tokens = { ...lightTokens }
    const snapshot: ContrastSnapshot = {
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens,
      selectedZone: "page",
      material: false,
    }
    const solved = solveContrastFix(
      { colorMode: "generated", mode: "light", plan, edits, resolvedTokens },
      { kind: "pair", pairId: "generated:page:muted:surface" }
    )
    assert.equal(solved.ok, true)
    if (!solved.ok) return

    let state = INITIAL_CONTRAST_PREVIEW_STATE
    state = setContrastPanelOpen(state, "stage", true)
    state = setContrastPanelOpen(state, "sidebar", true)
    // Duplicate open calls are idempotent
    assert.equal(setContrastPanelOpen(state, "stage", true), state)
    assert.equal(state.openPanels.size, 2)

    state = openContrastPreview(state, {
      scope: "single",
      snapshot,
      result: solved,
    })
    assert.equal(resolveActivePreview(state, snapshot)?.result, solved)
    assert.equal(resolveActiveUnsolvable(state, snapshot), "")

    // Collapsing one sibling panel preserves the shared Fix preview
    state = setContrastPanelOpen(state, "stage", false)
    assert.equal(state.openPanels.size, 1)
    assert.equal(resolveActivePreview(state, snapshot)?.result, solved)

    // Closing an already-closed panel is a no-op and still preserves preview
    assert.equal(setContrastPanelOpen(state, "stage", false), state)
    assert.equal(resolveActivePreview(state, snapshot)?.result, solved)

    // Collapsing the last open panel clears the shared Fix preview
    state = setContrastPanelOpen(state, "sidebar", false)
    assert.equal(state.openPanels.size, 0)
    assert.equal(resolveActivePreview(state, snapshot), null)
  })

  it("invalidates shared preview and unsolvable alert on indirect var(...) resolvedTokens edits, mode/surface switches, Cancel, and Apply", () => {
    const plan = makeGeneratedBrokenPlan(samplePlans.light)
    const edits: Tokens = { "tm-zone-card-text": "var(--chart-1)" }
    const resolvedBefore: Tokens = { ...lightTokens, "chart-1": "#111111" }
    const resolvedAfterIndirectEdit: Tokens = {
      ...lightTokens,
      "chart-1": "#cccccc",
    }

    const snapBefore: ContrastSnapshot = {
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens: resolvedBefore,
      selectedZone: "page",
      material: false,
    }
    const snapAfterIndirect: ContrastSnapshot = {
      ...snapBefore,
      resolvedTokens: resolvedAfterIndirectEdit,
    }
    const snapOtherZone: ContrastSnapshot = {
      ...snapBefore,
      selectedZone: "card",
    }
    const snapDark: ContrastSnapshot = {
      ...snapBefore,
      mode: "dark",
    }
    const snapTokens: ContrastSnapshot = {
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: resolvedBefore,
      edits,
      material: false,
    }

    // Same fields (even in a new wrapper object) compare equal
    assert.equal(sameContrastSnapshot(snapBefore, { ...snapBefore }), true)
    // Indirect var() token edit changes resolvedTokens -> NOT equal
    assert.equal(sameContrastSnapshot(snapBefore, snapAfterIndirect), false)
    assert.equal(sameContrastSnapshot(snapBefore, snapOtherZone), false)
    assert.equal(sameContrastSnapshot(snapBefore, snapDark), false)
    assert.equal(sameContrastSnapshot(snapBefore, snapTokens), false)

    const solved = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan,
        edits,
        resolvedTokens: resolvedBefore,
      },
      { kind: "pair", pairId: "generated:page:muted:surface" }
    )
    assert.equal(solved.ok, true)
    if (!solved.ok) return

    let state = setContrastPanelOpen(
      INITIAL_CONTRAST_PREVIEW_STATE,
      "stage",
      true
    )
    state = openContrastPreview(state, {
      scope: "single",
      snapshot: snapBefore,
      result: solved,
    })

    // Indirect var() edit makes preview immediately unreadable on new snapshot
    assert.equal(resolveActivePreview(state, snapAfterIndirect), null)
    // Explicit invalidation on snapshot transition prevents resurrection if switching back
    const invalidated = invalidateContrastPreview(state)
    assert.equal(resolveActivePreview(invalidated, snapBefore), null)
    assert.equal(invalidated.openPanels.has("stage"), true)

    // Unsolvable alert clears on snapshot invalidation and on Apply
    let errState = setContrastUnsolvable(invalidated, {
      snapshot: snapBefore,
      message: "Locked by direct override.",
    })
    assert.equal(
      resolveActiveUnsolvable(errState, snapBefore),
      "Locked by direct override."
    )
    assert.equal(resolveActiveUnsolvable(errState, snapAfterIndirect), "")
    errState = applyContrastPreview(errState)
    assert.equal(resolveActiveUnsolvable(errState, snapBefore), "")

    // Cancel clears preview while keeping open panels intact
    const previewed = openContrastPreview(errState, {
      scope: "single",
      snapshot: snapBefore,
      result: solved,
    })
    const cancelled = cancelContrastPreview(previewed)
    assert.equal(resolveActivePreview(cancelled, snapBefore), null)
    assert.equal(cancelled.openPanels.has("stage"), true)
  })
})

describe("Lazy Color Workbench single-run audit cache & Transfer summary", () => {
  it("runs auditContrast strictly once per Draft snapshot across simultaneously mounted consumers and busts on indirect resolvedTokens changes", () => {
    let calls = 0
    const spyAudit = ((target: ContrastTarget): ContrastAudit => {
      calls++
      return auditContrast(target)
    }) as typeof auditContrast

    const cache = createContrastAuditCache(spyAudit)
    const plan = makeGeneratedBrokenPlan(samplePlans.light)
    const edits: Tokens = { "tm-zone-card-text": "var(--chart-1)" }
    const resolved1: Tokens = { ...lightTokens, "chart-1": "#111111" }
    const resolved2: Tokens = { ...lightTokens, "chart-1": "#dddddd" }

    // 4 simultaneous consumers (FoundationsTab, ColorPanel, ColorDemo, ContrastChecks)
    const a1 = cache.get({
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens: resolved1,
    })
    const a2 = cache.get({
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens: resolved1,
    })
    const a3 = cache.get({
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens: resolved1,
    })
    assert.equal(calls, 1)
    assert.equal(a2, a1)
    assert.equal(a3, a1)

    // Indirect token change busts the cache and runs once
    const a4 = cache.get({
      colorMode: "generated",
      mode: "light",
      plan,
      edits,
      resolvedTokens: resolved2,
    })
    assert.equal(calls, 2)
    assert.notEqual(a4, a1)

    // Switching to Tokens mode runs once and caches across repeated reads
    const t1 = cache.get({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: resolved2,
    })
    const t2 = cache.get({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: resolved2,
    })
    assert.equal(calls, 3)
    assert.equal(t2, t1)
  })

  it("shares single-run matrix computation across ColorDemo and ColorPanel", () => {
    const matrixCache = createSurfaceMatrixCache()
    const first = matrixCache.get(samplePlans.light, "light")
    const second = matrixCache.get(samplePlans.light, "light")
    assert.equal(second, first)
    const darkMatrix = matrixCache.get(samplePlans.dark, "dark")
    assert.notEqual(darkMatrix, first)
  })

  it("computes accurate Transfer before/after contrast issue counts via auditContrast", () => {
    const before = samplePlans.light
    const after = makeGeneratedBrokenPlan(before)
    const mode: Mode = "light"

    const summary = summarizeTransferContrast(before, after, mode)
    const beforeAudit = auditContrast({
      colorMode: "generated",
      plan: before,
      mode,
    })
    const afterAudit = auditContrast({
      colorMode: "generated",
      plan: after,
      mode,
    })

    assert.ok(summary.changed.length > 0)
    assert.equal(
      summary.beforeIssues,
      beforeAudit.totalFailed + beforeAudit.totalUnknown
    )
    assert.equal(
      summary.afterIssues,
      afterAudit.totalFailed + afterAudit.totalUnknown
    )
    assert.equal(summary.beforeIssues, countPlanContrastIssues(before, mode))
    assert.equal(summary.afterIssues, countPlanContrastIssues(after, mode))
    assert.ok(summary.afterIssues > summary.beforeIssues)
  })
})
