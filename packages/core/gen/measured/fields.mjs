import {
  colorMix,
  md,
  spacedStep,
  TW_SHADOW_XS,
  x2,
  x3,
  x4,
  xl,
} from "../css-helpers.mjs"

/** @param {number} percent */
const inputMix = (percent) => colorMix("var(--input)", percent)

/**
 * Stage 1 of the measured-theme pipeline: establish root radius relationships,
 * stock field fills/paddings/insets, and badge metrics.
 *
 * @param {string} name
 * @param {Record<string, string>} light
 * @param {Record<string, string>} dark
 */
export function fieldTheme(name, light, dark) {
  /**
   * @param {string} key
   * @param {string} value
   * @param {Record<string, string>} [target]
   */
  function set(key, value, target = light) {
    target["tm-" + key] = value
  }
  const compact = name === "Mira" || name === "Lyra"
  const soft = name === "Rhea" || name === "Luma"
  // Keep the relationship to the root radius, including the stock caps.
  if (name === "Nova") {
    set("control-radius", "var(--radius)")
    set("button-radius-xs", "min(10px, " + md + ")")
    set("button-radius-sm", "min(12px, " + md + ")")
    set("select-base-radius-sm", "min(10px, " + md + ")")
  }
  if (name === "Mira" || name === "Vega") set("control-radius", md)
  if (["Nova", "Vega", "Linear"].includes(name)) set("card-radius", xl)
  if (name === "Linear") {
    set("select-base-radius", "var(--radius)")
    set("toggle-radius", "var(--radius)")
  }
  if (compact) {
    const type = name === "Mira" ? "sm" : "xs"
    set("field-mobile-size", "var(--text-" + type + ")")
    set("field-mobile-leading", "var(--text-" + type + "--line-height)")
  }
  if (name === "Mira") {
    set("card-radius", "var(--radius)")
    set("button-radius-xs", "max(0px, calc(var(--radius) - 4px))")
    set("field-fill", inputMix(20))
    set("field-fill", inputMix(30), dark)
    set("input-padding-y", spacedStep(0.5))
    set("select-padding-y", spacedStep(1.5))
    set("native-select-padding-y", spacedStep(0.5))
    set("native-select-inset", spacedStep(6))
    set("native-select-size-sm", "0.625rem")
    set("badge-radius", "9999px")
    set("badge-size", "0.625rem")
  }
  if (compact) set("field-invalid-width", name === "Mira" ? "2px" : "1px")
  if (["Sera", "Mira"].includes(name)) {
    set("select-icon-size", spacedStep(3.5))
    set("badge-leading", name === "Mira" ? "1.625" : "1.4285714286")
  }
  if (name === "Mira") {
    set("addon-gap", spacedStep(1))
    set("badge-outline-fill", inputMix(20))
    set("badge-outline-fill", inputMix(30), dark)
  }
  if (name === "Maia") set("badge-outline-fill", inputMix(30))
  if (["Mira", "Luma", "Maia", "Sera"].includes(name))
    set("addon-inset", spacedStep(2))
  if (["Luma", "Maia", "Sera"].includes(name))
    set("addon-padding-y", spacedStep(3))
  if (["Luma", "Sera"].includes(name))
    set("group-textarea-inset", spacedStep(2.5))
  if (name === "Vega") {
    set("field-shadow", TW_SHADOW_XS)
    set("field-disabled-fill", inputMix(30), dark)
  }
  if (soft) {
    set("field-border", "transparent")
    set("field-fill", inputMix(50))
    set("badge-radius", name === "Rhea" ? x2 : x3)
  }
  if (name === "Rhea") {
    set("control-radius", x2)
    set("card-radius", "min(24px, " + x4 + ")")
    set("native-select-padding", spacedStep(2.5))
  }
  if (name === "Luma") {
    set("control-radius", x4)
    set("card-radius", x4)
    set("input-radius", x3)
    set("select-base-radius", x3)
    set("toggle-radius", x3)
    set("textarea-radius", x2)
    set("group-radius", x4)
  }
  if (name === "Maia") {
    set("control-radius", x4)
    set("card-radius", x2)
    set("textarea-radius", xl)
    set("field-fill", inputMix(30))
  }
  if (soft || name === "Maia") set("select-base-padding-end", spacedStep(3))
  if (["Luma", "Maia", "Sera"].includes(name))
    set("textarea-padding-y", spacedStep(3))
  if (["Vega", "Rhea", "Luma", "Maia"].includes(name))
    set("native-select-padding-y-sm", "var(--spacing)")
  if (name === "Lyra" || name === "Sera") set("badge-radius", "0px")
  if (name === "Sera") {
    set("field-border", "transparent")
    set("field-bottom-border", "var(--input)")
    set("field-fill", "transparent")
    set("select-dark-hover", "transparent")
    set("select-base-padding-end", "0px")
    set("native-select-padding-y", spacedStep(2))
    set("native-select-padding-y-sm", spacedStep(2))
    set("field-invalid-width", "0px")
    set("field-focus-edge", "transparent transparent var(--ring) transparent")
    set(
      "field-invalid-border",
      "transparent transparent var(--destructive) transparent"
    )
    set(
      "field-invalid-border",
      "transparent transparent " +
        colorMix("var(--destructive)", 50) +
        " transparent",
      dark
    )
    for (const k of ["primary", "secondary", "destructive"])
      set("badge-" + k + "-fill", "transparent")
    for (const k of ["primary", "link"])
      set("badge-" + k + "-foreground", "var(--foreground)")
    for (const k of ["secondary", "ghost"])
      set("badge-" + k + "-foreground", "var(--muted-foreground)")
    set("badge-height", "auto")
    set("badge-gap", spacedStep(1.5))
    for (const k of ["padding", "inset", "edge"]) set("badge-" + k, "0px")
    set("badge-size", "0.625rem")
    set("badge-weight", "600")
    set("badge-case", "uppercase")
    set("badge-tracking", "0.1em")
  }

  if (!["Linear", "Nova", "Lyra"].includes(name)) {
    set(
      "field-disabled-fill",
      light["tm-field-fill"] ? "var(--tm-field-fill)" : "transparent"
    )
  }
}
