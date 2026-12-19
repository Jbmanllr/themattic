import { linearCurve, linearTheme } from "../linear-theme.mjs"
import { dimension } from "../spacing.mjs"
import { actionTheme } from "./actions.mjs"
import { fieldTheme } from "./fields.mjs"
import { surfaceTheme } from "./surfaces.mjs"

export { actionTheme, fieldTheme, surfaceTheme }

/**
 * Run the 5-stage measured-theme post-processing pipeline in strict order:
 * 1. `fieldTheme` — resolves stock radius caps (`tm-button-radius-*`,
 *    `tm-control-radius`, `tm-card-radius`), field fills/paddings, and badges.
 * 2. `actionTheme` — promotes `tm-button-radius-{xs,sm}` from stage 1/matrix
 *    to `tm-action-radius-*` and sets action, switch, and dark outline tokens.
 * 3. `surfaceTheme` — derives slider/compact focus widths from
 *    `tm-focus-width`/`tm-focus-opacity` and sets surface elevations/tabs.
 * 4. `rem` & `dimension()` normalization — converts measured `px` type scales
 *    to `rem` and maps `var(--spacing)` ratios onto axis/control units.
 * 5. `linearTheme` — overlays Linear's live-sampled axis-aware LCH tokens and
 *    ratios after stage 4 so they are not expanded twice.
 *
 * @param {string} name
 * @param {{ light: Record<string, string>, dark: Record<string, string> }} theme
 */
export function applyMeasuredPasses(name, theme) {
  // Stage 1: field & root radius relationships
  fieldTheme(name, theme.light, theme.dark)
  // Stage 2: action & switch overrides (consumes stage 1 tm-button-radius-*)
  actionTheme(name, theme.light, theme.dark)
  // Stage 3: surface, slider & tab overrides (consumes focus metrics)
  surfaceTheme(name, theme.light, theme.dark)
  // Stage 4: convert measured px type scale to rem and expand var(--spacing) axes
  for (const [key, value] of Object.entries(theme.light)) {
    // Converting the measured type scale to rem leaves explicit user px edits fixed.
    theme.light[key] =
      /^(tm-(action|field|select)-(size|leading)|text-)/.test(key) &&
      /^[0-9.]+px$/.test(value)
        ? parseFloat(value) / 16 + "rem"
        : dimension(key, value)
  }
  // Stage 5: Linear live samples already use the correct axis; never expand twice.
  if (name === "Linear") {
    linearTheme(theme)
    return linearCurve
  }
  return undefined
}
