import { linearCurve, linearTheme } from "../linear-theme.mjs"
import { dimension } from "../spacing.mjs"
import { actionTheme } from "./actions.mjs"
import { fieldTheme } from "./fields.mjs"
import { surfaceTheme } from "./surfaces.mjs"

/**
 * @typedef {object} MeasuredTraits
 * @property {boolean} compact
 * @property {boolean} soft
 * @property {boolean} sharp
 * @property {boolean} broad
 *
 * @typedef {object} MeasuredContext
 * @property {(key: string, value: string, target?: Record<string, string>) => void} set
 * @property {(entries: Record<string, string>, target?: Record<string, string>) => void} setAll
 * @property {MeasuredTraits} traits
 */

/**
 * Shared trait flags across the measured shadcn/ui baseline styles.
 *
 * @param {string} name
 * @returns {MeasuredTraits}
 */
function measuredTraits(name) {
  const compact = name === "Mira" || name === "Lyra"
  const soft = name === "Rhea" || name === "Luma"
  const sharp = name === "Sera" || name === "Lyra"
  return {
    compact,
    soft,
    sharp,
    broad: soft || name === "Maia",
  }
}

/**
 * Create shared `tm-*` token setters defaulting to `light` (with optional
 * `dark` target override).
 *
 * @param {string} name
 * @param {Record<string, string>} light
 * @returns {MeasuredContext}
 */
function createMeasuredContext(name, light) {
  /**
   * @param {string} key
   * @param {string} value
   * @param {Record<string, string>} [target]
   */
  const set = (key, value, target = light) => {
    target["tm-" + key] = value
  }
  /**
   * @param {Record<string, string>} entries
   * @param {Record<string, string>} [target]
   */
  const setAll = (entries, target = light) => {
    for (const [key, value] of Object.entries(entries)) {
      target["tm-" + key] = value
    }
  }
  return { set, setAll, traits: measuredTraits(name) }
}

/**
 * Run the measured-theme post-processing pipeline in strict order:
 * 1. `fieldTheme` — resolves stock radius caps (`tm-action-radius-*`,
 *    `tm-control-radius`, `tm-card-radius`), field fills/paddings, and badges.
 * 2. `actionTheme` — sets action, toggle, switch, and dark outline tokens.
 * 3. `surfaceTheme` — derives slider/compact focus widths from
 *    `tm-focus-width`/`tm-focus-opacity` and sets surface elevations/tabs.
 * 4. `rem` & `dimension()` normalization — converts measured `px` type scales
 *    to `rem` and maps `var(--spacing)` ratios onto axis/control units.
 * 5. `linearTheme` — overlays Linear's consolidated live-sampled axis-aware LCH
 *    tokens and ratios after stage 4 (isolated from stages 1–3).
 *
 * @param {string} name
 * @param {{ light: Record<string, string>, dark: Record<string, string> }} theme
 */
export function applyMeasuredPasses(name, theme) {
  if (name !== "Linear") {
    const ctx = createMeasuredContext(name, theme.light)
    fieldTheme(name, theme.light, theme.dark, ctx)
    actionTheme(name, theme.light, theme.dark, ctx)
    surfaceTheme(name, theme.light, theme.dark, ctx)
  }
  for (const [key, value] of Object.entries(theme.light)) {
    // Converting the measured type scale to rem leaves explicit user px edits fixed.
    theme.light[key] =
      /^(tm-(action|field|select)-(size|leading)|text-)/.test(key) &&
      /^[0-9.]+px$/.test(value)
        ? parseFloat(value) / 16 + "rem"
        : dimension(key, value)
  }
  if (name === "Linear") {
    linearTheme(theme)
    return linearCurve
  }
  return undefined
}
