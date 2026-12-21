import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import { describe, it } from "node:test"
import {
  NO_SHADOW,
  SCALE_BOUNDS,
  STANDARD_NON_TM_KEYS,
  colorKeys,
  isColorToken,
  isSafeCssValue,
  isTokenModeOwned,
  isZoneToken,
  roles,
  roleToKebab,
  validateTheme,
  validateTokenValue,
  zones,
  type CssBrowserCheck,
} from "../src/index.ts"
import {
  canHoldColorValue,
  isAxis,
  isLiteralCssColor,
  zoneTokenKeys,
} from "../src/tokenRules.ts"

describe("@themattic/theme pure token classification and allowlists", () => {
  it("classifies color tokens, width-edge tokens, expanded color tokens, and mode-specific tokens accurately", () => {
    for (const key of colorKeys) {
      assert.equal(
        isColorToken(key),
        true,
        `colorKey "${key}" must be classified as color token`
      )
      assert.equal(
        STANDARD_NON_TM_KEYS.has(key),
        true,
        `colorKey "${key}" must be in STANDARD_NON_TM_KEYS`
      )
      assert.equal(
        isTokenModeOwned(key),
        true,
        `colorKey "${key}" must be mode-specific`
      )
      assert.equal(
        canHoldColorValue(key),
        true,
        `colorKey "${key}" must hold color values`
      )
    }

    assert.equal(isColorToken("sidebar-border"), true)
    assert.equal(isColorToken("sidebar-ring"), true)
    assert.equal(isColorToken("tm-field-focus-edge"), true)
    assert.equal(isTokenModeOwned("tm-field-focus-edge"), true)
    assert.equal(isColorToken("tm-outline-edge"), true)
    assert.equal(isColorToken("tm-outline-base"), true)
    assert.equal(isColorToken("tm-outline-focus"), true)
    assert.equal(isColorToken("tm-button-expanded"), true)
    assert.equal(isColorToken("tm-action-expanded"), true)

    // Width/dimension edge tokens must NOT be misclassified as colors
    assert.equal(isColorToken("tm-control-edge"), false)
    assert.equal(isColorToken("tm-switch-edge"), false)
    assert.equal(isColorToken("tm-surface-width"), false)
    assert.equal(isColorToken("radius"), false)
    assert.equal(isColorToken("tm-card-space"), false)

    // Axes
    for (const axis of [
      "tm-spacing-x",
      "tm-spacing-y",
      "tm-padding-x",
      "tm-padding-y",
      "tm-gap-x",
      "tm-gap-y",
    ]) {
      assert.equal(isAxis(axis), true, `${axis} must be an axis`)
      assert.equal(canHoldColorValue(axis), false, `${axis} cannot hold color`)
      assert.equal(
        isTokenModeOwned(axis),
        false,
        `${axis} is shared across modes`
      )
    }
    assert.equal(isAxis("tm-spacing-z"), false)
    assert.equal(isAxis("spacing"), false)

    // Structural vs color-holding tokens
    assert.equal(canHoldColorValue("tm-scale"), false)
    assert.equal(canHoldColorValue("tm-control-scale"), false)
    assert.equal(canHoldColorValue("tm-frame-shape"), false)
    assert.equal(canHoldColorValue("tm-card-steps"), false)
    assert.equal(canHoldColorValue("radius"), false)
    assert.equal(canHoldColorValue("font-sans"), false)
    assert.equal(canHoldColorValue("tm-card-shadow"), false)
    assert.equal(canHoldColorValue("tm-focus-opacity"), false)
    assert.equal(canHoldColorValue("tm-field-invalid-border"), true)
    assert.equal(canHoldColorValue("tm-custom-unmapped"), true)

    // Mode-specific non-color tokens vs shared geometry
    assert.equal(isTokenModeOwned("tm-card-image"), true)
    assert.equal(isTokenModeOwned("tm-card-blur"), true)
    assert.equal(isTokenModeOwned("tm-card-opacity"), true)
    assert.equal(isTokenModeOwned("tm-finish-frame"), true)
    assert.equal(isTokenModeOwned("tm-card-rule"), true)
    assert.equal(isTokenModeOwned("tm-page-period"), true)
    assert.equal(isTokenModeOwned("shadow-md"), true)
    assert.equal(isTokenModeOwned("tm-card-shadow"), true)
    assert.equal(isTokenModeOwned("tm-surface-opacity"), true)
    assert.equal(isTokenModeOwned("tm-card-space"), false)
    assert.equal(isTokenModeOwned("radius"), false)
    assert.equal(isTokenModeOwned("tm-scale"), false)
    assert.equal(isTokenModeOwned("font-sans"), false)

    assert.deepEqual(SCALE_BOUNDS, {
      page: { min: 80, max: 125 },
      control: { min: 50, max: 150 },
    })
  })

  it("enumerates all 130 canonical --tm-zone-* token keys and rejects unknown surfaces or roles", () => {
    const expectedSurfaces = [...zones, "custom"]
    const expectedRoles = [...roles.map(roleToKebab), "outline-edge"]
    assert.equal(
      zoneTokenKeys.length,
      expectedSurfaces.length * expectedRoles.length + 2
    )
    assert.equal(new Set(zoneTokenKeys).size, zoneTokenKeys.length)

    for (const surface of expectedSurfaces) {
      for (const role of expectedRoles) {
        const key = `tm-zone-${surface}-${role}`
        assert.equal(isZoneToken(key), true, `expected valid zone key ${key}`)
        assert.equal(isColorToken(key), true, `zone key ${key} must be color`)
      }
    }
    assert.equal(isZoneToken("tm-zone-accent-foreground"), true)
    assert.equal(isZoneToken("tm-zone-sidebar-accent-foreground"), true)

    assert.equal(isZoneToken("tm-zone-bogus-surface"), false)
    assert.equal(isZoneToken("tm-zone-card-bogus"), false)
    assert.equal(isZoneToken("tm-zone-page-actionHover"), false)
    assert.equal(isZoneToken("primary"), false)
    assert.equal(isZoneToken("tm-card-fill"), false)
  })

  it("recognizes literal CSS colors including named and CSS Color 4 formats while excluding transparent and dynamic expressions", () => {
    for (const literal of [
      "#fff",
      "#2563eb",
      "#2563eb80",
      "rgb(12, 34, 56)",
      "rgba(12, 34, 56, 0.5)",
      "hsl(220 50% 50%)",
      "hsla(220, 50%, 50%, 0.5)",
      "lch(50% 40 200)",
      "oklch(0.62 0.2 250)",
      "lab(50 20 -30)",
      "oklab(0.6 0.1 -0.1)",
      "hwb(120 10% 20%)",
      "color(display-p3 1 0.5 0)",
      "red",
      "rebeccapurple",
      "Crimson",
      "  steelblue  ",
    ]) {
      assert.equal(
        isLiteralCssColor(literal),
        true,
        `expected literal CSS color: ${literal}`
      )
    }

    for (const nonLiteral of [
      "transparent",
      "TRANSPARENT",
      "currentcolor",
      "currentColor",
      "initial",
      "inherit",
      "var(--primary)",
      "color-mix(in oklch, var(--primary) 50%, transparent)",
      "light-dark(white, black)",
      "500",
      "deadbeef",
      "fff",
      "1px",
      "none",
      "",
      "   ",
    ]) {
      assert.equal(
        isLiteralCssColor(nonLiteral),
        false,
        `expected non-literal CSS value: ${nonLiteral}`
      )
    }
  })
})

describe("@themattic/theme validateTokenValue and CssBrowserCheck seam", () => {
  it("enforces pure semantic validation rules in Node without DOM globals", () => {
    // Rejects bare hex and invalid color strings for color & border-color tokens
    for (const token of [
      "primary",
      "background",
      "border",
      "sidebar-border",
      "sidebar-ring",
      "tm-field-invalid-border",
      "tm-field-focus-edge",
    ]) {
      assert.equal(validateTokenValue(token, "500"), undefined)
      assert.equal(validateTokenValue(token, "deadbeef"), undefined)
      assert.equal(validateTokenValue(token, "fff"), undefined)
      assert.equal(validateTokenValue(token, "not-a-color"), undefined)
      assert.equal(validateTokenValue(token, "#2563eb"), "#2563eb")
      assert.equal(
        validateTokenValue(token, "oklch(0.62 0.2 250)"),
        "oklch(0.62 0.2 250)"
      )
      assert.equal(validateTokenValue(token, "rebeccapurple"), "rebeccapurple")
      assert.equal(validateTokenValue(token, "transparent"), "transparent")
      assert.equal(validateTokenValue(token, "currentcolor"), "currentcolor")
      assert.equal(
        validateTokenValue(
          token,
          "color-mix(in oklab, var(--primary) 40%, transparent)"
        ),
        "color-mix(in oklab, var(--primary) 40%, transparent)"
      )
      assert.equal(validateTokenValue(token, "var(--ring)"), "var(--ring)")
    }

    // Rejects invalid keys and unsafe CSS declarations
    assert.equal(validateTokenValue("_tm-internal", "1px"), undefined)
    assert.equal(validateTokenValue("studio-bg", "#000"), undefined)
    assert.equal(validateTokenValue("constructor", "#000"), undefined)
    assert.equal(validateTokenValue("radius", "12px; color: red"), undefined)
    assert.equal(validateTokenValue("primary", "rgb(1, 2, 3"), undefined)
    assert.equal(
      validateTokenValue("tm-page-image", "url(https://evil.test/a.png)"),
      undefined
    )

    // Enum tokens
    assert.equal(validateTokenValue("tm-finish-frame", "block"), "block")
    assert.equal(validateTokenValue("tm-finish-frame", "flex"), undefined)
    assert.equal(validateTokenValue("tm-frame-shape", "cut"), "cut")
    assert.equal(validateTokenValue("tm-frame-shape", "triangle"), undefined)
    assert.equal(validateTokenValue("tm-frame-style", "dashed"), "dashed")
    assert.equal(validateTokenValue("tm-frame-style", "wavy"), undefined)

    // SCALE_BOUNDS & fromField normalization
    assert.equal(validateTokenValue("tm-scale", "100%"), "100%")
    assert.equal(validateTokenValue("tm-scale", "80%"), "80%")
    assert.equal(validateTokenValue("tm-scale", "125%"), "125%")
    assert.equal(validateTokenValue("tm-scale", "79%"), undefined)
    assert.equal(validateTokenValue("tm-scale", "999%"), undefined)
    assert.equal(validateTokenValue("tm-scale", "100"), undefined)
    assert.equal(
      validateTokenValue("tm-scale", "100", { fromField: true }),
      "100%"
    )
    assert.equal(validateTokenValue("tm-control-scale", "1.25"), "1.25")
    assert.equal(validateTokenValue("tm-control-scale", "0.5"), "0.5")
    assert.equal(validateTokenValue("tm-control-scale", "1.5"), "1.5")
    assert.equal(validateTokenValue("tm-control-scale", "0.4"), undefined)
    assert.equal(validateTokenValue("tm-control-scale", "1.6"), undefined)
    assert.equal(validateTokenValue("tm-control-scale", "100%"), undefined)

    // Axes & card-steps
    assert.equal(validateTokenValue("tm-spacing-x", "initial"), "initial")
    assert.equal(validateTokenValue("tm-spacing-x", "8px"), "8px")
    assert.equal(validateTokenValue("tm-spacing-x", "0.5rem"), "0.5rem")
    assert.equal(
      validateTokenValue("tm-spacing-x", "12", { fromField: true }),
      "12px"
    )
    assert.equal(validateTokenValue("tm-spacing-x", "-4px"), undefined)
    assert.equal(validateTokenValue("tm-spacing-x", "2em"), undefined)
    assert.equal(validateTokenValue("tm-card-steps", "4"), "4")
    assert.equal(validateTokenValue("tm-card-steps-sm", "2.5"), "2.5")
    assert.equal(validateTokenValue("tm-card-steps", "4px"), undefined)

    // Forbidden initial fallback-tail resets vs allowed initial
    for (const forbidden of [
      "radius",
      "spacing",
      "tm-control-height",
      "tm-control-height-sm",
      "tm-control-radius",
      "tm-field-padding",
      "tm-action-padding",
      "tm-focus-opacity",
      "tm-focus-width",
      "tm-switch-width",
      "tm-switch-height",
      "tm-thumb",
      "tm-thumb-sm",
    ]) {
      assert.equal(
        validateTokenValue(forbidden, "initial"),
        undefined,
        `${forbidden} must forbid initial reset`
      )
    }
    assert.equal(validateTokenValue("primary", "INITIAL"), "initial")
    assert.equal(validateTokenValue("tm-card-radius", "initial"), "initial")

    // NO_SHADOW normalization
    assert.equal(validateTokenValue("tm-card-shadow", "none"), NO_SHADOW)
    assert.equal(validateTokenValue("shadow-md", "NONE"), NO_SHADOW)

    // Opacity & unitless shadow-opacity
    assert.equal(validateTokenValue("tm-focus-opacity", "60%"), "60%")
    assert.equal(
      validateTokenValue("tm-focus-opacity", "60", { fromField: true }),
      "60%"
    )
    assert.equal(validateTokenValue("tm-focus-opacity", "101%"), undefined)
    assert.equal(validateTokenValue("tm-focus-opacity", "0.6"), undefined)
    assert.equal(validateTokenValue("shadow-opacity", "0.25"), "0.25")
    assert.equal(validateTokenValue("shadow-opacity", "25%"), "25%")
    assert.equal(validateTokenValue("shadow-opacity", "1.5"), undefined)
    assert.equal(validateTokenValue("shadow-opacity", "120%"), undefined)
  })

  it("delegates browser CSS.supports and declaration probing through an injected CssBrowserCheck without mutating globals", () => {
    const probedValues: string[] = []
    const supportedCalls: Array<[string, string]> = []
    const fakeBrowserCheck: CssBrowserCheck = {
      probeDeclaration(value) {
        probedValues.push(value)
        return !value.includes("bad-probe")
      },
      supportsProperty(prop, value) {
        supportedCalls.push([prop, value])
        const trimmed = value.trim()
        const isNegative = /^-/.test(trimmed)
        const isLength = /^-?(?:\d*\.?\d+(?:px|rem|em)|0)$/.test(trimmed)
        if (prop === "padding-left") return isLength && !isNegative
        if (prop === "margin-left") return isLength
        if (prop === "box-shadow") return trimmed !== "not a shadow"
        return true
      },
    }

    // Signed shadow offsets and spread accept negatives; shadow-blur stays non-negative
    for (const token of [
      "shadow-x",
      "shadow-y",
      "shadow-spread",
      "shadow-offset-x",
      "shadow-offset-y",
    ]) {
      assert.equal(
        validateTokenValue(token, "-1px", { browserCheck: fakeBrowserCheck }),
        "-1px"
      )
      assert.equal(
        validateTokenValue(token, "-2.5rem", {
          browserCheck: fakeBrowserCheck,
        }),
        "-2.5rem"
      )
      assert.equal(
        validateTokenValue(token, "-2", {
          fromField: true,
          browserCheck: fakeBrowserCheck,
        }),
        "-2px"
      )
      assert.equal(
        validateTokenValue(token, "4", {
          fromField: true,
          browserCheck: fakeBrowserCheck,
        }),
        "4px"
      )
    }
    assert.equal(
      validateTokenValue("shadow-blur", "-1px", {
        browserCheck: fakeBrowserCheck,
      }),
      undefined
    )
    assert.equal(
      validateTokenValue("shadow-blur", "-2", {
        fromField: true,
        browserCheck: fakeBrowserCheck,
      }),
      undefined
    )
    assert.equal(
      validateTokenValue("shadow-blur", "4px", {
        browserCheck: fakeBrowserCheck,
      }),
      "4px"
    )
    assert.equal(
      validateTokenValue("shadow-blur", "4", {
        fromField: true,
        browserCheck: fakeBrowserCheck,
      }),
      "4px"
    )
    assert.equal(
      validateTokenValue("shadow-md", "not a shadow", {
        browserCheck: fakeBrowserCheck,
      }),
      undefined
    )

    // Simple values without quotes/parens/brackets skip probeDeclaration
    assert.equal(probedValues.length, 0)
    assert.equal(
      validateTokenValue("font-sans", '"Inter Variable", sans-serif', {
        browserCheck: fakeBrowserCheck,
      }),
      '"Inter Variable", sans-serif'
    )
    assert.deepEqual(probedValues, ['"Inter Variable", sans-serif'])
    assert.equal(
      validateTokenValue("tm-page-image", "linear-gradient(bad-probe, red)", {
        browserCheck: fakeBrowserCheck,
      }),
      undefined
    )
    assert.deepEqual(probedValues, [
      '"Inter Variable", sans-serif',
      "linear-gradient(bad-probe, red)",
    ])
    assert.ok(supportedCalls.some(([prop]) => prop === "margin-left"))
    assert.ok(supportedCalls.some(([prop]) => prop === "padding-left"))
  })

  it("applies the canonical delimiter-probe policy inside isSafeCssValue when a CssBrowserCheck is provided", () => {
    const probed: string[] = []
    const check: Pick<CssBrowserCheck, "probeDeclaration"> = {
      probeDeclaration(value) {
        probed.push(value)
        return !value.includes("bad-probe")
      },
    }

    // Without browserCheck, pure-JS syntax checks accept balanced delimiter values
    assert.equal(isSafeCssValue("rgb(bad-probe)"), true)
    assert.deepEqual(probed, [])

    // Simple values without quotes, parens, or brackets skip probeDeclaration
    assert.equal(isSafeCssValue("  #2563eb  ", check), true)
    assert.equal(isSafeCssValue("0 1px 2px red", check), true)
    assert.deepEqual(probed, [])

    // Syntax-unsafe values fail before invoking probeDeclaration
    assert.equal(isSafeCssValue("rgb(1, 2, 3", check), false)
    assert.equal(isSafeCssValue("rgb(1, 2, 3); color: red", check), false)
    assert.deepEqual(probed, [])

    // Balanced values with quotes, parens, or brackets probe trimmed values
    assert.equal(isSafeCssValue("  rgb(10 20 30 / 50%)  ", check), true)
    assert.equal(isSafeCssValue('"Inter Variable", sans-serif', check), true)
    assert.equal(isSafeCssValue("'single-quoted'", check), true)
    assert.equal(isSafeCssValue("grid-area[0]", check), true)
    assert.equal(isSafeCssValue("rgb(bad-probe)", check), false)
    assert.deepEqual(probed, [
      "rgb(10 20 30 / 50%)",
      '"Inter Variable", sans-serif',
      "'single-quoted'",
      "grid-area[0]",
      "rgb(bad-probe)",
    ])
  })

  it("normalizes initial case-insensitively across frame enums and axis tokens while rejecting non-resettable keys", () => {
    for (const key of [
      "tm-finish-frame",
      "tm-card-frame",
      "tm-dialog-frame",
      "tm-frame-shape",
      "tm-frame-style",
      "tm-spacing-x",
      "tm-padding-y",
      "tm-gap-x",
    ]) {
      assert.equal(
        validateTokenValue(key, "INITIAL"),
        "initial",
        `expected --${key}: INITIAL to normalize to "initial"`
      )
      assert.equal(
        validateTokenValue(key, "  Initial  "),
        "initial",
        `expected --${key}: Initial to normalize to "initial"`
      )
    }

    for (const key of [
      "tm-scale",
      "tm-control-scale",
      "tm-card-steps",
      "tm-card-steps-sm",
      "radius",
      "spacing",
    ]) {
      assert.equal(
        validateTokenValue(key, "INITIAL"),
        undefined,
        `expected --${key}: INITIAL to be rejected`
      )
    }
  })

  it("tightens CSS color expressions to reject malformed var() wrappers while accepting valid functional, relative, and border-color forms", () => {
    for (const invalid of [
      "totally-broken var(--x)",
      "var(--x) totally-broken",
      "var(--x) var(--y)",
      "var(not-a-prop)",
      "var()",
      "var(--x foo)",
      "VAR (--x)",
      "totally-broken color-mix(in oklab, red, blue)",
      "color-mix(in oklab, red, blue) extra",
      "color-mix()",
      "light-dark()",
      "unknown-fn(var(--x))",
      "rgb(from var(--a) r g b / 0.5) trailing",
      "rgb(1px 2px 3px)",
      "rgb(totally broken)",
      "red blue",
    ]) {
      assert.equal(
        validateTokenValue("primary", invalid),
        undefined,
        `expected primary to reject ${JSON.stringify(invalid)}`
      )
    }

    for (const invalidBorder of [
      "totally-broken var(--x)",
      "transparent transparent totally-broken transparent",
      "red blue green yellow purple",
    ]) {
      assert.equal(
        validateTokenValue("tm-field-focus-edge", invalidBorder),
        undefined,
        `expected tm-field-focus-edge to reject ${JSON.stringify(invalidBorder)}`
      )
    }

    for (const valid of [
      "var(--x)",
      "var(--_tm-zone-ring, var(--ring))",
      "VAR(--primary, #fff)",
      "color-mix(in oklab, var(--primary) 40%, transparent)",
      "light-dark(white, black)",
      "rgb(from var(--a) r g b / 0.5)",
      "oklch(from var(--a) l c h)",
      "oklch(from var(--a) calc(l + 0.1) c h / 0.8)",
      "color(display-p3 from var(--a) r g b)",
      "rgb(var(--r) var(--g) var(--b))",
      "RGB(255, 0, 128)",
      "OKLCH(0.5 0.1 240)",
      "rgb(none 128 0)",
    ]) {
      assert.equal(
        validateTokenValue("primary", valid),
        valid,
        `expected primary to accept ${JSON.stringify(valid)}`
      )
    }

    assert.equal(
      validateTokenValue(
        "tm-field-focus-edge",
        "transparent transparent var(--ring) transparent"
      ),
      "transparent transparent var(--ring) transparent"
    )
    assert.equal(
      validateTokenValue(
        "tm-field-invalid-border",
        "transparent transparent color-mix(in oklab, var(--destructive) 50%, transparent) transparent"
      ),
      "transparent transparent color-mix(in oklab, var(--destructive) 50%, transparent) transparent"
    )
    assert.equal(
      validateTokenValue(
        "tm-tab-active-border",
        "transparent transparent var(--primary)"
      ),
      "transparent transparent var(--primary)"
    )
    assert.equal(
      validateTokenValue(
        "tm-chart-alt-fill",
        "linear-gradient(180deg, var(--chart-2), color-mix(in srgb, var(--chart-2) 58%, var(--primary)))"
      ),
      "linear-gradient(180deg, var(--chart-2), color-mix(in srgb, var(--chart-2) 58%, var(--primary)))"
    )
  })

  it("accepts CSS Color 4/5 relative colors, calc() channels, and wide-RGB color() spaces while rejecting malformed embedded var() calls and multi-value CSS-wide border keywords", () => {
    for (const valid of [
      "oklch(from color-mix(in oklab, red, blue) l c h)",
      "oklch(from light-dark(white, black) l c h)",
      "rgb(from #ff0000 r g b / 0.5)",
      "oklch(from red calc(l + 0.1) c h)",
      "hsl(from currentcolor h s l / 0.5)",
      "oklch(calc(0.5 + 0.1) 0.1 240)",
      "rgb(calc(100 + 55), 0, 128)",
      "hsl(var(--primary) / 0.5)",
      "rgba(var(--rgb-triplet), 0.5)",
      "color(rec2020 0.5 0.5 0.5)",
      "color(a98-rgb 0.2 0.4 0.6 / 50%)",
      "color(prophoto-rgb 0.5 none 0.5 / none)",
      "color(from red rec2020 r g b / 0.5)",
      "color(from var(--a) display-p3 r g b)",
      "color(from #ff0000 xyz-d65 x y z / alpha)",
    ]) {
      assert.equal(
        validateTokenValue("primary", valid),
        valid,
        `expected primary to accept ${JSON.stringify(valid)}`
      )
    }

    for (const invalid of [
      "totally-broken var(--x)",
      "rgb(my-var(--x))",
      "rgb(foo_var(--x))",
      "rgb(var(--x foo))",
      "rgb(var())",
      "rgb(var(not-a-prop))",
      "rgb(var(--a, var(--b foo)))",
      "var(--a, var(--b foo))",
      "color-mix(in oklab, var(--x foo), red)",
      "color-mix(in oklab, my-var(--x), red)",
      "color-mix(in oklab, initial, red)",
      "color-mix(in oklab, totally broken, red)",
      "light-dark(var(--x foo), black)",
      "light-dark(my-var(--x), black)",
      "light-dark(initial, black)",
      "rgb(from initial r g b)",
      "rgb(from inherit r g b)",
      "rgb(from not-a-color r g b)",
      "oklch(from red)",
      "rgb(from red r g b extra)",
      "oklch(calc() 0.1 240)",
      "oklch(calc(1px + 2px) 0.1 240)",
      "oklch(calc(l + 0.1) 0.1 240)",
      "rgb(calc(my-var(--x)) 0 0)",
      "color(unknown-space 0.5 0.5 0.5)",
      "color(rec2020 1px 2px 3px)",
      "rgb(255 0)",
    ]) {
      assert.equal(
        validateTokenValue("primary", invalid),
        undefined,
        `expected primary to reject ${JSON.stringify(invalid)}`
      )
    }

    // Sole CSS-wide keywords stay valid for border-color, but multi-value shorthands must reject them
    assert.equal(
      validateTokenValue("tm-field-focus-edge", "initial"),
      "initial"
    )
    assert.equal(
      validateTokenValue("tm-field-focus-edge", "inherit"),
      "inherit"
    )
    for (const invalidBorder of [
      "initial red",
      "red initial",
      "inherit transparent",
      "transparent inherit",
      "unset red",
      "revert red",
      "revert-layer red",
      "transparent initial transparent transparent",
    ]) {
      assert.equal(
        validateTokenValue("tm-field-focus-edge", invalidBorder),
        undefined,
        `expected tm-field-focus-edge to reject ${JSON.stringify(invalidBorder)}`
      )
    }
  })

  it("validates adversarial long numeric token inputs in linear time without ReDoS backtracking", () => {
    // Valid fractional forms still pass
    assert.equal(validateTokenValue("tm-control-scale", ".75"), ".75")
    assert.equal(validateTokenValue("tm-spacing-x", ".5rem"), ".5rem")
    assert.equal(
      validateTokenValue("tm-spacing-x", ".5", { fromField: true }),
      ".5px"
    )
    assert.equal(validateTokenValue("tm-card-steps", ".5"), ".5")
    assert.equal(validateTokenValue("shadow-opacity", ".25"), ".25")
    assert.equal(validateTokenValue("shadow-opacity", ".5%"), ".5%")
    assert.equal(validateTokenValue("tm-focus-opacity", ".5%"), ".5%")
    assert.equal(
      validateTokenValue("shadow-x", "-.5", { fromField: true }),
      "-.5px"
    )

    const longDigits = "1".repeat(10_000) + "a"
    const longDotted = "1".repeat(500) + "." + "1".repeat(500) + "a"
    const t0 = performance.now()
    for (const bad of [longDigits, longDotted]) {
      assert.equal(validateTokenValue("tm-scale", bad), undefined)
      assert.equal(validateTokenValue("tm-control-scale", bad), undefined)
      assert.equal(
        validateTokenValue("tm-spacing-x", bad, { fromField: true }),
        undefined
      )
      assert.equal(validateTokenValue("tm-spacing-x", bad + "px"), undefined)
      assert.equal(validateTokenValue("tm-card-steps", bad), undefined)
      assert.equal(validateTokenValue("shadow-opacity", bad), undefined)
      assert.equal(validateTokenValue("shadow-opacity", bad + "%"), undefined)
      assert.equal(
        validateTokenValue("tm-focus-opacity", bad, { fromField: true }),
        undefined
      )
      assert.equal(validateTokenValue("tm-focus-opacity", bad + "%"), undefined)
      assert.equal(
        validateTokenValue("shadow-x", "-" + bad, { fromField: true }),
        "-" + bad
      )
    }
    const elapsedMs = performance.now() - t0
    assert.ok(
      elapsedMs < 100,
      `numeric validation took ${elapsedMs.toFixed(1)} ms; expected linear time (< 100 ms)`
    )
  })
})

describe("@themattic/theme validateTheme", () => {
  it("accepts valid light/dark Themes and returns discriminated failures for schema, own __proto__, invalid keys, and unsafe CSS values", () => {
    const valid = validateTheme({
      light: { background: "#ffffff", primary: "#2563eb" },
      dark: { background: "#09090b", primary: "#60a5fa" },
    })
    assert.equal(valid.ok, true)
    if (valid.ok) {
      assert.equal(valid.theme.light.primary, "#2563eb")
      assert.equal(valid.theme.dark.primary, "#60a5fa")
    }

    // Schema errors
    for (const malformed of [
      null,
      "not-an-object",
      { light: {} },
      { light: {}, dark: {}, extra: {} },
      { light: { background: 42 }, dark: {} },
      JSON.parse('{"light":{},"dark":{},"__proto__":{}}'),
      JSON.parse('{"light":{"__proto__":123},"dark":{}}'),
    ]) {
      const res = validateTheme(malformed)
      assert.equal(res.ok, false)
      if (!res.ok) {
        assert.equal(res.kind, "schema")
        assert.ok(res.message.length > 0)
      }
    }

    // Raw own __proto__ string key caught before Zod z.record strips it
    const protoTheme = JSON.parse(
      '{"light":{"__proto__":"#fff","background":"#000"},"dark":{}}'
    )
    const protoRes = validateTheme(protoTheme)
    assert.equal(protoRes.ok, false)
    if (!protoRes.ok) {
      assert.equal(protoRes.kind, "invalid-key")
      if (protoRes.kind === "invalid-key") {
        assert.equal(protoRes.mode, "light")
        assert.equal(protoRes.key, "__proto__")
        assert.match(protoRes.message, /--__proto__/)
      }
    }

    // Invalid token keys (_tm-*, studio-*, constructor, uppercase)
    for (const badKey of ["_tm-leak", "studio-bg", "constructor", "Primary"]) {
      const res = validateTheme({ light: {}, dark: { [badKey]: "#fff" } })
      assert.equal(res.ok, false)
      if (!res.ok) {
        assert.equal(res.kind, "invalid-key")
        if (res.kind === "invalid-key") {
          assert.equal(res.mode, "dark")
          assert.equal(res.key, badKey)
        }
      }
    }

    // Unsafe CSS values
    const unsafeRes = validateTheme({
      light: { background: "#fff; color: red" },
      dark: {},
    })
    assert.equal(unsafeRes.ok, false)
    if (!unsafeRes.ok) {
      assert.equal(unsafeRes.kind, "unsafe-value")
      if (unsafeRes.kind === "unsafe-value") {
        assert.equal(unsafeRes.mode, "light")
        assert.equal(unsafeRes.key, "background")
        assert.equal(unsafeRes.value, "#fff; color: red")
      }
    }
  })
})
