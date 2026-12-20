import { TW_SHADOW_XS, unit, x3 } from "../css-helpers.mjs"

/**
 * Stage 2 of the measured-theme pipeline: promote `tm-button-radius-{xs,sm}`
 * (including caps set during stage 1 `fieldTheme`) to `tm-action-radius-*`,
 * and resolve stock action, toggle, switch, and dark-mode outline overrides.
 *
 * @param {string} name
 * @param {Record<string, string>} light
 * @param {Record<string, string>} dark
 */
export function actionTheme(name, light, dark) {
  /**
   * @param {string} key
   * @param {string} value
   * @param {Record<string, string>} [mode]
   */
  function set(key, value, mode = light) {
    mode["tm-" + key] = value
  }
  for (const size of ["xs", "sm"]) {
    const old = "tm-button-radius-" + size
    if (light[old] != null) {
      set("action-radius-" + size, light[old])
      delete light[old]
    }
  }
  if (name === "Linear") {
    set("button-clip", "border-box")
    set("action-inset-sm", "2px")
    set("action-inset-xs", "2px")
    set("action-inset", "2px")
    set("action-inset-lg", "2px")
  }
  for (const size of ["sm", "xs"]) {
    const key = "tm-action-leading-" + size
    if ((size === "sm" && name === "Nova") || name === "Mira") delete light[key]
    else light[key] ??= "var(--tm-action-leading)"
  }
  if (name === "Mira") {
    set("group-radius-xs", "calc(var(--radius) - 4px)")
    set("action-button-leading-sm", "var(--tm-action-leading)")
    set("toggle-size-sm", "0.625rem")
    set("toggle-base-leading", "1.3333333333")

    set("button-gap", unit(1))
    set("action-inset-sm", unit(0.5))
    set("button-svg-xs", unit(2.5))
    set("button-svg-sm", unit(3))
    set("button-svg", unit(3.5))
    set("icon-svg-xs", unit(2.5))
    set("icon-svg-sm", unit(3))
    set("icon-svg", unit(3.5))
    set("toggle-svg-sm", unit(3))
    set("action-invalid-width", "2px")
  }
  if (name === "Lyra") set("action-invalid-width", "1px")
  if (!["Nova", "Mira", "Linear"].includes(name))
    set("toggle-svg-sm", unit(name === "Sera" ? 3.5 : 4))
  if (["Vega", "Rhea", "Luma", "Maia"].includes(name))
    set("button-svg-sm", unit(4))
  if (name === "Vega") {
    set("action-outline-shadow", TW_SHADOW_XS)
    set("switch-shadow", TW_SHADOW_XS)
  }
  if (name === "Rhea") set("toggle-base-padding", unit(2.5))
  if (["Rhea", "Luma", "Maia"].includes(name)) set("action-inset-lg", unit(1))
  if (["Luma", "Maia"].includes(name)) set("toggle-group-padding", unit(3))
  if (["Rhea", "Luma", "Maia", "Sera"].includes(name))
    set("toggle-group-rest-radius", "0px")
  if (name === "Maia") set("toggle-group-radius", x3)
  if (name === "Sera") {
    set("button-svg", unit(3.5))
    set("button-svg-lg", unit(3.5))
    set("toggle-svg", unit(3.5))
    set("toggle-svg-lg", unit(3.5))
    set("icon-svg", unit(3.5))
    set("icon-svg-sm", unit(3.5))
    set("icon-svg-lg", unit(3.5))
    set("toggle-gap", unit(1.5))
    set("action-inset", unit(2))
    set("action-inset-xs", unit(1))
    set("action-inset-lg", unit(3))
    set("toggle-group-padding", unit(6))
    set("toggle-group-inset", unit(2))
    set("button-group-fill", "transparent")
    set("button-group-border", "transparent")
    set("button-group-bottom", "var(--input)")
    set("action-invalid-width", "2px")
    set("link-decoration", "underline")
    set("switch-inset", unit(0.25))
    set("switch-off-border", "color-mix(in oklab,var(--input) 50%,transparent)")
  }
  if (name === "Luma") {
    set("thumb-width", unit(6))
    set("thumb-width-sm", unit(4))
  }
  if (["Rhea", "Luma", "Sera"].includes(name))
    set("switch-on-border", "var(--primary)")
  if (["Rhea", "Luma"].includes(name)) {
    set("switch-edge", "2px")
    set("thumb-clip", "padding-box")
    set(
      "thumb-shadow",
      "0 1px 3px 0 rgb(0 0 0 / 10%), 0 1px 2px -1px rgb(0 0 0 / 10%)"
    )
    set("switch-off-opacity", "90%")
  } else if (name !== "Sera" && name !== "Linear")
    set("switch-off-opacity", "80%", dark)

  if (["Rhea", "Luma", "Sera"].includes(name)) {
    set("outline-base", "transparent", dark)
    set("outline-active", "30%", dark)
  }
  if (["Mira", "Maia"].includes(name)) {
    if (name === "Mira") set("outline-base", "transparent")
    else set("outline-tint", "30%")
    set("outline-active", "50%")
    if (name === "Mira") set("outline-base", "initial", dark)
    if (name === "Mira") set("outline-active", "30%", dark)
  }
  if (name === "Sera") set("outline-base", "transparent")
  if (["Rhea", "Luma", "Sera", "Maia", "Mira"].includes(name))
    set("outline-edge", "var(--border)", dark)
  else set("outline-focus", "var(--input)", dark)
}
