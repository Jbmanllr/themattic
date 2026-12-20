// CSS paint values shared by the theme generator and the inspector. Exported
// themes are plain CSS, so the consuming app needs neither the editor nor JS.
export function glassFilter(blurExpr: string): string {
  return `blur(${blurExpr}) saturate(135%)`
}

export const dots =
  "conic-gradient(color-mix(in srgb, var(--foreground) 16%, transparent) 25%, transparent 0)"
export const arc =
  "radial-gradient(ellipse 125% 108% at 112% -18%, var(--chart-3) 0%, var(--tm-glint-color, var(--chart-2)) 53%, var(--chart-4) 54%, var(--chart-3) 79%, var(--tm-glint-color, var(--chart-2)) 85%, transparent 86%)"
export const glass = glassFilter("var(--tm-finish-blur, 13px)")
export const bars =
  "repeating-linear-gradient(to bottom, var(--primary) 0 6px, transparent 6px 8px)"
export const gradientBars =
  "linear-gradient(var(--primary), color-mix(in srgb, var(--primary) 63%, var(--tm-glint-color, var(--chart-2))))"
export const frost = {
  surface: glassFilter("var(--tm-surface-blur, 13px)"),
  control: glassFilter("var(--tm-control-blur, 13px)"),
} as const

export const finishValues: readonly string[] = [
  dots,
  arc,
  glass,
  bars,
  gradientBars,
  frost.surface,
  frost.control,
]
