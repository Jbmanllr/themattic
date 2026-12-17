import { ChevronDown } from "lucide-react"
import { type Ref, type CSSProperties, useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import {
  followBase,
  native,
  innerRadius,
  type RadiusFamily,
  decimal,
  pill,
  pixels,
  radiusChoice,
  radiusFamilies,
  rem,
} from "./radius"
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
        <Label
          htmlFor={id}
          className={name === "radius" ? "w-12 shrink-0 text-xs" : "sr-only"}
        >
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

function Miniature({
  family,
  sample,
  select,
  ref,
}: {
  family: RadiusFamily
  select?: string
  sample?: string
  ref: Ref<HTMLSpanElement>
}) {
  const shape = { ref, style: { borderRadius: sample } }
  const inner =
    sample && "inset" in family ? innerRadius(sample, family.inset) : undefined
  switch (family.name) {
    case "radius-button":
      return (
        <span
          {...shape}
          className="grid h-7 w-full place-items-center bg-primary text-primary-foreground"
        >
          Save
        </span>
      )
    case "radius-input":
      return (
        <span
          {...shape}
          className="flex h-7 w-full items-center border border-input px-2 text-muted-foreground"
        >
          Aa
        </span>
      )
    case "radius-badge":
      return (
        <span
          {...shape}
          className="grid h-5 place-items-center rounded-4xl bg-secondary px-2 text-secondary-foreground"
        >
          New
        </span>
      )
    case "radius-avatar":
      return (
        <span
          {...shape}
          className="grid size-7 place-items-center rounded-full bg-secondary text-secondary-foreground"
        >
          OM
        </span>
      )
    case "radius-tab":
      return (
        <span
          {...shape}
          className="grid h-7 w-full grid-cols-2 items-center rounded-lg bg-muted p-[3px] text-center text-foreground/80"
        >
          <span
            style={{ borderRadius: inner }}
            className="rounded-md bg-background py-0.5 text-foreground shadow-sm"
          >
            A
          </span>
          B
        </span>
      )
    case "radius-trigger":
      return (
        <span className="flex gap-1">
          <span
            {...shape}
            className="grid size-6 place-items-center rounded-[min(var(--radius-md),12px)] border border-input"
          >
            M
          </span>
          <span
            style={{ borderRadius: select }}
            className="grid size-6 place-items-center rounded-lg bg-secondary text-secondary-foreground"
          >
            S
          </span>
        </span>
      )
    case "radius-switch":
      return (
        <span
          {...shape}
          className="flex h-[18px] w-8 justify-end rounded-full bg-primary p-0.5"
        >
          <span
            style={{ borderRadius: inner }}
            className="size-3.5 rounded-full bg-background"
          />
        </span>
      )
  }
}

function Family({ editor, family }: EditorProps & { family: RadiusFamily }) {
  const { name, label, max } = family
  const group = useId()
  const token = editor.tokens[name]
  const choice = token === native ? family.default : radiusChoice(token)
  const base = editor.tokens.radius
  const options =
    family.default === "Auto"
      ? ["Auto", "Custom", "Pill"]
      : ["Base", "Custom", family.default]
  const menu = name === "radius-trigger" && choice === "Auto"
  const host = (key: string) => {
    const value = editor.tokens[key]
    if (value === followBase) return base
    if (value !== native) return value
    if (key === name && (name === "radius-input" || name === "radius-button"))
      return base
  }
  const sample = host(menu ? "radius-button" : name)
  const selectSample = menu ? host("radius-input") : sample
  let description: string = choice
  if (choice === "Custom") description = `${decimal(pixels(token))} px`
  if (choice === "Base" || choice === "Auto") {
    description = `Base · ${decimal(pixels(base))} px`
    if (name === "radius-badge") description = "Base · 4XL"
    if (menu) description = "Buttons / Inputs"
  }
  const miniature = useRef<HTMLSpanElement>(null)
  function select(option: string) {
    if (option === family.default) return editor.edit(name, native)
    if (option === "Base") return editor.edit(name, followBase)
    if (option === "Pill") return editor.edit(name, pill)
    const previous = editor.custom?.[name]
    if (previous !== undefined) return editor.edit(name, previous)
    const element = miniature.current!
    const cap = element.offsetHeight / 2
    // Read the native Tailwind scale only on first entry. WebKit exposes float noise.
    const reference =
      sample === undefined
        ? Number(
            parseFloat(
              getComputedStyle(element).borderTopLeftRadius
            ).toPrecision(6)
          )
        : sample === pill
          ? cap
          : pixels(sample)
    editor.edit(name, rem(Math.min(reference, cap)))
  }
  return (
    <div className="flex flex-col gap-2 border-t py-3">
      <div className="grid items-center gap-2 @[385px]/theme-panel:grid-cols-[minmax(0,1fr)_10.5rem]">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            style={
              {
                // Custom uses the miniature's height, independent of editor density.
                "--spacing": "0.25rem",
                "--radius": base,
                "--radius-md": editor.tokens["radius-md"],
              } as CSSProperties
            }
            className="grid w-14 shrink-0 place-items-center text-xs"
          >
            <Miniature
              ref={miniature}
              family={family}
              sample={sample}
              select={selectSample}
            />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium">{label}</div>
            <div className="text-xs wrap-anywhere text-muted-foreground">
              {description}
            </div>
          </div>
        </div>
        <div
          role="radiogroup"
          aria-label={label + " radius"}
          className="grid w-full grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5"
        >
          {options.map((option) => (
            <label key={option} className="relative">
              <input
                type="radio"
                name={group}
                value={option}
                checked={choice === option}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                onChange={() => select(option)}
              />
              <span className="grid h-10 place-items-center rounded-md text-xs font-medium text-foreground/80 peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-2 peer-focus-visible:ring-foreground peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
                {option}
              </span>
            </label>
          ))}
        </div>
      </div>
      <ModeLink editor={editor} name={name} label={label} />
      {choice === "Custom" && (
        <RadiusLength
          key={editor.mode}
          editor={editor}
          name={name}
          label={label}
          max={max}
        />
      )}
    </div>
  )
}

export function Radius({ editor }: EditorProps) {
  const [expanded, setExpanded] = useState(false)
  const more = radiusFamilies.slice(4)
  const edited = (family: RadiusFamily) => editor.tokens[family.name] !== native
  const count = radiusFamilies.filter(edited).length
  const hidden = more.filter(edited).length
  const row = (family: RadiusFamily) => (
    <Family key={family.name} editor={editor} family={family} />
  )
  return (
    <div className="px-4 pb-3 md:pb-20">
      <div className="mb-1 text-right text-xs text-muted-foreground">
        {count} {count === 1 ? "override" : "overrides"}
      </div>
      <ModeLink editor={editor} name="radius" label="Base" />
      <RadiusLength
        key={editor.mode}
        editor={editor}
        name="radius"
        label="Base"
        max={32}
      />
      <div className="mt-3">{radiusFamilies.slice(0, 4).map(row)}</div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-12 w-full flex-wrap items-center justify-between gap-1 border-t py-2 text-sm font-medium focus-visible:outline-ring"
      >
        <span className="inline-flex items-center gap-1">
          <ChevronDown className={expanded ? "size-4" : "size-4 -rotate-90"} />
          More shapes
        </span>
        <span className="text-xs font-normal text-muted-foreground">
          Tabs, switches, menus &amp; selects
          {hidden > 0 && ` · ${hidden} edited`}
        </span>
      </button>
      {expanded && more.map(row)}
    </div>
  )
}
