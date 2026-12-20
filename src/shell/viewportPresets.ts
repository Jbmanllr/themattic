export type StageSize = {
  width?: number
  height?: number
  actualSize?: boolean
}

export type QuickViewportIconName =
  "monitor" | "smartphone" | "tablet" | "laptop"

export type ViewportIconName = QuickViewportIconName | "tablet-smartphone"

export type ViewportPreset = {
  readonly label: string
  readonly width: number | undefined
  readonly icon: ViewportIconName
  readonly quickLabel?: string
  readonly quickIcon?: QuickViewportIconName
}

export type QuickViewportPreset = ViewportPreset & {
  readonly quickLabel: string
  readonly icon: QuickViewportIconName
}

export const VIEWPORT_PRESETS: readonly ViewportPreset[] = [
  { label: "Auto", width: undefined, icon: "monitor", quickLabel: "Auto" },
  { label: "base", width: 390, icon: "smartphone", quickLabel: "Mobile" },
  { label: "sm", width: 640, icon: "tablet-smartphone" },
  { label: "md", width: 768, icon: "tablet", quickLabel: "Tablet" },
  { label: "lg", width: 1024, icon: "laptop" },
  {
    label: "xl",
    width: 1280,
    icon: "monitor",
    quickLabel: "Desktop",
    quickIcon: "laptop",
  },
  { label: "2xl", width: 1536, icon: "monitor" },
]

export const QUICK_VIEWPORT_PRESETS: readonly QuickViewportPreset[] =
  VIEWPORT_PRESETS.filter(
    (preset): preset is QuickViewportPreset =>
      Boolean(preset.quickLabel) && preset.icon !== "tablet-smartphone"
  )

export function matchViewportPreset<T extends ViewportPreset>(
  size: StageSize,
  presets: readonly T[]
): T | undefined {
  return size.height ? undefined : presets.find((p) => p.width === size.width)
}

export function applyViewportPreset(
  preset: ViewportPreset,
  size: StageSize
): StageSize {
  return {
    width: preset.width,
    actualSize: preset.width ? size.actualSize : false,
  }
}
