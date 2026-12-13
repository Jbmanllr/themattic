// Adapted from tweakcn's theme preset selector for Base UI and local themes.
import { useState } from "react"
import { ChevronDown, Shuffle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { presets, type Preset, type Tokens } from "./model"
import type { EditorProps } from "./useThemeEditor"

function Swatches({ tokens }: { tokens: Tokens }) {
  return (
    <span className="flex shrink-0 gap-0.5" aria-hidden>
      {["primary", "accent", "secondary", "border"].map((key) => (
        <span
          key={key}
          className="size-3 rounded-full border"
          style={{ backgroundColor: tokens[key] }}
        />
      ))}
    </span>
  )
}

export function ThemePresets({ editor }: EditorProps) {
  const [open, setOpen] = useState(false)
  const randomize = () => {
    const others = presets.filter((p) => p.label !== editor.label)
    editor.pick(others[Math.floor(Math.random() * others.length)])
  }
  function options(list: Preset[]) {
    return list.map((p) => (
      <CommandItem
        key={p.label}
        value={p.label}
        data-checked={p.label === editor.label}
        onSelect={() => {
          editor.pick(p)
          setOpen(false)
        }}
      >
        <Swatches tokens={p.styles[editor.mode]} />
        <span className="truncate">{p.label}</span>
      </CommandItem>
    ))
  }
  return (
    <div className="flex w-full min-w-0 items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              className="min-w-0 flex-1 justify-start gap-3"
              aria-label={"Theme preset · " + editor.label}
            />
          }
        >
          <Swatches tokens={editor.tokens} />
          <span className="truncate">
            {editor.label}
            {editor.changed && "*"}
          </span>
          <ChevronDown className="ml-auto" data-icon="inline-end" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(22rem,calc(100vw-2rem))] p-0"
        >
          <Command>
            <CommandInput
              placeholder="Search themes..."
              aria-label="Search themes"
            />
            <CommandList className="max-h-[min(28rem,55dvh)]">
              <CommandEmpty>No themes found.</CommandEmpty>
              {editor.saved.length > 0 && (
                <CommandGroup heading="Saved themes">
                  {options(editor.saved)}
                </CommandGroup>
              )}
              <CommandGroup heading="Built-in themes">
                {options(presets)}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Random theme"
        title="Random theme"
        onClick={randomize}
      >
        <Shuffle />
      </Button>
    </div>
  )
}
