import { TW_SHADOW_XS, x3 } from "../css-helpers.mjs"
import { cssSpacing } from "../spacing.mjs"

/**
 * Stage 2 of the measured-theme pipeline: resolve stock action, toggle,
 * switch, and dark-mode outline overrides.
 *
 * @param {string} name
 * @param {Record<string, string>} light
 * @param {Record<string, string>} dark
 * @param {import("./index.mjs").MeasuredContext} ctx
 */
export function actionTheme(name, light, dark, { set, traits }) {
  const { soft, broad } = traits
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

    set("button-gap", cssSpacing(1))
    set("action-inset-sm", cssSpacing(0.5))
    set("button-svg-xs", cssSpacing(2.5))
    set("button-svg-sm", cssSpacing(3))
    set("button-svg", cssSpacing(3.5))
    set("icon-svg-xs", cssSpacing(2.5))
    set("icon-svg-sm", cssSpacing(3))
    set("icon-svg", cssSpacing(3.5))
    set("toggle-svg-sm", cssSpacing(3))
    set("action-invalid-width", "2px")
  }
  if (name === "Lyra") set("action-invalid-width", "1px")
  if (!["Nova", "Mira"].includes(name))
    set("toggle-svg-sm", cssSpacing(name === "Sera" ? 3.5 : 4))
  if (name === "Vega" || broad) set("button-svg-sm", cssSpacing(4))
  if (name === "Vega") {
    set("action-outline-shadow", TW_SHADOW_XS)
    set("switch-shadow", TW_SHADOW_XS)
  }
  if (name === "Rhea") set("toggle-base-padding", cssSpacing(2.5))
  if (broad) set("action-inset-lg", cssSpacing(1))
  if (["Luma", "Maia"].includes(name))
    set("toggle-group-padding", cssSpacing(3))
  if (broad || name === "Sera") set("toggle-group-rest-radius", "0px")
  if (name === "Maia") set("toggle-group-radius", x3)
  if (name === "Sera") {
    set("button-svg", cssSpacing(3.5))
    set("button-svg-lg", cssSpacing(3.5))
    set("toggle-svg", cssSpacing(3.5))
    set("toggle-svg-lg", cssSpacing(3.5))
    set("icon-svg", cssSpacing(3.5))
    set("icon-svg-sm", cssSpacing(3.5))
    set("icon-svg-lg", cssSpacing(3.5))
    set("toggle-gap", cssSpacing(1.5))
    set("action-inset", cssSpacing(2))
    set("action-inset-xs", cssSpacing(1))
    set("action-inset-lg", cssSpacing(3))
    set("toggle-group-padding", cssSpacing(6))
    set("toggle-group-inset", cssSpacing(2))
    set("button-group-fill", "transparent")
    set("button-group-border", "transparent")
    set("button-group-bottom", "var(--input)")
    set("action-invalid-width", "2px")
    set("link-decoration", "underline")
    set("switch-inset", cssSpacing(0.25))
    set("switch-off-border", "color-mix(in oklab,var(--input) 50%,transparent)")
  }
  if (name === "Luma") {
    set("thumb-width", cssSpacing(6))
    set("thumb-width-sm", cssSpacing(4))
  }
  if (soft || name === "Sera") set("switch-on-border", "var(--primary)")
  if (soft) {
    set("switch-edge", "2px")
    set("thumb-clip", "padding-box")
    set(
      "thumb-shadow",
      "0 1px 3px 0 rgb(0 0 0 / 10%), 0 1px 2px -1px rgb(0 0 0 / 10%)"
    )
    set("switch-off-opacity", "90%")
  } else if (name !== "Sera") set("switch-off-opacity", "80%", dark)

  if (soft || name === "Sera") {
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
  if (broad || name === "Sera" || name === "Mira")
    set("outline-edge", "var(--border)", dark)
  else set("outline-focus", "var(--input)", dark)
}
