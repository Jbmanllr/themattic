/**
 * @param {string} key
 * @param {string} [fallback]
 */
export const v = (key, fallback) =>
  "var(--tm-" + key + (fallback ? "," + fallback : "") + ")"

/**
 * @param {string} size
 * @param {string} [lead]
 */
export const typed = (size, lead = "var(--_tm-leading)") =>
  "text-[length:" + size + "]/[" + lead + "]"

/**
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
 * @param {string} prefix
 * @param {string} prop
 * @param {string} id
 * @param {string} family
 * @param {string} fallback
 */
export function hoverUtility(prefix, prop, id, family, fallback) {
  const tail = prop === "bg" ? "-hover" : "-hover-foreground"
  return (
    prefix +
    "hover:" +
    prop +
    "-[color:" +
    v(id + tail, v(family + tail, fallback)) +
    "]"
  )
}

/**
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

/**
 * @param {string} name
 * @param {string} [fallback]
 */
export const shadowUtility = (name, fallback = NO_SHADOW_UTILITY) =>
  "shadow-[shadow:" + v(name + "-shadow", fallback) + "]"

export const md = "max(0px, calc(var(--radius) - 2px))"
export const xl = "var(--radius-xl)"
export const x2 = "calc(var(--radius) * 1.8)"
export const x3 = "calc(var(--radius) * 2.2)"
export const x4 = "calc(var(--radius) * 2.6)"

export const TW_SHADOW_XS = "0 1px 2px 0 rgb(0 0 0 / 5%)"
