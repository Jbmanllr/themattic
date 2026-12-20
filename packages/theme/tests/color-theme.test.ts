import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  backdropRules,
  flatten,
  parseProjectFile,
  resolveTheme,
  roles,
  seedPlans,
  serializeProjectFile,
  shouldStripZoneDefault,
  updatePlanRule,
  zones,
  type SurfacePlan,
  type Theme,
} from "../src/index.ts"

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
  it("shouldStripZoneDefault strips solid zone defaults and preserves transparent/color-mix/initial", () => {
    assert.equal(
      shouldStripZoneDefault("tm-field-fill", { "tm-field-fill": "#ffffff" }),
      true
    )
    assert.equal(
      shouldStripZoneDefault("tm-field-fill", {
        "tm-field-fill": "transparent",
      }),
      false
    )
    assert.equal(
      shouldStripZoneDefault("tm-field-fill", {
        "tm-field-fill": "color-mix(in oklch, var(--card), transparent 20%)",
      }),
      false
    )
    assert.equal(
      shouldStripZoneDefault("tm-field-disabled-fill", {
        "tm-field-fill": "transparent",
        "tm-field-disabled-fill": "var(--tm-field-fill)",
      }),
      false
    )
    assert.equal(
      shouldStripZoneDefault("tm-field-fill", {
        "tm-field-fill": "initial",
      }),
      false
    )
    assert.equal(
      shouldStripZoneDefault("background", { background: "#ffffff" }),
      false
    )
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
    const flat = flatten(resolved, plans, "card")
    for (const m of ["light", "dark"] as const) {
      for (const [k, v] of Object.entries(flat[m])) {
        assert.ok(!k.startsWith("tm-"), `Unexpected tm token ${k}`)
        assert.ok(!v.includes("var(--tm-"), `Unexpected tm var ref ${k}: ${v}`)
      }
      assert.equal(flat[m].background, resolved[m]["tm-zone-card-surface"])
      assert.equal(flat[m].foreground, resolved[m]["tm-zone-card-text"])
    }
  })

  it("backdropRules emits [data-tm-backdrop] selectors for parseable color keys and skips bare hex", () => {
    const plans = seedPlans(sampleBase)
    const cssText = backdropRules(plans.dark, "dark", {
      ...sampleBase.dark,
      "chart-1": "500",
    })
    assert.ok(cssText.includes('[data-tm-backdrop="primary"]'))
    assert.ok(cssText.includes("--tm-zone-custom-surface:"))
    assert.equal(cssText.includes('[data-tm-backdrop="chart-1"]'), false)
  })

  it("seedPlans with a palette profile emits SurfacePlan and reference keys in canonical schema order", () => {
    const paletteTheme: Theme = {
      light: { ...sampleBase.light, "tm-field-hover-border": "#a1a1aa" },
      dark: { ...sampleBase.dark, "tm-field-hover-border": "#3f3f46" },
    }
    const plans = seedPlans(paletteTheme, "palette")
    const serialized = serializeProjectFile({
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
      recipes: {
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
        reparsed.draft.recipes?.default?.[mode]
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
})
