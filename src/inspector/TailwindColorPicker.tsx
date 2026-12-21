import { Suspense, useMemo, useState } from "react"
import { cn } from "cn"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import {
  TAILWIND_MARK_PATH,
  findTailwindMatch,
  type TailwindSwatch,
} from "./tailwindColors"
import "./tailwind-color-picker-trigger.css"

const tailwindColorPickerPopover = createRetryableLazy(() =>
  import("./TailwindColorPickerPopover").then((m) => ({
    default: m.TailwindColorPickerPopover,
  }))
)
const TailwindColorPickerPopover = tailwindColorPickerPopover.Component

export function TailwindColorPicker({
  label,
  value,
  onSelect,
}: {
  label?: string
  value?: string
  onSelect: (swatch: TailwindSwatch) => void
}) {
  const [loadAttempt, setLoadAttempt] = useState(0)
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
      onPointerEnter={tailwindColorPickerPopover.warm}
      onFocus={tailwindColorPickerPopover.warm}
      onClick={() => {
        setLoadAttempt((n) => n + 1)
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

  if (loadAttempt === 0) return triggerButton

  return (
    <LazyErrorBoundary
      key={loadAttempt}
      fallback={triggerButton}
      onError={() => {
        tailwindColorPickerPopover.reset()
        setLoadAttempt((cur) => (cur === loadAttempt ? 0 : cur))
        setOpen(false)
      }}
    >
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
    </LazyErrorBoundary>
  )
}
