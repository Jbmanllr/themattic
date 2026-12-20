import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function Segments<T extends string = string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: readonly T[]
  value: string
  onChange: (item: T) => void
}) {
  return (
    <ToggleGroup
      size="sm"
      className="segments"
      aria-label={label}
      value={items.some((item) => item === value) ? [value] : []}
      onValueChange={([next]) => {
        const matched = items.find((item) => item === next)
        if (matched) onChange(matched)
      }}
    >
      {items.map((item) => (
        <ToggleGroupItem key={item} value={item}>
          {item}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
