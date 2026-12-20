import { cn } from "cn"
import { Input } from "@/components/ui/input"

export function ColorSwatchInput({
  id,
  ariaLabel,
  value,
  transparent = false,
  className,
  onChange,
}: {
  id?: string
  ariaLabel: string
  value: string
  transparent?: boolean
  className?: string
  onChange: (hex: string) => void
}) {
  return (
    <span
      className={cn(
        "color-swatch-wrap",
        transparent && "is-transparent",
        className
      )}
    >
      <Input
        id={id}
        type="color"
        className="color-swatch-input"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </span>
  )
}
