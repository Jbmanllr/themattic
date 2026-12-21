import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  countPlanOverrides,
  cssVal,
  derivedZones,
  diffPlanColors,
  formatOklch,
  formatPaintedHex,
  fromCss,
  getRule,
  getScopedRule,
  hasPlanOverride,
  matrix,
  originColor,
  planTransfer,
  previewPlanTokenChanges,
  profilesSchema,
  resetSurface,
  resolveOriginAndDelta,
  samePlan,
  seedPlans,
  setSurfaceColor,
  setSurfaceOffset,
  switchPlanRuleKind,
  themeCatalogSchema,
  updatePlanRule,
  type Color,
  type PlanMutationResult,
  type SurfacePlan,
  type Theme,
} from "../src/index.ts"
import { planSchema } from "../src/surfacePlan.ts"

const sampleTheme: Theme = {
  light: {
    background: "#ffffff",
    foreground: "#111827",
    primary: "#2563eb",
    "primary-foreground": "#ffffff",
    secondary: "#f3f4f6",
    "secondary-foreground": "#111827",
    "muted-foreground": "#6b7280",
    border: "#d1d5db",
    input: "#d1d5db",
    ring: "#2563eb",
    card: "#f8fafc",
    "card-foreground": "#111827",
    popover: "#ffffff",
    "popover-foreground": "#111827",
    sidebar: "#f1f5f9",
    "sidebar-foreground": "#111827",
    "sidebar-border": "#d1d5db",
    "sidebar-ring": "#2563eb",
    "sidebar-primary": "#2563eb",
    "sidebar-primary-foreground": "#ffffff",
    "sidebar-accent": "#e2e8f0",
    accent: "#e2e8f0",
    "accent-foreground": "#111827",
    "tm-field-fill": "#ffffff",
    "tm-field-hover-border": "#9ca3af",
    "tm-action-primary-hover": "#1d4ed8",
    "tm-action-secondary-hover": "#e5e7eb",
    "tm-tooltip-foreground": "#111827",
  },
  dark: {
    background: "#0f172a",
    foreground: "#f8fafc",
    primary: "#60a5fa",
    "primary-foreground": "#0f172a",
    secondary: "#1e293b",
    "secondary-foreground": "#f8fafc",
    "muted-foreground": "#94a3b8",
    border: "#334155",
    input: "#334155",
    ring: "#60a5fa",
    card: "#1e293b",
    "card-foreground": "#f8fafc",
    popover: "#1e293b",
    "popover-foreground": "#f8fafc",
    sidebar: "#0b1120",
    "sidebar-foreground": "#f8fafc",
    "sidebar-border": "#334155",
    "sidebar-ring": "#60a5fa",
    "sidebar-primary": "#60a5fa",
    "sidebar-primary-foreground": "#0f172a",
    "sidebar-accent": "#334155",
    accent: "#334155",
    "accent-foreground": "#f8fafc",
    "tm-field-fill": "#1e293b",
    "tm-field-hover-border": "#475569",
    "tm-action-primary-hover": "#93c5fd",
    "tm-action-secondary-hover": "#334155",
    "tm-tooltip-foreground": "#f8fafc",
  },
}

function sampleLightPlan(): SurfacePlan {
  return seedPlans(sampleTheme).light
}

function sampleDarkPlan(): SurfacePlan {
  return seedPlans(sampleTheme).dark
}

function expectOk(result: PlanMutationResult): SurfacePlan {
  assert.equal(result.ok, true, result.ok ? "" : result.error)
  return result.plan
}

describe("@themattic/theme SurfacePlan queries & structural equality", () => {
  it("exports derivedZones excluding page", () => {
    assert.deepEqual(derivedZones, [
      "dialog",
      "menu",
      "card",
      "sidebar",
      "selected",
      "tooltip",
    ])
  })

  it("samePlan compares plans structurally independent of key order and derived curve metadata", () => {
    const paletteSeed = seedPlans(sampleTheme, "palette").dark
    assert.ok(paletteSeed.reference)

    const permuted: SurfacePlan = {
      overrides: {},
      tooltip: paletteSeed.tooltip,
      selected: paletteSeed.selected,
      sidebar: paletteSeed.sidebar,
      card: paletteSeed.card,
      menu: paletteSeed.menu,
      dialog: paletteSeed.dialog,
      contrast: paletteSeed.contrast,
      accent: paletteSeed.accent,
      base: paletteSeed.base,
      reference: {
        surfaces: { ...paletteSeed.reference.surfaces },
        opposite: { ...paletteSeed.reference.opposite },
        page: { ...paletteSeed.reference.page },
      },
    }
    assert.equal(samePlan(paletteSeed, permuted), true)

    // Curve differences are ignored
    const curve = {
      light: {
        control: [-1, 0] as [number, number],
        hover: [-2, 0] as [number, number],
        ink: [15, 0] as [number, number],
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
    assert.equal(samePlan(paletteSeed, { ...permuted, curve }), true)

    // Any semantic field change is detected
    assert.equal(
      samePlan(paletteSeed, {
        ...permuted,
        contrast: paletteSeed.contrast + 1,
      }),
      false
    )
    assert.equal(
      samePlan(paletteSeed, {
        ...permuted,
        overrides: { "all/border": { kind: "token", from: "accent" } },
      }),
      false
    )
  })

  it("getScopedRule distinguishes scoped overrides from fallback-resolving getRule", () => {
    const withAll: SurfacePlan = {
      ...sampleLightPlan(),
      overrides: {
        "all/border": { kind: "token", from: "accent" },
      },
    }
    assert.deepEqual(getScopedRule(withAll, "all", "border"), {
      kind: "token",
      from: "accent",
    })
    assert.equal(getScopedRule(withAll, "card", "border"), undefined)
    assert.deepEqual(getRule(withAll, "card", "border"), {
      kind: "token",
      from: "accent",
    })
  })

  it("originColor and resolveOriginAndDelta resolve base/accent/role origins and deltas", () => {
    const plan = sampleLightPlan()
    const rows = matrix(plan, "light")
    assert.deepEqual(originColor(plan, rows.card, "base"), plan.base)
    assert.deepEqual(originColor(plan, rows.card, "accent"), plan.accent)
    assert.deepEqual(originColor(plan, rows.card, "surface"), rows.card.surface)

    const autoTrace = resolveOriginAndDelta(plan, rows.card, "card", "control")
    assert.equal(autoTrace.effective, undefined)
    assert.equal(autoTrace.origin, "surface")
    assert.deepEqual(autoTrace.originColor, rows.card.surface)
    assert.ok(autoTrace.delta)

    const fixedColor: Color = [50, 20, 240, 1]
    const withFixed: SurfacePlan = {
      ...plan,
      overrides: { "card/control": { kind: "fixed", value: fixedColor } },
    }
    const fixedRows = matrix(withFixed, "light")
    const fixedTrace = resolveOriginAndDelta(
      withFixed,
      fixedRows.card,
      "card",
      "control"
    )
    assert.equal(fixedTrace.effective?.kind, "fixed")
    assert.equal(fixedTrace.origin, undefined)
    assert.equal(fixedTrace.originColor, undefined)
    assert.equal(fixedTrace.delta, undefined)
  })
})

describe("@themattic/theme SurfacePlan cycle-checked mutations", () => {
  it("updatePlanRule sets and clears scoped rules immutably and rejects cycles, surface rules, and out-of-bounds values", () => {
    const base = sampleLightPlan()
    const rows = matrix(base, "light")

    // Reconstructible delta round-trip via updatePlanRule
    const autoTrace = resolveOriginAndDelta(base, rows.card, "card", "control")
    assert.ok(autoTrace.origin && autoTrace.delta)
    const reconstructed = expectOk(
      updatePlanRule(base, "card", "control", {
        kind: "relative",
        from: autoTrace.origin,
        value: autoTrace.delta,
      })
    )
    assert.equal(getScopedRule(base, "card", "control"), undefined)
    const reconstructedColor = matrix(reconstructed, "light").card.control
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(reconstructedColor[i] - rows.card.control[i]) < 1e-2)
    }

    // Clearing a rule restores inherited/auto behavior
    const cleared = expectOk(
      updatePlanRule(reconstructed, "card", "control", undefined)
    )
    assert.equal(getScopedRule(cleared, "card", "control"), undefined)

    // Rejects cycle against default parent (hover defaults to control)
    const defaultCycle = updatePlanRule(base, "all", "control", {
      kind: "token",
      from: "hover",
    })
    assert.equal(defaultCycle.ok, false)
    if (!defaultCycle.ok) assert.match(defaultCycle.error, /cycle/i)

    // Rejects cross-scope cycle ("all" + local)
    const withAll = expectOk(
      updatePlanRule(base, "all", "control", {
        kind: "token",
        from: "primary",
      })
    )
    const crossCycle = updatePlanRule(withAll, "menu", "primary", {
      kind: "token",
      from: "control",
    })
    assert.equal(crossCycle.ok, false)
    if (!crossCycle.ok) assert.match(crossCycle.error, /cycle/i)

    // Rejects clearing a fixed rule if doing so reintroduces a cycle
    const fixedHover = expectOk(
      updatePlanRule(base, "page", "hover", {
        kind: "fixed",
        value: [30, 10, 200, 1],
      })
    )
    const controlToHover = expectOk(
      updatePlanRule(fixedHover, "page", "control", {
        kind: "token",
        from: "hover",
      })
    )
    const clearCausesCycle = updatePlanRule(
      controlToHover,
      "page",
      "hover",
      undefined
    )
    assert.equal(clearCausesCycle.ok, false)
    if (!clearCausesCycle.ok) assert.match(clearCausesCycle.error, /cycle/i)

    // Rejects setting a rule on the "surface" role
    assert.equal(
      updatePlanRule(base, "all", "surface", {
        kind: "fixed",
        value: [50, 0, 0, 1],
      }).ok,
      false
    )
    assert.equal(
      updatePlanRule(base, "card", "surface", {
        kind: "fixed",
        value: [50, 0, 0, 1],
      }).ok,
      false
    )

    // Rejects out-of-bounds and NaN channel values
    assert.equal(
      updatePlanRule(base, "card", "control", {
        kind: "fixed",
        value: [120, 0, 0, 1],
      }).ok,
      false
    )
    assert.equal(
      updatePlanRule(base, "card", "control", {
        kind: "fixed",
        value: [50, Number.NaN, 0, 1],
      }).ok,
      false
    )
    assert.equal(
      updatePlanRule(base, "card", "control", {
        kind: "relative",
        from: "surface",
        value: [150, 0, 0, 0],
      }).ok,
      false
    )
  })

  it("switchPlanRuleKind transitions between auto, token, fixed, and relative rules while preserving rendered color", () => {
    const plan = sampleLightPlan()
    const row = matrix(plan, "light").page

    const toToken = expectOk(
      switchPlanRuleKind({
        plan,
        mode: "light",
        zone: "page",
        role: "control",
        scope: "all",
        row,
        nextKind: "token",
      })
    )
    assert.deepEqual(getScopedRule(toToken, "all", "control"), {
      kind: "token",
      from: "surface",
    })

    const toAuto = expectOk(
      switchPlanRuleKind({
        plan: toToken,
        mode: "light",
        zone: "page",
        role: "control",
        scope: "all",
        row,
        nextKind: "auto",
      })
    )
    assert.equal(getScopedRule(toAuto, "all", "control"), undefined)

    const toFixed = expectOk(
      switchPlanRuleKind({
        plan,
        mode: "light",
        zone: "page",
        role: "control",
        scope: "all",
        row,
        nextKind: "fixed",
      })
    )
    assert.deepEqual(getScopedRule(toFixed, "all", "control"), {
      kind: "fixed",
      value: row.control,
    })

    const toRelative = expectOk(
      switchPlanRuleKind({
        plan,
        mode: "light",
        zone: "page",
        role: "control",
        scope: "page",
        row,
        nextKind: "relative",
      })
    )
    assert.equal(getScopedRule(toRelative, "page", "control")?.kind, "relative")
    const afterRow = matrix(toRelative, "light").page
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(afterRow.control[i] - row.control[i]) < 1e-2)
    }
  })

  it("switchPlanRuleKind excludes zone-specific exceptions when editing all surfaces, preserves non-fixed origins, and rejects cyclic switches", () => {
    const base = sampleLightPlan()
    const baselineCardControl = matrix(base, "light").card.control
    const customCardControl: Color = [20, 60, 15, 1]
    const withException = expectOk(
      updatePlanRule(base, "card", "control", {
        kind: "fixed",
        value: customCardControl,
      })
    )
    const cardRow = matrix(withException, "light").card

    // All-surfaces edit ignores the card-only exception
    const allFixed = expectOk(
      switchPlanRuleKind({
        plan: withException,
        mode: "light",
        zone: "card",
        role: "control",
        scope: "all",
        row: cardRow,
        nextKind: "fixed",
      })
    )
    assert.deepEqual(getScopedRule(allFixed, "all", "control"), {
      kind: "fixed",
      value: baselineCardControl,
    })
    assert.deepEqual(getScopedRule(allFixed, "card", "control"), {
      kind: "fixed",
      value: customCardControl,
    })

    // Local edit keeps the card-only exception value
    const localFixed = expectOk(
      switchPlanRuleKind({
        plan: withException,
        mode: "light",
        zone: "card",
        role: "control",
        scope: "card",
        row: cardRow,
        nextKind: "fixed",
      })
    )
    assert.deepEqual(getScopedRule(localFixed, "card", "control"), {
      kind: "fixed",
      value: customCardControl,
    })

    // Preserves existing non-fixed rule origin when switching token -> relative
    const withToken = expectOk(
      updatePlanRule(base, "all", "border", {
        kind: "token",
        from: "accent",
      })
    )
    const toRel = expectOk(
      switchPlanRuleKind({
        plan: withToken,
        mode: "light",
        zone: "page",
        role: "border",
        scope: "all",
        nextKind: "relative",
      })
    )
    const relRule = getScopedRule(toRel, "all", "border")
    assert.equal(relRule?.kind, "relative")
    if (relRule?.kind === "relative") {
      assert.equal(relRule.from, "accent")
    }

    // Rejects cyclic switch back to auto
    const fixedHover = expectOk(
      updatePlanRule(base, "page", "hover", {
        kind: "fixed",
        value: [30, 10, 200, 1],
      })
    )
    const controlToHover = expectOk(
      updatePlanRule(fixedHover, "page", "control", {
        kind: "token",
        from: "hover",
      })
    )
    const cyclicAuto = switchPlanRuleKind({
      plan: controlToHover,
      mode: "light",
      zone: "page",
      role: "hover",
      scope: "page",
      nextKind: "auto",
    })
    assert.equal(cyclicAuto.ok, false)
    if (!cyclicAuto.ok) assert.match(cyclicAuto.error, /cycle/i)
  })

  it("setSurfaceColor, setSurfaceOffset, and resetSurface handle page base and derived surface offsets uniformly", () => {
    const initial = sampleLightPlan()

    // Page base update + reset
    const newBase: Color = [40, 40, 5, 0.5]
    const withBase = expectOk(setSurfaceColor(initial, "page", newBase))
    assert.deepEqual(withBase.base, newBase)
    assert.deepEqual(matrix(withBase, "light").page.surface, newBase)

    // Derived surface color computes shortest-arc hue delta from base
    const targetCard: Color = [30, 35, 350, 1]
    const withCardColor = expectOk(
      setSurfaceColor(withBase, "card", targetCard)
    )
    assert.deepEqual(withCardColor.card, [-10, -5, -15, 0.5])
    assert.deepEqual(matrix(withCardColor, "light").card.surface, targetCard)

    // Derived surface offset directly sets delta
    const withDialogOffset = expectOk(
      setSurfaceOffset(withCardColor, "dialog", [-4, 2, 10, 0])
    )
    assert.deepEqual(withDialogOffset.dialog, [-4, 2, 10, 0])

    // Reset page restores only base; reset card restores only card offset
    const resetPage = expectOk(resetSurface(withDialogOffset, initial, "page"))
    assert.deepEqual(resetPage.base, initial.base)
    assert.deepEqual(resetPage.card, withDialogOffset.card)
    assert.deepEqual(resetPage.dialog, withDialogOffset.dialog)

    const resetCard = expectOk(resetSurface(resetPage, initial, "card"))
    assert.deepEqual(resetCard.card, initial.card)
    assert.deepEqual(resetCard.dialog, withDialogOffset.dialog)

    // Rejects invalid colors/offsets on both page and derived surfaces
    assert.equal(setSurfaceColor(initial, "page", [105, 0, 0, 1]).ok, false)
    assert.equal(setSurfaceColor(initial, "card", [105, 0, 0, 1]).ok, false)
    assert.equal(
      setSurfaceColor(initial, "card", [50, Number.NaN, 0, 1]).ok,
      false
    )
    assert.equal(setSurfaceOffset(initial, "card", [-120, 0, 0, 0]).ok, false)
    assert.equal(
      setSurfaceOffset(initial, "card", [0, Number.NaN, 0, 0]).ok,
      false
    )
  })
})

describe("@themattic/theme SurfacePlan overrides, diffs, transfers, and token previews", () => {
  it("countPlanOverrides and hasPlanOverride report derived surface offsets and scoped/inherited role rules consistently", () => {
    const initial = sampleLightPlan()
    assert.equal(countPlanOverrides(initial, initial), 0)
    assert.equal(hasPlanOverride(initial, initial, "page", "surface"), false)
    assert.equal(hasPlanOverride(initial, initial, "card", "surface"), false)
    assert.equal(hasPlanOverride(initial, initial, "card", "control"), false)

    // Changing page base counts as a page/surface override in hasPlanOverride,
    // while Theme inputs (base, accent, contrast) do not inflate countPlanOverrides.
    const withBase = expectOk(setSurfaceColor(initial, "page", [90, 2, 200, 1]))
    assert.equal(hasPlanOverride(withBase, initial, "page", "surface"), true)
    assert.equal(countPlanOverrides(withBase, initial), 0)

    // Modifying derived surface offsets and role rules updates both helpers
    const withCardOffset = expectOk(
      setSurfaceOffset(withBase, "card", [-5, 1, 0, 0])
    )
    const withAllBorder = expectOk(
      updatePlanRule(withCardOffset, "all", "border", {
        kind: "token",
        from: "accent",
      })
    )
    const withDialogControl = expectOk(
      updatePlanRule(withAllBorder, "dialog", "control", {
        kind: "fixed",
        value: [40, 10, 220, 1],
      })
    )
    assert.equal(countPlanOverrides(withDialogControl, initial), 3)
    assert.equal(
      hasPlanOverride(withDialogControl, initial, "card", "surface"),
      true
    )
    assert.equal(
      hasPlanOverride(withDialogControl, initial, "dialog", "surface"),
      false
    )
    assert.equal(
      hasPlanOverride(withDialogControl, initial, "menu", "border"),
      true
    )
    assert.equal(
      hasPlanOverride(withDialogControl, initial, "dialog", "control"),
      true
    )
    assert.equal(
      hasPlanOverride(withDialogControl, initial, "card", "control"),
      false
    )
  })

  it("diffPlanColors returns empty changes for identical plans and lists affected cells including cascading dependents", () => {
    const before = sampleLightPlan()
    assert.deepEqual(diffPlanColors(before, before, "light"), [])

    const after = expectOk(
      updatePlanRule(before, "page", "control", {
        kind: "fixed",
        value: [45, 30, 250, 1],
      })
    )
    const changed = diffPlanColors(before, after, "light")
    assert.ok(
      changed.some((c) => c.zone === "page" && c.role === "control"),
      "expected page/control change to be listed"
    )
    assert.ok(
      changed.some((c) => c.zone === "page" && c.role === "hover"),
      "expected cascading page/hover change to be listed"
    )
    assert.equal(
      changed.some((c) => c.zone === "card"),
      false,
      "unrelated surface must not appear in diff"
    )
  })

  it("planTransfer emits structured typed descriptors, applies only picked keys, and rejects cyclic combinations", () => {
    const withAllBorder = expectOk(
      updatePlanRule(sampleLightPlan(), "all", "border", {
        kind: "token",
        from: "accent",
      })
    )
    const withCardControl = expectOk(
      updatePlanRule(withAllBorder, "card", "control", {
        kind: "relative",
        from: "surface",
        value: [10, 0, 0, 0],
      })
    )
    const sourceBase = expectOk(
      updatePlanRule(withCardControl, "page", "text", {
        kind: "fixed",
        value: [50, 20, 200, 1],
      })
    )
    const source: SurfacePlan = { ...sourceBase, contrast: 120 }
    const target = sampleDarkPlan()

    // Empty selection yields structured descriptors and undefined candidate
    const empty = planTransfer(source, target, [])
    assert.equal(empty.candidate, undefined)

    const baseItem = empty.items.find((item) => item.key === "base")
    assert.equal(baseItem?.kind, "base")
    if (baseItem?.kind === "base") {
      assert.deepEqual(baseItem.before, target.base)
      assert.deepEqual(baseItem.after, source.base)
    }

    const contrastItem = empty.items.find((item) => item.key === "contrast")
    assert.equal(contrastItem?.kind, "contrast")
    if (contrastItem?.kind === "contrast") {
      assert.equal(contrastItem.before, target.contrast)
      assert.equal(contrastItem.after, 120)
    }

    const cardOffsetItem = empty.items.find((item) => item.key === "card")
    assert.equal(cardOffsetItem?.kind, "surfaceOffset")
    if (cardOffsetItem?.kind === "surfaceOffset") {
      assert.equal(cardOffsetItem.zone, "card")
      assert.deepEqual(cardOffsetItem.before, target.card)
      assert.deepEqual(cardOffsetItem.after, source.card)
    }

    const borderItem = empty.items.find((item) => item.key === "all/border")
    assert.equal(borderItem?.kind, "rule")
    if (borderItem?.kind === "rule") {
      assert.equal(borderItem.scope, "all")
      assert.equal(borderItem.role, "border")
      assert.equal(borderItem.before, undefined)
      assert.deepEqual(borderItem.after, { kind: "token", from: "accent" })
    }

    // Selective copy applies only picked items and leaves others intact
    const selected = planTransfer(source, target, ["contrast", "all/border"])
    assert.ok(selected.candidate?.ok, "expected valid candidate plan")
    if (selected.candidate?.ok) {
      assert.equal(selected.candidate.plan.contrast, 120)
      assert.deepEqual(
        getScopedRule(selected.candidate.plan, "all", "border"),
        { kind: "token", from: "accent" }
      )
      assert.equal(
        getScopedRule(selected.candidate.plan, "card", "control"),
        undefined
      )
      assert.deepEqual(selected.candidate.plan.base, target.base)
      assert.deepEqual(selected.candidate.plan.accent, target.accent)
    }

    // Cyclic transfer fails validation atomically
    // Source: page/hover fixed, page/control -> hover (valid)
    // Target: page/hover -> control (valid when page/control is auto)
    // Copying ONLY page/control onto target introduces cycle page: control -> hover -> control
    const cyclicSourceFixed = expectOk(
      updatePlanRule(sampleLightPlan(), "page", "hover", {
        kind: "fixed",
        value: [30, 10, 200, 1],
      })
    )
    const cyclicSource = expectOk(
      updatePlanRule(cyclicSourceFixed, "page", "control", {
        kind: "token",
        from: "hover",
      })
    )
    const cyclicTarget = expectOk(
      updatePlanRule(sampleDarkPlan(), "page", "hover", {
        kind: "token",
        from: "control",
      })
    )
    const cyclicTransfer = planTransfer(cyclicSource, cyclicTarget, [
      "page/control",
    ])
    assert.ok(
      cyclicTransfer.candidate && !cyclicTransfer.candidate.ok,
      "expected cyclic transfer to fail"
    )
    if (cyclicTransfer.candidate && !cyclicTransfer.candidate.ok) {
      assert.match(cyclicTransfer.candidate.error, /cycle/i)
    }
  })

  it("previewPlanTokenChanges returns only non-tm tokens differing perceptually from currentTokens", () => {
    const plan = sampleLightPlan()
    const rows = matrix(plan, "light")
    const bgOklch = formatOklch(rows.page.surface)
    assert.ok(bgOklch)
    const currentTokens = {
      background: bgOklch,
      primary: formatPaintedHex(rows.page.primary),
      foreground: "#000000",
      "tm-dialog-fill": "#ff00ff",
      "tm-zone-page-control": "#ff00ff",
    }
    const changes = previewPlanTokenChanges(plan, "light", currentTokens)
    assert.equal(
      changes.some((c) => c.key.startsWith("tm-")),
      false,
      "must exclude --tm-* tokens"
    )
    assert.equal(
      changes.some((c) => c.key === "background"),
      false,
      "perceptually identical OKLCH background must be omitted"
    )
    assert.equal(
      changes.some((c) => c.key === "primary"),
      false,
      "perceptually identical HEX primary must be omitted"
    )
    const fgChange = changes.find((c) => c.key === "foreground")
    assert.ok(fgChange, "differing foreground must be reported")
    assert.equal(fgChange.before, "#000000")
    assert.equal(fgChange.after, cssVal(rows.page.text))

    const borderChange = changes.find((c) => c.key === "border")
    assert.ok(borderChange, "missing token must be reported")
    assert.equal(borderChange.before, undefined)
    assert.equal(borderChange.after, cssVal(rows.page.border))
  })

  it("planSchema rejects own __proto__ keys at root, overrides, reference, and curve under Zod 4", () => {
    const basePlan = seedPlans(sampleTheme, "palette").light
    assert.equal(planSchema.safeParse(basePlan).success, true)

    const sampleCurve = {
      light: {
        control: [-1, 0] as [number, number],
        hover: [-2, 0] as [number, number],
        ink: [15, 0] as [number, number],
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
    const curvedPlan: SurfacePlan = { ...basePlan, curve: sampleCurve }
    assert.equal(planSchema.safeParse(curvedPlan).success, true)

    const json = JSON.stringify(basePlan)
    const curvedJson = JSON.stringify(curvedPlan)
    const cases: Record<string, unknown> = {
      "root __proto__": JSON.parse(json.replace("{", '{"__proto__":{},')),
      "overrides __proto__": JSON.parse(
        json.replace(
          '"overrides":{}',
          '"overrides":{"__proto__":{"kind":"fixed","value":[50,0,0,1]}}'
        )
      ),
      "reference.page __proto__": JSON.parse(
        json.replace('"page":{', '"page":{"__proto__":[50,0,0,1],')
      ),
      "reference.surfaces __proto__": JSON.parse(
        json.replace(
          '"surfaces":{',
          '"surfaces":{"__proto__":{"text":[50,0,0,1]},'
        )
      ),
      "reference.surfaces.card __proto__": JSON.parse(
        json.replace('"card":{', '"card":{"__proto__":[50,0,0,1],')
      ),
      "curve __proto__": JSON.parse(
        curvedJson.replace('"curve":{', '"curve":{"__proto__":{},')
      ),
      "curve.light __proto__": JSON.parse(
        curvedJson.replace('"light":{', '"light":{"__proto__":[0,0],')
      ),
    }

    for (const [label, candidate] of Object.entries(cases)) {
      assert.equal(
        planSchema.safeParse(candidate).success,
        false,
        `planSchema must reject ${label}`
      )
    }
  })

  it("rejectOwnProto schemas return { success: false } on cyclic JS objects and arrays without overflowing the stack", () => {
    const cyclicObj: Record<string, unknown> = {}
    cyclicObj.self = cyclicObj

    const cyclicWithProto = JSON.parse('{"nested":{"__proto__":{}}}') as Record<
      string,
      unknown
    >
    cyclicWithProto.self = cyclicWithProto

    const cyclicArr: unknown[] = []
    cyclicArr.push(cyclicArr)

    const basePlan = seedPlans(sampleTheme, "palette").light
    const cyclicPlanOverrides = { ...basePlan, overrides: cyclicObj }

    for (const input of [
      cyclicObj,
      cyclicWithProto,
      cyclicArr,
      cyclicPlanOverrides,
    ]) {
      assert.equal(planSchema.safeParse(input).success, false)
      assert.equal(profilesSchema.safeParse(input).success, false)
      assert.equal(themeCatalogSchema.safeParse(input).success, false)
    }
  })

  it("fromCss handles CSS Color 4 none channels and normalizes rounded 360/-0 hues to 0 alongside surface offsets", () => {
    assert.deepEqual(fromCss("lch(none 50 240)"), [0, 50, 240, 1])
    assert.deepEqual(fromCss("lch(50% none 240)"), [50, 0, 240, 1])
    const labNone = fromCss("lab(none 40 59.5)")
    assert.ok(labNone)
    assert.equal(labNone[0], 0)
    assert.deepEqual(fromCss("lch(50% 10 240 / none)"), [50, 10, 240, 0])

    const negEps = fromCss("lch(50% 10 -0.0000001)")
    assert.deepEqual(negEps, [50, 10, 0, 1])
    assert.equal(Object.is(negEps[2], 0), true)

    const near360 = fromCss("lch(50% 10 359.9999999)")
    assert.deepEqual(near360, [50, 10, 0, 1])
    assert.equal(Object.is(near360[2], 0), true)

    const baseAtZero = expectOk(
      setSurfaceColor(sampleLightPlan(), "page", [50, 10, 0, 1])
    )
    const offsetNegEps = expectOk(
      setSurfaceOffset(baseAtZero, "card", [0, 0, -0.0000001, 0])
    )
    const cardSurface = matrix(offsetNegEps, "light").card.surface
    assert.equal(cardSurface[2], 0)
    assert.equal(Object.is(cardSurface[2], 0), true)

    const baseNear360 = expectOk(
      setSurfaceColor(sampleLightPlan(), "page", [50, 10, 359.9999999, 1])
    )
    const offsetZero = expectOk(
      setSurfaceOffset(baseNear360, "card", [0, 0, 0, 0])
    )
    const cardNear360 = matrix(offsetZero, "light").card.surface
    assert.equal(cardNear360[2], 0)
    assert.equal(Object.is(cardNear360[2], 0), true)
  })
})
