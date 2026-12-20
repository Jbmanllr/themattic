import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  backdropRules,
  parseProjectFile,
  resolveTheme,
  roles,
  seedPlans,
  updatePlanRule,
  zones,
  type SurfacePlan,
  type Theme,
} from "../src/index.ts"
import {
  exportProjectFile,
  exportThemeFiles,
  formatExportColor,
} from "../src/export.ts"

const sampleBase: Theme = {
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
    card: "#ffffff",
    "card-foreground": "#111111",
    popover: "#ffffff",
    "popover-foreground": "#111111",
    border: "#d4d4d8",
    input: "#d4d4d8",
    ring: "#2563eb",
    sidebar: "#fafafa",
    "sidebar-foreground": "#111111",
    "sidebar-primary": "#2563eb",
    "sidebar-primary-foreground": "#ffffff",
    "sidebar-accent": "#eef2ff",
    "sidebar-accent-foreground": "#1e3a8a",
    "sidebar-border": "#d4d4d8",
    "sidebar-ring": "#2563eb",
    "tm-field-fill": "#ffffff",
    "tm-field-disabled-fill": "var(--tm-field-fill)",
    "tm-action-primary-hover": "#1d4ed8",
    "tm-action-secondary-hover": "#e5e7eb",
    "tm-tooltip-foreground": "#ffffff",
    "tm-surface-border": "#e4e4e7",
    "tm-outline-edge": "var(--border)",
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
    sidebar: "#111113",
    "sidebar-foreground": "#fafafa",
    "sidebar-primary": "#60a5fa",
    "sidebar-primary-foreground": "#09090b",
    "sidebar-accent": "#27272a",
    "sidebar-accent-foreground": "#fafafa",
    "sidebar-border": "#27272a",
    "sidebar-ring": "#60a5fa",
    "tm-field-fill": "#111113",
    "tm-action-primary-hover": "#93c5fd",
    "tm-action-secondary-hover": "#27272a",
    "tm-tooltip-foreground": "#fafafa",
    "tm-surface-border": "#27272a",
    "tm-outline-edge": "var(--input)",
  },
}

describe("@themattic/theme colorTheme", () => {
  it("resolveTheme strips solid zone defaults and preserves transparent/color-mix/initial and non-zone tokens", () => {
    const solidPlans = seedPlans(sampleBase)
    const solidResolved = resolveTheme(
      {
        light: { ...sampleBase.light, "tm-card-space": "16px" },
        dark: { ...sampleBase.dark },
      },
      { light: {}, dark: {} },
      solidPlans
    )
    assert.equal(solidResolved.light["tm-field-fill"], undefined)
    assert.equal(solidResolved.light["tm-field-disabled-fill"], undefined)
    assert.equal(solidResolved.dark["tm-field-fill"], undefined)
    assert.equal(solidResolved.light["tm-card-space"], "16px")

    const transparentBase: Theme = {
      light: {
        ...sampleBase.light,
        "tm-field-fill": "transparent",
        "tm-field-disabled-fill": "var(--tm-field-fill)",
      },
      dark: {
        ...sampleBase.dark,
        "tm-field-fill": "color-mix(in oklch, var(--card), transparent 20%)",
      },
    }
    const transparentResolved = resolveTheme(
      transparentBase,
      { light: {}, dark: {} },
      seedPlans(transparentBase)
    )
    assert.equal(transparentResolved.light["tm-field-fill"], "transparent")
    assert.equal(
      transparentResolved.light["tm-field-disabled-fill"],
      "var(--tm-field-fill)"
    )
    assert.equal(
      transparentResolved.dark["tm-field-fill"],
      "color-mix(in oklch, var(--card), transparent 20%)"
    )

    const initialBase: Theme = {
      light: { ...sampleBase.light, "tm-field-fill": "initial" },
      dark: { ...sampleBase.dark },
    }
    const initialResolved = resolveTheme(
      initialBase,
      { light: {}, dark: {} },
      seedPlans(initialBase)
    )
    assert.equal(initialResolved.light["tm-field-fill"], "initial")
  })

  it("resolveTheme isolates light-only edits of mode-specific tokens from leaking into dark mode", () => {
    const baseWithoutDarkFieldFill: Theme = {
      light: {
        ...sampleBase.light,
        "tm-card-fill": "#fafafa",
        "tm-card-space": "16px",
      },
      dark: Object.fromEntries(
        Object.entries(sampleBase.dark).filter(
          ([k]) =>
            k !== "tm-field-fill" &&
            k !== "tm-action-primary-hover" &&
            k !== "tm-card-fill"
        )
      ),
    }

    // Tokens mode (plans = null): missing dark mode-specific keys preserve base.light or fall back to "initial"
    const tokensResolved = resolveTheme(
      baseWithoutDarkFieldFill,
      {
        light: {
          "tm-card-fill": "#123456",
          "tm-field-focus-edge": "#ff0000",
          "tm-card-space": "20px",
        },
        dark: {},
      },
      null
    )
    assert.equal(tokensResolved.light["tm-card-fill"], "#123456")
    assert.equal(tokensResolved.dark["tm-card-fill"], "#fafafa")
    assert.equal(tokensResolved.light["tm-field-focus-edge"], "#ff0000")
    assert.equal(tokensResolved.dark["tm-field-focus-edge"], "initial")
    // Shared non-mode token carries into dark by staying absent from dark overrides
    assert.equal(tokensResolved.light["tm-card-space"], "20px")
    assert.equal(Object.hasOwn(tokensResolved.dark, "tm-card-space"), false)

    // Generated mode (plans != null): light edit to a stripped solid zone default isolates dark to "initial"
    const generatedPlans = seedPlans(baseWithoutDarkFieldFill)
    const generatedSolid = resolveTheme(
      baseWithoutDarkFieldFill,
      {
        light: { "tm-field-fill": "#ff00ff" },
        dark: {},
      },
      generatedPlans
    )
    assert.equal(generatedSolid.light["tm-field-fill"], "#ff00ff")
    assert.equal(generatedSolid.dark["tm-field-fill"], "initial")

    // Generated mode (plans != null): light edit to a preserved transparent zone default isolates dark to "transparent"
    const transparentLightBase: Theme = {
      light: {
        ...baseWithoutDarkFieldFill.light,
        "tm-field-fill": "transparent",
      },
      dark: baseWithoutDarkFieldFill.dark,
    }
    const generatedTransparent = resolveTheme(
      transparentLightBase,
      {
        light: { "tm-field-fill": "#ff00ff" },
        dark: {},
      },
      seedPlans(transparentLightBase)
    )
    assert.equal(generatedTransparent.light["tm-field-fill"], "#ff00ff")
    assert.equal(generatedTransparent.dark["tm-field-fill"], "transparent")
  })

  it("resolveTheme compiles generated plans, fans out direct role and surface edits across all 7 surfaces, and isolates mode leaks", () => {
    const plans = seedPlans(sampleBase)
    const updatedLight = updatePlanRule(plans.light, "card", "border", {
      kind: "fixed",
      value: [60, 40, 260, 1],
    })
    assert.equal(updatedLight.ok, true)
    const customPlans = {
      light: updatedLight.plan,
      dark: plans.dark,
    }
    const resolved = resolveTheme(
      sampleBase,
      {
        light: {
          primary: "#10b981",
          card: "#f5f5f5",
          "tm-dialog-fill": "#eeeeee",
          "accent-foreground": "#003399",
        },
        dark: {},
      },
      customPlans
    )
    assert.equal(resolved.light["tm-card-border"], "var(--tm-zone-card-border)")
    assert.equal(resolved.dark["tm-card-border"], "initial")
    for (const z of zones) {
      assert.equal(resolved.light[`tm-zone-${z}-primary`], "#10b981")
    }
    assert.equal(resolved.light["tm-zone-card-surface"], "#f5f5f5")
    assert.equal(resolved.light["tm-zone-dialog-surface"], "#eeeeee")
    assert.equal(resolved.light["tm-zone-accent-foreground"], "#003399")
    assert.equal(resolved.dark["tm-zone-accent-foreground"], "initial")
  })

  it("flatten strips --tm-* tokens and maps selected surface into standard shadcn variables", () => {
    const plans = seedPlans(sampleBase)
    const resolved = resolveTheme(sampleBase, { light: {}, dark: {} }, plans)
    const { content } = exportThemeFiles({
      theme: resolved,
      plans,
      format: "oklch",
      surface: "card",
    }).shadcnCss
    const [lightBlock = "", darkBlock = ""] = content.split(".dark {")
    const flat = {
      light: Object.fromEntries(
        [...lightBlock.matchAll(/^ {2}--([\w-]+): (.*?);$/gm)].map(
          ([, k, v]) => [k, v]
        )
      ),
      dark: Object.fromEntries(
        [...darkBlock.matchAll(/^ {2}--([\w-]+): (.*?);$/gm)].map(
          ([, k, v]) => [k, v]
        )
      ),
    }
    for (const m of ["light", "dark"] as const) {
      for (const [k, v] of Object.entries(flat[m])) {
        assert.ok(!k.startsWith("tm-"), `Unexpected tm token ${k}`)
        assert.ok(!v.includes("var(--tm-"), `Unexpected tm var ref ${k}: ${v}`)
      }
      assert.equal(
        flat[m].background,
        formatExportColor(resolved[m]["tm-zone-card-surface"], "oklch").value
      )
      assert.equal(
        flat[m].foreground,
        formatExportColor(resolved[m]["tm-zone-card-text"], "oklch").value
      )
    }
  })

  it("backdropRules emits [data-tm-backdrop] selectors for parseable color keys and skips bare hex", () => {
    const plans = seedPlans(sampleBase)
    const cssText = backdropRules(plans.dark, "dark", {
      ...sampleBase.dark,
      "chart-1": "500",
    })
    assert.ok(cssText.includes('[data-tm-backdrop="primary"]'))
    assert.ok(cssText.includes('[data-tm-backdrop="sidebar-border"]'))
    assert.ok(cssText.includes('[data-tm-backdrop="sidebar-ring"]'))
    assert.ok(cssText.includes("--tm-zone-custom-surface:"))
    assert.equal(cssText.includes('[data-tm-backdrop="chart-1"]'), false)
  })

  it("seedPlans with a palette profile emits SurfacePlan and reference keys in canonical schema order", () => {
    const paletteTheme: Theme = {
      light: { ...sampleBase.light, "tm-field-hover-border": "#a1a1aa" },
      dark: { ...sampleBase.dark, "tm-field-hover-border": "#3f3f46" },
    }
    const plans = seedPlans(paletteTheme, "palette")
    const serialized = exportProjectFile({
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
      surfacePlans: {
        default: { enabled: true, light: plans.light, dark: plans.dark },
      },
    })
    const reparsed = parseProjectFile(serialized, {
      knownThemes: new Set(["Linear"]),
      knownPalettes: new Set(),
    })
    assert.equal(reparsed.ok, true)
    for (const mode of ["light", "dark"] as const) {
      const plan = plans[mode]
      const parsed: SurfacePlan | undefined =
        reparsed.draft.surfacePlans?.default?.[mode]
      assert.ok(parsed, `expected parsed ${mode} SurfacePlan`)
      assert.equal(
        JSON.stringify(plan),
        JSON.stringify(parsed),
        `${mode} palette SurfacePlan JSON must match canonical schema key order`
      )
      assert.deepEqual(Object.keys(plan), Object.keys(parsed))
      assert.ok(plan.reference && parsed.reference)
      assert.deepEqual(Object.keys(plan.reference), [
        "page",
        "opposite",
        "surfaces",
      ])
      assert.deepEqual(Object.keys(plan.reference.page), [...roles])
      assert.deepEqual(Object.keys(plan.reference.opposite), [...roles])
    }
  })

  it("resolveTheme clears neutralHoverTargets, tokenOverrideTargets, and tm-switch-on-fill appropriately across Tokens and Generated modes", () => {
    const richBase: Theme = {
      light: {
        ...sampleBase.light,
        "tm-button-outline-hover": "#f1f5f9",
        "tm-button-ghost-hover": "#f1f5f9",
        "tm-sidebar-hover": "#e2e8f0",
        "tm-tab-hover": "#f8fafc",
        "tm-select-hover": "#f1f5f9",
        "tm-toggle-hover": "#e2e8f0",
        "tm-switch-on-fill": "#2563eb",
        "tm-action-destructive-hover": "#b91c1c",
        "tm-field-border": "#d4d4d8",
        "tm-select-border": "var(--input)",
        "tm-checkbox-border": "#a1a1aa",
        "tm-switch-off-fill": "#e4e4e7",
        "tm-surface-border":
          "color-mix(in srgb, var(--border) 60%, transparent)",
        "tm-card-border": "#d4d4d8",
        "tm-menu-border": "transparent",
        "tm-dialog-border": "#d4d4d8",
        "tm-menu-fill": "#ffffff",
        "tm-dialog-fill": "#fafafa",
        "tm-outline-edge": "#cbd5e1",
      },
      dark: {
        ...sampleBase.dark,
        "tm-button-outline-hover": "#1e293b",
        "tm-switch-on-fill": "var(--primary)",
        "tm-outline-edge": "#334155",
        "tm-field-border": "#3f3f46",
      },
    }

    // 1. neutralHoverTargets cleared when tm-action-neutral-hover is edited (unless explicitly overridden)
    const neutralResolved = resolveTheme(
      richBase,
      {
        light: {
          "tm-action-neutral-hover": "#dbeafe",
          "tm-tab-hover": "#eff6ff",
        },
        dark: {
          "tm-action-neutral-hover": "initial",
        },
      },
      null
    )
    assert.equal(neutralResolved.light["tm-button-outline-hover"], undefined)
    assert.equal(neutralResolved.light["tm-button-ghost-hover"], undefined)
    assert.equal(neutralResolved.light["tm-sidebar-hover"], undefined)
    assert.equal(neutralResolved.light["tm-select-hover"], undefined)
    assert.equal(neutralResolved.light["tm-toggle-hover"], undefined)
    assert.equal(neutralResolved.light["tm-tab-hover"], "#eff6ff")
    // "initial" does NOT trigger clearing
    assert.equal(neutralResolved.dark["tm-button-outline-hover"], "#1e293b")

    // 2. tokenOverrideTargets in Tokens mode (plans = null)
    const tokensResolved = resolveTheme(
      richBase,
      {
        light: {
          primary: "#0f766e",
          secondary: "#e2e8f0",
          destructive: "#991b1b",
          input: "#94a3b8",
          border: "#cbd5e1",
          popover: "#f8fafc",
          "tm-dialog-border": "#64748b",
        },
        dark: {
          input: "#475569",
          border: "#334155",
        },
      },
      null
    )
    // Literal targets cleared
    assert.equal(tokensResolved.light["tm-action-primary-hover"], undefined)
    assert.equal(tokensResolved.light["tm-switch-on-fill"], undefined)
    assert.equal(tokensResolved.light["tm-action-secondary-hover"], undefined)
    assert.equal(tokensResolved.light["tm-action-destructive-hover"], undefined)
    assert.equal(tokensResolved.light["tm-field-border"], undefined)
    assert.equal(tokensResolved.light["tm-checkbox-border"], undefined)
    assert.equal(tokensResolved.light["tm-switch-off-fill"], undefined)
    assert.equal(tokensResolved.light["tm-card-border"], undefined)
    assert.equal(tokensResolved.light["tm-menu-fill"], undefined)
    assert.equal(tokensResolved.light["tm-dialog-fill"], undefined)
    // Mode-scoped tm-outline-edge: light cleared by border, dark cleared by input
    assert.equal(tokensResolved.light["tm-outline-edge"], undefined)
    assert.equal(tokensResolved.dark["tm-outline-edge"], undefined)
    // any: true clears non-literal tm-surface-border
    assert.equal(tokensResolved.light["tm-surface-border"], undefined)
    // Non-literal var()/transparent targets remain untouched
    assert.equal(tokensResolved.light["tm-select-border"], "var(--input)")
    assert.equal(tokensResolved.light["tm-menu-border"], "transparent")
    // Explicit edit wins over target clearing
    assert.equal(tokensResolved.light["tm-dialog-border"], "#64748b")

    // 3. tm-switch-on-fill in Generated mode (plans != null)
    const plans = seedPlans(richBase)
    const withAllPrimary = updatePlanRule(plans.light, "all", "primary", {
      kind: "fixed",
      value: [55, 50, 260, 1],
    })
    assert.equal(withAllPrimary.ok, true)
    const generatedCleared = resolveTheme(
      richBase,
      { light: {}, dark: { primary: "#38bdf8" } },
      { light: withAllPrimary.plan, dark: plans.dark }
    )
    // Literal light tm-switch-on-fill cleared by all/primary; non-literal dark var(--primary) preserved
    assert.equal(generatedCleared.light["tm-switch-on-fill"], undefined)
    assert.equal(generatedCleared.dark["tm-switch-on-fill"], "var(--primary)")
  })
})
