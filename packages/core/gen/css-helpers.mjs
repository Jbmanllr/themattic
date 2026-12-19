// Shared CSS custom-property, typography, spacing, radius, and shadow helpers
// used across Core's stock AST rule transforms and measured-theme builders.

/**
 * Reference a public `--tm-*` token with an optional CSS fallback.
 *
 * @param {string} key
 * @param {string} [fallback]
 */
export const v = (key, fallback) =>
  "var(--tm-" + key + (fallback ? "," + fallback : "") + ")"

/**
 * Emit a Tailwind arbitrary font-size/line-height utility.
 *
 * @param {string} size
 * @param {string} [lead]
 */
export const typed = (size, lead = "var(--_tm-leading)") =>
  "text-[length:" + size + "]/[" + lead + "]"

/**
 * Parse a Tailwind color token (e.g. `destructive/20`, `muted`, `[...]`)
 * into an underscore-joined CSS color expression for Tailwind arbitrary classes.
 *
 * @param {string} name
 */
export function parseColorToken(name) {
  if (name.startsWith("[")) return name.slice(1, -1)
  const [base, alpha] = name.split("/")
  return alpha
    ? "color-mix(in_oklab,var(--" + base + ")_" + alpha + "%,transparent)"
    : "var(--" + base + ")"
}

/**
 * Format an oklab transparency mix expression for CSS custom properties.
 *
 * @param {string} colorExpr
 * @param {number} percent
 */
export const colorMix = (colorExpr, percent) =>
  "color-mix(in oklab, " + colorExpr + " " + percent + "%, transparent)"

/**
 * Compact spacing multiple (`calc(var(--spacing)*n)`), safe inside Tailwind
 * arbitrary utilities and used by action/surface measured-theme metrics.
 *
 * @param {number} n
 */
export const unit = (n) => "calc(var(--spacing)*" + n + ")"

/**
 * Spaced spacing multiple (`calc(var(--spacing) * n)`) used in measured
 * field/base theme declarations.
 *
 * @param {number} n
 */
export const spacedStep = (n) => "calc(var(--spacing) * " + n + ")"

export const NO_SHADOW_UTILITY = "0_0_#0000"
export const NO_SHADOW = "0 0 #0000"

/**
 * Emit a Tailwind arbitrary box-shadow utility backed by `--tm-<name>-shadow`.
 *
 * @param {string} name
 * @param {string} [fallback]
 */
export const shadowUtility = (name, fallback = NO_SHADOW_UTILITY) =>
  "shadow-[shadow:" + v(name + "-shadow", fallback) + "]"

export const std = "var(--radius)"
export const md = "max(0px, calc(var(--radius) - 2px))"
export const xl = "var(--radius-xl)"
export const x2 = "calc(var(--radius) * 1.8)"
export const x3 = "calc(var(--radius) * 2.2)"
export const x4 = "calc(var(--radius) * 2.6)"

// The registry's elevation steps expressed in the editor's editable layer format.
export const SHADOWS = {
  xs: "0px 1px 2px 0px rgb(0 0 0 / 5%)",
  sm: "0px 1px 3px 0px rgb(0 0 0 / 10%), 0px 1px 2px -1px rgb(0 0 0 / 10%)",
  md: "0px 4px 6px -1px rgb(0 0 0 / 10%), 0px 2px 4px -2px rgb(0 0 0 / 10%)",
  lg: "0px 10px 15px -3px rgb(0 0 0 / 10%), 0px 4px 6px -4px rgb(0 0 0 / 10%)",
  xl: "0px 20px 25px -5px rgb(0 0 0 / 10%), 0px 8px 10px -6px rgb(0 0 0 / 10%)",
  xxl: "0px 25px 50px -12px rgb(0 0 0 / 25%)",
}

export const TW_SHADOW_XS = "0 1px 2px 0 rgb(0 0 0 / 5%)"
