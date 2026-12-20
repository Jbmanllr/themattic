import { useId, useState } from "react"
import { ChevronRight, Pipette, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  cssVal,
  formatOklch,
  formatPaintedHex,
  fromCss,
  isOutOfSrgbGamut,
  type Color,
} from "@themattic/theme"
import { Scale } from "../shell/ScaleControl"
import { ColorPill } from "./ColorPill"
import { ColorSwatchInput } from "./ColorSwatchInput"
import { TailwindColorPicker } from "./TailwindColorPicker"
import { useNumericEntry, useValueEntry } from "./useValueEntry"

type EditColor = (color: Color) => void

export const COLOR_CHANNELS = [
  { name: "L", max: 100, step: 0.1 },
  { name: "C", max: 150, step: 0.1 },
  { name: "H", max: 360, step: 1 },
  { name: "A", max: 1, step: 0.01 },
] as const

export function Swatch({ color }: { color: Color }) {
  return (
    <i
      className="cp-swatch"
      aria-hidden="true"
      style={{ backgroundColor: cssVal(color) }}
    />
  )
}

export function Reset({
  label,
  reset,
  disabled,
}: {
  label: string
  reset: () => void
  disabled: boolean
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      className="revert"
      aria-label={label}
      title={label}
      onClick={reset}
      disabled={disabled}
    >
      <RotateCcw />
    </Button>
  )
}

export function Measure({
  name,
  caption,
  value,
  min,
  max,
  step,
  change,
}: {
  name: string
  caption: string
  value: number
  min: number
  max: number
  step: number
  change: (value: number) => void
}) {
  const id = useId()
  const { invalid, inputProps } = useNumericEntry({
    value,
    min,
    max,
    step,
    onChange: change,
  })
  return (
    <Field
      orientation="horizontal"
      className="cp-measure"
      data-invalid={invalid}
    >
      <FieldLabel htmlFor={id}>{caption}</FieldLabel>
      <Scale
        label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={change}
      />
      <Input
        id={id}
        aria-label={name}
        title={name + " (" + min + " to " + max + ")"}
        {...inputProps}
      />
      {invalid && (
        <FieldError>
          Enter a value between {min} and {max}.
        </FieldError>
      )}
    </Field>
  )
}

export function Channels({
  name,
  value,
  relative,
  change,
}: {
  name: string
  value: Color
  relative: boolean
  change: EditColor
}) {
  return COLOR_CHANNELS.map(({ name: channel, max, step }, i) => (
    <Measure
      key={channel}
      caption={(relative ? "Δ" : "") + channel}
      name={name + " " + channel}
      value={value[i]}
      min={relative ? -max : 0}
      max={max}
      step={step}
      change={(x) => {
        const next: Color = [...value]
        next[i] = x
        change(next)
      }}
    />
  ))
}

declare const EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> }

export function CssColor({
  name,
  value,
  change,
}: {
  name: string
  value: Color
  change: EditColor
}) {
  const committed = cssVal(value)
  const [sampleError, setSampleError] = useState<{
    readonly committed: string
    readonly message: string
  } | null>(null)
  const error = sampleError?.committed === committed ? sampleError.message : ""
  const id = useId()
  const canSample = typeof EyeDropper !== "undefined"
  const { invalid, clear, inputProps } = useValueEntry<HTMLInputElement>({
    value: committed,
    validate: (text) => Boolean(fromCss(text)),
    invalidBehavior: "retain",
    onCommit: (text) => {
      const color = fromCss(text)
      if (!color) return
      setSampleError(null)
      change(color)
    },
  })
  function applyExternal(text: string) {
    const color = fromCss(text.trim())
    if (!color) return
    setSampleError(null)
    clear()
    change(color)
  }
  async function pick() {
    if (!canSample) return
    try {
      applyExternal((await new EyeDropper().open()).sRGBHex)
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) {
        setSampleError({
          committed,
          message: "Could not sample a color. Enter a CSS color instead.",
        })
      }
    }
  }
  const swatchHex = formatPaintedHex(value, { alpha: false })
  function pickNative(nextHex: string) {
    const color = fromCss(nextHex)
    if (!color) return
    setSampleError(null)
    clear()
    change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]])
  }
  return (
    <Field className="cp-css" data-invalid={invalid}>
      <FieldLabel htmlFor={id}>CSS</FieldLabel>
      <ColorPill
        swatchAriaLabel={name + " color picker"}
        swatchValue={swatchHex}
        transparent={value[3] === 0}
        onSwatchChange={pickNative}
        pickerLabel={name}
        pickerValue={committed}
        onPickTailwind={(swatch) => applyExternal(swatch.oklch)}
      >
        <Input
          id={id}
          type="text"
          className="color-text-input"
          aria-label={name + " CSS"}
          aria-describedby={invalid || error ? id + "-error" : undefined}
          title="Paste a CSS color, including HEX, LCH or OKLCH"
          {...inputProps}
          onChange={(e) => {
            if (error) setSampleError(null)
            inputProps.onChange(e)
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && error) setSampleError(null)
            inputProps.onKeyDown(e)
          }}
        />
      </ColorPill>
      {canSample && (
        <Button
          variant="ghost"
          size="icon-xs"
          title="Sample a screen color"
          aria-label={"Sample " + name.toLowerCase() + " color"}
          onClick={pick}
        >
          <Pipette />
        </Button>
      )}
      {(invalid || error) && (
        <FieldError id={id + "-error"}>
          {error ||
            "Invalid color. Try #6366f1, LCH or OKLCH. Esc restores the current value."}
        </FieldError>
      )}
    </Field>
  )
}

export function Seed({
  name,
  value,
  initial,
  change,
}: {
  name: string
  value: Color
  initial: Color
  change: EditColor
}) {
  const [open, setOpen] = useState(false)
  const swatchHex = formatPaintedHex(value, { alpha: false })
  function applyQuick(css: string) {
    const color = fromCss(css)
    if (color) change(color)
  }
  function pickQuick(nextHex: string) {
    const color = fromCss(nextHex)
    if (color)
      change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]])
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="cp-row">
        {!open && (
          <ColorSwatchInput
            className="cp-seed-swatch"
            ariaLabel={name + " color picker"}
            value={swatchHex}
            transparent={value[3] === 0}
            onChange={pickQuick}
          />
        )}
        <CollapsibleTrigger
          aria-label={name + " color"}
          render={<Button className="cp-seed" variant="ghost" size="sm" />}
        >
          {open && <Swatch color={value} />}
          {name}
          <code>{formatPaintedHex(value)}</code>
          <ChevronRight data-icon="inline-end" />
        </CollapsibleTrigger>
        {!open && (
          <TailwindColorPicker
            label={name}
            value={cssVal(value)}
            onSelect={(swatch) => applyQuick(swatch.oklch)}
          />
        )}
        <Reset
          label={"Reset " + name.toLowerCase() + " color"}
          disabled={initial.every((n, i) => n === value[i])}
          reset={() => change(initial)}
        />
      </div>
      <CollapsibleContent>
        <div className="cp-settings">
          <CssColor name={name} value={value} change={change} />
          <Channels
            name={name}
            value={value}
            change={change}
            relative={false}
          />
          {isOutOfSrgbGamut(value) && (
            <p>Outside sRGB. HEX shows the fallback.</p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function Resolved({ value }: { value: Color }) {
  return (
    <div className="cp-result">
      <Swatch color={value} />
      <div>
        <code>{formatPaintedHex(value)}</code>
        {isOutOfSrgbGamut(value) && <span> · outside sRGB</span>}
        <code>{cssVal(value)}</code>
        <code>{formatOklch(value)}</code>
      </div>
    </div>
  )
}
