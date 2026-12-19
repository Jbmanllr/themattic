import { control, gx, gy, px, py, times } from "./spacing.mjs"

// Pure structural boilerplate shared across authored theme presets.
// Unique aesthetic/physics formulas (shadows, reflections, gradients, textures)
// belong strictly inside each individual preset module.

/**
 * Square-grid length multiple (`calc(var(--spacing)*n)`).
 *
 * @param {number} n
 */
export const grid = (n) => times("var(--spacing)", n)

/**
 * Symmetric block/inline padding pair using axis padding variables.
 *
 * @param {number} n
 */
export const inset = (n) => times(py, n) + " " + times(px, n)

/** Zero-elevation shadow literal. */
export const flat = "0 0 #0000"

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
  spacing: "0.25rem",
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
  "tm-focus-opacity": "100%",
  "tm-focus-width": "2px",
  "tm-control-ring-width": "0px",
  "tm-control-outline-width": "var(--tm-focus-width)",
  "tm-attachment-focus-width": "var(--tm-focus-width)",
  "tm-button-focus-offset": "2px",
  "tm-input-focus-offset": "2px",
  "tm-select-focus-offset": "2px",
}

/**
 * Expand a preset's core literal palette with derived foreground, sidebar,
 * chart, and optional preset-specific surface mappings.
 *
 * @template {Record<string, string>} T
 * @param {T} tokens
 * @param {(tokens: T) => Record<string, string>} [derive]
 * @returns {Record<string, string>}
 */
export function expandPalette(tokens, derive) {
  const primaryForeground = tokens["primary-foreground"] ?? tokens.card
  /** @type {Record<string, string>} */
  const expanded = {
    ...tokens,
    "card-foreground": tokens.foreground,
    "popover-foreground": tokens.foreground,
  }
  if (!Object.hasOwn(tokens, "primary-foreground")) {
    expanded["primary-foreground"] = primaryForeground
  }
  expanded["secondary-foreground"] = tokens.foreground
  expanded["accent-foreground"] = tokens.foreground
  const extra = derive ? derive(tokens) : undefined
  if (
    !Object.hasOwn(tokens, "chart-1") &&
    (!extra || !Object.hasOwn(extra, "chart-1"))
  ) {
    expanded["chart-1"] = tokens.primary
  }
  expanded["sidebar-foreground"] = tokens.foreground
  expanded["sidebar-primary"] = tokens.primary
  expanded["sidebar-primary-foreground"] = primaryForeground
  if (!Object.hasOwn(tokens, "sidebar-accent")) {
    expanded["sidebar-accent"] = tokens.accent
  }
  expanded["sidebar-accent-foreground"] = tokens.foreground
  expanded["sidebar-border"] = tokens.border
  expanded["sidebar-ring"] = tokens.ring
  if (extra) Object.assign(expanded, extra)
  return expanded
}
