import { useId } from "react"
import { Slider } from "@/components/ui/slider"
export { Segments } from "./Segments"

export function Scale({
  label,
  value,
  min = 0,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  const id = useId()
  return (
    <>
      <span id={id} className="sr-only">
        {label} slider
      </span>
      <Slider
        aria-labelledby={id}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
      />
    </>
  )
}
