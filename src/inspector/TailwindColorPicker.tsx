import { lazy, Suspense, useMemo, useState } from "react"
import { cn } from "cn"
import {
  TAILWIND_MARK_PATH,
  findTailwindMatch,
  type TailwindSwatch,
} from "./tailwindColors"
import "./tailwind-color-picker-trigger.css"

const TailwindColorPickerPopover = lazy(() =>
  import("./TailwindColorPickerPopover").then((m) => ({
    default: m.TailwindColorPickerPopover,
  }))
)

export function TailwindColorPicker({
  label,
  value,
  onSelect,
}: {
  label?: string
  value?: string
  onSelect: (swatch: TailwindSwatch) => void
}) {
  const [hasOpened, setHasOpened] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useMemo(() => findTailwindMatch(value), [value])

  const triggerLabel = label
    ? `${label} Tailwind palette`
    : "Tailwind v4 palette"
  const triggerTitle = active
    ? `Tailwind v4 palette · ${active.name}`
    : "Tailwind v4 palette"

  const triggerButton = (
    <button
      type="button"
      className={cn("tw-palette-trigger", active && "is-matched")}
      aria-label={triggerLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      title={triggerTitle}
      onClick={() => {
        setHasOpened(true)
        setOpen(true)
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="tw-mark"
      >
        <path d={TAILWIND_MARK_PATH} />
      </svg>
    </button>
  )

  if (!hasOpened) return triggerButton

  return (
    <Suspense fallback={triggerButton}>
      <TailwindColorPickerPopover
        open={open}
        onOpenChange={setOpen}
        active={active}
        triggerLabel={triggerLabel}
        triggerTitle={triggerTitle}
        onSelect={onSelect}
      />
    </Suspense>
  )
}
