import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Tailwind's base range has no minimum. Use a representative phone width.
// The other widths are the project's min-width breakpoints at 16px per rem.
const presets = [
  { label: "Auto", width: undefined, Icon: Monitor },
  { label: "base", width: 390, Icon: Smartphone },
  { label: "sm", width: 640, Icon: TabletSmartphone },
  { label: "md", width: 768, Icon: Tablet },
  { label: "lg", width: 1024, Icon: Monitor },
  { label: "xl", width: 1280, Icon: Monitor },
  { label: "2xl", width: 1536, Icon: Monitor },
];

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
  const preset = size.height
    ? undefined
    : presets.find((p) => p.width === size.width);
  const { label, Icon } = preset ?? { label: "Custom", Icon: Monitor };
  function select(next: Size) {
    change(next);
    setOpen(false);
  }
  const options = (
    <ToggleGroup
      aria-label="Preview breakpoints"
      className="screen-presets"
      size="sm"
      value={preset ? [preset.label] : []}
      onValueChange={([next]) => {
        const choice = presets.find((p) => p.label === next);
        if (choice)
          select({
            width: choice.width,
            actualSize: choice.width ? size.actualSize : false,
          });
      }}
    >
      {presets.map(({ label, width, Icon }) => (
        <ToggleGroupItem
          key={label}
          value={label}
          aria-label={"Preview " + label}
          title={width ? label + " · " + width + " px" : "Fill available space"}
        >
          <Icon aria-hidden="true" />
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
  return (
    <div className="screen-picker">
      {!compact && options}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              size="sm"
              variant="ghost"
              aria-label="Preview size"
              title={width + " × " + height + " px · Edit preview size"}
            />
          }
        >
          {compact && (
            <>
              <Icon aria-hidden="true" />
              {label}
            </>
          )}
          <span className="screen-width">{width} px</span>
          {scale < 1 && (
            <span className="screen-zoom">{Math.round(scale * 100)}%</span>
          )}
          <ChevronDown aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="end" className="screen-settings">
          <div className="screen-summary">
            <PopoverTitle>Preview size</PopoverTitle>
            <span>
              {width} × {height} px
            </span>
          </div>
          {compact && options}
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
  collection,
  notice,
  children,
}: {
  navigation: ReactNode;
  expanded: boolean;
  enlarge: (value: boolean) => void;
  collection: ReactNode;
  notice: ReactNode;
  children: ReactNode;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [room, measure] = useState({ width: 0, height: 0 });
  const [size, setSize] = useState<Size>({});
  useLayoutEffect(() => {
    const el = area.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height)
        measure({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Size the actual browsing context before scaling its visual footprint.
  // Auto axes fill the pane. Never enlarge small screens or remount the demo.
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
      <nav>
        {navigation}
        <div className="preview-tools">
          {!collection && (
            <ScreenPicker
              size={size}
              change={setSize}
              compact={room.width < 880}
              width={width}
              height={height}
              scale={scale}
            />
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
