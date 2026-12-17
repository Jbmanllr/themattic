// Adapted from jnsahaj/tweakcn color-picker (Apache-2.0) with Base UI,
// editable OKLCH channels, opacity and the installed Tailwind palette.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { Search, Waves } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  oklchString,
  readColor,
  round,
  tailwindColors,
  titleOf,
  toOklch,
} from "./model"
import type { EditorProps } from "./useThemeEditor"
import { Scale } from "./controls"

type PickerProps = {
  name: string
  value: string
  edit: (color: string) => void
}

function Channels({ name, value, edit }: PickerProps) {
  const color = toOklch(value)!
  const { l, c, h = 0, alpha = 1 } = color
  const channel = (key: "l" | "c" | "h" | "alpha", n: number) =>
    oklchString({ ...color, [key]: n })
  const ramp = (key: "l" | "c" | "h" | "alpha", end: number) =>
    "linear-gradient(to right, " +
    Array.from({ length: 13 }, (_, i) => channel(key, (end * i) / 12)).join(
      ", "
    ) +
    ")"
  return (
    <PopoverContent align="start" className="w-[min(21rem,calc(100vw-2rem))]">
      <PopoverTitle>{titleOf(name)}</PopoverTitle>
      <div
        className="h-14 rounded-lg border"
        style={{ backgroundColor: value }}
      />
      <Scale
        label="Lightness"
        value={round(l)}
        min={0}
        max={1}
        step={0.001}
        gradient={ramp("l", 1)}
        onChange={(v) => edit(channel("l", v))}
      />
      <Scale
        label="Chroma"
        value={round(c)}
        min={0}
        max={0.4}
        step={0.001}
        gradient={ramp("c", 0.4)}
        onChange={(v) => edit(channel("c", v))}
      />
      <Scale
        label="Hue"
        unit="°"
        value={round(h)}
        min={0}
        max={360}
        step={1}
        gradient="linear-gradient(to right in hsl longer hue, red, red)"
        onChange={(v) => edit(channel("h", v))}
      />
      <Scale
        label="Alpha"
        unit="%"
        value={round(alpha * 100)}
        min={0}
        max={100}
        step={1}
        gradient={ramp("alpha", 1)}
        onChange={(v) => edit(channel("alpha", v / 100))}
      />
      <div className="font-mono text-xs text-muted-foreground">
        {oklchString(color)}
      </div>
    </PopoverContent>
  )
}

function TailwindPicker({ name, edit }: Omit<PickerProps, "value">) {
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState("")
  const filtered = tailwindColors.filter((c) =>
    c.name.includes(search.toLowerCase().trim())
  )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size="icon"
            variant="outline"
            aria-label={"Tailwind colors for " + name}
            title="Tailwind colors"
          />
        }
      >
        <Waves />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-1rem))]">
        <PopoverTitle className="flex items-center justify-between">
          Tailwind v4
          <span className="font-mono text-xs text-muted-foreground">
            {hovered}
          </span>
        </PopoverTitle>
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            placeholder="Search Tailwind colors..."
            aria-label="Search Tailwind colors"
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>
        <ScrollArea className="h-[min(19rem,44dvh)]">
          <div className="grid grid-cols-11 gap-0.5 p-1 [--spacing:0.25rem]">
            {filtered.map((c) => (
              <Button
                key={c.name}
                size="icon-xs"
                variant="outline"
                aria-label={c.name}
                title={c.name}
                className="w-full rounded-xs hover:ring-2"
                style={{ backgroundColor: c.value }}
                onMouseEnter={() => setHovered(c.name)}
                onFocus={() => setHovered(c.name)}
                onClick={() => {
                  edit(c.value)
                  setOpen(false)
                }}
              />
            ))}
          </div>
          {!filtered.length && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No matching colors</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

// Keep the original color space and units. Only shorten the idle field.
function compactColor(value: string) {
  return value.replace(/\d*\.\d+(?:e[+-]?\d+)?/gi, (part) =>
    String(Math.round(Number(part) * 10000) / 10000)
  )
}

export function ColorField({
  editor,
  name,
  label,
}: { name: string; label: string } & EditorProps) {
  const [draft, setDraft] = useState<string>()
  const ref = useRef<HTMLInputElement>(null)
  const id = useId()
  const value = editor.tokens[name]
  const { target, claimFocus } = editor
  const editing = draft !== undefined
  useLayoutEffect(() => {
    // Select after React swaps the compact text for the full value.
    if (editing) ref.current?.select()
  }, [editing])
  useEffect(() => {
    if (target?.name !== name) return
    const frame = requestAnimationFrame(() => {
      if (!claimFocus(target.id)) return
      ref.current?.focus({ preventScroll: true })
      ref.current?.scrollIntoView({ block: "center" })
    })
    return () => cancelAnimationFrame(frame)
  }, [name, target, claimFocus])
  const edit = (color: string) => editor.edit(name, color)
  return (
    <div className="-mx-[4px] -my-[2px] flex min-w-0 items-center gap-2 rounded-xl p-[4px] hover:bg-muted/50 compact:-my-[4px]">
      <Popover>
        <PopoverTrigger
          render={
            <Button
              aria-label={"Pick " + name + " color"}
              size="icon"
              variant="outline"
              style={{ backgroundColor: value }}
            />
          }
        />
        <Channels name={name} value={value} edit={edit} />
      </Popover>
      <Label htmlFor={id} className="w-[5rem] shrink-0 compact:text-[13px]">
        {label}
      </Label>
      <div className="flex min-w-0 flex-1 items-center gap-[4px]">
        <Input
          id={id}
          ref={ref}
          className="font-mono tracking-tighter md:text-xs"
          aria-label={name}
          aria-invalid={draft !== undefined && !readColor(draft)}
          title={"--" + name + " · " + value}
          value={draft ?? compactColor(value)}
          spellCheck={false}
          placeholder="HEX or Tailwind"
          onFocus={() => setDraft(value)}
          onBlur={() => setDraft(undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur()
          }}
          onChange={(e) => {
            setDraft(e.target.value)
            const color = readColor(e.target.value)
            if (color) edit(color)
          }}
        />
        <TailwindPicker name={name} edit={edit} />
      </div>
    </div>
  )
}
