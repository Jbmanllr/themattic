import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, it } from "node:test"
import * as contrastEntry from "../src/contrast/index.ts"
import * as themeEntry from "../src/index.ts"
import {
  EXTRA_ZONE_ROLES,
  SPACING_AXIS_KEYS,
  SPACING_GROUPS,
  arc,
  backdropSurfaceByToken,
  bars,
  colorKeys,
  defaultPalette,
  dots,
  finishValues,
  foregroundOf,
  foundation,
  frost,
  glass,
  glassTokenKeys,
  gradientBars,
  hasActiveGlass,
  hasActiveMaterial,
  isSafeCssValue,
  isZoneToken,
  paintTargets,
  presetToken,
  requirePaintTarget,
  resolvePaint,
  roleToKebab,
  roles,
  sizes,
  spacingAxisKey,
  swatch,
  themeCatalogSchema,
  titleOf,
  validateTheme,
  validateTokenValue,
  zoneRoleNames,
  zoneRoles,
  zones,
  type ControlSize,
  type Theme,
} from "../src/index.ts"
import { palettes } from "../src/palettes.ts"
import { isValidTokenKey } from "../src/tokenRules.ts"
import zoneDefaultsJson from "../src/zone-defaults.json" with { type: "json" }

describe("@themattic/theme seams, subpaths, and pure helpers", () => {
  it("keeps defaultPalette in exact parity with palettes.Default without leaking palettes on the default barrel", () => {
    assert.deepEqual(defaultPalette, palettes.Default)
    assert.equal("palettes" in themeEntry, false)
  })

  it("keeps colorKeys at exact 32-key parity with all 45 Palettes including sidebar-border and sidebar-ring", () => {
    assert.equal(colorKeys.length, 32)
    assert.equal(colorKeys.includes("sidebar-border"), true)
    assert.equal(colorKeys.includes("sidebar-ring"), true)
    const expectedPaletteUnion = new Set<string>()
    for (const palette of Object.values(palettes)) {
      for (const key of Object.keys(palette.light)) {
        expectedPaletteUnion.add(key)
      }
      for (const key of Object.keys(palette.dark)) {
        expectedPaletteUnion.add(key)
      }
    }
    assert.deepEqual([...colorKeys].sort(), [...expectedPaletteUnion].sort())
  })

  it("keeps contrast auditing and fixing isolated behind @themattic/theme/contrast with sideEffects: false", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(import.meta.dirname, "../package.json"), "utf8")
    ) as {
      sideEffects?: unknown
      exports?: Record<string, string>
    }
    assert.equal(pkg.sideEffects, false)
    assert.equal(pkg.exports?.["./contrast"], "./src/contrast/index.ts")

    assert.deepEqual(Object.keys(contrastEntry).sort(), [
      "auditContrast",
      "solveContrastFix",
    ])

    for (const contrastSymbol of [
      "auditContrast",
      "solveContrastFix",
      "auditTokensMode",
      "auditGeneratedMode",
      "auditSurfaceRow",
      "solveTokensPairFix",
      "solveTokensFixAll",
      "solveGeneratedPairFix",
      "solveGeneratedFixAll",
    ]) {
      assert.equal(
        contrastSymbol in themeEntry,
        false,
        `Contrast symbol "${contrastSymbol}" must not be exported from @themattic/theme root`
      )
    }
  })

  it("keeps low-level SurfacePlan and colorTheme internals privatized off the default barrel", () => {
    for (const internal of [
      "compute",
      "parent",
      "planSchema",
      "difference",
      "compile",
      "setRule",
      "shouldStripZoneDefault",
      "DEFAULT_SURFACE_PLAN_KEY",
      "themeSchema",
      "needsMode",
      "DEFAULT_RECIPE_ID",
      "diffRecipe",
      "GLASS_SUFFIXES",
      "surfaceByToken",
      "normalizeTokenChanges",
      "toExportedSrgb",
      "toPaintedSrgbWithGamut",
      "canHoldColorValue",
      "isAxis",
      "isLiteralCssColor",
      "isValidTokenKey",
      "zoneTokenKeys",
    ]) {
      assert.equal(
        internal in themeEntry,
        false,
        `Internal or retired helper "${internal}" must not be exported from @themattic/theme root`
      )
    }
  })

  it("exports canonical control sizes and resolves presetToken by mode without prototype pollution", () => {
    const allowed: readonly ControlSize[] = sizes
    assert.deepEqual(allowed, ["xs", "sm", "default", "lg"])

    const base: Theme = {
      light: { primary: "#111111", radius: "8px", border: "#cccccc" },
      dark: { primary: "#eeeeee", border: "" },
    }
    assert.equal(presetToken(base, "light", "primary"), "#111111")
    assert.equal(presetToken(base, "dark", "primary"), "#eeeeee")
    assert.equal(presetToken(base, "dark", "radius"), "8px")
    assert.equal(presetToken(base, "dark", "border"), "")
    assert.equal(presetToken(base, "dark", "missing"), undefined)
    assert.equal(presetToken(base, "dark", "toString"), undefined)
    assert.equal(presetToken(base, "light", "constructor"), undefined)
  })

  it("resolves paint targets via requirePaintTarget, inheritance chains, and var() references", () => {
    const primary = requirePaintTarget("tm-primary-image")
    assert.equal(primary.key, "tm-primary-image")
    assert.throws(
      () => requirePaintTarget("tm-nonexistent-image"),
      /Unknown paint target: tm-nonexistent-image/
    )

    const hover = requirePaintTarget("tm-button-primary-hover-image")
    const inherited = resolvePaint(hover, {
      "tm-material-image": "linear-gradient(red, blue)",
    })
    assert.equal(inherited.source.key, "tm-material-image")
    assert.equal(inherited.value, "linear-gradient(red, blue)")
    assert.equal(inherited.reference, undefined)

    const aliased = resolvePaint(primary, {
      "tm-primary-image": "var(--tm-surface-image)",
      "tm-surface-image": "linear-gradient(white, black)",
    })
    assert.equal(aliased.source.key, "tm-primary-image")
    assert.equal(aliased.value, "linear-gradient(white, black)")
    assert.equal(aliased.reference, "tm-surface-image")
  })

  it("extracts transitive CSS color variables for preview swatches", () => {
    const style = swatch(
      {
        colors: {
          primary: "var(--accent)",
          accent: "#2563eb",
          unused: "#ff0000",
        },
        baseColor: "var(--primary)",
      },
      "linear-gradient(var(--primary), transparent)"
    )
    assert.deepEqual(style, {
      "--primary": "var(--accent)",
      "--accent": "#2563eb",
      backgroundImage: "linear-gradient(var(--primary), transparent)",
      backgroundColor: "var(--primary)",
    })

    // Case-insensitive VAR(...) / Var(...) references resolve transitively
    const upperStyle = swatch(
      {
        colors: {
          primary: "Var(--accent)",
          accent: "#2563eb",
        },
        baseColor: "VAR(--primary)",
      },
      "linear-gradient(VAR(--primary), transparent)"
    )
    assert.deepEqual(upperStyle, {
      "--primary": "Var(--accent)",
      "--accent": "#2563eb",
      backgroundImage: "linear-gradient(VAR(--primary), transparent)",
      backgroundColor: "VAR(--primary)",
    })
  })

  it("validates packaged JSON data integrity across palettes.json, foundation.json, and zone-defaults.json", () => {
    // palettes.json: passes themeCatalogSchema, validateTheme, and validateTokenValue
    assert.equal(themeCatalogSchema.safeParse(palettes).success, true)
    for (const [name, palette] of Object.entries(palettes)) {
      const checked = validateTheme(palette)
      assert.equal(
        checked.ok,
        true,
        `Palette "${name}" failed validateTheme: ${checked.ok ? "" : checked.message}`
      )
      for (const mode of ["light", "dark"] as const) {
        for (const [key, value] of Object.entries(palette[mode])) {
          assert.notEqual(
            validateTokenValue(key, value),
            undefined,
            `Palette "${name}" (${mode}) --${key}: ${value} failed validateTokenValue`
          )
        }
      }
    }

    // foundation.json: every key and value passes pure semantic token validation
    const foundationEntries = Object.entries(foundation)
    assert.ok(foundationEntries.length > 0)
    for (const [key, value] of foundationEntries) {
      assert.equal(
        isValidTokenKey(key),
        true,
        `foundation.json invalid key "${key}"`
      )
      assert.notEqual(
        validateTokenValue(key, value),
        undefined,
        `foundation.json --${key}: ${value} failed validateTokenValue`
      )
    }

    // zone-defaults.json: valid keys, canonical roles, valid zone override targets, and derived SSOT parity
    const kebabRoles = new Set(roles.map(roleToKebab))
    assert.equal(
      new Set(zoneDefaultsJson.zoneDefaults).size,
      zoneDefaultsJson.zoneDefaults.length
    )
    for (const key of zoneDefaultsJson.zoneDefaults) {
      assert.equal(
        isValidTokenKey(key),
        true,
        `zoneDefaults invalid key "${key}"`
      )
    }
    for (const [token, role] of Object.entries(zoneDefaultsJson.zoneRoles)) {
      assert.equal(
        isValidTokenKey(token),
        true,
        `zoneRoles invalid token "${token}"`
      )
      assert.equal(
        kebabRoles.has(role),
        true,
        `zoneRoles["${token}"] = "${role}" is not a canonical Surface role`
      )
    }
    assert.deepEqual(zoneRoles, zoneDefaultsJson.zoneRoles)
    for (const [token, target] of Object.entries(
      zoneDefaultsJson.zoneOverrides
    )) {
      assert.equal(
        isValidTokenKey(token),
        true,
        `zoneOverrides invalid token "${token}"`
      )
      assert.equal(
        isZoneToken(target),
        true,
        `zoneOverrides["${token}"] = "${target}" is not a canonical zone token`
      )
    }
    assert.deepEqual(EXTRA_ZONE_ROLES, ["outline-edge"])
    assert.deepEqual(zoneRoleNames, [
      ...roles.map(roleToKebab),
      ...EXTRA_ZONE_ROLES,
    ])
    for (const zone of Object.values(backdropSurfaceByToken)) {
      assert.equal(zones.includes(zone), true)
    }
    assert.deepEqual(backdropSurfaceByToken, {
      background: "page",
      card: "card",
      popover: "menu",
      sidebar: "sidebar",
      "tm-card-fill": "card",
      "tm-dialog-fill": "dialog",
      "tm-menu-fill": "menu",
      "tm-tooltip-fill": "tooltip",
      accent: "selected",
    })
  })

  it("enforces paintTargets graph invariants (unique keys, valid parent/family, acyclic, topological order) and glass/spacing helpers", () => {
    const indexByKey = new Map<string, number>()
    for (const [idx, target] of paintTargets.entries()) {
      assert.equal(
        indexByKey.has(target.key),
        false,
        `Duplicate paintTarget key "${target.key}"`
      )
      indexByKey.set(target.key, idx)
    }

    for (const [idx, target] of paintTargets.entries()) {
      assert.equal(
        indexByKey.has(target.family),
        true,
        `paintTarget "${target.key}" references unknown family "${target.family}"`
      )
      if (target.parent !== undefined) {
        const parentIdx = indexByKey.get(target.parent)
        assert.notEqual(
          parentIdx,
          undefined,
          `paintTarget "${target.key}" references unknown parent "${target.parent}"`
        )
        assert.ok(
          parentIdx! < idx,
          `paintTarget "${target.key}" (index ${idx}) must appear after parent "${target.parent}" (index ${parentIdx})`
        )
      }
      // Explicit acyclicity walk
      const seen = new Set<string>([target.key])
      let cur = target.parent
      while (cur !== undefined) {
        assert.equal(
          seen.has(cur),
          false,
          `Cycle detected in paintTargets at "${cur}"`
        )
        seen.add(cur)
        cur = requirePaintTarget(cur).parent
      }
    }

    assert.deepEqual(glassTokenKeys("tm-card-"), [
      "tm-card-filter",
      "tm-card-blur",
      "tm-card-opacity",
    ])
    assert.equal(hasActiveGlass({}, ["tm-card-"]), false)
    assert.equal(
      hasActiveGlass({ "tm-card-filter": "none", "tm-card-opacity": "100%" }, [
        "tm-card-",
      ]),
      false
    )
    assert.equal(
      hasActiveGlass({ "tm-card-filter": "initial" }, ["tm-card-"]),
      false
    )
    assert.equal(
      hasActiveGlass({ "tm-card-filter": "blur(12px)" }, ["tm-card-"]),
      true
    )
    assert.equal(
      hasActiveGlass({ "tm-card-opacity": "82%" }, ["tm-card-"]),
      true
    )

    assert.equal(hasActiveMaterial({}), false)
    assert.equal(
      hasActiveMaterial({
        "tm-card-image": "none",
        "tm-card-opacity": "100%",
        "tm-focus-opacity": "50%",
      }),
      false
    )
    assert.equal(
      hasActiveMaterial({ "tm-card-image": "linear-gradient(red, blue)" }),
      true
    )
    assert.equal(hasActiveMaterial({ "tm-card-opacity": "85%" }), true)
    assert.equal(hasActiveMaterial({ "tm-surface-opacity": "80%" }), true)
    assert.equal(hasActiveMaterial({ "tm-finish-opacity": "82%" }), true)

    assert.equal(spacingAxisKey("spacing", "x"), "tm-spacing-x")
    assert.equal(spacingAxisKey("gap", "y"), "tm-gap-y")
    assert.deepEqual(
      SPACING_AXIS_KEYS,
      SPACING_GROUPS.flatMap((g) => [`tm-${g}-x`, `tm-${g}-y`])
    )
  })

  it("exports safe finish CSS values and handles foregroundOf and titleOf edge cases cleanly", () => {
    assert.deepEqual(finishValues, [
      dots,
      arc,
      glass,
      bars,
      gradientBars,
      frost.surface,
      frost.control,
    ])
    for (const value of finishValues) {
      assert.equal(
        isSafeCssValue(value),
        true,
        `finishValue failed isSafeCssValue: ${value}`
      )
    }

    assert.equal(foregroundOf("background"), "foreground")
    assert.equal(foregroundOf("primary"), "primary-foreground")
    assert.equal(foregroundOf("sidebar-accent"), "sidebar-accent-foreground")

    assert.equal(titleOf("primary"), "Primary")
    assert.equal(titleOf("card-foreground"), "Card Foreground")
    assert.equal(titleOf(""), "")
    assert.equal(titleOf("a--b"), "A  B")
    assert.equal(titleOf("text-sm--line-height"), "Text Sm  Line Height")
  })

  it("hasActiveMaterial ignores empty and initial image tokens while flagging active paints", () => {
    assert.equal(hasActiveMaterial({ "tm-card-image": "initial" }), false)
    assert.equal(hasActiveMaterial({ "tm-card-image": "" }), false)
    assert.equal(
      hasActiveMaterial({
        "tm-card-image": "initial",
        "tm-page-image": "",
        "tm-surface-image": "none",
      }),
      false
    )
    assert.equal(
      hasActiveMaterial({
        "tm-card-image": "initial",
        "tm-page-image": "linear-gradient(red, blue)",
      }),
      true
    )
  })

  it("hasActiveMaterial trims and case-folds whitespace, NONE, and Initial image values", () => {
    assert.equal(hasActiveMaterial({ "tm-card-image": "   " }), false)
    assert.equal(hasActiveMaterial({ "tm-card-image": "NONE" }), false)
    assert.equal(hasActiveMaterial({ "tm-card-image": "  None  " }), false)
    assert.equal(hasActiveMaterial({ "tm-card-image": "Initial" }), false)
    assert.equal(hasActiveMaterial({ "tm-card-image": "  INITIAL  " }), false)
    assert.equal(
      hasActiveMaterial({ "tm-card-image": "  linear-gradient(red, blue)  " }),
      true
    )
  })
})
