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
      <AccordionContent className="flex flex-col gap-1 px-1 pt-1 pb-2">
        {children}
      </AccordionContent>
    </AccordionItem>
  )
}

type ScaleProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  unit?: string
  gradient?: string
}

export function Scale({
  label,
  value,
  onChange,
  min,
  max,
  step,
  unit,
  gradient,
}: ScaleProps) {
  const [draft, setDraft] = useState<string>()
  const id = useId()
  const valid =
    draft === undefined ||
    (draft.trim() !== "" && Number(draft) >= min && Number(draft) <= max)
  return (
    <div className="flex items-center gap-2">
      <Label
        id={id + "-label"}
        htmlFor={id}
        className="w-16 shrink-0 text-xs text-muted-foreground"
      >
        {label}
      </Label>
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
          onValueChange={(v) => onChange(typeof v === "number" ? v : v[0])}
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
      <div className="flex w-[5.25rem] shrink-0 items-center gap-1">
        <Input
          id={id}
          value={draft ?? decimal(value)}
          className="px-1 text-center font-mono text-xs md:text-xs"
          aria-invalid={!valid}
          inputMode="decimal"
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            const next = Number(text)
            if (text.trim() && next >= min && next <= max) onChange(next)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur()
          }}
          onBlur={() => setDraft(undefined)}
        />
        {unit && (
          <span className="text-[11px] text-muted-foreground">{unit}</span>
        )}
      </div>
    </div>
  )
}
