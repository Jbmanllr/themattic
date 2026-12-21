import { NO_SHADOW } from "@themattic/theme"
import { colorMix, md, x2, x3, x4, xl } from "../css-helpers.mjs"
import { cssSpacing } from "../spacing.mjs"

/** @param {number} opacity */
const border = (opacity) => colorMix("var(--foreground)", opacity)
const std = "var(--radius)"
const compactSize = "var(--text-xs)"
const small = "var(--text-sm)"
const large = "var(--text-lg)"
const flat = "0px"
const pill = "9999px"

// The registry's elevation steps expressed in the editor's editable layer format.
const SHADOWS = {
  xs: "0px 1px 2px 0px rgb(0 0 0 / 5%)",
  sm: "0px 1px 3px 0px rgb(0 0 0 / 10%), 0px 1px 2px -1px rgb(0 0 0 / 10%)",
  md: "0px 4px 6px -1px rgb(0 0 0 / 10%), 0px 2px 4px -2px rgb(0 0 0 / 10%)",
  lg: "0px 10px 15px -3px rgb(0 0 0 / 10%), 0px 4px 6px -4px rgb(0 0 0 / 10%)",
  xl: "0px 20px 25px -5px rgb(0 0 0 / 10%), 0px 8px 10px -6px rgb(0 0 0 / 10%)",
  xxl: "0px 25px 50px -12px rgb(0 0 0 / 25%)",
}

/**
 * Stage 3 of the measured-theme pipeline: derive slider and compact focus
 * widths from `tm-focus-width`/`tm-focus-opacity` and set surface radii,
 * shadows, borders, typography, and tab metrics.
 *
 * @param {string} name
 * @param {Record<string, string>} light
 * @param {Record<string, string>} dark
 * @param {import("./index.mjs").MeasuredContext} ctx
 */
export function surfaceTheme(name, light, dark, { setAll: set, traits }) {
  /** @type {Record<string, number>} */
  const sliderWidths = { Vega: 4, Maia: 4, Rhea: 4, Luma: 4 }
  const sliderWidth = sliderWidths[name] || parseFloat(light["tm-focus-width"])
  set({
    "slider-interaction-width": sliderWidth + "px",
    "slider-interaction-opacity": light["tm-focus-opacity"],
  })
  if (sliderWidth !== parseFloat(light["tm-focus-width"]))
    set({ "slider-focus-width": sliderWidth + "px" })
  const { compact, soft, sharp, broad } = traits
  const standard = ["Nova", "Mira", "Lyra"].includes(name)
  set({
    "menu-radius": sharp
      ? flat
      : name === "Vega"
        ? md
        : name === "Luma"
          ? x3
          : broad
            ? x2
            : std,
    "dialog-radius": sharp
      ? flat
      : name === "Rhea"
        ? "min(" + x4 + ", 24px)"
        : broad
          ? x4
          : xl,
    "attachment-focus-width": "1px",
  })
  if (!standard)
    set({ "dialog-padding": cssSpacing(6), "popover-padding": cssSpacing(4) })
  if (name === "Luma" || name === "Sera")
    set({ "menu-padding": cssSpacing(1.5) })
  if (broad) {
    set({ "menu-border": border(5), "dialog-border": border(5) })
    if (soft) {
      set({
        "card-border": border(5),
        "card-shadow": name === "Luma" ? SHADOWS.md : SHADOWS.sm,
        "menu-shadow": SHADOWS.lg,
        "dialog-shadow": SHADOWS.xl,
      })
      set(
        {
          "card-border": border(10),
          "menu-border": border(10),
          "dialog-border": border(10),
        },
        dark
      )
    } else {
      set({ "dropdown-border": border(10) }, dark)
      set({
        "navigation-shadow": SHADOWS.sm,
        "menu-shadow": SHADOWS.xxl,
        "card-inner-radius": xl,
      })
    }
  }
  if (name === "Vega")
    set({
      "card-shadow": SHADOWS.xs,
      "navigation-radius": std,
      "hover-card-radius": std,
    })
  if (name === "Rhea")
    set({
      "popover-radius": x3,
      "hover-card-radius": x3,
      "navigation-radius": x3,
      "command-radius": x3,
      "sidebar-focus-width": "3px",
    })
  if (name === "Mira") set({ "navigation-radius": xl })
  if (name === "Mira" || name === "Sera") set({ "submenu-shadow": SHADOWS.md })
  if (name === "Sera")
    set({
      "card-shadow": SHADOWS.sm,
      "card-border": border(5),
      "dialog-shadow": SHADOWS.md,
      "navigation-shadow": SHADOWS.md,
    })
  if (name !== "Nova" && name !== "Lyra")
    set({
      "card-footer-width": flat,
      "card-footer-inset": flat,
      "card-bottom-factor": "1",
    })
  if (name !== "Nova") set({ "card-footer-fill": "transparent" })
  if (compact)
    set({
      "surface-size": compactSize,
      "surface-leading": "1.625",
      "description-size": compactSize,
      "description-leading": "1.625",
      "title-size": small,
      "dialog-title-leading": "var(--text-sm--line-height)",
      "alert-title-leading": "var(--text-sm--line-height)",
    })
  if (name !== "Nova")
    set({
      "card-title-leading": compact ? "var(--text-sm--line-height)" : "1.5",
    })
  if (broad) set({ "card-title-size-sm": "var(--text-base)" })
  if (name === "Vega" || broad)
    set({
      "alert-title-size": large,
      "alert-title-leading": "var(--text-lg--line-height)",
    })
  if (name === "Sera")
    set({
      "title-size": large,
      "title-weight": "600",
      "title-case": "uppercase",
      "title-tracking": "0.05em",
      "card-title-leading": "var(--text-lg--line-height)",
      "alert-title-leading": "var(--text-lg--line-height)",
      "description-leading": "1.625",
    })
  if (broad || name === "Vega")
    set({
      "slider-thumb-height": cssSpacing(4),
      "slider-thumb-width": cssSpacing(name === "Luma" ? 6 : 4),
      "slider-shadow": soft ? SHADOWS.md : SHADOWS.sm,
      "slider-border": "var(--primary)",
    })
  if (broad || name === "Sera")
    set({ "card-header-gap": cssSpacing(name === "Maia" ? 2 : 1.5) })
  /** @type {Record<string, number>} */
  const trackSteps = { Vega: 1.5, Luma: 2, Maia: 3, Sera: 0.5 }
  if (trackSteps[name])
    set({ "slider-track-thickness": cssSpacing(trackSteps[name]) })
  if (soft || name === "Sera")
    set({
      "slider-track-fill": colorMix("var(--input)", soft ? 90 : 50),
    })
  if (soft) {
    set({ "slider-edge": flat, "slider-ring": "1px" })
    set({ "tab-active-border": "transparent" }, dark)
  }
  if (name === "Sera")
    set({
      "slider-edge": flat,
      "slider-fill": "var(--primary)",
      "field-focus-width": flat,
    })
  if (sharp) set({ "slider-radius": flat, "tab-radius": flat })
  if (name === "Mira")
    set({ "slider-radius": md, "tabs-height": cssSpacing(8) })
  if (name === "Rhea") set({ "slider-radius": x2, "tab-radius": x2 })
  if (name === "Maia")
    set({ "slider-radius": x4, "tab-radius": x4, "tab-trigger-radius": xl })
  if (name === "Luma") set({ "tab-radius": pill })
  if (name === "Luma" || name === "Sera")
    set({ "tabs-padding": "var(--spacing)", "tab-gap": cssSpacing(2) })
  if (compact || name === "Sera")
    set({
      "tab-size": compactSize,
      "tab-leading": "var(--text-xs--line-height)",
    })
  if (name === "Vega" || name === "Maia")
    set({
      "tab-padding": cssSpacing(2),
      "tab-inset": "var(--spacing)",
      "tab-icon-padding": cssSpacing(1.5),
    })
  if (name === "Luma")
    set({
      "tab-padding": cssSpacing(3),
      "tab-inset": "var(--spacing)",
      "tab-icon-padding": cssSpacing(2),
    })
  if (name === "Sera")
    set({
      "tab-padding": cssSpacing(4),
      "tab-inset": cssSpacing(1.5),
      "tab-icon-padding": cssSpacing(2.5),
      "tab-weight": "600",
      "tab-case": "uppercase",
      "tab-tracking": "0.05em",
    })
  if (name === "Mira" || name === "Sera")
    set({ "tab-icon-size": cssSpacing(3.5) })
  if (name !== "Nova" && name !== "Vega") set({ "tab-shadow": NO_SHADOW })
  if (compact) set({ "tab-vertical-inset": cssSpacing(1.25) })
  if (soft) set({ "tab-vertical-padding": cssSpacing(3) })
  if (name === "Rhea")
    set({
      "tabs-vertical-padding": "var(--spacing)",
      "tab-icon-padding": cssSpacing(1.5),
    })
  if (name === "Luma") set({ "tab-vertical-radius": x2 })
  if (name === "Maia")
    set({ "tab-vertical-padding": cssSpacing(2.5), "tabs-vertical-radius": x2 })
  if (name === "Maia" || name === "Luma")
    set({ "tab-vertical-inset": cssSpacing(1.5) })
  if (name === "Sera") set({ "tab-vertical-inset": cssSpacing(2) })
  if (name === "Lyra") set({ "menu-padding": flat })
  if (name === "Vega") set({ "dialog-title-size": small })
  if (light["tm-focus-width"] !== "3px")
    set({ "compact-focus-width": "3px", "toggle-focus-width": "3px" })
  if (light["tm-focus-opacity"] !== "50%")
    set({
      "compact-focus-color": colorMix("var(--_tm-zone-ring,var(--ring))", 50),
    })
  if (compact) set({ "radio-focus-width": "3px" })
  if (name === "Mira")
    set({
      "radio-focus-color": colorMix("var(--_tm-zone-ring,var(--ring))", 50),
      "toggle-focus-color": colorMix("var(--_tm-zone-ring,var(--ring))", 50),
    })
}
