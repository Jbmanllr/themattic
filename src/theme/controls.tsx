import { useId, useState, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { decimal } from "./radius"

export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <AccordionItem value={title} className="not-last:border-0">
      <div className="flex items-center gap-1 py-1">
        <AccordionTrigger className="group items-center gap-1 rounded-md border-border bg-muted px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wider text-foreground/70 uppercase hover:bg-accent hover:no-underline [&>svg[data-slot=accordion-trigger-icon]]:hidden">
          <ChevronRight className="size-3 transition-transform duration-150 ease-out group-aria-expanded:rotate-90" />
          {title}
        </AccordionTrigger>
        {action}
      </div>
      <AccordionContent className="flex flex-col gap-[4px] px-[4px] pt-[4px] pb-2">
        {children}
      </AccordionContent>
    </AccordionItem>
  )
}

type ScaleProps = {
  label: string
  labelAction?: ReactNode
  axis?: "x" | "y"
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  sliderValue?: (current: number, next: number, nudge: boolean) => number
  step: number
  unit?: string
  gradient?: string
}

export function Scale({
  label,
  labelAction,
  axis,
  value,
  onChange,
  min,
  max,
  step,
  sliderValue,
  unit,
  gradient,
}: ScaleProps) {
  const [draft, setDraft] = useState<string>()
  const id = useId()
  function read(text: string) {
    const number = Number(text.trim().replace(",", "."))
    if (text.trim() && number >= min && number <= max) return number
  }
  const valid = draft === undefined || read(draft) !== undefined
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          "flex shrink-0 flex-col items-start",
          axis ? "w-2.5" : "w-[4.5rem]"
        )}
      >
        <Label
          id={id + "-label"}
          htmlFor={id}
          className="text-xs whitespace-nowrap text-muted-foreground"
        >
          {axis ? (
            <>
              <span className="sr-only">{label} </span>
              {axis.toUpperCase()}
            </>
          ) : (
            label
          )}
        </Label>
        {labelAction}
      </div>
      <div
        className="min-w-0 flex-1"
        style={
          gradient
            ? {
                backgroundImage: gradient,
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
                backgroundSize: "100% 5px",
              }
            : undefined
        }
      >
        <Slider
          aria-labelledby={id + "-label"}
          value={[value]}
          onValueChange={(v, { reason }) => {
            const next = typeof v === "number" ? v : v[0]
            const nudge = reason === "keyboard" || reason === "input-change"
            onChange(sliderValue ? sliderValue(value, next, nudge) : next)
          }}
          min={min}
          max={max}
          step={step}
          thumbAlignment="center"
          style={
            gradient
              ? ({
                  "--primary": "transparent",
                  "--muted": "transparent",
                } as React.CSSProperties)
              : undefined
          }
        />
      </div>
      <div className="flex w-24 shrink-0 items-center gap-1">
        <Input
          id={id}
          value={draft ?? decimal(value)}
          className="px-1 text-center font-mono text-xs md:text-xs"
          aria-invalid={!valid}
          inputMode="decimal"
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            const next = read(text)
            if (next !== undefined) onChange(next)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur()
          }}
          onBlur={() => setDraft(undefined)}
        />
        {unit && (
          <span className="w-5 shrink-0 text-[11px] text-muted-foreground">
            {unit}
          </span>
        )}
      </div>
    </div>
  )
}
