import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  planSchema,
  themeCatalogSchema,
  type DraftRecipe,
  type Theme,
} from "@themattic/theme"
import themeCatalogRaw from "../../src/generated/themes.json" with { type: "json" }
import {
  applyRadiusAndPalette,
  catalogProfiles,
  diffRecipe,
  mergeImportedEdits,
  partitionPresetNames,
  resolveStudioTheme,
  samePlan,
  tokenTargetMode,
} from "../../src/shell/themeResolution.ts"

const themeCatalog = themeCatalogSchema.parse(themeCatalogRaw)

const samplePreset: Theme = {
  light: {
    background: "oklch(0.99 0 0)",
    foreground: "oklch(0.18 0 0)",
    card: "oklch(0.97 0 0)",
    "card-foreground": "oklch(0.18 0 0)",
    popover: "oklch(0.99 0 0)",
    "popover-foreground": "oklch(0.18 0 0)",
    primary: "oklch(0.55 0.22 260)",
    "primary-foreground": "oklch(0.99 0 0)",
    secondary: "oklch(0.94 0 0)",
    "secondary-foreground": "oklch(0.18 0 0)",
    muted: "oklch(0.94 0 0)",
    "muted-foreground": "oklch(0.45 0 0)",
    accent: "oklch(0.94 0 0)",
    "accent-foreground": "oklch(0.18 0 0)",
    destructive: "oklch(0.58 0.22 27)",
    "destructive-foreground": "oklch(0.99 0 0)",
    border: "oklch(0.88 0 0)",
    input: "oklch(0.88 0 0)",
    ring: "oklch(0.55 0.22 260)",
    radius: "0.5rem",
    "tm-card-radius": "12px",
    "tm-button-radius": "var(--tm-control-radius)",
    "tm-frame-radius": "16px",
    "tm-zone-page-control": "#e5e5e5",
    "tm-card-fill": "#fafafa",
    "tm-button-border": "var(--border)",
    "tm-layer-content": "1",
    "tm-layer-base-shadow": "0 1px 2px #000",
    "tm-layer-base-border": "#ddd",
    "tm-card-space": "16px",
  },
  dark: {
    background: "oklch(0.14 0 0)",
    foreground: "oklch(0.96 0 0)",
    card: "oklch(0.19 0 0)",
    "card-foreground": "oklch(0.96 0 0)",
    popover: "oklch(0.19 0 0)",
    "popover-foreground": "oklch(0.96 0 0)",
    primary: "oklch(0.68 0.2 260)",
    "primary-foreground": "oklch(0.12 0 0)",
    secondary: "oklch(0.24 0 0)",
    "secondary-foreground": "oklch(0.96 0 0)",
    muted: "oklch(0.24 0 0)",
    "muted-foreground": "oklch(0.7 0 0)",
    accent: "oklch(0.24 0 0)",
    "accent-foreground": "oklch(0.96 0 0)",
    destructive: "oklch(0.64 0.2 25)",
    "destructive-foreground": "oklch(0.99 0 0)",
    border: "oklch(0.28 0 0)",
    input: "oklch(0.28 0 0)",
    ring: "oklch(0.68 0.2 260)",
    "tm-zone-page-control": "rgb(40 40 40)",
    "tm-card-fill": "hsl(0 0% 14%)",
    "tm-button-border": "var(--border)",
    "tm-layer-content": "1",
  },
}

const samplePalette: Theme = {
  light: {
    background: "#fff5f7",
    primary: "#e11d48",
  },
  dark: {
    background: "#1c0f13",
    primary: "#fb7185",
  },
}

describe("themeResolution", () => {
  it("partitionPresetNames preserves collection order and pins Linear first in originals", () => {
    const result = partitionPresetNames([
      "Nova",
      "Glass",
      "Linear",
      "Clay",
      "Atlas",
    ])
    assert.deepEqual(result.featured, ["Clay", "Glass"])
    assert.deepEqual(result.originals, ["Linear", "Atlas", "Nova"])
    assert.equal(result.themeNameSet.has("Linear"), true)
    assert.equal(result.themeNameSet.has("Unknown"), false)
  })

  it("applyRadiusAndPalette links literal preset radii when --radius is edited, except custom themes, var() chains, and tm-frame-radius", () => {
    const linked = applyRadiusAndPalette({
      source: samplePreset,
      imported: false,
      radiusEdit: "0.75rem",
      paletteColors: undefined,
    })
    assert.equal(linked.light["tm-card-radius"], "var(--radius)")
    assert.equal(linked.light["tm-slider-radius"], "var(--radius)")
    assert.equal(linked.light["tm-button-radius"], "var(--tm-control-radius)")
    assert.equal(linked.light["tm-frame-radius"], "16px")
    // Source theme must not be mutated
    assert.equal(samplePreset.light["tm-card-radius"], "12px")
    assert.equal(samplePreset.light["tm-slider-radius"], undefined)

    const customTheme = applyRadiusAndPalette({
      source: samplePreset,
      imported: true,
      radiusEdit: "0.75rem",
      paletteColors: undefined,
    })
    assert.equal(customTheme.light["tm-card-radius"], "12px")
    assert.equal(customTheme.light["tm-slider-radius"], undefined)
  })

  it("applyRadiusAndPalette strips zone, literal color, and layer tokens before overlaying palette colors", () => {
    const layered = applyRadiusAndPalette({
      source: samplePreset,
      imported: false,
      radiusEdit: undefined,
      paletteColors: samplePalette,
    })
    // Stripped in both modes
    assert.equal(layered.light["tm-zone-page-control"], undefined)
    assert.equal(layered.dark["tm-zone-page-control"], undefined)
    assert.equal(layered.light["tm-card-fill"], undefined)
    assert.equal(layered.dark["tm-card-fill"], undefined)
    assert.equal(layered.light["tm-layer-content"], undefined)
    assert.equal(layered.light["tm-layer-base-shadow"], undefined)
    assert.equal(layered.light["tm-layer-base-border"], undefined)
    assert.equal(layered.dark["tm-layer-content"], undefined)
    // Preserves var()-based color tokens and non-color geometry tokens
    assert.equal(layered.light["tm-button-border"], "var(--border)")
    assert.equal(layered.dark["tm-button-border"], "var(--border)")
    assert.equal(layered.light["tm-card-space"], "16px")
    // Applies palette colors
    assert.equal(layered.light.background, "#fff5f7")
    assert.equal(layered.light.primary, "#e11d48")
    assert.equal(layered.dark.background, "#1c0f13")
    assert.equal(layered.dark.primary, "#fb7185")
  })

  it("resolveStudioTheme isolates mode-specific light edits in dark mode and omits initial values from actual", () => {
    const edits: Theme = {
      light: {
        "tm-card-fill": "#123456",
        "tm-action-primary-hover": "#ff0000",
        "tm-card-space": "20px",
      },
      dark: {},
    }
    const resolvedDark = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits,
      paletteColors: undefined,
      profile: undefined,
      recipe: undefined,
      mode: "dark",
    })
    assert.equal(resolvedDark.contextual, false)
    assert.equal(resolvedDark.enabled, false)
    assert.equal(resolvedDark.otherMode, "light")
    // Light-only color edit without dark equivalent gets "initial" in dark sheet and is omitted from dark actual
    assert.equal(resolvedDark.theme.dark["tm-action-primary-hover"], "initial")
    assert.equal(resolvedDark.actual["tm-action-primary-hover"], undefined)
    // Existing dark token keeps its own dark value instead of inheriting light edit
    assert.equal(resolvedDark.actual["tm-card-fill"], "hsl(0 0% 14%)")
    // Non-mode geometry edit carries into dark actual from light
    assert.equal(resolvedDark.actual["tm-card-space"], "20px")
  })

  it("resolveStudioTheme activates contextual Surfaces from profile and honors recipe.enabled overrides", () => {
    const linearProfile = catalogProfiles.Linear
    assert.ok(linearProfile, "Linear profile must exist in catalogProfiles")

    const generated = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits: { light: {}, dark: {} },
      paletteColors: undefined,
      profile: linearProfile,
      recipe: undefined,
      mode: "light",
    })
    assert.equal(generated.contextual, true)
    assert.equal(generated.enabled, true)
    assert.ok(
      Object.keys(generated.actual).some((k) => k.startsWith("tm-zone-")),
      "Generated mode should emit contextual --tm-zone-* tokens"
    )

    const disabledByRecipe = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits: { light: {}, dark: {} },
      paletteColors: undefined,
      profile: linearProfile,
      recipe: { enabled: false },
      mode: "light",
    })
    assert.equal(disabledByRecipe.contextual, true)
    assert.equal(disabledByRecipe.enabled, false)
  })

  it("diffRecipe prunes plans identical to baseline seeds (ignoring curve) and drops empty recipe slots", () => {
    const linearProfile = catalogProfiles.Linear
    const { seeds } = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits: { light: {}, dark: {} },
      paletteColors: undefined,
      profile: linearProfile,
      recipe: undefined,
      mode: "dark",
    })

    // Updating dark with a modified contrast records only dark
    const modifiedDark = { ...seeds.dark, contrast: seeds.dark.contrast + 0.1 }
    const afterEdit = diffRecipe({
      prevRecipes: undefined,
      palette: "",
      changes: { dark: modifiedDark },
      contextual: true,
      seeds,
    })
    assert.ok(afterEdit?.default)
    assert.equal(afterEdit.default.enabled, true)
    assert.equal(afterEdit.default.light, undefined)
    assert.equal(afterEdit.default.dark?.contrast, modifiedDark.contrast)
    assert.equal("curve" in (afterEdit.default.dark ?? {}), false)

    // Reverting dark back to seed (even with a modified curve) prunes the whole recipes map to undefined
    assert.ok(seeds.dark.curve, "Linear seed should include a curve")
    const reverted = diffRecipe({
      prevRecipes: afterEdit,
      palette: "",
      changes: {
        dark: {
          ...seeds.dark,
          curve: {
            ...seeds.dark.curve,
            dark: { ...seeds.dark.curve.dark, control: [0.1, 0.2] },
          },
        },
      },
      contextual: true,
      seeds,
    })
    assert.equal(reverted, undefined)

    // Separate palette slot preserves unrelated default recipe
    const prev: Record<string, DraftRecipe> = {
      default: { enabled: false },
    }
    const withPalette = diffRecipe({
      prevRecipes: prev,
      palette: "Bubblegum",
      changes: { enabled: true },
      contextual: false,
      seeds,
    })
    assert.deepEqual(withPalette, {
      default: { enabled: false },
      Bubblegum: { enabled: true },
    })
  })

  it("samePlan and diffRecipe treat key-order-permuted palette plans (e.g. Clay via planSchema) as equal", () => {
    const clayProfile = catalogProfiles.Clay
    const clayTheme = themeCatalog.Clay
    assert.ok(clayProfile, "Clay profile must exist in catalogProfiles")
    assert.ok(clayTheme, "Clay preset must exist in generated themes")

    const { seeds } = resolveStudioTheme({
      source: clayTheme,
      imported: false,
      edits: { light: {}, dark: {} },
      paletteColors: undefined,
      profile: clayProfile,
      recipe: undefined,
      mode: "dark",
    })
    assert.ok(
      seeds.dark.reference,
      "Clay seed should carry a palette reference"
    )

    // planSchema.parse emits keys in schema order ({ reference, base, ... } and
    // { page, opposite, surfaces }), whereas withPalette emits { base, ..., reference }
    // and { page, surfaces, opposite }.
    const reparsed = planSchema.parse(seeds.dark)
    assert.equal(samePlan(seeds.dark, reparsed), true)
    assert.equal(
      diffRecipe({
        prevRecipes: { default: { enabled: true, dark: reparsed } },
        palette: "",
        changes: { dark: reparsed },
        contextual: true,
        seeds,
      }),
      undefined
    )

    // Verify every palette-calibrated profile prunes its own planSchema-reparsed seeds cleanly.
    for (const [name, profile] of Object.entries(catalogProfiles)) {
      const preset = themeCatalog[name]
      if (!preset) continue
      const { seeds: presetSeeds } = resolveStudioTheme({
        source: preset,
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: undefined,
        profile,
        recipe: undefined,
        mode: "dark",
      })
      for (const m of ["light", "dark"] as const) {
        const parsedMode = planSchema.parse(presetSeeds[m])
        assert.equal(
          samePlan(presetSeeds[m], parsedMode),
          true,
          `${name} ${m} plan should match its planSchema-reparsed equivalent`
        )
        assert.equal(
          diffRecipe({
            prevRecipes: { default: { enabled: true, [m]: parsedMode } },
            palette: "",
            changes: { [m]: parsedMode },
            contextual: true,
            seeds: presetSeeds,
          }),
          undefined,
          `${name} ${m} diffRecipe should prune unchanged reparsed plan`
        )
      }
    }

    // Permuting override keys and nested surface reference keys must still match,
    // while any value change must register as different.
    const permutedReference = {
      surfaces: { ...seeds.dark.reference.surfaces },
      opposite: { ...seeds.dark.reference.opposite },
      page: { ...seeds.dark.reference.page },
    }
    const permutedPlan = {
      overrides: {},
      tooltip: seeds.dark.tooltip,
      selected: seeds.dark.selected,
      sidebar: seeds.dark.sidebar,
      card: seeds.dark.card,
      menu: seeds.dark.menu,
      dialog: seeds.dark.dialog,
      contrast: seeds.dark.contrast,
      accent: seeds.dark.accent,
      base: seeds.dark.base,
      reference: permutedReference,
    }
    assert.equal(samePlan(seeds.dark, permutedPlan), true)
    assert.equal(
      samePlan(seeds.dark, {
        ...permutedPlan,
        contrast: seeds.dark.contrast + 1,
      }),
      false
    )
  })

  it("resolveStudioTheme isolates Light --tm-field-focus-edge edits from Dark mode on Linear", () => {
    const linear = themeCatalog.Linear
    const linearProfile = catalogProfiles.Linear
    assert.ok(linear && linearProfile)

    const resolvedDark = resolveStudioTheme({
      source: linear,
      imported: false,
      edits: {
        light: { "tm-field-focus-edge": "#ff0000" },
        dark: {},
      },
      paletteColors: undefined,
      profile: linearProfile,
      recipe: undefined,
      mode: "dark",
    })
    assert.notEqual(resolvedDark.actual["tm-field-focus-edge"], "#ff0000")
  })

  it("tokenTargetMode and mergeImportedEdits keep dark-merged shared tokens editable and resettable", () => {
    const linearDark = themeCatalog.Linear.dark

    // 1. Merging `.dark { --radius: 1rem; }` preserves dark override and targets dark mode for edits/resets
    const darkOnlyMerge = mergeImportedEdits({
      prevEdits: { light: {}, dark: {} },
      incoming: { light: {}, dark: { radius: "1rem" } },
      sourceDark: linearDark,
    })
    assert.deepEqual(darkOnlyMerge, { light: {}, dark: { radius: "1rem" } })
    assert.equal(
      tokenTargetMode("radius", "dark", linearDark, darkOnlyMerge.dark),
      "dark"
    )
    assert.equal(
      tokenTargetMode("radius", "light", linearDark, darkOnlyMerge.dark),
      "light"
    )
    // After dark reset deletes edits.dark.radius, targetMode returns to shared "light"
    assert.equal(tokenTargetMode("radius", "dark", linearDark, {}), "light")

    // 2. Merging `:root, .dark { --radius: 1rem; }` folds identical shared token into light without stranding dark
    const identicalMerge = mergeImportedEdits({
      prevEdits: { light: {}, dark: { radius: "2rem" } },
      incoming: { light: { radius: "1rem" }, dark: { radius: "1rem" } },
      sourceDark: linearDark,
    })
    assert.deepEqual(identicalMerge, { light: { radius: "1rem" }, dark: {} })

    // 3. Merging distinct `:root { --radius: 8px; } .dark { --radius: 20px; }` keeps per-mode values
    const distinctMerge = mergeImportedEdits({
      prevEdits: { light: {}, dark: {} },
      incoming: { light: { radius: "8px" }, dark: { radius: "20px" } },
      sourceDark: linearDark,
    })
    assert.deepEqual(distinctMerge, {
      light: { radius: "8px" },
      dark: { radius: "20px" },
    })
    assert.equal(
      tokenTargetMode("radius", "dark", linearDark, distinctMerge.dark),
      "dark"
    )
    assert.equal(
      tokenTargetMode("radius", "light", linearDark, distinctMerge.dark),
      "light"
    )
  })
})
