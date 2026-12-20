// CSS pixels sampled from Linear's Projects, Preferences and Create issue.
// Keep the original LCH values (including wide-gamut colors). 3.5px is the
// existing Linear spacing unit. Use ratios so axis and scale edits still work.
import { NO_SHADOW } from "@themattic/theme"
import { control, px, py, gx } from "./spacing.mjs"

/**
 * @param {string} unit
 * @param {number} n
 */
const length = (unit, n) => "calc(" + unit + " * " + n + " / 3.5)"
/** @param {number} n */
const h = (n) => length(control, n)
/** @param {number} n */
const x = (n) => length(px, n)
/** @param {number} n */
const y = (n) => length(py, n)
// Sampled lightness and chroma calibration. These values belong to the
// preset and are compiled to ordinary color tokens for the CSS consumer.
export const linearCurve = {
  dark: {
    control: [4.629, 0.289],
    hover: [4.628, 0.386],
    ink: [90.451, 0.8],
    muted: [61.803, 0.8],
    border: [7.56, 1.08],
    actionHover: [4.5, 1.8],
    field: [7.425, 0.9],
    fieldEdge: [29.025, 1.98],
    fieldHover: [-2.8, 5],
    active: [15.3, 0.9],
  },
  light: {
    control: [2.057, 0],
    hover: [-4.114, -0.343],
    ink: [19.588, 0.75],
    muted: [39.176, 0.75],
    border: [-8.1, -0.5],
    actionHover: [-6, -2],
    field: [2.06, -0.5],
    fieldEdge: [-11.44, -0.5],
    fieldHover: [-8, 0],
    active: [-2.054, -0.5],
  },
}
/**
 * @param {{ light: Record<string, string>, dark: Record<string, string> }} theme
 */
export function linearTheme({ light, dark }) {
  // Capture base slider interaction metrics before overriding focus tokens.
  const sliderInteractionWidth = light["tm-focus-width"]
  const sliderInteractionOpacity = light["tm-focus-opacity"]
  delete light["tm-control-height"]
  delete light["tm-input-tracking"]
  Object.assign(light, {
    "tm-select-base-radius": "var(--radius)",
    "tm-button-clip": "border-box",
    "tm-action-inset-sm": "2px",
    "tm-action-inset-xs": "2px",
    "tm-action-inset": "2px",
    "tm-action-inset-lg": "2px",
    "tm-slider-interaction-width": sliderInteractionWidth,
    "tm-slider-interaction-opacity": sliderInteractionOpacity,
    "tm-control-base-height": h(28),
    "tm-control-height-sm": h(24),
    "tm-control-height-lg": h(32),
    "tm-input-base-height": h(32),
    "tm-select-base-height": h(30),
    "tm-action-padding": x(10),
    "tm-action-padding-sm": x(8),
    "tm-action-padding-lg": x(12),
    "tm-action-size-sm": "0.75rem",
    "tm-action-size-lg": "0.8125rem",
    "tm-action-leading-sm": "1",
    "tm-button-gap": length(gx, 6),
    "tm-button-svg-sm": "12px",
    "tm-icon-svg-sm": "12px",
    "tm-button-press": "none",
    "tm-control-edge": "0.5px",
    "tm-layer-content": '""',
    "tm-layer-base-shadow": NO_SHADOW,
    "tm-layer-base-border": "transparent",
    "tm-control-easing": "ease",
    "tm-sidebar-radius": "var(--radius)",
    "tm-sidebar-weight": "500",
    "tm-sidebar-gap": length(gx, 6),
    "tm-sidebar-padding": x(8),
    "tm-command-input-height": h(40),
    "tm-command-item-height": h(46),
    "tm-command-item-weight": "450",
    "tm-command-item-radius": "var(--radius)",
    "tm-tab-list-gap": length(gx, 4),
    "tm-tab-rest-shadow": "var(--tm-control-shadow)",
    "tm-toggle-radius": "9999px",
    "tm-toggle-edge": "0.5px",
    "tm-toggle-shadow": "var(--tm-control-shadow)",
    "tm-toggle-active-shadow": NO_SHADOW,
    "tm-input-radius": "var(--radius)",
    "tm-input-weight": "400",
    "tm-input-padding-y": y(6),
    "tm-field-leading": "normal",
    "tm-field-padding": x(12),
    "tm-field-shadow": NO_SHADOW,
    "tm-select-base-padding": x(10),
    "tm-select-base-padding-sm": x(8),
    "tm-select-base-padding-end": x(8),
    "tm-select-base-padding-end-sm": x(4),
    "tm-select-padding-y": y(1),
    "tm-select-size": "0.8125rem",
    "tm-select-size-sm": "0.75rem",
    "tm-select-shadow": "var(--tm-control-shadow)",
    "tm-select-icon-size": "12px",
    "tm-switch-width": "30px",
    "tm-switch-height": "20px",
    "tm-switch-edge": "3px",
    "tm-thumb": "14px",
    "tm-switch-width-sm": "22px",
    "tm-switch-height-sm": "14px",
    "tm-switch-edge-sm": "2px",
    "tm-thumb-sm": "10px",
    "tm-thumb-fill": "var(--primary-foreground)",
    "tm-checkbox-radius": "min(3px, calc(var(--radius) * .375))",
    "tm-checkbox-size": "14px",
    "tm-focus-width": "1px",
    "tm-focus-opacity": "100%",
    "tm-control-ring-width": "0px",
    "tm-control-outline-width": "var(--tm-focus-width)",
    "tm-button-focus-offset": "2px",
    "tm-input-focus-offset": "-1px",
    "tm-label-size": "0.8125rem",
    "tm-title-size": "0.9375rem",
    "tm-title-weight": "600",
    "tm-card-title-leading": "1.533333",
    "tm-description-size": "0.8125rem",
    "tm-description-leading": "1.4",
    "tm-description-weight": "450",
    "tm-dialog-title-size": "1.125rem",
    "tm-dialog-title-leading": "1.333333",
    "tm-card-radius": "calc(var(--radius) * 1.25)",
    "tm-card-steps": String(16 / 3.5),
    "tm-menu-radius": "var(--radius-xl)",
    "tm-menu-padding": y(6) + " " + x(6),
    "tm-menu-item-radius": "var(--radius)",
    "tm-menu-item-height": h(32),
    "tm-menu-item-weight": "450",
    "tm-menu-item-gap": length(gx, 8),
    "tm-menu-item-padding": x(8),
    "tm-dialog-radius": "var(--radius-xl)",
    "tm-overlay-blur": "0px",
    "tm-tooltip-radius": "var(--radius)",
    "tm-tooltip-size": "0.75rem",
    "tm-tooltip-arrow-opacity": "0%",
    "tm-tooltip-shadow": "var(--tm-control-shadow)",
    "tm-tooltip-width": "0.5px",
    "tm-tabs-padding": "0px",
    "tm-tab-height": "100%",
    "tm-tab-padding": x(10),
    "tm-tab-leading": "normal",
    "tm-tab-shadow": NO_SHADOW,
  })
  /** @type {Array<[Record<string, string>, boolean]>} */
  const modes = [
    [light, false],
    [dark, true],
  ]
  for (const [t, d] of modes) {
    /**
     * @param {string} l
     * @param {string} r
     */
    const tone = (l, r) => "lch(" + (d ? r + " 272" : l + " 282") + ")"
    /**
     * @param {number} l
     * @param {number} r
     */
    const line = (l, r) =>
      "rgb(" + (d ? "255 255 255 / " + r : "0 0 0 / " + l) + ")"
    const text = tone("19.588 1.25", "90.451 1.2")
    const edge = line(0.09, 0.137),
      active = line(0.15, 0.229)
    Object.assign(t, {
      background: tone("97.94 .5", "5.52 .4"),
      foreground: tone("9.794 0", "100 0"),
      card: tone("100 0", "12.945 1.3"),
      "card-foreground": tone("10 0", "100 0"),
      popover: tone("100 0", "12.72 .85"),
      "popover-foreground": tone("20 1", "91.178 1.425"),
      primary: d ? "lch(47.918 59.303 288.421)" : "lch(53 52.26 286.91)",
      "primary-foreground": d ? "lch(100 5 288.421)" : "lch(100 5 286.91)",
      "tm-action-primary-hover": d
        ? "lch(52.418 61.103 288.421)"
        : "lch(47 50.26 286.91)",
      ring: "var(--primary)",
      secondary: tone("99.997 .5", "10.149 .689"),
      "secondary-foreground": text,
      "muted-foreground": tone("39.176 1.25", "61.803 1.2"),
      accent: tone("95.886 0", "20.82 1.3"),
      "accent-foreground": tone("10 0", "100 0"),
      border: tone("89.84 0", "13.08 1.48"),
      sidebar: tone("94.44 .5", "2.595 .4"),
      "sidebar-foreground": tone("37.776 1.25", "60.621 1.2"),
      "sidebar-accent": tone("89.54 .5", "13.845 1.3"),
      "tm-table-hover": tone("94.44 .5", "9.345 .85"),
      "tm-tab-rest-fill": tone("99.997 .5", "10.149 .593"),
      "tm-tab-rest-border": edge,
      "tm-tab-hover-border": active,
      "tm-tab-hover": tone("94.854 .5", "14.006 .593"),
      "tm-tabs-hover-foreground": text,
      "tm-toggle-fill": tone("100 0", "17.349 1.043"),
      "tm-toggle-border": line(0.088, 0.148),
      "tm-toggle-foreground": tone("40 1", "64.714 1.425"),
      "tm-toggle-active-fill": tone("94.857 0", "25.834 1.525"),
      "tm-toggle-active-foreground": "var(--foreground)",
      "tm-toggle-hover": tone("95.886 0", "21.977 1.525"),
      "tm-command-item-active-fill": "var(--accent)",
      "tm-sidebar-hover": tone("91.64 .5", "8.445 1.3"),
      "tm-button-secondary-border": edge,
      "tm-button-secondary-hover-border": active,
      "tm-action-secondary-hover": tone("95.883 .157", "14.777 1.075"),
      "tm-outline-base": "var(--secondary)",
      "tm-outline-edge": edge,
      "tm-outline-focus": "transparent",
      "tm-button-outline-hover-border": active,
      "tm-button-outline-hover": "var(--tm-action-secondary-hover)",
      "tm-button-outline-foreground": "var(--secondary-foreground)",
      "tm-button-outline-hover-foreground": "var(--secondary-foreground)",
      "tm-button-ghost-foreground": "var(--muted-foreground)",
      "tm-button-ghost-hover": tone("94.854 .5", "14.006 .593"),
      "tm-button-ghost-hover-foreground": text,
      "tm-button-focus-border": "transparent",
      "tm-field-fill": "var(--card)",
      "tm-field-border": tone("86.5 0", "34.545 2.38"),
      "tm-field-hover-border": tone("78.5 0", "31.745 7.38"),
      "tm-field-focus-edge": "var(--tm-field-border)",
      "tm-select-fill": tone("100 0", "17.574 1.589"),
      "tm-select-border": line(0.088, 0.149),
      "tm-select-hover": tone("95.886 0", "22.202 1.975"),
      "tm-select-hover-border": line(0.147, 0.248),
      "tm-select-foreground": tone("20 1", "91.201 1.65"),
      "tm-switch-off-fill": d
        ? "lch(48.296 1.13 271.996)"
        : "lch(82.484 .054 281.837)",
      "tm-checkbox-fill": "transparent",
      "tm-checkbox-border": tone("54.1 0", "55.92 1.93"),
      "tm-menu-border": tone("91.9 0", "25.68 1.93"),
      "tm-dialog-fill": tone("100 0", "9.232 .85"),
      "tm-dialog-border": tone("91.9 0", "22.193 1.93"),
      "tm-overlay-fill": d ? "rgb(0 0 0 / 40%)" : "rgb(0 0 0 / 25%)",
      "tm-tooltip-fill": "var(--popover)",
      "tm-tooltip-foreground": "var(--popover-foreground)",
      "tm-tooltip-border": "var(--tm-menu-border)",
      "tm-tabs-fill": "transparent",
      "tm-tab-active-fill": tone("93.483 .5", "16.706 .979"),
      "tm-tab-active-border": edge,
    })
  }
}
