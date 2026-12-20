import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, it } from "node:test"
import * as contrastEntry from "../src/contrast/index.ts"
import * as themeEntry from "../src/index.ts"
import {
  DEFAULT_SURFACE_PLAN_KEY,
  colorKeys,
  defaultPalette,
  presetToken,
  requirePaintTarget,
  resolvePaint,
  sizes,
  swatch,
  type ControlSize,
  type Theme,
} from "../src/index.ts"
import { palettes } from "../src/palettes.ts"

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
      "DEFAULT_RECIPE_ID",
      "diffRecipe",
    ]) {
      assert.equal(
        internal in themeEntry,
        false,
        `Internal or retired helper "${internal}" must not be exported from @themattic/theme root`
      )
    }
    assert.equal(DEFAULT_SURFACE_PLAN_KEY, "default")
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
  })
})
