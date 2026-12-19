import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function Segments({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: readonly string[]
  value: string
  onChange: (item: string) => void
}) {
  return (
    <ToggleGroup
      size="sm"
      className="segments"
      aria-label={label}
      value={items.includes(value) ? [value] : []}
      onValueChange={([next]) => {
        if (next) onChange(next)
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
