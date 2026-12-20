import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as engine from "@themattic/theme"
import { auditContrast, solveContrastFix } from "@themattic/theme/contrast"
import {
  exportProjectFile,
  exportThemeFiles,
  formatExportColor,
} from "@themattic/theme/export"
import { z } from "zod"
import collection from "../../src/generated/collection.json" with { type: "json" }
import profilesJson from "../../src/generated/profiles.json" with { type: "json" }
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const { resolveTheme, seedPlans } = engine

const themes = engine.themeCatalogSchema.parse(themesJson)
const profiles = engine.profilesSchema.parse(profilesJson)

const linearPlans = seedPlans(themes.Linear, profiles.Linear)
const dark = linearPlans.dark
const light = linearPlans.light
const projectValidationOptions = {
  knownThemes: new Set(["Linear"]),
  knownPalettes: new Set<string>(),
}

function expectPlan(result: engine.PlanMutationResult): engine.SurfacePlan {
  assert.equal(result.ok, true, result.ok ? "" : result.error)
  return result.plan
}

function roundTripPlan(
  plan: engine.SurfacePlan,
  mode: engine.Mode
): engine.SurfacePlan {
  const raw = exportProjectFile({
    source: { kind: "preset", name: "Linear" },
    palette: "",
    mode,
    edits: { light: {}, dark: {} },
    surfacePlans: { default: { enabled: true, [mode]: plan } },
  })
  const parsed = engine.parseProjectFile(raw, projectValidationOptions)
  assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error)
  const recovered = parsed.draft.surfacePlans?.default?.[mode]
  assert.ok(recovered, `Expected round-tripped ${mode} SurfacePlan`)
  return recovered
}

function exportDtcgMode(plan: engine.SurfacePlan, mode: engine.Mode) {
  const dtcg = exportThemeFiles({
    theme: { light: {}, dark: {} },
    plans: { light: plan, dark: plan },
    format: "oklch",
    surface: "page",
  }).dtcg
  assert.ok(dtcg)
  return dtcg[mode]
}

function parseRawPlanPayload(rawPlan: unknown): boolean {
  const raw = JSON.stringify({
    format: "themattic.project",
    version: 1,
    draft: {
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "dark",
      edits: { light: {}, dark: {} },
      surfacePlans: { default: { enabled: true, dark: rawPlan } },
    },
  })
  return engine.parseProjectFile(raw, projectValidationOptions).ok
}

const dtcgColorValueSchema = z.object({
  colorSpace: z.string(),
  components: z.array(z.number()),
  hex: z.string(),
  alpha: z.number().optional(),
})
const dtcgDocumentSchema = z.record(
  z.string(),
  z.record(
    z.string(),
    z.object({ $type: z.literal("color"), $value: dtcgColorValueSchema })
  )
)

function findPagePair(
  plan: engine.SurfacePlan,
  mode: engine.Mode,
  fgRole: engine.Role,
  bgRole: engine.Role
) {
  const pair = auditContrast({
    colorMode: "generated",
    plan,
    mode,
  }).surfaces.page.pairs.find((t) => t.fgRole === fgRole && t.bgRole === bgRole)
  assert.ok(pair, `Expected page contrast pair ${fgRole} on ${bgRole}`)
  return pair
}

describe("chroma color engine, contrast audits, DTCG export, and resolveTheme cascade", () => {
  it("computes expected Linear light/dark surface matrix, compiled tokens, and custom surface tokens", () => {
    const cases: ReadonlyArray<
      readonly [
        engine.Mode,
        engine.SurfacePlan,
        readonly (readonly [number, number, number])[],
      ]
    > = [
      [
        "dark",
        dark,
        [
          [5.52, 10.149, 14.777],
          [9.232, 13.861, 18.49],
          [12.72, 17.349, 21.977],
        ],
      ],
      [
        "light",
        light,
        [
          [97.94, 99.997, 95.883],
          [100, 100, 95.886],
          [100, 100, 95.886],
        ],
      ],
    ]

    for (const [mode, plan, expected] of cases) {
      const rows = engine.matrix(plan, mode)
      const surfaceKeys = ["page", "dialog", "menu"] as const
      const roleKeys = ["surface", "control", "hover"] as const
      for (const [i, key] of surfaceKeys.entries()) {
        for (const [n, role] of roleKeys.entries()) {
          assert.ok(
            Math.abs(rows[key][role][0] - expected[i][n]) < 0.00101,
            `${mode} ${key} ${role}`
          )
        }
      }
    }

    const ref = resolveTheme(
      { light: {}, dark: {} },
      { light: {}, dark: {} },
      linearPlans
    ).dark
    assert.equal(ref["tm-zone-page-control"], "lch(10.149% 0.689 272)")
    assert.equal(ref["tm-zone-menu-control"], "lch(17.349% 1.139 272)")
    assert.equal(ref["tm-zone-card-control"], "lch(17.574% 1.589 272)")
    assert.equal(ref["primary-foreground"], "lch(100% 5 288.421)")
    assert.equal(ref["tm-dialog-fill"], "lch(9.232% 0.85 272)")
    assert.equal(ref["tm-action-primary-hover"], undefined)
    assert.ok(
      engine
        .backdropRules(dark, "dark", { primary: "lch(12% 0.1 300)" })
        .includes("--tm-zone-custom-control:lch(16.629% 0.389 300)")
    )
  })

  it("verifies authored contrast pairs, scoped overrides, schema round-trips, and DTCG export across all presets", () => {
    let checked = 0
    for (const [name, theme] of Object.entries(themes)) {
      const authored = Object.hasOwn(collection, name)
      const plans = seedPlans(theme, profiles[name])
      for (const mode of ["dark", "light"] as const) {
        const palette = plans[mode]
        if (authored) {
          const rows = engine.matrix(palette, mode)
          const source = {
            ...theme.light,
            ...(mode === "dark" ? theme.dark : {}),
          }
          const tokenChecks: ReadonlyArray<readonly [engine.Color, string]> = [
            [rows.page.primary, "primary"],
            [rows.page.control, "secondary"],
            [rows.page.hover, "tm-action-secondary-hover"],
            [rows.page.actionHover, "tm-action-primary-hover"],
            [rows.sidebar.active, "sidebar-accent"],
            [rows.tooltip.text, "tm-tooltip-foreground"],
          ]
          for (const [color, token] of tokenChecks) {
            assert.equal(
              engine.formatPaintedHex(color),
              source[token],
              `${name} ${mode} ${token}`
            )
          }
          assert.equal(engine.countPlanOverrides(palette, palette), 0)
          const paletteAudit = auditContrast({
            colorMode: "generated",
            plan: palette,
            mode,
          })
          for (const zone of engine.zones) {
            const row = rows[zone]
            for (const { score, target, status, fgRole, bgRole } of paletteAudit
              .surfaces[zone].pairs) {
              assert.ok(
                status === "pass" && score !== null && score >= target,
                [name, mode, zone, fgRole, bgRole, score].join(" ")
              )
              checked++
            }
            assert.notEqual(
              engine.formatPaintedHex(row.control),
              engine.formatPaintedHex(row.hover)
            )
            assert.notEqual(
              engine.formatPaintedHex(row.primary),
              engine.formatPaintedHex(row.actionHover)
            )
          }
          const changed = expectPlan(
            engine.updatePlanRule(palette, "dialog", "control", {
              kind: "fixed",
              value: [48, 7, 10, 1],
            })
          )
          const updated = engine.matrix(changed, mode)
          assert.deepEqual(rows.page, updated.page)
          assert.deepEqual(updated.dialog.control, [48, 7, 10, 1])
          assert.notDeepEqual(rows.dialog.hover, updated.dialog.hover)
        }
        const payload = roundTripPlan(palette, mode)
        const parsed = dtcgDocumentSchema.parse(
          JSON.parse(exportDtcgMode(payload, mode).content)
        )
        for (const zone of engine.zones) {
          for (const role of engine.roles) {
            const paint = parsed[zone][role].$value
            assert.equal(paint.colorSpace, "srgb")
            assert.ok(paint.components.every((n) => n >= 0 && n <= 1))
            assert.match(paint.hex, /^#[a-f\d]{6}$/i)
          }
        }
      }
    }
    assert.ok(checked > 0, "Expected authored contrast pairs to be audited")
  })

  it("solves generated contrast pair fixes on Linear light and dark primary actions", () => {
    const lightPrimaryScore = findPagePair(
      light,
      "light",
      "onPrimary",
      "primary"
    ).score
    assert.ok(lightPrimaryScore !== null && lightPrimaryScore < 3.95)
    const darkHoverScore = findPagePair(
      dark,
      "dark",
      "onPrimary",
      "actionHover"
    ).score
    assert.ok(darkHoverScore !== null && darkHoverScore < 4.01)

    const fixCases: ReadonlyArray<
      readonly [engine.SurfacePlan, engine.Mode, string]
    > = [
      [dark, "dark", "generated:page:onPrimary:actionHover"],
      [light, "light", "generated:page:onPrimary:primary"],
    ]
    for (const [plan, mode, pairId] of fixCases) {
      const result = solveContrastFix(
        { colorMode: "generated", plan, mode },
        { kind: "pair", pairId }
      )
      assert.equal(result.ok, true)
      if (!result.ok) continue
      const tested = engine.matrix(result.patch.plan, mode)
      assert.ok(
        auditContrast({
          colorMode: "generated",
          plan: result.patch.plan,
          mode,
        })
          .surfaces.page.pairs.filter((c) => c.fgRole === "onPrimary")
          .every(
            (c) => c.status === "pass" && c.score !== null && c.score >= 4.5
          )
      )
      assert.deepEqual(tested.card, engine.matrix(plan, mode).card)
    }
  })

  it("supports linked/fixed/relative overrides, resets, CSS/LCH/OKLCH parsing, cycle detection, and schema validation", () => {
    const linked = expectPlan(
      engine.updatePlanRule(dark, "all", "control", {
        kind: "token",
        from: "primary",
      })
    )
    const customColor: engine.Color = [27.25, 12.5, 340, 0.5]
    const local = expectPlan(
      engine.updatePlanRule(linked, "menu", "control", {
        kind: "fixed",
        value: customColor,
      })
    )
    const rule: engine.Rule = {
      kind: "relative",
      from: "control",
      value: [4, 1, 25, 0.25],
    }
    const relative = expectPlan(
      engine.updatePlanRule(local, "menu", "hover", rule)
    )
    const colorMatrix = engine.matrix(relative, "dark")
    assert.deepEqual(colorMatrix.page.control, dark.accent)
    assert.deepEqual(colorMatrix.menu.hover, [31.25, 13.5, 5, 0.75])
    assert.deepEqual(roundTripPlan(relative, "dark"), relative)
    const reset = expectPlan(
      engine.updatePlanRule(relative, "menu", "control", undefined)
    )
    assert.deepEqual(engine.matrix(reset, "dark").menu.control, dark.accent)
    assert.deepEqual(engine.matrix(relative, "dark").menu.control, customColor)
    const stored = dtcgDocumentSchema.parse(
      JSON.parse(exportDtcgMode(relative, "dark").content)
    ).menu.control.$value
    assert.equal(stored.alpha, 0.5)
    assert.equal(
      stored.hex,
      engine.formatPaintedHex(customColor, { alpha: false })
    )
    assert.deepEqual(engine.fromCss(engine.cssVal(customColor)), customColor)
    const parsedHex8 = engine.fromCss("#33445580")
    assert.ok(parsedHex8)
    assert.equal(engine.formatPaintedHex(parsedHex8), "#33445580")
    const oklchCss = engine.formatOklch(customColor)
    assert.ok(oklchCss)
    const parsedOklch = engine.fromCss(oklchCss)
    assert.ok(parsedOklch)
    assert.equal(
      engine.formatPaintedHex(parsedOklch),
      engine.formatPaintedHex(customColor)
    )
    assert.equal(engine.fromCss("var(--primary)"), undefined)
    assert.equal(engine.fromCss("red; color: black"), undefined)
    assert.equal(engine.isOutOfSrgbGamut([50, 150, 240, 1]), true)
    assert.equal(engine.isOutOfSrgbGamut([100, 0, 0, 1]), false)
    const hueBase = expectPlan(
      engine.setSurfaceColor(dark, "page", [40, 40, 5, 0.5])
    )
    const hueWrappedSurface = expectPlan(
      engine.setSurfaceColor(hueBase, "menu", [30, 35, 350, 1])
    )
    assert.deepEqual(hueWrappedSurface.menu, [-10, -5, -15, 0.5])
    assert.deepEqual(
      engine.matrix(hueWrappedSurface, "dark").menu.surface,
      [30, 35, 350, 1]
    )

    const wrappedControl = expectPlan(
      engine.updatePlanRule(dark, "menu", "control", {
        kind: "fixed",
        value: [40, 40, 5, 0.5],
      })
    )
    const wrappedRelative = expectPlan(
      engine.updatePlanRule(wrappedControl, "menu", "hover", {
        kind: "relative",
        from: "control",
        value: [-10, -5, -15, 0.5],
      })
    )
    assert.deepEqual(
      engine.matrix(wrappedRelative, "dark").menu.hover,
      [30, 35, 350, 1]
    )

    const loopAttempt = engine.updatePlanRule(dark, "all", "control", {
      kind: "token",
      from: "hover",
    })
    assert.equal(loopAttempt.ok, false)
    if (!loopAttempt.ok) assert.match(loopAttempt.error, /cycle/i)

    const crossLoopAttempt = engine.updatePlanRule(linked, "menu", "primary", {
      kind: "token",
      from: "control",
    })
    assert.equal(crossLoopAttempt.ok, false)
    if (!crossLoopAttempt.ok) assert.match(crossLoopAttempt.error, /cycle/i)

    assert.equal(
      engine.setSurfaceColor(dark, "page", [40, Number.NaN, 20, 1]).ok,
      false
    )
    assert.equal(
      engine.setSurfaceColor(dark, "page", [40, 30, 20, 1.5]).ok,
      false
    )

    const invalidPlans: unknown[] = [
      {
        ...dark,
        overrides: { "all/control": { kind: "token", from: "hover" } },
      },
      {
        ...dark,
        overrides: {
          "all/control": { kind: "token", from: "primary" },
          "menu/primary": { kind: "token", from: "control" },
        },
      },
      { ...dark, fake: 4 },
      { ...dark, contrast: 151 },
      { ...dark, base: [40, 30, 20, 1.5] },
      { ...dark, base: [40, null, 20, 1] },
      { ...dark, menu: [0, 1, 2] },
      ...["all/surface", "junk/menu", "page/-", "menu/control/a"].map((k) => ({
        ...dark,
        overrides: { [k]: rule },
      })),
      { ...dark, overrides: { "page/ink": { kind: "token", from: "bag" } } },
      {
        ...dark,
        overrides: {
          "page/ink": { kind: "token", from: "base", value: customColor },
        },
      },
    ]
    for (const value of invalidPlans) {
      assert.equal(parseRawPlanPayload(value), false)
    }
  })

  it("maintains readable contrast on inverted surfaces and handles fallback/neutral seeding", () => {
    const invertedCases: ReadonlyArray<
      readonly [engine.Mode, engine.SurfacePlan, engine.Color]
    > = [
      ["dark", dark, [100, 0, 0, 1]],
      ["light", light, [0, 0, 0, 1]],
    ]
    for (const [mode, plan, base] of invertedCases) {
      const inverted = expectPlan(engine.setSurfaceColor(plan, "card", base))
      const row = engine.matrix(inverted, mode).card
      for (const measurement of auditContrast({
        colorMode: "generated",
        plan: inverted,
        mode,
      }).surfaces.card.pairs.filter(
        ({ fgRole }) => fgRole === "text" || fgRole === "ink"
      )) {
        assert.ok(
          measurement.status === "pass" &&
            measurement.score !== null &&
            measurement.score >= 4.5,
          `${mode} inverted surface ${measurement.fgRole} on ${measurement.bgRole}`
        )
      }
      assert.deepEqual(
        row.actionHover,
        engine.matrix(plan, mode).page.actionHover
      )
    }

    for (const primary of ["var(--constructor)", "var(--primary)"]) {
      assert.deepEqual(
        seedPlans({ light: {}, dark: { primary } }).dark.accent,
        [100, 0, 0, 1]
      )
    }
    const neutral = seedPlans({
      light: { background: "#ffffff", primary: "#3281ee" },
      dark: { background: "#131313" },
    }).dark
    assert.deepEqual(neutral.dialog, [0, 0, 0, 0])
    assert.equal(
      engine.matrix(neutral, "dark").page.control[1],
      neutral.base[1]
    )
    assert.notDeepEqual(neutral.accent, [100, 0, 0, 1])
  })

  it("gamut-maps out-of-sRGB colors in DTCG with OKLCH chroma reduction and leaves in-gamut tokens untouched", () => {
    const customColor: engine.Color = [27.25, 12.5, 340, 0.5]
    const vivid: engine.Color = [50, 150, 240, 0.3]
    assert.equal(engine.isOutOfSrgbGamut(vivid), true)
    assert.equal(engine.isOutOfSrgbGamut(customColor), false)

    const fixed = (value: engine.Color): engine.Rule => ({
      kind: "fixed",
      value,
    })
    let vividPlan = expectPlan(
      engine.updatePlanRule(dark, "menu", "control", fixed(vivid))
    )
    vividPlan = expectPlan(
      engine.updatePlanRule(vividPlan, "dialog", "control", fixed(customColor))
    )
    vividPlan = expectPlan(
      engine.updatePlanRule(
        vividPlan,
        "card",
        "control",
        fixed([100, 5, 280, 0.4])
      )
    )
    vividPlan = expectPlan(
      engine.updatePlanRule(
        vividPlan,
        "sidebar",
        "control",
        fixed([0, 5, 280, 0.4])
      )
    )

    const baseSummary = exportDtcgMode(dark, "dark")
    const vividSummary = exportDtcgMode(vividPlan, "dark")
    assert.equal(vividSummary.tokenCount, 105)
    assert.ok(vividSummary.gamutMappedCount > baseSummary.gamutMappedCount)
    const baseExport = dtcgDocumentSchema.parse(JSON.parse(baseSummary.content))
    const vividExport = dtcgDocumentSchema.parse(
      JSON.parse(vividSummary.content)
    )
    assert.deepEqual(vividExport.page, baseExport.page)
    assert.equal(vividExport.page.onPrimary.$value.hex, "#ffffff")
    assert.equal(vividExport.dialog.control.$value.hex, "#503a47")

    const mapped = vividExport.menu.control.$value
    assert.equal(mapped.hex, "#00615f")
    assert.equal(mapped.alpha, 0.3)
    assert.ok(
      mapped.components.every((channel) => channel >= 0 && channel <= 1)
    )
    assert.notEqual(
      mapped.hex,
      engine.formatPaintedHex(vivid, { alpha: false })
    )
    assert.equal(vividExport.card.control.$value.hex, "#ffffff")
    assert.equal(vividExport.sidebar.control.$value.hex, "#000000")
    assert.deepEqual(engine.matrix(vividPlan, "dark").menu.control, vivid)
  })

  it("writes the same sRGB HEX to DTCG as the CSS export for every token, in or out of gamut", () => {
    let plan = expectPlan(
      engine.updatePlanRule(dark, "menu", "control", {
        kind: "fixed",
        value: [50, 150, 240, 0.3],
      })
    )
    plan = expectPlan(
      engine.updatePlanRule(plan, "card", "primary", {
        kind: "fixed",
        value: [60, 120, 140, 1],
      })
    )
    const rows = engine.matrix(plan, "dark")
    const summary = exportDtcgMode(plan, "dark")
    const exported = dtcgDocumentSchema.parse(JSON.parse(summary.content))

    let gamutMapped = 0
    for (const zone of engine.zones) {
      for (const role of engine.roles) {
        const css = formatExportColor(engine.cssVal(rows[zone][role]), "hex")
        if (css.gamutMapped) gamutMapped++
        assert.equal(
          exported[zone]?.[role]?.$value.hex,
          css.value.slice(0, 7),
          `${zone} ${role}`
        )
      }
    }
    assert.ok(gamutMapped >= 2)
    assert.equal(summary.gamutMappedCount, gamutMapped)
    assert.equal(
      formatExportColor(engine.cssVal(rows.card.primary), "hex").gamutMapped,
      true
    )
  })

  /** Contrast pairs below target among the colors a DTCG file contains. */
  function belowTargetInFile(data: string) {
    const exported = dtcgDocumentSchema.parse(JSON.parse(data))
    const direct: engine.Tokens = {}
    for (const zone of engine.zones) {
      for (const role of engine.roles) {
        const value = exported[zone]?.[role]?.$value
        assert.ok(value, `${zone} ${role}`)
        const [r, g, b] = value.components
        direct[`tm-zone-${zone}-${engine.roleToKebab(role)}`] =
          `color(srgb ${r} ${g} ${b} / ${value.alpha ?? 1})`
      }
    }
    return auditContrast({
      colorMode: "generated",
      plan: dark,
      mode: "dark",
      edits: direct,
    }).totalFailed
  }

  it("counts DTCG contrast failures on the gamut-mapped colors the file contains", () => {
    // Out of sRGB, each lands on the other side of a target once mapped in
    // OKLCH than when each channel is clamped.
    const cases = [
      { role: "primary", value: [35, 120, 240, 1], belowTarget: 23 },
      { role: "muted", value: [50, 150, 240, 1], belowTarget: 24 },
    ] as const
    for (const { role, value, belowTarget } of cases) {
      const plan = expectPlan(
        engine.updatePlanRule(dark, "card", role, {
          kind: "fixed",
          value: [...value],
        })
      )
      const summary = exportDtcgMode(plan, "dark")
      assert.equal(summary.belowTarget, belowTarget, `card ${role}`)
      assert.equal(
        summary.belowTarget,
        belowTargetInFile(summary.content),
        `card ${role}`
      )
    }
  })

  it("keeps every built-in Preset's DTCG contrast counts equal to its Surface audit", () => {
    const names = Object.keys(themes)
    assert.equal(names.length, 23)
    for (const name of names) {
      const plans = seedPlans(themes[name], profiles[name])
      const { dtcg } = exportThemeFiles({
        theme: themes[name],
        plans,
        format: "oklch",
        surface: "page",
      })
      if (!dtcg) {
        assert.fail(`${name} dtcg`)
      }
      for (const mode of ["light", "dark"] as const) {
        const audit = auditContrast({
          colorMode: "generated",
          plan: plans[mode],
          mode,
        })
        assert.equal(
          dtcg[mode].belowTarget,
          audit.totalFailed,
          `${name} ${mode} below target`
        )
        assert.equal(
          dtcg[mode].unknownCount,
          audit.totalUnknown,
          `${name} ${mode} unknown`
        )
      }
    }
  })

  it("preserves resolveTheme cascade and surface-scope invariants (F1, F2, F5)", () => {
    const glassPlans = seedPlans(themes.Glass, profiles.Glass)
    const glassRest = resolveTheme(
      themes.Glass,
      { light: {}, dark: {} },
      glassPlans
    )
    assert.equal(
      glassRest.light["tm-surface-border"],
      themes.Glass.light["tm-surface-border"]
    )
    assert.equal(
      glassRest.dark["tm-surface-border"],
      themes.Glass.dark["tm-surface-border"]
    )
    const glassCardBorder = resolveTheme(
      themes.Glass,
      { light: {}, dark: {} },
      {
        light: expectPlan(
          engine.updatePlanRule(glassPlans.light, "card", "border", {
            kind: "fixed",
            value: [56, 83, 357, 1],
          })
        ),
        dark: glassPlans.dark,
      }
    )
    assert.equal(
      glassCardBorder.light["tm-card-border"],
      "var(--tm-zone-card-border)"
    )
    assert.equal(glassCardBorder.light["tm-dialog-border"], undefined)
    assert.equal(glassCardBorder.dark["tm-card-border"], "initial")
    assert.equal(
      glassCardBorder.dark["tm-surface-border"],
      themes.Glass.dark["tm-surface-border"]
    )

    const ecrinTokensBorder = resolveTheme(
      themes["Écrin"],
      { light: { border: "#ff1493" }, dark: {} },
      null
    )
    assert.equal(ecrinTokensBorder.light["tm-surface-border"], undefined)
    assert.equal(ecrinTokensBorder.dark["tm-surface-border"], "var(--primary)")

    const clayTokensHover = resolveTheme(
      themes.Clay,
      {
        light: {
          primary: "#ff1493",
          secondary: "#00aa44",
          destructive: "#ff6600",
        },
        dark: {},
      },
      null
    )
    assert.equal(clayTokensHover.light["tm-action-primary-hover"], undefined)
    assert.equal(clayTokensHover.light["tm-action-secondary-hover"], undefined)
    assert.equal(
      clayTokensHover.light["tm-action-destructive-hover"],
      undefined
    )
    assert.equal(
      clayTokensHover.dark["tm-action-primary-hover"],
      themes.Clay.dark["tm-action-primary-hover"]
    )

    const clayPlans = seedPlans(themes.Clay, profiles.Clay)
    const clayRest = resolveTheme(
      themes.Clay,
      { light: {}, dark: {} },
      clayPlans
    )
    assert.equal(clayRest.light["tm-outline-edge"], undefined)
    assert.equal(
      clayRest.light["tm-zone-card-outline-edge"],
      "var(--tm-zone-card-field-edge)"
    )
    const clayCardBorder = resolveTheme(
      themes.Clay,
      { light: {}, dark: {} },
      {
        light: expectPlan(
          engine.updatePlanRule(clayPlans.light, "card", "border", {
            kind: "fixed",
            value: [56, 83, 357, 1],
          })
        ),
        dark: clayPlans.dark,
      }
    )
    assert.equal(clayCardBorder.light["tm-zone-card-outline-edge"], undefined)
    assert.equal(
      clayCardBorder.light["tm-zone-dialog-outline-edge"],
      "var(--tm-zone-dialog-field-edge)"
    )
    assert.equal(
      clayCardBorder.dark["tm-zone-card-outline-edge"],
      "var(--tm-zone-card-field-edge)"
    )
    const linearRest = resolveTheme(
      themes.Linear,
      { light: {}, dark: {} },
      seedPlans(themes.Linear, profiles.Linear)
    )
    assert.equal(
      linearRest.light["tm-outline-edge"],
      themes.Linear.light["tm-outline-edge"]
    )
    assert.equal(
      linearRest.dark["tm-outline-edge"],
      themes.Linear.dark["tm-outline-edge"]
    )
  })
})
