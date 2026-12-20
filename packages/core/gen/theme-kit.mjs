import { NO_SHADOW as flat } from "@themattic/theme"
import { unit as grid } from "./css-helpers.mjs"
import { control, gx, gy, px, py, times } from "./spacing.mjs"

// Pure structural boilerplate shared across authored theme presets.
// Unique aesthetic/physics formulas (shadows, reflections, gradients, textures)
// belong strictly inside each individual preset module.

export { flat, grid }

/**
 * @param {number} n
 */
export const inset = (n) => times(py, n) + " " + times(px, n)

/**
 * Outline-based control focus ring defaults leaving a gap around filled controls.
 */
export const outlineFocus = {
  "tm-focus-opacity": "100%",
  "tm-control-ring-width": "0px",
  "tm-control-outline-width": "var(--tm-focus-width)",
  "tm-button-focus-offset": "2px",
  "tm-input-focus-offset": "2px",
  "tm-select-focus-offset": "2px",
}

/** Shared mask geometry for full-bleed decorative action header motifs. */
export const fadedAction = {
  "tm-action-height": "clamp(82px, 33cqi, 145px)",
  "tm-action-mask-image": "linear-gradient(black 30%, transparent 84%)",
}

/** Shared baseline control sizing, typography, and focus tokens for authored presets. */
export const shared = {
  "tm-control-height-xs": times(control, 7),
  "tm-control-height-sm": times(control, 8.5),
  "tm-action-padding-xs": times(px, 2),
  "tm-action-padding-sm": times(px, 2.5),
  "tm-action-padding": times(px, 3.5),
  "tm-action-padding-lg": times(px, 4),
  "tm-action-size-xs": "var(--text-xs)",
  "tm-action-size-sm": "0.875rem",
  "tm-action-size": "var(--text-sm)",
  "tm-action-size-lg": "var(--text-base)",
  "tm-action-leading": "1.35",
  "tm-action-radius-sm": "var(--tm-control-radius)",
  "tm-action-radius-xs": "var(--tm-control-radius)",
  "tm-field-size": "var(--text-base)",
  "tm-field-leading": "1.375",
  "tm-field-padding": times(px, 3),
  "tm-field-invalid-border": "var(--destructive)",
  "tm-input-gap": times(gx, 2),
  "tm-select-base-radius-sm": "var(--tm-control-radius)",
  "tm-select-size": "var(--text-sm)",
  "tm-select-weight": "500",
  "tm-select-base-padding-end": times(px, 3),
  "tm-select-padding-y": times(py, 1),
  "tm-label-weight": "600",
  "tm-button-clip": "border-box",
  "tm-button-gap": times(gx, 1.5),
  "tm-button-secondary-pressed-fill": "var(--primary)",
  "tm-button-secondary-pressed-foreground": "var(--primary-foreground)",
  "tm-button-secondary-pressed-hover":
    "color-mix(in srgb, var(--primary) 88%, var(--primary-foreground))",
  "tm-outline-edge": "var(--input)",
  "tm-button-outline-hover-border": "var(--primary)",
  "tm-link-decoration": "underline",
  "tm-badge-height": grid(5.5),
  "tm-badge-size": "0.8125rem",
  "tm-badge-weight": "600",
  "tm-badge-secondary-fill": "var(--secondary)",
  "tm-badge-secondary-foreground": "var(--primary)",
  "tm-card-title-leading": "1.25",
  "tm-card-header-gap": times(gy, 0.5),
  "tm-dialog-title-leading": "1.25",
  "tm-alert-title-leading": "var(--tm-dialog-title-leading)",
  "tm-description-leading": "1.43",
  "tm-sidebar-padding": times(px, 3),
  "tm-sidebar-gap": times(gx, 2),
  "tm-menu-item-gap": times(gx, 2),
  "tm-menu-item-height": "var(--tm-control-height-sm)",
  "tm-menu-item-padding": times(px, 2.5),
  "tm-command-item-height": "var(--tm-menu-item-height)",
  "tm-tab-rest-foreground": "var(--foreground)",
  "tm-command-placeholder-color": "var(--foreground)",
  "tm-command-field-fill": "var(--card)",
  "tm-command-input-height": "var(--tm-control-base-height)",
  "tm-dialog-padding": inset(6),
  "tm-popover-padding": inset(4),
  "tm-tab-height": "100%",
  "tm-tab-padding": times(px, 2.5),
  "tm-tab-vertical-inset": times(py, 1.5),
  "tm-switch-edge": grid(0.5),
  "tm-thumb-fill": "var(--primary-foreground)",
  "tm-slider-fill": "var(--card)",
  "tm-slider-edge": "2px",
  "tm-slider-border": "var(--primary)",
  "tm-slider-track-fill": "var(--input)",
  "tm-slider-interaction-opacity": "100%",
  ...outlineFocus,
  "tm-focus-width": "2px",
  "tm-attachment-focus-width": "var(--tm-focus-width)",
}

/**
 * @typedef {object} PaletteOptions
 * @property {"popover" | "inverted"} [tooltip]
 * @property {boolean} [dialogFill]
 * @property {string} [sidebarHover]
 * @property {string} [fieldHoverBorder]
 */

/**
 * Expand a preset's core literal palette with derived foreground, sidebar,
 * chart, and optional declarative `tm-*` surface mappings.
 *
 * Defaults are applied before `tokens` so caller-supplied keys always win.
 *
 * @param {Record<string, string>} tokens
 * @param {PaletteOptions} [options]
 * @returns {Record<string, string>}
 */
export function expandPalette(
  tokens,
  {
    tooltip,
    dialogFill = true,
    sidebarHover,
    fieldHoverBorder = "primary",
  } = {}
) {
  const primaryForeground = tokens["primary-foreground"] ?? tokens.card
  /** @type {Record<string, string>} */
  const defaults = {
    "card-foreground": tokens.foreground,
    "popover-foreground": tokens.foreground,
    "primary-foreground": primaryForeground,
    "secondary-foreground": tokens.foreground,
    "accent-foreground": tokens.foreground,
    "chart-1": tokens.primary,
    "sidebar-foreground": tokens.foreground,
    "sidebar-primary": tokens.primary,
    "sidebar-primary-foreground": primaryForeground,
    "sidebar-accent": tokens.accent,
    "sidebar-accent-foreground": tokens.foreground,
    "sidebar-border": tokens.border,
    "sidebar-ring": tokens.ring,
  }
  if (dialogFill && tokens.card !== undefined) {
    defaults["tm-dialog-fill"] = tokens.card
  }
  if (fieldHoverBorder && tokens[fieldHoverBorder] !== undefined) {
    defaults["tm-field-hover-border"] = tokens[fieldHoverBorder]
  }
  if (sidebarHover && tokens[sidebarHover] !== undefined) {
    defaults["tm-sidebar-hover"] = tokens[sidebarHover]
  }
  if (tooltip === "popover") {
    defaults["tm-tooltip-fill"] = tokens.popover
    defaults["tm-tooltip-foreground"] = tokens.foreground
  } else if (tooltip === "inverted") {
    defaults["tm-tooltip-fill"] = tokens.foreground
    defaults["tm-tooltip-foreground"] = tokens.card
  }
  return { ...defaults, ...tokens }
}
