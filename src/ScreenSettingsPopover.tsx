import {
  ChevronDown,
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  TabletSmartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export type StageSize = {
  width?: number
  height?: number
  actualSize?: boolean
}

const allPresets = [
  { label: "Auto", width: undefined, Icon: Monitor },
  { label: "base", width: 390, Icon: Smartphone },
  { label: "sm", width: 640, Icon: TabletSmartphone },
  { label: "md", width: 768, Icon: Tablet },
  { label: "lg", width: 1024, Icon: Laptop },
  { label: "xl", width: 1280, Icon: Monitor },
  { label: "2xl", width: 1536, Icon: Monitor },
] as const

export function ScreenSettingsPopover({
  open,
  onOpenChange,
  size,
  change,
  width,
  height,
  scale,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  size: StageSize
  change: (next: StageSize) => void
  width: number
  height: number
  scale: number
}) {
  const fullPreset = size.height
    ? undefined
    : allPresets.find((p) => p.width === size.width)

  function select(next: StageSize) {
    change(next)
    onOpenChange(false)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            className="screen-dim-trigger"
            aria-label="Preview size"
            title={width + " × " + height + " px · Edit preview size"}
          />
        }
      >
        <span className="screen-width">{width} px</span>
        {scale < 1 && (
          <span className="screen-zoom">{Math.round(scale * 100)}%</span>
        )}
        <ChevronDown aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="screen-settings">
        <div className="screen-summary">
          <PopoverTitle>Viewport</PopoverTitle>
          <span>
            {width} × {height} px
          </span>
        </div>
        <ToggleGroup
          aria-label="Preview breakpoints"
          className="screen-presets"
          size="sm"
          value={fullPreset ? [fullPreset.label] : []}
          onValueChange={([next]) => {
            const choice = allPresets.find((p) => p.label === next)
            if (choice) {
              select({
                width: choice.width,
                actualSize: choice.width ? size.actualSize : false,
              })
            }
          }}
        >
          {allPresets.map(({ label, width: presetW, Icon }) => (
            <ToggleGroupItem
              key={label}
              value={label}
              aria-label={"Preview " + label}
              title={
                presetW
                  ? label + " · " + presetW + " px"
                  : "Fill available space"
              }
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            select({
              width: Number(data.get("width")) || undefined,
              height: Number(data.get("height")) || undefined,
              actualSize: !data.has("fit"),
            })
          }}
        >
          <div className="screen-inputs">
            {(["width", "height"] as const).map((axis) => (
              <Label key={axis}>
                {axis === "width" ? "Width" : "Height"} (px)
                <Input
                  name={axis}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={16384}
                  placeholder="Auto"
                  defaultValue={size[axis]}
                />
              </Label>
            ))}
          </div>
          <div className="screen-actions">
            <Label>
              <Checkbox name="fit" defaultChecked={!size.actualSize} />
              Fit to space
            </Label>
            <Button type="submit" size="sm">
              Apply
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
