import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Crosshair, Maximize2, Minimize2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  ScreenSettingsPopover,
  VIEWPORT_PRESETS,
  applyViewportPreset,
  matchViewportPreset,
  type StageSize,
} from "./ScreenSettingsPopover"

const quickPresets = VIEWPORT_PRESETS.filter(
  (preset): preset is typeof preset & { readonly quickLabel: string } =>
    Boolean(preset.quickLabel)
)

function ScreenPicker({
  size,
  change,
  compact,
  width,
  height,
  scale,
}: {
  size: StageSize
  change: (next: StageSize) => void
  compact: boolean
  width: number
  height: number
  scale: number
}) {
  const [open, setOpen] = useState(false)
  const quickPreset = matchViewportPreset(size, quickPresets)

  return (
    <div className="screen-picker">
      {!compact && (
        <ToggleGroup
          aria-label="Quick viewport presets"
          className="screen-quick"
          size="sm"
          value={quickPreset?.quickLabel ? [quickPreset.quickLabel] : []}
          onValueChange={([next]) => {
            const choice = quickPresets.find((p) => p.quickLabel === next)
            if (choice) change(applyViewportPreset(choice, size))
          }}
        >
          {quickPresets.map(
            ({ quickLabel, width: presetW, Icon, QuickIcon }) => {
              const Glyph = QuickIcon ?? Icon
              return (
                <ToggleGroupItem
                  key={quickLabel}
                  value={quickLabel}
                  aria-label={"Viewport " + quickLabel}
                  title={
                    presetW
                      ? quickLabel + " · " + presetW + " px"
                      : "Auto · Fill available space"
                  }
                >
                  <Glyph aria-hidden="true" />
                </ToggleGroupItem>
              )
            }
          )}
        </ToggleGroup>
      )}
      <ScreenSettingsPopover
        open={open}
        onOpenChange={setOpen}
        size={size}
        change={change}
        width={width}
        height={height}
        scale={scale}
      />
    </div>
  )
}

export function PreviewStage({
  navigation,
  expanded,
  enlarge,
  inspecting,
  onToggleInspect,
  collection,
  notice,
  children,
}: {
  navigation: ReactNode
  expanded: boolean
  enlarge: (value: boolean) => void
  inspecting: boolean
  onToggleInspect: (next: boolean) => void
  collection: ReactNode
  notice: ReactNode
  children: ReactNode
}) {
  const area = useRef<HTMLDivElement>(null)
  const [room, measure] = useState({ width: 0, height: 0 })
  const [size, setSize] = useState<StageSize>({})

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height)
        measure({ width: Math.floor(width), height: Math.floor(height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const scale =
    !size.actualSize && room.width && room.height
      ? Math.min(
          1,
          size.width ? room.width / size.width : 1,
          size.height ? room.height / size.height : 1
        )
      : 1
  const width = size.width ?? Math.round(room.width / scale)
  const height = size.height ?? Math.round(room.height / scale)
  const fixed = !!(size.width || size.height)

  return (
    <main id="studio-preview" tabIndex={-1} className="stage">
      <nav aria-label="Preview navigation">
        {navigation}
        <div className="preview-tools">
          {!collection && (
            <>
              <Toggle
                size="sm"
                className="inspect-toggle"
                aria-label="Inspect element"
                title={
                  inspecting
                    ? "Exit inspect mode (Esc)"
                    : "Inspect element in preview"
                }
                pressed={inspecting}
                onPressedChange={onToggleInspect}
              >
                <Crosshair aria-hidden="true" />
                <span className="inspect-label">Inspect</span>
              </Toggle>
              <ScreenPicker
                size={size}
                change={setSize}
                compact={room.width < 780}
                width={width}
                height={height}
                scale={scale}
              />
            </>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={expanded ? "Exit full screen" : "Full screen"}
            className="icon"
            title={expanded ? "Exit full screen" : "Full screen"}
            onClick={() => enlarge(!expanded)}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </div>
      </nav>
      {notice}
      {collection}
      <div className="preview-area" ref={area}>
        <div
          className="preview-sheet"
          data-fixed={fixed || undefined}
          style={
            fixed
              ? {
                  width: Math.round(width * scale),
                  height: Math.round(height * scale),
                }
              : undefined
          }
        >
          <div
            className="preview-screen"
            style={
              fixed
                ? {
                    width,
                    height,
                    transform: scale < 1 ? "scale(" + scale + ")" : undefined,
                  }
                : undefined
            }
          >
            {children}
          </div>
        </div>
      </div>
    </main>
  )
}
