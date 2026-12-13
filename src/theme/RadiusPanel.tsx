import { useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { decimal, pixels, rem } from "./radius"
import type { EditorProps } from "./useThemeEditor"

const limit = 80

export function RadiusLength({
  editor,
  name,
  label,
  max,
}: EditorProps & { name: string; label: string; max: number }) {
  const id = useId()
  const value = pixels(editor.tokens[name])
  const [draft, setDraft] = useState<{ text: string; value: number }>()
  // Undo, Reset and preset changes can replace a value while its input is invalid.
  if (draft && draft.value !== value) setDraft(undefined)
  const [dragMax, setDragMax] = useState<number>()
  const gesture = useRef(Symbol())
  const text = draft?.text.trim().replace(",", ".") ?? ""
  const next = Number(text)
  const valid =
    /^(?:\d*\.)?\d+$/.test(text) &&
    next <= limit &&
    (next > 0 ? pixels(rem(next)) === next : !/[1-9]/.test(text))
  const invalid = draft !== undefined && !valid
  const maximum = dragMax ?? Math.max(max, Math.ceil(value))
  function commit() {
    if (draft !== undefined && valid) {
      editor.edit(name, rem(next))
      setDraft(undefined)
    }
  }
  return (
    <div>
      <div className="flex items-center gap-3">
        <Label htmlFor={id} className="w-12 shrink-0 text-xs">
          {label}
        </Label>
        <span className="sr-only" id={id + "-slider"}>
          {label} radius slider (px)
        </span>
        <Slider
          className="min-w-0 flex-1 rounded-md has-focus-visible:ring-2 has-focus-visible:ring-ring [&_[data-slot=slider-track]]:my-4"
          aria-labelledby={id + "-slider"}
          value={[value]}
          max={maximum}
          step={0.5}
          onValueChange={(v) => {
            const px = typeof v === "number" ? v : v[0]
            if (px > limit && px >= value) return
            setDraft(undefined)
            setDragMax(maximum)
            editor.edit(name, rem(Math.min(px, limit)), gesture.current)
          }}
          onValueCommitted={() => {
            gesture.current = Symbol()
            setDragMax(undefined)
          }}
        />
        <div className="flex shrink-0 items-center gap-1">
          <Input
            id={id}
            aria-label={label + " radius (px)"}
            className="w-[4.5rem] px-1 text-center font-mono text-xs md:text-xs"
            inputMode="decimal"
            aria-invalid={invalid}
            aria-describedby={invalid ? id + "-error" : undefined}
            value={draft?.text ?? decimal(value)}
            onChange={(event) => setDraft({ text: event.target.value, value })}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Escape" && draft) {
                event.preventDefault()
                event.stopPropagation()
                setDraft(undefined)
              } else if (event.key === "Enter") {
                event.preventDefault()
                commit()
              }
            }}
          />
          <span className="text-xs text-muted-foreground">px</span>
        </div>
      </div>
      {invalid && (
        <p
          id={id + "-error"}
          role="alert"
          className="mt-1 text-xs text-destructive"
        >
          Enter a number from 0 to {limit} px, such as 9.5 or 9,5.
        </p>
      )}
      {value > limit && (
        <p className="text-xs text-muted-foreground">
          Imported value exceeds the {limit} px editing limit.
        </p>
      )}
    </div>
  )
}

export function ModeLink({
  editor,
  name,
  label,
}: EditorProps & { name: string; label: string }) {
  if (!editor.independent.includes(name)) return null
  return (
    <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
      Independent · {editor.mode}
      <Button
        size="sm"
        variant="link"
        aria-label={"Link modes for " + label}
        onClick={() => editor.linkRadius(name)}
      >
        Link modes
      </Button>
    </div>
  )
}

export function Radius({ editor }: EditorProps) {
  return (
    <div className="px-4 pb-20">
      <ModeLink editor={editor} name="radius" label="Base" />
      <RadiusLength editor={editor} name="radius" label="Base" max={32} />
    </div>
  )
}
