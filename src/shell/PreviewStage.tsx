import {
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  ChevronDown,
  Crosshair,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Tablet,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import {
  QUICK_VIEWPORT_PRESETS,
  applyViewportPreset,
  matchViewportPreset,
  type QuickViewportIconName,
  type StageSize,
} from "./viewportPresets"

const QUICK_ICONS: Record<QuickViewportIconName, LucideIcon> = {
  monitor: Monitor,
  smartphone: Smartphone,
  tablet: Tablet,
  laptop: Laptop,
}

const screenSettingsPopover = createRetryableLazy(() =>
  import("./ScreenSettingsPopover").then((m) => ({
    default: m.ScreenSettingsPopover,
  }))
)
const ScreenSettingsPopover = screenSettingsPopover.Component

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
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  const quickPreset = matchViewportPreset(size, QUICK_VIEWPORT_PRESETS)

  const triggerButton = (
    <Button
      size="sm"
      variant="ghost"
      className="screen-dim-trigger"
      aria-label="Preview size"
      aria-haspopup="dialog"
      aria-expanded={false}
      title={width + " × " + height + " px · Edit preview size"}
      onPointerEnter={screenSettingsPopover.warm}
      onFocus={screenSettingsPopover.warm}
      onClick={() => {
        setLoadAttempt((n) => n + 1)
        setOpen(true)
      }}
    >
      <span>{width} px</span>
      {scale < 1 && (
        <span className="screen-zoom">{Math.round(scale * 100)}%</span>
      )}
      <ChevronDown aria-hidden="true" />
    </Button>
  )

  return (
    <div className="screen-picker">
      {!compact && (
        <ToggleGroup
          aria-label="Quick viewport presets"
          className="screen-quick"
          size="sm"
          value={quickPreset ? [quickPreset.quickLabel] : []}
          onValueChange={([next]) => {
            const choice = QUICK_VIEWPORT_PRESETS.find(
              (p) => p.quickLabel === next
            )
            if (choice) change(applyViewportPreset(choice, size))
          }}
        >
          {QUICK_VIEWPORT_PRESETS.map(
            ({ quickLabel, width: presetW, icon, quickIcon }) => {
              const Glyph = QUICK_ICONS[quickIcon ?? icon]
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
      {loadAttempt > 0 ? (
        <LazyErrorBoundary
          key={loadAttempt}
          fallback={triggerButton}
          onError={() => {
            screenSettingsPopover.reset()
            setLoadAttempt((cur) => (cur === loadAttempt ? 0 : cur))
            setOpen(false)
          }}
        >
          <Suspense fallback={triggerButton}>
            <ScreenSettingsPopover
              open={open}
              onOpenChange={setOpen}
              size={size}
              change={change}
              width={width}
              height={height}
              scale={scale}
            />
          </Suspense>
        </LazyErrorBoundary>
      ) : (
        triggerButton
      )}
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
      if (!entry) return
      const w = Math.floor(entry.contentRect.width)
      const h = Math.floor(entry.contentRect.height)
      if (w && h) {
        measure((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        )
      }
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
