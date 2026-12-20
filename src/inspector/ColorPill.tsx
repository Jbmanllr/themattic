import type { ReactNode } from "react"
import { cn } from "cn"
import { ColorSwatchInput } from "./ColorSwatchInput"
import { TailwindColorPicker } from "./TailwindColorPicker"
import type { TailwindSwatch } from "./tailwindColors"
import "./inspector-fields.css"

export function ColorPill({
  swatchId,
  swatchAriaLabel,
  swatchValue,
  transparent = false,
  onSwatchChange,
  pickerLabel,
  pickerValue,
  onPickTailwind,
  trailing,
  className,
  children,
}: {
  swatchId?: string
  swatchAriaLabel: string
  swatchValue: string
  transparent?: boolean
  onSwatchChange: (hex: string) => void
  pickerLabel?: string
  pickerValue?: string
  onPickTailwind: (swatch: TailwindSwatch) => void
  trailing?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("color-pill", className)}>
      <ColorSwatchInput
        id={swatchId}
        ariaLabel={swatchAriaLabel}
        value={swatchValue}
        transparent={transparent}
        onChange={onSwatchChange}
      />
      {children}
      <TailwindColorPicker
        label={pickerLabel}
        value={pickerValue}
        onSelect={onPickTailwind}
      />
      {trailing}
    </div>
  )
}
