import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import {
  colorKeys,
  formatExportColor,
  parseProjectFile,
  samePlan,
  serializeProjectFile,
  themeCatalogSchema,
  type DraftRecipe,
  type Mode,
  type SurfacePlan,
  type Theme,
} from "@themattic/theme"
import { palettes } from "@themattic/theme/palettes"
import { formatConsumerThemeCss } from "../../src/exportColorFormat.ts"
import themeCatalogRaw from "../../src/generated/themes.json" with { type: "json" }
import { buildImportedBaseTheme, parseCssImport } from "../../src/importCss.ts"
import {
  catalogProfiles,
  diffRecipe,
  mergeImportedEdits,
  partitionPresetNames,
  resolveStudioTheme,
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

  it("resolveStudioTheme links literal preset radii when --radius is edited, except custom themes, var() chains, and tm-frame-radius", () => {
    const linked = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits: { light: { radius: "0.75rem" }, dark: {} },
      paletteColors: undefined,
      profile: undefined,
      recipe: undefined,
      mode: "light",
    }).base
    assert.equal(linked.light["tm-card-radius"], "var(--radius)")
    assert.equal(linked.light["tm-slider-radius"], "var(--radius)")
    assert.equal(linked.light["tm-button-radius"], "var(--tm-control-radius)")
    assert.equal(linked.light["tm-frame-radius"], "16px")
    // Source theme must not be mutated
    assert.equal(samplePreset.light["tm-card-radius"], "12px")
    assert.equal(samplePreset.light["tm-slider-radius"], undefined)

    const customTheme = resolveStudioTheme({
      source: samplePreset,
      imported: true,
      edits: { light: { radius: "0.75rem" }, dark: {} },
      paletteColors: undefined,
      profile: undefined,
      recipe: undefined,
      mode: "light",
    }).base
    assert.equal(customTheme.light["tm-card-radius"], "12px")
    assert.equal(customTheme.light["tm-slider-radius"], undefined)
  })

  it("resolveStudioTheme strips zone, literal color, and layer tokens before overlaying palette colors", () => {
    const layered = resolveStudioTheme({
      source: samplePreset,
      imported: false,
      edits: { light: {}, dark: {} },
      paletteColors: samplePalette,
      profile: undefined,
      recipe: undefined,
      mode: "light",
    }).base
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

  it("resolveStudioTheme strips named, CSS Color 4, and expanded color literals on imported Themes while preserving dynamic expressions and width-edge tokens", () => {
    const importedTheme: Theme = {
      light: {
        ...samplePreset.light,
        "tm-card-fill": "rebeccapurple",
        "tm-dialog-fill": "lab(50 20 -30)",
        "tm-menu-fill": "oklab(0.6 0.1 -0.1)",
        "tm-tooltip-fill": "hwb(120 10% 20%)",
        "tm-action-primary-hover": "color(display-p3 0.2 0.4 0.9)",
        "tm-button-expanded": "crimson",
        "tm-field-fill": "transparent",
        "tm-select-fill": "currentcolor",
        "tm-toggle-fill": "color-mix(in oklch, var(--card) 80%, transparent)",
        "tm-menu-border": "initial",
        "tm-dialog-border": "inherit",
        "tm-control-edge": "2px",
        "tm-switch-edge": "1px",
      },
      dark: {
        ...samplePreset.dark,
        "tm-card-fill": "steelblue",
        "tm-button-expanded": "#1e40af",
        "tm-control-edge": "2px",
      },
    }

    const layered = resolveStudioTheme({
      source: importedTheme,
      imported: true,
      edits: { light: {}, dark: {} },
      paletteColors: samplePalette,
      profile: undefined,
      recipe: undefined,
      mode: "light",
    }).base

    // Named, CSS Color 4, and -expanded color literals are stripped
    assert.equal(layered.light["tm-card-fill"], undefined)
    assert.equal(layered.light["tm-dialog-fill"], undefined)
    assert.equal(layered.light["tm-menu-fill"], undefined)
    assert.equal(layered.light["tm-tooltip-fill"], undefined)
    assert.equal(layered.light["tm-action-primary-hover"], undefined)
    assert.equal(layered.light["tm-button-expanded"], undefined)
    assert.equal(layered.dark["tm-card-fill"], undefined)
    assert.equal(layered.dark["tm-button-expanded"], undefined)

    // Non-literal colors and width-edge tokens stay untouched
    assert.equal(layered.light["tm-field-fill"], "transparent")
    assert.equal(layered.light["tm-select-fill"], "currentcolor")
    assert.equal(
      layered.light["tm-toggle-fill"],
      "color-mix(in oklch, var(--card) 80%, transparent)"
    )
    assert.equal(layered.light["tm-menu-border"], "initial")
    assert.equal(layered.light["tm-dialog-border"], "inherit")
    assert.equal(layered.light["tm-control-edge"], "2px")
    assert.equal(layered.light["tm-switch-edge"], "1px")
    assert.equal(layered.dark["tm-control-edge"], "2px")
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

    const reparsePlan = (plan: SurfacePlan, mode: Mode): SurfacePlan => {
      const serialized = serializeProjectFile({
        source: { kind: "preset", name: "Linear" },
        palette: "",
        mode,
        edits: { light: {}, dark: {} },
        recipes: { default: { enabled: true, [mode]: plan } },
      })
      const parsed = parseProjectFile(serialized, {
        knownThemes: new Set(["Linear"]),
        knownPalettes: new Set(),
      })
      assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error)
      const recovered = parsed.draft.recipes?.default?.[mode]
      assert.ok(recovered)
      return recovered
    }

    // Persisted project parsing emits keys in schema order ({ reference, base, ... }
    // and { page, opposite, surfaces }), while samePlan ignores key order.
    const reparsed = reparsePlan(seeds.dark, "dark")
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

    // Verify every palette-calibrated profile prunes its own reparsed seeds cleanly.
    for (const [name, profile] of Object.entries(catalogProfiles)) {
      const preset = themeCatalog[name]
      assert.ok(preset, `${name} preset must exist in generated themes`)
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
        const parsedMode = reparsePlan(presetSeeds[m], m)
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

  it("matches packaged @themattic/core/themes/*.css OKLCH exports and survives CSS reimport across all 23 Presets", () => {
    const names = Object.keys(themeCatalog)
    assert.equal(names.length, 23)

    const parseDeclarations = (cssText: string, label: string) => {
      const parsed = parseCssImport(cssText)
      assert.equal(parsed.ok, true, `${label}: failed to parse CSS`)
      if (!parsed.ok) throw new Error(label)
      assert.equal(
        parsed.skippedCount,
        0,
        `${label}: unexpected skipped declarations: ${JSON.stringify(parsed.skippedGroups)}`
      )
      return parsed.theme
    }

    for (const name of names) {
      const resolved = resolveStudioTheme({
        source: themeCatalog[name],
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: undefined,
        profile: catalogProfiles[name],
        recipe: undefined,
        mode: "light",
      })
      const exportedSheet = formatConsumerThemeCss(
        resolved.theme,
        "oklch"
      ).sheet
      const exportedTokens = parseDeclarations(
        exportedSheet,
        `${name} exported`
      )

      const slug = name === "Écrin" ? "ecrin" : name.toLowerCase()
      const packagedCss = readFileSync(
        new URL(`../../packages/core/themes/${slug}.css`, import.meta.url),
        "utf8"
      )
      const packagedRaw = parseDeclarations(packagedCss, `${name} packaged`)
      const expected: Theme = {
        light: Object.fromEntries(
          Object.entries(packagedRaw.light).map(([k, v]) => [
            k,
            formatExportColor(v, "oklch").value,
          ])
        ),
        dark: Object.fromEntries(
          Object.entries(packagedRaw.dark).map(([k, v]) => [
            k,
            formatExportColor(v, "oklch").value,
          ])
        ),
      }
      assert.deepEqual(
        exportedTokens,
        expected,
        `${name} exported CSS differs from packaged ${slug}.css`
      )

      // Reimporting the exported sheet must round-trip cleanly with identical output
      const reimportedBase = buildImportedBaseTheme(exportedTokens)
      const reimportedResolved = resolveStudioTheme({
        source: reimportedBase,
        imported: true,
        edits: { light: {}, dark: {} },
        paletteColors: undefined,
        profile: undefined,
        recipe: undefined,
        mode: "light",
      })
      const reexported = parseDeclarations(
        formatConsumerThemeCss(reimportedResolved.theme, "oklch").sheet,
        `${name} reimported`
      )
      assert.deepEqual(
        reexported,
        expected,
        `${name} tokens drifted after CSS reimport`
      )
    }
  })

  it("applies every color token across all 45 Palettes in both modes without altering non-color tokens", () => {
    const paletteEntries = Object.entries(palettes)
    assert.equal(paletteEntries.length, 45)

    assert.equal(colorKeys.length, 32)
    const paletteColorKeys = new Set<string>(colorKeys)
    const geometryOrTypeRe =
      /^(?:radius|spacing|font-|text-)|(?:height|width|padding|radius|size|leading|weight|steps|scale|gap|space)(?:-|$)/
    const linear = themeCatalog.Linear
    const baseline = {
      light: resolveStudioTheme({
        source: linear,
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: undefined,
        profile: undefined,
        recipe: undefined,
        mode: "light",
      }).actual,
      dark: resolveStudioTheme({
        source: linear,
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: undefined,
        profile: undefined,
        recipe: undefined,
        mode: "dark",
      }).actual,
    }
    const geometryKeys = {
      light: Object.keys(baseline.light).filter((k) =>
        geometryOrTypeRe.test(k)
      ),
      dark: Object.keys(baseline.dark).filter((k) => geometryOrTypeRe.test(k)),
    }
    assert.ok(geometryKeys.light.length > 20)
    assert.ok(geometryKeys.dark.length > 20)

    const defaultOverlay = {
      light: resolveStudioTheme({
        source: linear,
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: palettes.Default,
        profile: undefined,
        recipe: undefined,
        mode: "light",
      }).actual,
      dark: resolveStudioTheme({
        source: linear,
        imported: false,
        edits: { light: {}, dark: {} },
        paletteColors: palettes.Default,
        profile: undefined,
        recipe: undefined,
        mode: "dark",
      }).actual,
    }

    for (const [name, paletteColors] of paletteEntries) {
      for (const mode of ["light", "dark"] as const) {
        const paletteModeKeys = Object.keys(paletteColors[mode])
        assert.ok(
          paletteModeKeys.every((key) => paletteColorKeys.has(key)),
          `${name} ${mode} contains non-color palette keys`
        )
        const resolved = resolveStudioTheme({
          source: linear,
          imported: false,
          edits: { light: {}, dark: {} },
          paletteColors,
          profile: undefined,
          recipe: undefined,
          mode,
        })
        for (const [key, value] of Object.entries(paletteColors[mode])) {
          assert.equal(resolved.actual[key], value, `${name} ${mode} --${key}`)
        }
        for (const key of geometryKeys[mode]) {
          assert.equal(
            resolved.actual[key],
            baseline[mode][key],
            `${name} ${mode} unexpectedly altered geometry/type token --${key}`
          )
        }
        const allKeys = new Set([
          ...Object.keys(defaultOverlay[mode]),
          ...Object.keys(resolved.actual),
        ])
        for (const key of allKeys) {
          if (paletteColorKeys.has(key)) continue
          assert.equal(
            resolved.actual[key],
            defaultOverlay[mode][key],
            `${name} ${mode} drifted on non-color token --${key}`
          )
        }
      }
    }
  })
})
