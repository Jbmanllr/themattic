import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import { describe, it } from "node:test"
import {
  auditGeneratedMode,
  auditTokensMode,
  quantizedOver,
  resolveTokenColor,
  seedPlans,
  solveGeneratedFixAll,
  solveGeneratedPairFix,
  solveTokensFixAll,
  solveTokensPairFix,
  zones,
  type Plan,
  type Theme,
  type Tokens,
} from "../src/index.ts"

// Counts every `Math.pow` call the colour math makes during `run`: culori
// calls it once per channel for each rgb <-> linear-rgb conversion and again
// to cube in its OKLab conversions. The count is the colour math a solve
// spends and repeats exactly from run to run.
function countPowCalls<T>(run: () => T): {
  result: T
  calls: number
  ms: number
} {
  const original = Math.pow
  let calls = 0
  Math.pow = (x: number, y: number) => {
    calls++
    return original(x, y)
  }
  const t0 = performance.now()
  try {
    const result = run()
    return { result, calls, ms: performance.now() - t0 }
  } finally {
    Math.pow = original
  }
}

// Exact work counts for Fix all on the fixtures below. A higher count means
// the solver lost the "precompute unaffected pairs/backdrops" optimisation
// (without it the solver re-audits everything per lightness candidate and
// spends several times this); a lower one means the counter went partly blind
// or the solver does less work. Either way the count is re-measured: a
// legitimate change re-pins them with a `Quality-change:` trailer.
const TOKENS_FIX_ALL_POW_CALLS = 135_820
const GENERATED_FIX_ALL_POW_CALLS = 153_512

const baseLightTokens: Tokens = {
  background: "#ffffff",
  foreground: "#111111",
  card: "#ffffff",
  "card-foreground": "#111111",
  popover: "#ffffff",
  "popover-foreground": "#111111",
  primary: "#1d4ed8",
  "primary-foreground": "#ffffff",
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

const baseDarkTokens: Tokens = {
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

describe("@themattic/theme unified contrast resolution & 8-bit sRGB compositing", () => {
  it("resolves var(--x) alias chains, handles cycles safely, and marks color-mix() as unresolvable", () => {
    const tokens: Tokens = {
      a: "var(--b)",
      b: "#2563eb",
      c: "var(--d)",
      d: "var(--c)",
      mix: "color-mix(in oklab, var(--b) 40%, transparent)",
      fb: "var(--missing, #111111)",
    }
    const a = resolveTokenColor(tokens, "a")
    assert.ok(a)
    assert.equal(Math.round(a.r * 255), 0x25)
    assert.equal(Math.round(a.g * 255), 0x63)
    assert.equal(Math.round(a.b * 255), 0xeb)

    assert.equal(resolveTokenColor(tokens, "c"), undefined)
    assert.equal(resolveTokenColor(tokens, "mix"), undefined)

    const fb = resolveTokenColor(tokens, "fb")
    assert.ok(fb)
    assert.equal(Math.round(fb.r * 255), 0x11)
  })

  it("performs 8-bit quantized sRGB source-over compositing", () => {
    const blended = quantizedOver(
      { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0.5 },
      { mode: "rgb", r: 1, g: 1, b: 1, alpha: 1 }
    )
    // 50% is 128/255 in 8 bits, so white keeps 127/255 of itself:
    // Math.round((255 * 127) / 255) = 127. Chromium and WebKit both paint
    // rgb(0 0 0 / 0.5) over white as #7f7f7f.
    assert.equal(blended.r, 127 / 255)
    assert.equal(blended.g, 127 / 255)
    assert.equal(blended.b, 127 / 255)
    assert.equal(blended.alpha, 1)
  })
})

describe("@themattic/theme unified Tokens-mode contrast audit & solver", () => {
  it("audits 11 standard shadcn pairs + 2 Base Nova destructive pairs + 5 border/focus pairs = 18 baseline pairs", () => {
    const lightAudit = auditTokensMode(baseLightTokens, "light")
    assert.equal(lightAudit.pairs.length, 18)
    assert.equal(lightAudit.failed, 0)
    assert.equal(lightAudit.unknown, 0)
    for (const pair of lightAudit.pairs) {
      assert.deepEqual(Object.keys(pair.jump).sort(), ["kind", "token"])
    }

    const darkAudit = auditTokensMode(baseDarkTokens, "dark")
    assert.equal(darkAudit.pairs.length, 18)
    assert.equal(darkAudit.failed, 0)
    assert.equal(darkAudit.unknown, 0)
  })

  it("includes active tm-action-*-hover and tm-button-*-hover override pairs and marks color-mix() as unknown", () => {
    const withHovers: Tokens = {
      ...baseLightTokens,
      "tm-action-primary-hover": "#93c5fd", // low contrast with #ffffff primary-foreground
      "tm-button-secondary-hover":
        "color-mix(in oklch, var(--secondary), var(--foreground) 5%)",
    }
    const audit = auditTokensMode(withHovers, "light")
    assert.equal(audit.pairs.length, 20)

    const hoverFail = audit.pairs.find(
      (p) => p.bgToken === "tm-action-primary-hover"
    )
    assert.ok(hoverFail)
    assert.equal(hoverFail.status, "fail")
    assert.equal(hoverFail.target, 4.5)

    const hoverUnknown = audit.pairs.find(
      (p) => p.bgToken === "tm-button-secondary-hover"
    )
    assert.ok(hoverUnknown)
    assert.equal(hoverUnknown.status, "unknown")
    assert.equal(hoverUnknown.score, null)
  })

  it("evaluates Base Nova destructive 10% light / 20% dark tinted fill and 90% card alert pairs accurately", () => {
    // Low-contrast destructive red on light background
    const weakLight: Tokens = {
      ...baseLightTokens,
      destructive: "#f87171",
    }
    const audit = auditTokensMode(weakLight, "light")
    const tinted = audit.pairs.find((p) => p.id === "tokens:destructive-tint")
    const alert = audit.pairs.find((p) => p.id === "tokens:destructive-alert")
    assert.ok(tinted && alert)
    assert.equal(tinted.status, "fail")
    assert.equal(alert.status, "fail")
    assert.equal(tinted.target, 4.5)
    assert.equal(alert.target, 4.5)
  })

  it("computes minimum-delta OKLCH lightness Fix and Fix all previews with co-affected pairs without mutating input", () => {
    const broken: Tokens = {
      ...baseLightTokens,
      "primary-foreground": "#93c5fd", // fails on #1d4ed8
      "muted-foreground": "#b5b5b5", // fails on #f3f4f6
      border: "#e5e5e5", // fails 3:1 on #ffffff
      "tm-action-primary-hover": "#93c5fd", // fails with white primary-foreground
    }
    const snapshot = structuredClone(broken)
    const audit = auditTokensMode(broken, "light")
    assert.ok(audit.failed >= 4)

    // Per-pair fix on muted-foreground
    const singleFix = solveTokensPairFix(
      broken,
      "light",
      "tokens:muted-foreground"
    )
    assert.equal(singleFix.ok, true)
    if (singleFix.ok) {
      assert.equal(singleFix.changes.length, 1)
      assert.equal(singleFix.changes[0].token, "muted-foreground")
      assert.ok(singleFix.affectedPairs.some((p) => p.afterStatus === "pass"))
      const applied = { ...broken, ...singleFix.edits }
      const recheck = auditTokensMode(applied, "light").pairs.find(
        (p) => p.id === "tokens:muted-foreground"
      )
      assert.equal(recheck?.status, "pass")
    }

    // Batch Fix all fixes every failing pair in one atomic edit map
    const batchFix = solveTokensFixAll(broken, "light")
    assert.equal(batchFix.ok, true)
    if (batchFix.ok) {
      assert.ok(batchFix.changes.length >= 4)
      const applied = { ...broken, ...batchFix.edits }
      const afterAudit = auditTokensMode(applied, "light")
      assert.equal(afterAudit.failed, 0)
    }

    // Input map was never mutated
    assert.deepEqual(broken, snapshot)
  })

  it("returns clear unsolvable explanation when backdrop is unknown or expression is unmeasurable", () => {
    const unknownBg: Tokens = {
      ...baseLightTokens,
      background: "rgba(255, 255, 255, 0.5)",
    }
    const audit = auditTokensMode(unknownBg, "light")
    const fgPair = audit.pairs.find((p) => p.id === "tokens:foreground")
    assert.equal(fgPair?.status, "unknown")

    const fix = solveTokensPairFix(unknownBg, "light", "tokens:foreground")
    assert.equal(fix.ok, false)
    if (!fix.ok) {
      assert.ok(fix.reason.length > 10)
    }
  })

  it("refuses destructive fallback edits that would regress a pair aliasing var(--destructive-foreground)", () => {
    const aliasedDestructive: Tokens = {
      ...baseDarkTokens,
      background: "oklch(0.14 0 0)",
      card: "oklch(0.18 0 0)",
      destructive: "oklch(0.32 0.15 25)",
      "destructive-foreground": "oklch(0.96 0 0)",
      primary: "oklch(0.20 0.02 250)",
      "primary-foreground": "var(--destructive-foreground)",
      "card-foreground": "var(--destructive-foreground)",
    }
    const before = auditTokensMode(aliasedDestructive, "dark")
    assert.equal(
      before.pairs.find((p) => p.id === "tokens:destructive-tint")?.status,
      "fail"
    )
    assert.equal(
      before.pairs.find((p) => p.id === "tokens:destructive-foreground")
        ?.status,
      "pass"
    )
    assert.equal(
      before.pairs.find((p) => p.id === "tokens:primary-foreground")?.status,
      "pass"
    )
    assert.equal(
      before.pairs.find((p) => p.id === "tokens:card-foreground")?.status,
      "pass"
    )

    for (const pairId of [
      "tokens:destructive-tint",
      "tokens:destructive-alert",
    ]) {
      const fix = solveTokensPairFix(aliasedDestructive, "dark", pairId)
      if (fix.ok) {
        const after = auditTokensMode(
          { ...aliasedDestructive, ...fix.edits },
          "dark"
        )
        for (const p of before.pairs) {
          if (p.status === "pass") {
            assert.equal(
              after.pairs.find((ap) => ap.id === p.id)?.status,
              "pass",
              `${pairId} regressed ${p.id}`
            )
          }
        }
      }
    }

    const batch = solveTokensFixAll(aliasedDestructive, "dark")
    if (batch.ok) {
      const after = auditTokensMode(
        { ...aliasedDestructive, ...batch.edits },
        "dark"
      )
      for (const p of before.pairs) {
        if (p.status === "pass") {
          assert.equal(
            after.pairs.find((ap) => ap.id === p.id)?.status,
            "pass",
            `Fix all regressed ${p.id}`
          )
        }
      }
    }
  })
})

describe("@themattic/theme unified Generated-mode contrast audit & solver", () => {
  const theme: Theme = { light: baseLightTokens, dark: baseDarkTokens }

  it("audits all 7 surfaces × 10 pairs (70 total: 7 text @ 4.5:1, 3 UI @ 3:1) and honors direct CSS override precedence", () => {
    const plans = seedPlans(theme)
    const audit = auditGeneratedMode(plans.light, "light", {
      "tm-field-border": "color-mix(in oklab, var(--primary) 30%, transparent)",
    })
    assert.equal(audit.allPairs.length, zones.length * 10)
    for (const z of zones) {
      assert.equal(audit.surfaces[z].pairs.length, 10)
      const textCount = audit.surfaces[z].pairs.filter(
        (p) => p.target === 4.5
      ).length
      const uiCount = audit.surfaces[z].pairs.filter(
        (p) => p.target === 3
      ).length
      assert.equal(textCount, 7)
      assert.equal(uiCount, 3)
    }
    // Direct color-mix override on tm-field-border marks fieldEdge unknown + pinned
    const pageFieldEdge = audit.surfaces.page.pairs.find(
      (p) => p.fgRole === "fieldEdge"
    )
    assert.equal(pageFieldEdge?.status, "unknown")
    assert.equal(pageFieldEdge?.pinned, true)
  })

  it("solves single-pair Fix and batch Fix all for a failing surface in Generated mode without mutating the Plan", () => {
    const plans = seedPlans(theme)
    // Make primary-foreground fail on page by making accent bright yellow-ish while onPrimary stays white or vice versa
    const brokenPlan = {
      ...plans.light,
      overrides: {
        ...plans.light.overrides,
        "page/muted": {
          kind: "fixed" as const,
          value: [85, 0, 0, 1] as [number, number, number, number],
        },
        "page/ring": {
          kind: "fixed" as const,
          value: [92, 0, 0, 1] as [number, number, number, number],
        },
      },
    }
    const snapshot = structuredClone(brokenPlan)
    const audit = auditGeneratedMode(brokenPlan, "light", {})
    assert.ok(audit.surfaces.page.failed >= 2)

    const mutedPair = audit.surfaces.page.pairs.find(
      (p) => p.fgRole === "muted"
    )
    assert.ok(mutedPair && mutedPair.status === "fail")

    const single = solveGeneratedPairFix(brokenPlan, "light", {}, mutedPair.id)
    assert.equal(single.ok, true)
    if (single.ok) {
      assert.ok(single.changes.length >= 1)
      const recheck = auditGeneratedMode(single.nextPlan, "light", {})
      const fixedMuted = recheck.surfaces.page.pairs.find(
        (p) => p.fgRole === "muted"
      )
      assert.equal(fixedMuted?.status, "pass")
    }

    const batch = solveGeneratedFixAll(brokenPlan, "light", {}, "page")
    assert.equal(batch.ok, true)
    if (batch.ok) {
      const after = auditGeneratedMode(batch.nextPlan, "light", {})
      assert.equal(after.surfaces.page.failed, 0)
    }

    assert.deepEqual(brokenPlan, snapshot)
  })

  it("does not let a pinned (ink, control) override suppress fixing an unpinned (ink, hover) pair in solveGeneratedFixAll", () => {
    const plans = seedPlans(theme)
    // Lock control via tm-button-secondary-fill so (ink, control) is pinned & failing,
    // while leaving hover unpinned & failing against a light ink override.
    const brokenPlan = {
      ...plans.light,
      overrides: {
        ...plans.light.overrides,
        "page/ink": {
          kind: "fixed" as const,
          value: [88, 0, 0, 1] as [number, number, number, number],
        },
        "page/hover": {
          kind: "fixed" as const,
          value: [92, 0, 0, 1] as [number, number, number, number],
        },
      },
    }
    const edits: Tokens = {
      "tm-button-secondary-fill": "#d4d4d4",
    }
    const before = auditGeneratedMode(brokenPlan, "light", edits)
    const inkControlBefore = before.surfaces.page.pairs.find(
      (p) => p.fgRole === "ink" && p.bgRole === "control"
    )
    const inkHoverBefore = before.surfaces.page.pairs.find(
      (p) => p.fgRole === "ink" && p.bgRole === "hover"
    )
    assert.equal(inkControlBefore?.pinned, true)
    assert.equal(inkControlBefore?.status, "fail")
    assert.equal(inkHoverBefore?.pinned, false)
    assert.equal(inkHoverBefore?.status, "fail")

    const batch = solveGeneratedFixAll(brokenPlan, "light", edits, "page")
    assert.equal(batch.ok, true, "Unpinned (ink, hover) must still be solved")
    if (batch.ok) {
      assert.ok(
        batch.unsolved.some((u) => u.pairId === "generated:page:ink:control"),
        "Pinned (ink, control) should be reported in unsolved"
      )
      const after = auditGeneratedMode(batch.nextPlan, "light", edits)
      const inkHoverAfter = after.surfaces.page.pairs.find(
        (p) => p.fgRole === "ink" && p.bgRole === "hover"
      )
      assert.equal(inkHoverAfter?.status, "pass")
    }
  })

  it("solves multi-failing Tokens and Generated Fix all in their exact Math.pow call counts (colour math), with alias-regression protection", (t) => {
    const manyBroken: Tokens = {
      ...baseLightTokens,
      foreground: "#c0c0c0",
      "card-foreground": "#c0c0c0",
      "popover-foreground": "#c0c0c0",
      "primary-foreground": "#93c5fd",
      "secondary-foreground": "#b5b5b5",
      "muted-foreground": "#b5b5b5",
      "accent-foreground": "#a5b4fc",
      destructive: "#f87171",
      "destructive-foreground": "#fecaca",
      border: "#e5e5e5",
      input: "#e5e5e5",
      ring: "#e5e5e5",
      "sidebar-foreground": "#b5b5b5",
      "sidebar-primary-foreground": "#93c5fd",
      "sidebar-accent-foreground": "#a5b4fc",
      "sidebar-border": "#e5e5e5",
      "sidebar-ring": "#e5e5e5",
      "tm-action-primary-hover": "#93c5fd",
      "tm-button-outline-hover": "#555555",
    }

    const tok = countPowCalls(() => solveTokensFixAll(manyBroken, "light"))
    const tokBatch = tok.result
    assert.equal(tokBatch.ok, true)
    if (tokBatch.ok) {
      const after = auditTokensMode(
        { ...manyBroken, ...tokBatch.edits },
        "light"
      )
      assert.equal(after.failed, 0)
    }
    assert.equal(
      tok.calls,
      TOKENS_FIX_ALL_POW_CALLS,
      "solveTokensFixAll must make exactly the pinned number of Math.pow calls (colour math)"
    )

    // Verify var(--...) alias regression guard still works: editing foreground
    // must not regress card-foreground aliased to var(--foreground) on a dark card.
    const aliased: Tokens = {
      ...baseLightTokens,
      card: "#111111",
      foreground: "#999999",
      "card-foreground": "var(--foreground)",
    }
    const aliasBefore = auditTokensMode(aliased, "light")
    assert.equal(
      aliasBefore.pairs.find((p) => p.id === "tokens:card-foreground")?.status,
      "pass"
    )
    const aliasFix = solveTokensPairFix(aliased, "light", "tokens:foreground")
    assert.equal(
      aliasFix.ok,
      false,
      "Must refuse an edit that would regress an aliased passing pair"
    )

    // Generated Fix all across all 7 surfaces
    const plans = seedPlans(theme)
    const brokenOverrides = { ...plans.light.overrides }
    for (const z of zones) {
      brokenOverrides[`${z}/text`] = {
        kind: "fixed",
        value: [85, 0, 0, 1],
      }
      brokenOverrides[`${z}/muted`] = {
        kind: "fixed",
        value: [85, 0, 0, 1],
      }
      brokenOverrides[`${z}/ink`] = {
        kind: "fixed",
        value: [85, 0, 0, 1],
      }
      brokenOverrides[`${z}/onPrimary`] = {
        kind: "fixed",
        value: [60, 10, 250, 1],
      }
      brokenOverrides[`${z}/fieldEdge`] = {
        kind: "fixed",
        value: [92, 0, 0, 1],
      }
      brokenOverrides[`${z}/fieldHover`] = {
        kind: "fixed",
        value: [92, 0, 0, 1],
      }
      brokenOverrides[`${z}/ring`] = {
        kind: "fixed",
        value: [92, 0, 0, 1],
      }
    }
    const brokenPlan = { ...plans.light, overrides: brokenOverrides }

    const gen = countPowCalls(() =>
      solveGeneratedFixAll(brokenPlan, "light", {})
    )
    const genBatch = gen.result
    assert.equal(genBatch.ok, true)
    if (genBatch.ok) {
      const after = auditGeneratedMode(genBatch.nextPlan, "light", {})
      assert.equal(after.totalFailed, 0)
    }
    assert.equal(
      gen.calls,
      GENERATED_FIX_ALL_POW_CALLS,
      "solveGeneratedFixAll across all 7 surfaces must make exactly the pinned number of Math.pow calls (colour math)"
    )
    t.diagnostic(
      `Fix all Math.pow calls (colour math): Tokens ${tok.calls}, Generated ${gen.calls}; wall time (target < 50 ms, not gated): Tokens ${tok.ms.toFixed(1)} ms, Generated ${gen.ms.toFixed(1)} ms`
    )
  })

  it("never regresses ring:surface when onPrimary fallback nudges primary", () => {
    const plan: Plan = {
      base: [20, 0, 0, 1],
      accent: [51, 30, 0, 1],
      contrast: 140,
      dialog: [0, 0, 0, 0],
      menu: [0, 0, 0, 0],
      card: [0, 0, 0, 0],
      sidebar: [0, 0, 0, 0],
      selected: [0, 0, 0, 0],
      tooltip: [0, 0, 0, 0],
      overrides: {},
    }
    const before = auditGeneratedMode(plan, "light", {})
    assert.equal(
      before.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:onPrimary:primary"
      )?.status,
      "fail"
    )
    assert.equal(
      before.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:ring:surface"
      )?.status,
      "pass"
    )

    const pairRes = solveGeneratedPairFix(
      plan,
      "light",
      {},
      "generated:page:onPrimary:primary"
    )
    if (pairRes.ok) {
      const after = auditGeneratedMode(pairRes.nextPlan, "light", {})
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:onPrimary:primary"
        )?.status,
        "pass"
      )
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:ring:surface"
        )?.status,
        "pass"
      )
    }

    const allRes = solveGeneratedFixAll(plan, "light", {}, "page")
    if (allRes.ok) {
      const after = auditGeneratedMode(allRes.nextPlan, "light", {})
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:ring:surface"
        )?.status,
        "pass"
      )
    }
  })

  it("protects passing pairs that depend on an edited role via plan overrides", () => {
    const plan: Plan = {
      base: [99.75, 54.95, 358.66, 1],
      accent: [95.6, 42.08, 158.18, 1],
      contrast: 76.2,
      dialog: [0, 0, 0, 0],
      menu: [0, 0, 0, 0],
      card: [0, 0, 0, 0],
      sidebar: [0, 0, 0, 0],
      selected: [0, 0, 0, 0],
      tooltip: [0, 0, 0, 0],
      overrides: {
        "all/actionHover": { kind: "token", from: "fieldEdge" },
      },
    }
    const before = auditGeneratedMode(plan, "dark", {})
    assert.equal(
      before.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:fieldEdge:surface"
      )?.status,
      "fail"
    )
    assert.equal(
      before.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:onPrimary:actionHover"
      )?.status,
      "pass"
    )

    const single = solveGeneratedPairFix(
      plan,
      "dark",
      {},
      "generated:page:fieldEdge:surface"
    )
    if (single.ok) {
      const after = auditGeneratedMode(single.nextPlan, "dark", {})
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:fieldEdge:surface"
        )?.status,
        "pass"
      )
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:onPrimary:actionHover"
        )?.status,
        "pass"
      )
    }

    const batch = solveGeneratedFixAll(plan, "dark", {}, "page")
    if (batch.ok) {
      const after = auditGeneratedMode(batch.nextPlan, "dark", {})
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:onPrimary:actionHover"
        )?.status,
        "pass"
      )
    }
  })

  it("protects passing pairs referenced via same-zone and cross-zone direct var() edits", () => {
    // Cross-zone: card text references var(--tm-zone-page-muted)
    const crossPlan: Plan = {
      base: [95, 0, 0, 1],
      accent: [30, 0, 0, 1],
      contrast: 100,
      dialog: [0, 0, 0, 0],
      menu: [0, 0, 0, 0],
      card: [-80, 0, 0, 0],
      sidebar: [0, 0, 0, 0],
      selected: [0, 0, 0, 0],
      tooltip: [0, 0, 0, 0],
      overrides: {
        "page/muted": { kind: "fixed", value: [65, 0, 0, 1] },
      },
    }
    const crossEdits: Tokens = {
      "tm-zone-card-text": "var(--tm-zone-page-muted)",
    }
    const crossBefore = auditGeneratedMode(crossPlan, "light", crossEdits)
    assert.equal(
      crossBefore.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:muted:surface"
      )?.status,
      "fail"
    )
    assert.equal(
      crossBefore.surfaces.card.pairs.find(
        (p) => p.id === "generated:card:text:surface"
      )?.status,
      "pass"
    )

    const crossSingle = solveGeneratedPairFix(
      crossPlan,
      "light",
      crossEdits,
      "generated:page:muted:surface"
    )
    if (crossSingle.ok) {
      const after = auditGeneratedMode(
        crossSingle.nextPlan,
        "light",
        crossEdits
      )
      assert.equal(
        after.surfaces.card.pairs.find(
          (p) => p.id === "generated:card:text:surface"
        )?.status,
        "pass"
      )
    }
    const crossBatch = solveGeneratedFixAll(
      crossPlan,
      "light",
      crossEdits,
      "page"
    )
    if (crossBatch.ok) {
      const after = auditGeneratedMode(crossBatch.nextPlan, "light", crossEdits)
      assert.equal(
        after.surfaces.card.pairs.find(
          (p) => p.id === "generated:card:text:surface"
        )?.status,
        "pass"
      )
    }

    // Same-zone: tm-field-fill references var(--tm-zone-page-muted)
    const samePlan: Plan = {
      base: [95, 0, 0, 1],
      accent: [20, 0, 0, 1],
      contrast: 100,
      dialog: [0, 0, 0, 0],
      menu: [0, 0, 0, 0],
      card: [0, 0, 0, 0],
      sidebar: [0, 0, 0, 0],
      selected: [0, 0, 0, 0],
      tooltip: [0, 0, 0, 0],
      overrides: {
        "page/muted": { kind: "fixed", value: [70, 0, 0, 1] },
        "page/text": { kind: "fixed", value: [10, 0, 0, 1] },
      },
    }
    const sameEdits: Tokens = {
      "tm-field-fill": "var(--tm-zone-page-muted)",
    }
    const sameBefore = auditGeneratedMode(samePlan, "light", sameEdits)
    assert.equal(
      sameBefore.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:muted:surface"
      )?.status,
      "fail"
    )
    assert.equal(
      sameBefore.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:text:field"
      )?.status,
      "pass"
    )

    const sameSingle = solveGeneratedPairFix(
      samePlan,
      "light",
      sameEdits,
      "generated:page:muted:surface"
    )
    if (sameSingle.ok) {
      const after = auditGeneratedMode(sameSingle.nextPlan, "light", sameEdits)
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:text:field"
        )?.status,
        "pass"
      )
    }
    const sameBatch = solveGeneratedFixAll(samePlan, "light", sameEdits, "page")
    if (sameBatch.ok) {
      const after = auditGeneratedMode(sameBatch.nextPlan, "light", sameEdits)
      assert.equal(
        after.surfaces.page.pairs.find(
          (p) => p.id === "generated:page:text:field"
        )?.status,
        "pass"
      )
    }
  })
})
