import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  Crosshair,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Tablet,
  TabletSmartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Tailwind's base range has no minimum. Use a representative phone width.
// The other widths are the project's min-width breakpoints at 16px per rem.
const allPresets = [
  { label: "Auto", width: undefined, Icon: Monitor },
  { label: "base", width: 390, Icon: Smartphone },
  { label: "sm", width: 640, Icon: TabletSmartphone },
  { label: "md", width: 768, Icon: Tablet },
  { label: "lg", width: 1024, Icon: Laptop },
  { label: "xl", width: 1280, Icon: Monitor },
  { label: "2xl", width: 1536, Icon: Monitor },
] as const;

const quickPresets = [
  { key: "Auto", label: "Auto", width: undefined, Icon: Monitor },
  { key: "Mobile", label: "Mobile", width: 390, Icon: Smartphone },
  { key: "Tablet", label: "Tablet", width: 768, Icon: Tablet },
  { key: "Desktop", label: "Desktop", width: 1280, Icon: Laptop },
] as const;

type Size = { width?: number; height?: number; actualSize?: boolean };

function ScreenPicker({
  size,
  change,
  compact,
  width,
  height,
  scale,
}: {
  size: Size;
  change: (next: Size) => void;
  compact: boolean;
  width: number;
  height: number;
  scale: number;
}) {
  const [open, setOpen] = useState(false);
  const fullPreset = size.height
    ? undefined
    : allPresets.find((p) => p.width === size.width);
  const quickPreset = size.height
    ? undefined
    : quickPresets.find((p) => p.width === size.width);

  function select(next: Size) {
    change(next);
    setOpen(false);
  }

  return (
    <div className="screen-picker">
      {!compact && (
        <ToggleGroup
          aria-label="Quick viewport presets"
          className="screen-quick"
          size="sm"
          value={quickPreset ? [quickPreset.key] : []}
          onValueChange={([next]) => {
            const choice = quickPresets.find((p) => p.key === next);
            if (choice) {
              change({
                width: choice.width,
                actualSize: choice.width ? size.actualSize : false,
              });
            }
          }}
        >
          {quickPresets.map(({ key, label, width: presetW, Icon }) => (
            <ToggleGroupItem
              key={key}
              value={key}
              aria-label={"Viewport " + label}
              title={
                presetW
                  ? label + " · " + presetW + " px"
                  : "Auto · Fill available space"
              }
            >
              <Icon aria-hidden="true" />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <Popover open={open} onOpenChange={setOpen}>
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
              const choice = allPresets.find((p) => p.label === next);
              if (choice) {
                select({
                  width: choice.width,
                  actualSize: choice.width ? size.actualSize : false,
                });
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
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              select({
                width: Number(data.get("width")) || undefined,
                height: Number(data.get("height")) || undefined,
                actualSize: !data.has("fit"),
              });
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
    </div>
  );
}

export function PreviewStage({
  navigation,
  expanded,
  enlarge,
  inspecting,
  onToggleInspect,
  canInspect,
  collection,
  notice,
  children,
}: {
  navigation: ReactNode;
  expanded: boolean;
  enlarge: (value: boolean) => void;
  inspecting: boolean;
  onToggleInspect: (next: boolean) => void;
  canInspect: boolean;
  collection: ReactNode;
  notice: ReactNode;
  children: ReactNode;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [room, measure] = useState({ width: 0, height: 0 });
  const [size, setSize] = useState<Size>({});

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height)
        measure({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale =
    !size.actualSize && room.width && room.height
      ? Math.min(
          1,
          size.width ? room.width / size.width : 1,
          size.height ? room.height / size.height : 1,
        )
      : 1;
  const width = size.width ?? Math.round(room.width / scale);
  const height = size.height ?? Math.round(room.height / scale);
  const fixed = !!(size.width || size.height);

  return (
    <main className="stage">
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
                disabled={!canInspect}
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
  );
}
