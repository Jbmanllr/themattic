import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  SPACING_GROUPS,
  activeEditedKeys,
  applyImportCss,
  applyResetDraft,
  applySetLink,
  applySetMode,
  applySetPalette,
  applySurfacePlanChange,
  applySwitchPreset,
  applyTokenEdits,
  countDraftEdits,
  createPresetDraft,
  diffSurfacePlans,
  dots,
  isTokenModeOwned,
  isTokenResettable,
  mergeImportedEdits,
  parseProjectFile,
  resolveDraft,
  resolvePreset,
  sameDraft,
  samePlan,
  seedPlans,
  tokenTargetMode,
  updatePlanRule,
  type CssBrowserCheck,
  type Draft,
  type DraftSurfacePlans,
  type SurfacePlan,
  type Theme,
} from "../src/index.ts"
import { normalizeTokenChanges } from "../src/draft.ts"
import { exportProjectFile } from "../src/export.ts"

const samplePreset: Theme = {
  light: {
    background: "#ffffff",
    foreground: "#111111",
    card: "#fafafa",
    "card-foreground": "#111111",
    popover: "#ffffff",
    "popover-foreground": "#111111",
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
    border: "#d4d4d8",
    input: "#d4d4d8",
    ring: "#2563eb",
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
    "tm-spacing-x": "4px",
  },
  dark: {
    background: "#09090b",
    foreground: "#fafafa",
    card: "#111113",
    "card-foreground": "#fafafa",
    popover: "#18181b",
    "popover-foreground": "#fafafa",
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
    border: "#27272a",
    input: "#27272a",
    ring: "#60a5fa",
    "tm-zone-page-control": "rgb(40 40 40)",
    "tm-card-fill": "hsl(0 0% 14%)",
    "tm-button-border": "var(--border)",
    "tm-layer-content": "1",
    "tm-switch-off-opacity": "30%",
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

const sampleCurve = {
  light: {
    control: [-3, 0] as [number, number],
    hover: [-4, 0] as [number, number],
    ink: [20, 0] as [number, number],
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

describe("@themattic/theme pure Draft domain", () => {
  it("sameDraft compares structurally across key order, links defaults, surfacePlans, and curve metadata", () => {
    const seeds = seedPlans(samplePreset, sampleCurve)
    const editedLightRes = updatePlanRule(seeds.light, "card", "control", {
      kind: "fixed",
      value: [90, 6, 240, 1],
    })
    assert.equal(editedLightRes.ok, true)
    const editedLight = editedLightRes.plan

    // Permuted key order inside SurfacePlan and stripped vs present derived curve
    const permutedLight: SurfacePlan = {
      overrides: { "card/control": { value: [90, 6, 240, 1], kind: "fixed" } },
      tooltip: editedLight.tooltip,
      selected: editedLight.selected,
      sidebar: editedLight.sidebar,
      card: editedLight.card,
      menu: editedLight.menu,
      dialog: editedLight.dialog,
      contrast: editedLight.contrast,
      accent: editedLight.accent,
      base: editedLight.base,
    }

    const baseDraft: Draft = {
      source: { kind: "preset", name: "Linear" },
      palette: "Bubblegum",
      mode: "dark",
      edits: {
        light: { primary: "#2563eb", radius: "0.75rem" },
        dark: { primary: "#60a5fa", background: "#09090b" },
      },
      surfacePlans: {
        default: { enabled: false },
        Bubblegum: { enabled: true, light: editedLight },
      },
      links: { padding: false },
    }

    const permutedDraft: Draft = {
      links: { gap: true, padding: false, spacing: true },
      surfacePlans: {
        Bubblegum: { light: permutedLight, enabled: true },
        default: { enabled: false },
      },
      edits: {
        dark: { background: "#09090b", primary: "#60a5fa" },
        light: { radius: "0.75rem", primary: "#2563eb" },
      },
      mode: "dark",
      palette: "Bubblegum",
      source: { name: "Linear", kind: "preset" },
    }

    assert.equal(sameDraft(baseDraft, permutedDraft), true)

    // Absent, empty, and all-true links are identical
    const noLinks = createPresetDraft("Linear", "dark")
    assert.equal(sameDraft(noLinks, { ...noLinks, links: {} }), true)
    assert.equal(
      sameDraft(noLinks, {
        ...noLinks,
        links: { spacing: true, padding: true, gap: true },
      }),
      true
    )
    assert.equal(
      sameDraft(noLinks, { ...noLinks, links: { spacing: false } }),
      false
    )

    // Absent and empty surfacePlans maps are identical
    assert.equal(sameDraft(noLinks, { ...noLinks, surfacePlans: {} }), true)
    assert.equal(
      sameDraft(baseDraft, {
        ...baseDraft,
        surfacePlans: {
          ...baseDraft.surfacePlans,
          default: { enabled: true },
        },
      }),
      false
    )

    // Imported source token maps compare independently of key order
    const importedA: Draft = {
      source: {
        kind: "imported",
        theme: {
          light: { background: "#fff", primary: "#111" },
          dark: { primary: "#eee", background: "#000" },
        },
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    }
    const importedThemeB: Theme = {
      light: { primary: "#111", background: "#fff" },
      dark: { background: "#000", primary: "#eee" },
    }
    const importedB: Draft = {
      source: {
        kind: "imported",
        theme: importedThemeB,
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    }
    assert.equal(sameDraft(importedA, importedB), true)
    assert.equal(
      sameDraft(importedA, {
        ...importedB,
        source: {
          kind: "imported",
          theme: { ...importedThemeB, light: { primary: "#222" } },
        },
      }),
      false
    )

    // Re-parsing a serialized project file preserves structural equality
    const reparsed = parseProjectFile(exportProjectFile(baseDraft), {
      knownThemes: new Set(["Linear"]),
      knownPalettes: new Set(["Bubblegum"]),
    })
    assert.equal(reparsed.ok, true)
    assert.equal(sameDraft(baseDraft, reparsed.draft), true)
  })

  it("canonicalizes spacing links on applySetLink, excludes links from countDraftEdits, and clears links on reset", () => {
    assert.deepEqual(SPACING_GROUPS, ["spacing", "padding", "gap"])
    let draft = createPresetDraft("Linear", "dark")
    assert.equal(draft.links, undefined)

    // Unlinking stores only false
    draft = applySetLink(draft, "padding", false)
    assert.deepEqual(draft.links, { padding: false })
    assert.equal(countDraftEdits(draft), 0)

    // Unlinking a second group keeps canonical group order
    draft = applySetLink(draft, "spacing", false)
    assert.deepEqual(draft.links, { spacing: false, padding: false })
    assert.equal(countDraftEdits(draft), 0)

    // Re-linking deletes the key rather than storing true
    draft = applySetLink(draft, "spacing", true)
    assert.deepEqual(draft.links, { padding: false })

    // Re-linking the last group collapses links to undefined (omitted key)
    draft = applySetLink(draft, "padding", true)
    assert.equal(draft.links, undefined)
    assert.equal(Object.hasOwn(draft, "links"), false)

    // Legacy explicit true entries are also cleaned when re-linking
    const legacyLinks: Draft = {
      ...createPresetDraft("Linear"),
      links: { spacing: true, padding: false, gap: true },
    }
    const cleaned = applySetLink(legacyLinks, "padding", true)
    assert.equal(cleaned.links, undefined)
    assert.equal(sameDraft(cleaned, createPresetDraft("Linear")), true)

    // Full reset clears edits, palette, surfacePlans, and links while keeping source and mode
    const edited: Draft = {
      source: { kind: "preset", name: "Nova" },
      palette: "Bubblegum",
      mode: "light",
      edits: { light: { primary: "#123456" }, dark: { primary: "#abcdef" } },
      surfacePlans: { Bubblegum: { enabled: true } },
      links: { gap: false },
    }
    assert.equal(countDraftEdits(edited), 4) // 2 edits + 1 palette + 1 surfacePlans slot (links excluded)
    const reset = applyResetDraft(edited)
    assert.deepEqual(reset, {
      source: { kind: "preset", name: "Nova" },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    })
    assert.equal(reset.links, undefined)
    assert.equal(reset.surfacePlans, undefined)
    assert.equal(countDraftEdits(reset), 0)
  })

  it("enforces the single canonical token mode-ownership rule across targetMode, activeEditedKeys, mergeImportedEdits, and applyTokenEdits", () => {
    const sourceDark = samplePreset.dark

    // Mode ownership: needsMode, sourceDark, or editsDark
    assert.equal(isTokenModeOwned("primary", sourceDark, {}), true)
    assert.equal(isTokenModeOwned("tm-field-focus-edge", {}, {}), true)
    assert.equal(
      isTokenModeOwned("tm-switch-off-opacity", sourceDark, {}),
      true
    )
    assert.equal(isTokenModeOwned("radius", sourceDark, {}), false)
    assert.equal(
      isTokenModeOwned("radius", sourceDark, { radius: "1rem" }),
      true
    )

    // Merging dark-only shared token keeps it dark-owned until reset
    const darkOnlyMerge = mergeImportedEdits({
      prevEdits: { light: {}, dark: {} },
      incoming: { light: {}, dark: { radius: "1rem" } },
      sourceDark,
    })
    assert.deepEqual(darkOnlyMerge, { light: {}, dark: { radius: "1rem" } })
    assert.equal(
      tokenTargetMode("radius", "dark", sourceDark, darkOnlyMerge.dark),
      "dark"
    )
    assert.equal(
      tokenTargetMode("radius", "light", sourceDark, darkOnlyMerge.dark),
      "light"
    )

    // Identical light+dark shared token folds to light and clears stale dark override
    const folded = mergeImportedEdits({
      prevEdits: { light: {}, dark: { radius: "2rem" } },
      incoming: { light: { radius: "1rem" }, dark: { radius: "1rem" } },
      sourceDark,
    })
    assert.deepEqual(folded, { light: { radius: "1rem" }, dark: {} })

    // activeEditedKeys excludes dark-owned and needsMode light-only edits in dark mode
    const activeDark = activeEditedKeys(
      {
        light: {
          "tm-switch-off-opacity": "50%",
          "tm-field-focus-edge": "#ff0000",
          "tm-card-space": "20px",
        },
        dark: { radius: "1rem" },
      },
      "dark",
      sourceDark
    )
    assert.equal(activeDark.has("tm-switch-off-opacity"), false)
    assert.equal(activeDark.has("tm-field-focus-edge"), false)
    assert.equal(activeDark.has("tm-card-space"), true)
    assert.equal(activeDark.has("radius"), true)

    // Page texture image & repeat-period normalization
    assert.deepEqual(normalizeTokenChanges({ "tm-page-image": dots }, {}), {
      "tm-page-image": dots,
      "tm-page-period": "4px",
    })
    assert.deepEqual(
      normalizeTokenChanges(
        { "tm-page-image": dots },
        { "tm-page-period": "8px" }
      ),
      { "tm-page-image": dots }
    )
    assert.deepEqual(normalizeTokenChanges({ "tm-page-image": "none" }, {}), {
      "tm-page-image": "none",
      "tm-page-period": "",
    })
    assert.deepEqual(normalizeTokenChanges({ "tm-page-image": "" }, {}), {
      "tm-page-image": "",
      "tm-page-period": "",
    })

    // applyTokenEdits: dots sets tm-page-period, clearing resets it, axis clearing writes "initial" when in base
    const draft0 = createPresetDraft("Linear", "dark")
    const resolved0 = resolveDraft({ draft: draft0, source: samplePreset })
    const afterDots = applyTokenEdits({
      draft: draft0,
      changes: { "tm-page-image": dots },
      source: samplePreset,
      base: resolved0.base,
      actual: resolved0.actual,
    })
    assert.equal(afterDots.ok, true)
    assert.equal(afterDots.draft.edits.dark["tm-page-image"], dots)
    assert.equal(afterDots.draft.edits.dark["tm-page-period"], "4px")

    const afterClearDots = applyTokenEdits({
      draft: afterDots.draft,
      changes: { "tm-page-image": "" },
      source: samplePreset,
      base: resolved0.base,
      actual: { ...resolved0.actual, ...afterDots.draft.edits.dark },
    })
    assert.equal(afterClearDots.ok, true)
    assert.equal(afterClearDots.draft.edits.dark["tm-page-image"], undefined)
    assert.equal(afterClearDots.draft.edits.dark["tm-page-period"], undefined)

    // Axis token present in base clears to "initial"; axis token absent in base deletes edit
    assert.equal(
      isTokenResettable({
        key: "tm-spacing-x",
        edits: draft0.edits,
        mode: "dark",
        sourceDark,
        actual: resolved0.actual,
      }),
      true
    )
    const afterClearAxis = applyTokenEdits({
      draft: draft0,
      changes: { "tm-spacing-x": "" },
      source: samplePreset,
      base: resolved0.base,
      actual: resolved0.actual,
    })
    assert.equal(afterClearAxis.ok, true)
    assert.equal(afterClearAxis.draft.edits.light["tm-spacing-x"], "initial")
    const resolvedAfterAxis = resolveDraft({
      draft: afterClearAxis.draft,
      source: samplePreset,
    })
    assert.equal(resolvedAfterAxis.actual["tm-spacing-x"], undefined)
    assert.equal(
      isTokenResettable({
        key: "tm-spacing-x",
        edits: afterClearAxis.draft.edits,
        mode: "dark",
        sourceDark,
        actual: resolvedAfterAxis.actual,
      }),
      false
    )

    // Invalid CSS value fails cleanly and respects optional browserCheck
    const bad = applyTokenEdits({
      draft: draft0,
      changes: { primary: "not-a-color(" },
      source: samplePreset,
      base: resolved0.base,
      actual: resolved0.actual,
    })
    assert.equal(bad.ok, false)
    assert.equal(bad.key, "primary")
    assert.equal(bad.error, "Invalid CSS value for --primary")

    const rejectBrowser: CssBrowserCheck = {
      probeDeclaration: () => true,
      supportsProperty: (prop, val) =>
        !(prop === "padding-left" && val === "-1px"),
    }
    const browserRejected = applyTokenEdits({
      draft: draft0,
      changes: { "shadow-blur": "-1px" },
      source: samplePreset,
      base: resolved0.base,
      actual: resolved0.actual,
      browserCheck: rejectBrowser,
    })
    assert.equal(browserRejected.ok, false)
  })

  it("diffSurfacePlans and applySurfacePlanChange prune unchanged plans (ignoring curve) and preserve sibling palette slots", () => {
    const draft0 = createPresetDraft("Linear", "dark")
    const resolved = resolveDraft({
      draft: draft0,
      source: samplePreset,
      profile: sampleCurve,
    })
    const modifiedDark: SurfacePlan = {
      ...resolved.seeds.dark,
      contrast: resolved.seeds.dark.contrast + 5,
    }

    const edited = applySurfacePlanChange(
      draft0,
      { dark: modifiedDark },
      resolved
    )
    assert.ok(edited.surfacePlans?.default)
    assert.equal(edited.surfacePlans.default.enabled, true)
    assert.equal(
      edited.surfacePlans.default.dark?.contrast,
      modifiedDark.contrast
    )
    assert.equal("curve" in (edited.surfacePlans.default.dark ?? {}), false)

    // Reverting back to seed (even with altered curve) prunes surfacePlans back to undefined
    const reverted = applySurfacePlanChange(
      edited,
      {
        dark: {
          ...resolved.seeds.dark,
          curve: {
            ...sampleCurve,
            dark: { ...sampleCurve.dark, control: [99, 99] },
          },
        },
      },
      resolved
    )
    assert.equal(reverted.surfacePlans, undefined)
    assert.equal(Object.hasOwn(reverted, "surfacePlans"), false)
    assert.equal(sameDraft(reverted, draft0), true)

    // Sibling palette slot keeps unrelated default slot intact
    const prev: Record<string, DraftSurfacePlans> = {
      default: { enabled: false },
    }
    const withPalette = diffSurfacePlans({
      prevSurfacePlans: prev,
      palette: "Bubblegum",
      changes: { enabled: true },
      contextual: false,
      seeds: resolved.seeds,
    })
    assert.deepEqual(withPalette, {
      default: { enabled: false },
      Bubblegum: { enabled: true },
    })
  })

  it("resolveDraft exposes ResolvedDraft shape (including surfacePlanEdited) and matches resolvePreset on pristine Presets", () => {
    const draft = createPresetDraft("Linear", "dark")
    const resolved = resolveDraft({
      draft,
      source: samplePreset,
      profile: sampleCurve,
    })

    assert.equal(resolved.draft, draft)
    assert.equal(resolved.mode, "dark")
    assert.equal(resolved.otherMode, "light")
    assert.equal(resolved.contextual, true)
    assert.equal(resolved.enabled, true)
    assert.equal(resolved.surfacePlanEdited, false)
    assert.equal(samePlan(resolved.plans.light, resolved.seeds.light), true)
    assert.equal(samePlan(resolved.plans.dark, resolved.seeds.dark), true)
    assert.deepEqual(resolved.theme, resolvePreset(samplePreset, sampleCurve))

    const toggledDraft = applySurfacePlanChange(
      draft,
      { enabled: false },
      resolved
    )
    const toggledResolved = resolveDraft({
      draft: toggledDraft,
      source: samplePreset,
      profile: sampleCurve,
    })
    assert.equal(toggledResolved.enabled, false)
    assert.equal(toggledResolved.surfacePlanEdited, true)

    const editedPlanDraft = applySurfacePlanChange(
      draft,
      {
        dark: {
          ...resolved.seeds.dark,
          contrast: resolved.seeds.dark.contrast + 5,
        },
      },
      resolved
    )
    const editedPlanResolved = resolveDraft({
      draft: editedPlanDraft,
      source: samplePreset,
      profile: sampleCurve,
    })
    assert.equal(editedPlanResolved.surfacePlanEdited, true)

    const revertedPlanDraft = applySurfacePlanChange(
      editedPlanDraft,
      { dark: resolved.seeds.dark },
      resolved
    )
    const revertedPlanResolved = resolveDraft({
      draft: revertedPlanDraft,
      source: samplePreset,
      profile: sampleCurve,
    })
    assert.equal(revertedPlanResolved.surfacePlanEdited, false)

    // Without profile, resolvePreset and resolveDraft agree identically
    const tokensOnly = resolveDraft({
      draft: createPresetDraft("Nova", "light"),
      source: samplePreset,
    })
    assert.equal(tokensOnly.contextual, false)
    assert.equal(tokensOnly.enabled, false)
    assert.equal(tokensOnly.otherMode, "dark")
    assert.deepEqual(tokensOnly.theme, resolvePreset(samplePreset))

    // Palette overlay strips literal tm-* color tokens & layers via isColorToken + isLiteralCssColor
    const paletted = resolveDraft({
      draft: applySetPalette(draft, "Bubblegum"),
      source: samplePreset,
      paletteColors: samplePalette,
      profile: sampleCurve, // Must be ignored when palette is active
    })
    assert.equal(paletted.contextual, false)
    assert.equal(paletted.enabled, false)
    assert.equal(paletted.base.light["tm-zone-page-control"], undefined)
    assert.equal(paletted.base.light["tm-card-fill"], undefined)
    assert.equal(paletted.base.light["tm-layer-content"], undefined)
    assert.equal(paletted.base.light["tm-button-border"], "var(--border)")
    assert.equal(paletted.base.light.primary, "#e11d48")
    assert.equal(paletted.base.dark.primary, "#fb7185")
  })

  it("pure Draft transitions handle switchPreset, setMode, setPalette, and importCss Replace/Merge", () => {
    const start = createPresetDraft("Linear", "dark")
    // Same preset pick preserves edits
    const withEdit: Draft = {
      ...start,
      edits: { light: { radius: "1rem" }, dark: {} },
    }
    assert.equal(applySwitchPreset(withEdit, "Linear"), withEdit)
    // Different preset pick returns pristine draft in current mode
    const switched = applySwitchPreset(withEdit, "Nova")
    assert.deepEqual(switched, createPresetDraft("Nova", "dark"))

    // Mode & palette transitions
    assert.equal(applySetMode(start, "dark"), start)
    assert.equal(applySetMode(start, "light").mode, "light")
    assert.equal(applySetPalette(start, ""), start)
    assert.equal(applySetPalette(start, "Bubblegum").palette, "Bubblegum")

    // CSS import Replace selects single non-empty mode and clears edits/palette
    const replacedLight = applyImportCss(withEdit, {
      merge: false,
      importedBase: { light: { primary: "#111111" }, dark: {} },
      lightCount: 1,
      darkCount: 0,
    })
    assert.equal(replacedLight.mode, "light")
    assert.equal(replacedLight.source.kind, "imported")
    assert.deepEqual(replacedLight.edits, { light: {}, dark: {} })

    // CSS import Merge overlays tokens using mode-ownership rules
    const merged = applyImportCss(start, {
      merge: true,
      theme: { light: { radius: "12px" }, dark: { radius: "12px" } },
      sourceDark: samplePreset.dark,
    })
    assert.deepEqual(merged.edits, { light: { radius: "12px" }, dark: {} })
  })
})
