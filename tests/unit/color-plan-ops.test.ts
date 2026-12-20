import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  compute,
  matrix,
  parent,
  seedPlans,
  setRule,
  type Color,
  type Plan,
} from "@themattic/theme"
import {
  buildTransferPlan,
  diffColorPlans,
  originColor,
  resolveOriginAndDelta,
  switchRuleKind,
} from "../../src/inspector/colorPlanOps.ts"

const sampleTheme = {
  light: {
    background: "#ffffff",
    foreground: "#111827",
    primary: "#2563eb",
    card: "#f8fafc",
    popover: "#ffffff",
    sidebar: "#f1f5f9",
    accent: "#e2e8f0",
  },
  dark: {
    background: "#0f172a",
    foreground: "#f8fafc",
    primary: "#60a5fa",
    card: "#1e293b",
    popover: "#1e293b",
    sidebar: "#0b1120",
    accent: "#334155",
  },
}

function sampleLightPlan(): Plan {
  return seedPlans(sampleTheme).light
}

function sampleDarkPlan(): Plan {
  return seedPlans(sampleTheme).dark
}

describe("originColor & resolveOriginAndDelta", () => {
  it("resolves plan-level base/accent origins and row-level role origins", () => {
    const plan = sampleLightPlan()
    const rows = matrix(plan, "light")
    assert.deepEqual(originColor(plan, rows.card, "base"), plan.base)
    assert.deepEqual(originColor(plan, rows.card, "accent"), plan.accent)
    assert.deepEqual(originColor(plan, rows.card, "surface"), rows.card.surface)
  })

  it("computes effective origin and reconstructible delta for auto and fixed rules", () => {
    const base = sampleLightPlan()
    const rows = matrix(base, "light")

    const autoTrace = resolveOriginAndDelta(base, rows.card, "card", "control")
    assert.equal(autoTrace.effective, undefined)
    assert.equal(autoTrace.origin, parent.control)
    assert.ok(autoTrace.delta)
    const reconstructedPlan = setRule(base, "card", "control", {
      kind: "relative",
      from: autoTrace.origin,
      value: autoTrace.delta,
    })
    const reconstructed = matrix(reconstructedPlan, "light").card.control
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(reconstructed[i] - rows.card.control[i]) < 1e-2)
    }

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
  it("transitions between auto, token, fixed, and relative rules while preserving rendered color", () => {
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
    assert.equal(relativeRule?.kind, "relative")
    const applied = setRule(plan, "page", "control", relativeRule)
    const afterRow = matrix(applied, "light").page
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(afterRow.control[i] - row.control[i]) < 1e-2)
    }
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

describe("buildTransferPlan", () => {
  it("lists cross-mode differences with human-readable rule descriptions and returns undefined attempt when nothing is picked", () => {
    const source = setRule(
      setRule(
        setRule(sampleLightPlan(), "all", "border", {
          kind: "token",
          from: "accent",
        }),
        "card",
        "control",
        { kind: "relative", from: "surface", value: [10, 0, 0, 0] }
      ),
      "page",
      "text",
      { kind: "fixed", value: [50, 20, 200, 1] }
    )
    const target = sampleDarkPlan()
    const { items, attempt } = buildTransferPlan(source, target, [])
    assert.ok(items.some((item) => item.key === "base"))
    assert.ok(items.some((item) => item.key === "accent"))
    assert.equal(attempt, undefined)

    const borderItem = items.find((item) => item.key === "all/border")
    assert.equal(borderItem?.before, "Inherited")
    assert.equal(borderItem?.after, "Accent input")

    const controlItem = items.find((item) => item.key === "card/control")
    assert.equal(controlItem?.after, "Surface Δ 10 0 0 0")

    const textItem = items.find((item) => item.key === "page/text")
    assert.match(textItem?.after ?? "", /^lch\(/)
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
    assert.match(attempt.error.issues[0].message, /cycle/i)
  })
})
