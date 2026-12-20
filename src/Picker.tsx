import type { ReactNode, Ref } from "react"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type Choice<T extends string = string> = {
  value: T
  label: string
  icon?: ReactNode
}

export function choices<T extends string>(values: readonly T[]): Choice<T>[] {
  return values.map((value) => ({ value, label: value }))
}

export function Picker<T extends string = string>({
  id,
  label,
  value,
  items,
  onChange,
  className,
  children,
  placeholder,
  title,
  triggerRef,
}: {
  id?: string
  label: string
  value: T | null
  items: readonly Choice<T>[]
  onChange: (value: T) => void
  className?: string
  children?: ReactNode
  placeholder?: string
  title?: string
  triggerRef?: Ref<HTMLButtonElement>
}) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next === null) return
        const matched = items.find((item) => item.value === next)
        if (matched) onChange(matched.value)
      }}
    >
      <SelectTrigger
        ref={triggerRef}
        size="sm"
        id={id}
        aria-label={label}
        title={title}
        className={className}
      >
        {children}
        <SelectValue className="min-w-0 truncate" placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="max-h-[min(20rem,var(--available-height))] w-max max-w-[calc(100vw-2rem)] min-w-(--anchor-width)"
      >
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} label={item.label}>
              {item.icon}
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
