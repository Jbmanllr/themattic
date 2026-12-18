import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function choices(values: string[]) {
  return values.map((value) => ({ value, label: value }));
}

type Choice = { value: string; label: string; icon?: ReactNode };

export function Picker({
  id,
  label,
  value,
  items,
  onChange,
  className,
  children,
  placeholder,
  title,
}: {
  id?: string;
  label: string;
  value: string | null;
  items: Choice[];
  onChange: (value: string) => void;
  className?: string;
  children?: ReactNode;
  placeholder?: string;
  title?: string;
}) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger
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
        className="w-max min-w-(--anchor-width) max-w-[calc(100vw-2rem)] max-h-[min(20rem,var(--available-height))]"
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
  );
}
