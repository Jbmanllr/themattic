import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import { describe, it } from "node:test"
import {
  seedPlans,
  zones,
  type SurfacePlan,
  type Theme,
  type Tokens,
} from "../src/index.ts"
import { auditContrast, solveContrastFix } from "../src/contrast/index.ts"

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
const TOKENS_FIX_ALL_POW_CALLS = 122_638
const GENERATED_FIX_ALL_POW_CALLS = 152_154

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
  it("resolves var(--x) alias chains, handles cycles without cache poisoning, and marks color-mix() as unknown", () => {
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: {
        ...baseLightTokens,
        primary: "var(--brand-alias)",
        "brand-alias": "#2563eb",
        "primary-foreground": "var(--missing, #ffffff)",
        "muted-foreground": "var(--cyc-a)",
        "cyc-a": "var(--cyc-b)",
        "cyc-b": "var(--cyc-a)",
        "secondary-foreground":
          "color-mix(in oklab, var(--brand-alias) 40%, transparent)",
        // Mutually cyclic fallbacks: buildTokensPairSpecs resolves foreground
        // before card-foreground; the shared resolver cache must not poison either.
        card: "var(--foreground, #222222)",
        foreground: "var(--card, #111111)",
        "card-foreground": "#ffffff",
      },
    })
    const primary = audit.pairs.find(
      (p) => p.id === "tokens:primary-foreground"
    )
    assert.equal(primary?.bgHex, "#2563eb")
    assert.equal(primary?.fgHex, "#ffffff")
    assert.equal(primary?.status, "pass")

    const cyc = audit.pairs.find((p) => p.id === "tokens:muted-foreground")
    assert.equal(cyc?.status, "unknown")

    const mix = audit.pairs.find((p) => p.id === "tokens:secondary-foreground")
    assert.equal(mix?.status, "unknown")

    const fgPair = audit.pairs.find((p) => p.id === "tokens:foreground")
    const cardPair = audit.pairs.find((p) => p.id === "tokens:card-foreground")
    assert.equal(fgPair?.fgHex, "#222222")
    assert.equal(cardPair?.bgHex, "#111111")

    // Asymmetric cycle: primary -> secondary (no fallback) -> primary must not
    // poison the cache by recording secondary as undefined while resolving primary.
    const asymmetricAudit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: {
        ...baseLightTokens,
        primary: "var(--secondary, #111111)",
        secondary: "var(--primary)",
        "primary-foreground": "#ffffff",
        "secondary-foreground": "#ffffff",
      },
    })
    const asymPrimary = asymmetricAudit.pairs.find(
      (p) => p.id === "tokens:primary-foreground"
    )
    const asymSecondary = asymmetricAudit.pairs.find(
      (p) => p.id === "tokens:secondary-foreground"
    )
    assert.equal(asymPrimary?.bgHex, "#111111")
    assert.equal(asymSecondary?.bgHex, "#111111")
  })

  it("performs 8-bit quantized sRGB source-over compositing in token audits", () => {
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { ...baseLightTokens, foreground: "rgb(0 0 0 / 0.5)" },
    })
    const fgPair = audit.pairs.find((p) => p.id === "tokens:foreground")
    assert.ok(fgPair && fgPair.score !== null)
    // 50% is 128/255 in 8 bits, so white keeps 127/255 of itself:
    // Chromium and WebKit both paint rgb(0 0 0 / 0.5) over white as #7f7f7f.
    assert.equal(fgPair.fgHex, "#7f7f7f")
    assert.ok(Math.abs(fgPair.score - 4.00411) < 0.001)
    assert.equal(fgPair.status, "fail")
  })

  it("quantizes 8-bit backdrop alpha uniformly across 1-layer and 2-layer stacks", () => {
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: {
        ...baseLightTokens,
        background: "rgb(255 255 255 / 0.999)",
        card: "rgb(255 255 255 / 0.999)",
      },
    })
    const oneLayer = audit.pairs.find((p) => p.id === "tokens:foreground")
    const twoLayer = audit.pairs.find((p) => p.id === "tokens:card-foreground")
    assert.ok(oneLayer && twoLayer)
    assert.equal(oneLayer.status, "pass")
    assert.equal(twoLayer.status, "pass")
    assert.equal(oneLayer.bgHex, "#ffffff")
    assert.equal(twoLayer.bgHex, "#ffffff")
    assert.equal(oneLayer.score, twoLayer.score)

    const translucentAudit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: {
        ...baseLightTokens,
        background: "rgb(255 255 255 / 0.5)",
        card: "rgb(255 255 255 / 0.5)",
      },
    })
    assert.equal(
      translucentAudit.pairs.find((p) => p.id === "tokens:foreground")?.status,
      "unknown"
    )
    assert.equal(
      translucentAudit.pairs.find((p) => p.id === "tokens:card-foreground")
        ?.status,
      "unknown"
    )
  })
})

describe("@themattic/theme unified Tokens-mode contrast audit & solver", () => {
  it("audits 11 standard shadcn pairs + 2 Base Nova destructive pairs + 5 border/focus pairs = 18 baseline pairs", () => {
    const lightAudit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: baseLightTokens,
    })
    assert.equal(lightAudit.colorMode, "tokens")
    assert.equal(lightAudit.pairs.length, 18)
    assert.equal(lightAudit.failed, 0)
    assert.equal(lightAudit.unknown, 0)
    for (const pair of lightAudit.pairs) {
      assert.deepEqual(Object.keys(pair.jump).sort(), ["kind", "token"])
    }

    const darkAudit = auditContrast({
      colorMode: "tokens",
      mode: "dark",
      resolvedTokens: baseDarkTokens,
    })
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
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: withHovers,
    })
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
    // Light mode: 10% destructive (#b91c1c) over #ffffff -> #f8e8e8; passes at 4.5:1
    const lightAudit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { ...baseLightTokens, destructive: "#b91c1c" },
    })
    const lightTinted = lightAudit.pairs.find(
      (p) => p.id === "tokens:destructive-tint"
    )
    const lightAlert = lightAudit.pairs.find(
      (p) => p.id === "tokens:destructive-alert"
    )
    assert.ok(lightTinted && lightAlert)
    assert.equal(lightTinted.bgHex, "#f8e8e8")
    assert.equal(lightTinted.status, "pass")
    assert.equal(lightTinted.target, 4.5)
    assert.equal(lightAlert.status, "pass")
    assert.equal(lightAlert.target, 4.5)

    // Light low-contrast destructive fails both tinted and alert pairs
    const weakLightAudit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: { ...baseLightTokens, destructive: "#f87171" },
    })
    assert.equal(
      weakLightAudit.pairs.find((p) => p.id === "tokens:destructive-tint")
        ?.status,
      "fail"
    )
    assert.equal(
      weakLightAudit.pairs.find((p) => p.id === "tokens:destructive-alert")
        ?.status,
      "fail"
    )

    // Dark mode: 20% destructive (#f87171) over #09090b -> #391e1f
    const darkAudit = auditContrast({
      colorMode: "tokens",
      mode: "dark",
      resolvedTokens: { ...baseDarkTokens, destructive: "#f87171" },
    })
    const darkTinted = darkAudit.pairs.find(
      (p) => p.id === "tokens:destructive-tint"
    )
    const darkAlert = darkAudit.pairs.find(
      (p) => p.id === "tokens:destructive-alert"
    )
    assert.ok(darkTinted && darkAlert)
    assert.equal(darkTinted.bgHex, "#391e1f")
    assert.equal(darkTinted.status, "pass")
    assert.equal(darkAlert.status, "pass")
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
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: broken,
    })
    assert.ok(audit.failed >= 4)

    // Per-pair fix on muted-foreground
    const singleFix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: broken },
      { kind: "pair", pairId: "tokens:muted-foreground" }
    )
    assert.equal(singleFix.ok, true)
    if (singleFix.ok) {
      assert.equal(singleFix.patch.colorMode, "tokens")
      assert.equal(singleFix.patch.mode, "light")
      assert.equal(singleFix.focusRole, undefined)
      assert.equal(singleFix.changes.length, 1)
      assert.equal(singleFix.changes[0].token, "muted-foreground")
      assert.ok(singleFix.affectedPairs.some((p) => p.afterStatus === "pass"))
      const applied = { ...broken, ...singleFix.patch.edits }
      const recheck = auditContrast({
        colorMode: "tokens",
        mode: "light",
        resolvedTokens: applied,
      }).pairs.find((p) => p.id === "tokens:muted-foreground")
      assert.equal(recheck?.status, "pass")
    }

    // Batch Fix all fixes every failing pair in one atomic edit map
    const batchFix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: broken },
      { kind: "all" }
    )
    assert.equal(batchFix.ok, true)
    if (batchFix.ok) {
      assert.equal(batchFix.patch.colorMode, "tokens")
      assert.equal(batchFix.patch.mode, "light")
      assert.ok(batchFix.changes.length >= 4)
      const applied = { ...broken, ...batchFix.patch.edits }
      const afterAudit = auditContrast({
        colorMode: "tokens",
        mode: "light",
        resolvedTokens: applied,
      })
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
    const audit = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: unknownBg,
    })
    const fgPair = audit.pairs.find((p) => p.id === "tokens:foreground")
    assert.equal(fgPair?.status, "unknown")

    const fix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: unknownBg },
      { kind: "pair", pairId: "tokens:foreground" }
    )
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
    const before = auditContrast({
      colorMode: "tokens",
      mode: "dark",
      resolvedTokens: aliasedDestructive,
    })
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
      const fix = solveContrastFix(
        {
          colorMode: "tokens",
          mode: "dark",
          resolvedTokens: aliasedDestructive,
        },
        { kind: "pair", pairId }
      )
      assert.equal(
        fix.ok,
        false,
        `${pairId} must refuse edits that regress aliased destructive-foreground pairs`
      )
    }

    const batch = solveContrastFix(
      { colorMode: "tokens", mode: "dark", resolvedTokens: aliasedDestructive },
      { kind: "all" }
    )
    assert.equal(
      batch.ok,
      false,
      "Fix all must refuse destructive fallback edits when every candidate regresses aliased pairs"
    )
  })

  it("preserves original lightness at step = 0 when retrying a translucent token at opaque alpha = 1", () => {
    const translucentFg: Tokens = {
      ...baseLightTokens,
      background: "#ffffff",
      foreground: "oklch(0.4 0.05 240 / 0.2)",
    }
    const before = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: translucentFg,
    })
    assert.equal(
      before.pairs.find((p) => p.id === "tokens:foreground")?.status,
      "fail"
    )

    const fix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: translucentFg },
      { kind: "pair", pairId: "tokens:foreground" }
    )
    assert.equal(fix.ok, true)
    if (fix.ok) {
      assert.equal(fix.patch.edits.foreground, "oklch(0.4 0.05 240)")
    }
  })
})

describe("@themattic/theme unified Generated-mode contrast audit & solver", () => {
  const theme: Theme = { light: baseLightTokens, dark: baseDarkTokens }

  it("audits all 7 surfaces × 10 pairs (70 total: 7 text @ 4.5:1, 3 UI @ 3:1) and honors direct CSS override precedence", () => {
    const plans = seedPlans(theme)
    const audit = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: plans.light,
      edits: {
        "tm-field-border":
          "color-mix(in oklab, var(--primary) 30%, transparent)",
      },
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
    const audit = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: brokenPlan,
    })
    assert.ok(audit.surfaces.page.failed >= 2)

    const mutedPair = audit.surfaces.page.pairs.find(
      (p) => p.fgRole === "muted"
    )
    assert.ok(mutedPair && mutedPair.status === "fail")

    const single = solveContrastFix(
      { colorMode: "generated", mode: "light", plan: brokenPlan },
      { kind: "pair", pairId: mutedPair.id }
    )
    assert.equal(single.ok, true)
    if (single.ok) {
      assert.equal(single.patch.colorMode, "generated")
      assert.equal(single.patch.mode, "light")
      assert.equal(single.focusRole, "muted")
      assert.ok(single.changes.length >= 1)
      const recheck = auditContrast({
        colorMode: "generated",
        mode: "light",
        plan: single.patch.plan,
      })
      const fixedMuted = recheck.surfaces.page.pairs.find(
        (p) => p.fgRole === "muted"
      )
      assert.equal(fixedMuted?.status, "pass")
    }

    const batch = solveContrastFix(
      { colorMode: "generated", mode: "light", plan: brokenPlan },
      { kind: "all", zone: "page" }
    )
    assert.equal(batch.ok, true)
    if (batch.ok) {
      assert.equal(batch.patch.colorMode, "generated")
      assert.equal(batch.focusRole, undefined)
      const after = auditContrast({
        colorMode: "generated",
        mode: "light",
        plan: batch.patch.plan,
      })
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
    const before = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: brokenPlan,
      edits,
    })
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

    const batch = solveContrastFix(
      { colorMode: "generated", mode: "light", plan: brokenPlan, edits },
      { kind: "all", zone: "page" }
    )
    assert.equal(batch.ok, true, "Unpinned (ink, hover) must still be solved")
    if (batch.ok) {
      assert.ok(
        batch.unsolved.some((u) => u.pairId === "generated:page:ink:control"),
        "Pinned (ink, control) should be reported in unsolved"
      )
      const after = auditContrast({
        colorMode: "generated",
        mode: "light",
        plan: batch.patch.plan,
        edits,
      })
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

    const tok = countPowCalls(() =>
      solveContrastFix(
        { colorMode: "tokens", mode: "light", resolvedTokens: manyBroken },
        { kind: "all" }
      )
    )
    const tokBatch = tok.result
    assert.equal(tokBatch.ok, true)
    if (tokBatch.ok) {
      const after = auditContrast({
        colorMode: "tokens",
        mode: "light",
        resolvedTokens: { ...manyBroken, ...tokBatch.patch.edits },
      })
      assert.equal(after.failed, 0)
    }
    assert.equal(
      tok.calls,
      TOKENS_FIX_ALL_POW_CALLS,
      "solveContrastFix (tokens all) must make exactly the pinned number of Math.pow calls (colour math)"
    )

    // Verify var(--...) alias regression guard still works: editing foreground
    // must not regress card-foreground aliased to var(--foreground) on a dark card.
    const aliased: Tokens = {
      ...baseLightTokens,
      card: "#111111",
      foreground: "#999999",
      "card-foreground": "var(--foreground)",
    }
    const aliasBefore = auditContrast({
      colorMode: "tokens",
      mode: "light",
      resolvedTokens: aliased,
    })
    assert.equal(
      aliasBefore.pairs.find((p) => p.id === "tokens:card-foreground")?.status,
      "pass"
    )
    const aliasFix = solveContrastFix(
      { colorMode: "tokens", mode: "light", resolvedTokens: aliased },
      { kind: "pair", pairId: "tokens:foreground" }
    )
    assert.equal(
      aliasFix.ok,
      false,
      "Must refuse an edit that would regress an aliased passing pair"
    )

    // Fallback-aliased token (`var(--missing, var(--foreground))`) triggers the same guard
    const fallbackAliasFix = solveContrastFix(
      {
        colorMode: "tokens",
        mode: "light",
        resolvedTokens: {
          ...aliased,
          "card-foreground": "var(--missing, var(--foreground))",
        },
      },
      { kind: "pair", pairId: "tokens:foreground" }
    )
    assert.equal(
      fallbackAliasFix.ok,
      false,
      "Must refuse an edit that would regress a fallback-aliased passing pair"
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
      solveContrastFix(
        { colorMode: "generated", mode: "light", plan: brokenPlan },
        { kind: "all" }
      )
    )
    const genBatch = gen.result
    assert.equal(genBatch.ok, true)
    if (genBatch.ok) {
      const after = auditContrast({
        colorMode: "generated",
        mode: "light",
        plan: genBatch.patch.plan,
      })
      assert.equal(after.totalFailed, 0)
    }
    assert.equal(
      gen.calls,
      GENERATED_FIX_ALL_POW_CALLS,
      "solveContrastFix (generated all) across all 7 surfaces must make exactly the pinned number of Math.pow calls (colour math)"
    )
    t.diagnostic(
      `Fix all Math.pow calls (colour math): Tokens ${tok.calls}, Generated ${gen.calls}; wall time (target < 50 ms, not gated): Tokens ${tok.ms.toFixed(1)} ms, Generated ${gen.ms.toFixed(1)} ms`
    )
  })

  it("never regresses ring:surface when onPrimary fallback nudges primary", () => {
    const plan: SurfacePlan = {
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
    const before = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan,
    })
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

    const pairRes = solveContrastFix(
      { colorMode: "generated", mode: "light", plan },
      { kind: "pair", pairId: "generated:page:onPrimary:primary" }
    )
    assert.equal(pairRes.ok, true)
    const afterPair = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: pairRes.patch.plan,
    })
    assert.equal(
      afterPair.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:onPrimary:primary"
      )?.status,
      "pass"
    )
    assert.equal(
      afterPair.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:ring:surface"
      )?.status,
      "pass"
    )

    const allRes = solveContrastFix(
      { colorMode: "generated", mode: "light", plan },
      { kind: "all", zone: "page" }
    )
    assert.equal(allRes.ok, true)
    const afterAll = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: allRes.patch.plan,
    })
    assert.equal(
      afterAll.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:ring:surface"
      )?.status,
      "pass"
    )
  })

  it("protects passing pairs that depend on an edited role via plan overrides", () => {
    const plan: SurfacePlan = {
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
    const before = auditContrast({ colorMode: "generated", mode: "dark", plan })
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

    const single = solveContrastFix(
      { colorMode: "generated", mode: "dark", plan },
      { kind: "pair", pairId: "generated:page:fieldEdge:surface" }
    )
    assert.equal(single.ok, false)

    const batch = solveContrastFix(
      { colorMode: "generated", mode: "dark", plan },
      { kind: "all", zone: "page" }
    )
    assert.equal(batch.ok, true)
    assert.ok(
      batch.unsolved.some(
        (u) => u.pairId === "generated:page:fieldEdge:surface"
      )
    )
    const after = auditContrast({
      colorMode: "generated",
      mode: "dark",
      plan: batch.patch.plan,
    })
    assert.equal(
      after.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:onPrimary:actionHover"
      )?.status,
      "pass"
    )
  })

  it("protects passing pairs referenced via same-zone and cross-zone direct var() edits", () => {
    // Cross-zone: card text references var(--tm-zone-page-muted)
    const crossPlan: SurfacePlan = {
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
    const crossBefore = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: crossPlan,
      edits: crossEdits,
    })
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

    const crossSingle = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan: crossPlan,
        edits: crossEdits,
      },
      { kind: "pair", pairId: "generated:page:muted:surface" }
    )
    assert.equal(crossSingle.ok, false)

    const crossBatch = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan: crossPlan,
        edits: crossEdits,
      },
      { kind: "all", zone: "page" }
    )
    assert.equal(crossBatch.ok, true)
    assert.ok(
      crossBatch.unsolved.some(
        (u) => u.pairId === "generated:page:muted:surface"
      )
    )
    const crossAfter = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: crossBatch.patch.plan,
      edits: crossEdits,
    })
    assert.equal(
      crossAfter.surfaces.card.pairs.find(
        (p) => p.id === "generated:card:text:surface"
      )?.status,
      "pass"
    )

    // Same-zone: tm-field-fill references var(--tm-zone-page-muted)
    const samePlan: SurfacePlan = {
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
    const sameBefore = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: samePlan,
      edits: sameEdits,
    })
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

    const sameSingle = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan: samePlan,
        edits: sameEdits,
      },
      { kind: "pair", pairId: "generated:page:muted:surface" }
    )
    assert.equal(sameSingle.ok, false)

    const sameBatch = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan: samePlan,
        edits: sameEdits,
      },
      { kind: "all", zone: "page" }
    )
    assert.equal(sameBatch.ok, true)
    assert.ok(
      sameBatch.unsolved.some(
        (u) => u.pairId === "generated:page:muted:surface"
      )
    )
    const sameAfter = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: sameBatch.patch.plan,
      edits: sameEdits,
    })
    assert.equal(
      sameAfter.surfaces.page.pairs.find(
        (p) => p.id === "generated:page:text:field"
      )?.status,
      "pass"
    )
  })

  it("enforces cross-zone var() guards even when Studio passes full resolvedModeTokens", () => {
    const theme: Theme = {
      light: { ...baseLightTokens },
      dark: { ...baseDarkTokens },
    }
    const plans = seedPlans(theme)
    const crossPlan: SurfacePlan = {
      ...plans.light,
      card: [-80, 0, 0, 0],
      overrides: {
        ...plans.light.overrides,
        "page/text": { kind: "fixed", value: [65, 0, 0, 1] },
      },
    }
    const crossEdits: Tokens = {
      "tm-zone-card-text": "var(--foreground)",
    }
    // Simulate Studio's `actual`, which already contains every compiled key
    // from the pre-fix plan (including `--foreground` and `--tm-zone-page-text`).
    const fullActual: Tokens = {
      ...baseLightTokens,
      ...crossEdits,
      foreground: "lch(65% 0 0)",
      "tm-zone-page-text": "lch(65% 0 0)",
      "tm-zone-card-surface": "lch(20% 0 0)",
    }
    const before = auditContrast({
      colorMode: "generated",
      mode: "light",
      plan: crossPlan,
      edits: crossEdits,
      resolvedTokens: fullActual,
    })
    assert.equal(
      before.surfaces.page.pairs.find(
        (p) => p.fgRole === "text" && p.bgRole === "surface"
      )?.status,
      "fail"
    )
    assert.equal(
      before.surfaces.card.pairs.find(
        (p) => p.fgRole === "text" && p.bgRole === "surface"
      )?.status,
      "pass"
    )

    const single = solveContrastFix(
      {
        colorMode: "generated",
        mode: "light",
        plan: crossPlan,
        edits: crossEdits,
        resolvedTokens: fullActual,
      },
      { kind: "pair", pairId: "generated:page:text:surface" }
    )
    assert.equal(
      single.ok,
      false,
      "Must refuse an edit that would regress card text aliased via var(--foreground) even when full resolvedModeTokens is supplied"
    )
  })

  it("reports every still-failing unpinned sibling pair sharing (zone, fgRole) when solveGeneratedFixAll cannot solve the role", () => {
    const plans = seedPlans(theme)
    const opposingPlan: SurfacePlan = {
      ...plans.light,
      base: [90, 0, 0, 1],
      overrides: {
        ...plans.light.overrides,
        "page/control": { kind: "fixed", value: [90, 0, 0, 1] },
        "page/hover": { kind: "fixed", value: [10, 0, 0, 1] },
        "page/ink": { kind: "fixed", value: [50, 0, 0, 1] },
        "page/field": { kind: "fixed", value: [10, 0, 0, 1] },
        "page/text": { kind: "fixed", value: [50, 0, 0, 1] },
        "page/muted": { kind: "fixed", value: [85, 0, 0, 1] },
      },
    }

    const batch = solveContrastFix(
      { colorMode: "generated", mode: "light", plan: opposingPlan },
      { kind: "all", zone: "page" }
    )
    assert.equal(batch.ok, true)
    const unsolvedIds = batch.unsolved.map((u) => u.pairId)
    assert.equal(new Set(unsolvedIds).size, unsolvedIds.length)
    assert.ok(unsolvedIds.includes("generated:page:ink:control"))
    assert.ok(unsolvedIds.includes("generated:page:ink:hover"))
    assert.ok(unsolvedIds.includes("generated:page:text:surface"))
    assert.ok(unsolvedIds.includes("generated:page:text:field"))
  })
})
