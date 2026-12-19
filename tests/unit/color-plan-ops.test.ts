import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  compute,
  difference,
  matrix,
  parent,
  seed,
  setRule,
  type Color,
  type Plan,
} from "@themattic/theme"
import {
  buildTransferPlan,
  describeRule,
  diffColorPlans,
  isRuleKindChoice,
  originColor,
  resolveOriginAndDelta,
  switchRuleKind,
} from "../../src/colorPlanOps.ts"

function sampleLightPlan(): Plan {
  return seed(
    {
      background: "#ffffff",
      foreground: "#111827",
      primary: "#2563eb",
      card: "#f8fafc",
      popover: "#ffffff",
      sidebar: "#f1f5f9",
      accent: "#e2e8f0",
    },
    "light"
  )
}

function sampleDarkPlan(): Plan {
  return seed(
    {
      background: "#0f172a",
      foreground: "#f8fafc",
      primary: "#60a5fa",
      card: "#1e293b",
      popover: "#1e293b",
      sidebar: "#0b1120",
      accent: "#334155",
    },
    "dark"
  )
}

describe("isRuleKindChoice & originColor / resolveOriginAndDelta", () => {
  it("narrows valid rule kind choices and rejects arbitrary strings", () => {
    assert.equal(isRuleKindChoice("auto"), true)
    assert.equal(isRuleKindChoice("fixed"), true)
    assert.equal(isRuleKindChoice("relative"), true)
    assert.equal(isRuleKindChoice("token"), true)
    assert.equal(isRuleKindChoice("custom"), false)
    assert.equal(isRuleKindChoice(""), false)
  })

  it("resolves plan-level base/accent origins and row-level role origins", () => {
    const plan = sampleLightPlan()
    const rows = matrix(plan, "light")
    assert.deepEqual(originColor(plan, rows.card, "base"), plan.base)
    assert.deepEqual(originColor(plan, rows.card, "accent"), plan.accent)
    assert.deepEqual(originColor(plan, rows.card, "surface"), rows.card.surface)
  })

  it("computes effective origin and delta for auto, relative, token, and fixed rules", () => {
    const base = sampleLightPlan()
    const rows = matrix(base, "light")

    const autoTrace = resolveOriginAndDelta(base, rows.card, "card", "control")
    assert.equal(autoTrace.effective, undefined)
    assert.equal(autoTrace.origin, parent.control)
    assert.deepEqual(
      autoTrace.delta,
      difference(
        rows.card.control,
        originColor(base, rows.card, parent.control)
      )
    )

    const fixedColor: Color = [50, 20, 240, 1]
    const withFixed = setRule(base, "card", "control", {
      kind: "fixed",
      value: fixedColor,
    })
    const fixedRows = matrix(withFixed, "light")
    const fixedTrace = resolveOriginAndDelta(
      withFixed,
      fixedRows.card,
      "card",
      "control"
    )
    assert.equal(fixedTrace.effective?.kind, "fixed")
    assert.equal(fixedTrace.origin, undefined)
    assert.equal(fixedTrace.delta, undefined)
  })
})

describe("switchRuleKind", () => {
  it("transitions between auto, token, fixed, and relative rules cleanly", () => {
    const plan = sampleLightPlan()
    const row = matrix(plan, "light").page

    assert.equal(
      switchRuleKind({
        plan,
        mode: "light",
        zone: "page",
        key: "control",
        row,
        local: false,
        nextKind: "auto",
      }),
      undefined
    )

    const tokenRule = switchRuleKind({
      plan,
      mode: "light",
      zone: "page",
      key: "control",
      row,
      local: false,
      nextKind: "token",
    })
    assert.deepEqual(tokenRule, { kind: "token", from: parent.control })

    const fixedRule = switchRuleKind({
      plan,
      mode: "light",
      zone: "page",
      key: "control",
      row,
      local: false,
      nextKind: "fixed",
    })
    assert.deepEqual(fixedRule, { kind: "fixed", value: row.control })

    const relativeRule = switchRuleKind({
      plan,
      mode: "light",
      zone: "page",
      key: "control",
      row,
      local: false,
      nextKind: "relative",
    })
    assert.deepEqual(relativeRule, {
      kind: "relative",
      from: parent.control,
      value: difference(row.control, originColor(plan, row, parent.control)),
    })
  })

  it("keeps a zone-specific exception out of the initial value when editing all surfaces", () => {
    const base = sampleLightPlan()
    const customCardControl: Color = [20, 60, 15, 1]
    const withException = setRule(base, "card", "control", {
      kind: "fixed",
      value: customCardControl,
    })
    const cardRow = matrix(withException, "light").card
    const expectedAllRow = compute(
      withException,
      "light",
      "all",
      cardRow.surface
    )

    // Editing all surfaces (!local) ignores card's fixed exception
    const allFixed = switchRuleKind({
      plan: withException,
      mode: "light",
      zone: "card",
      key: "control",
      row: cardRow,
      local: false,
      nextKind: "fixed",
    })
    assert.deepEqual(allFixed, { kind: "fixed", value: expectedAllRow.control })

    // Editing card only (local) uses the card exception's resolved color
    const localFixed = switchRuleKind({
      plan: withException,
      mode: "light",
      zone: "card",
      key: "control",
      row: cardRow,
      local: true,
      nextKind: "fixed",
    })
    assert.deepEqual(localFixed, { kind: "fixed", value: customCardControl })
  })

  it("preserves existing non-fixed rule origin when switching between token and relative", () => {
    const base = sampleLightPlan()
    const withToken = setRule(base, "all", "border", {
      kind: "token",
      from: "accent",
    })
    const row = matrix(withToken, "light").page
    const rel = switchRuleKind({
      plan: withToken,
      mode: "light",
      zone: "page",
      key: "border",
      row,
      local: false,
      nextKind: "relative",
    })
    assert.equal(rel?.kind, "relative")
    if (rel?.kind === "relative") {
      assert.equal(rel.from, "accent")
    }
  })
})

describe("diffColorPlans", () => {
  it("reports zero changed colors and identical contrast issue counts for identical plans", () => {
    const plan = sampleLightPlan()
    const diff = diffColorPlans(plan, plan, "light")
    assert.equal(diff.changed.length, 0)
    assert.equal(diff.beforeIssues, diff.afterIssues)
  })

  it("reports affected surface/role cells and reflects degraded contrast counts via auditSurfaceRow", () => {
    const before = sampleLightPlan()
    // Force page text to match page surface (white on white) so contrast fails
    const after = setRule(before, "page", "text", {
      kind: "fixed",
      value: before.base,
    })
    const diff = diffColorPlans(before, after, "light")
    assert.ok(
      diff.changed.some((c) => c.zone === "page" && c.role === "text"),
      "expected page/text change to be listed"
    )
    assert.ok(
      diff.afterIssues > diff.beforeIssues,
      `expected failed/unknown contrast issues to rise (${diff.beforeIssues} -> ${diff.afterIssues})`
    )
  })
})

describe("buildTransferPlan & describeRule", () => {
  it("describes inherited, fixed, token, and relative rules consistently", () => {
    assert.equal(describeRule(undefined), "Inherited")
    assert.equal(
      describeRule({ kind: "token", from: "accent" }),
      "Accent input"
    )
    assert.equal(
      describeRule({ kind: "relative", from: "surface", value: [10, 0, 0, 0] }),
      "Surface Δ 10 0 0 0"
    )
    assert.match(
      describeRule({ kind: "fixed", value: [50, 20, 200, 1] }),
      /^lch\(/
    )
  })

  it("lists cross-mode differences and returns undefined attempt when nothing is picked", () => {
    const light = sampleLightPlan()
    const dark = sampleDarkPlan()
    const { items, attempt } = buildTransferPlan(light, dark, [])
    assert.ok(items.some((item) => item.key === "base"))
    assert.ok(items.some((item) => item.key === "accent"))
    assert.equal(attempt, undefined)
  })

  it("applies only picked inputs and rules to the target plan and validates via planSchema", () => {
    const source = setRule(
      { ...sampleLightPlan(), contrast: 120 },
      "all",
      "border",
      { kind: "token", from: "accent" }
    )
    const target = sampleDarkPlan()
    const { items, attempt } = buildTransferPlan(source, target, [
      "contrast",
      "all/border",
    ])
    assert.ok(items.some((item) => item.key === "contrast"))
    assert.ok(items.some((item) => item.key === "all/border"))
    assert.ok(attempt?.success, "expected valid candidate plan")
    assert.equal(attempt.data.contrast, 120)
    assert.deepEqual(attempt.data.overrides["all/border"], {
      kind: "token",
      from: "accent",
    })
    // Unselected inputs stay untouched
    assert.deepEqual(attempt.data.base, target.base)
    assert.deepEqual(attempt.data.accent, target.accent)
  })

  it("surfaces planSchema validation errors when a copied rule introduces a dependency cycle", () => {
    const source = setRule(sampleLightPlan(), "all", "control", {
      kind: "token",
      from: "hover",
    })
    const target = setRule(sampleDarkPlan(), "all", "hover", {
      kind: "token",
      from: "control",
    })
    const { attempt } = buildTransferPlan(source, target, ["all/control"])
    assert.ok(attempt && !attempt.success, "expected cyclic transfer to fail")
    assert.ok(attempt.error.issues[0].message.length > 0)
  })
})
