import { useId } from "react";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function Scale({
  label,
  value,
  min = 0,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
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
  );
}

export function Segments({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: string[];
  value: string;
  onChange: (item: string) => void;
}) {
  return (
    <ToggleGroup
      size="sm"
      className="segments"
      aria-label={label}
      value={items.includes(value) ? [value] : []}
      onValueChange={([next]) => {
        if (next) onChange(next);
      }}
    >
      {items.map((item) => (
        <ToggleGroupItem key={item} value={item}>
          {item}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
