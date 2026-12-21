import { Suspense, useCallback, useState } from "react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import type { StudioThemePref } from "./storage"

const STUDIO_THEME_OPTIONS: readonly {
  readonly value: StudioThemePref
  readonly label: string
  readonly Icon: LucideIcon
}[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "match", label: "Match preview", Icon: Monitor },
]

const appearanceDropdown = createRetryableLazy(() =>
  import("./StudioAppearanceDropdown").then((m) => ({
    default: m.StudioAppearanceDropdown,
  }))
)
const StudioAppearanceDropdown = appearanceDropdown.Component

export function StudioAppearanceMenu({
  studioThemePref,
  onChange,
}: {
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
}) {
  const [openState, setOpenState] = useState<{
    readonly intent: "pointer" | "first" | "last"
    readonly attempt: number
  } | null>(null)
  const active =
    STUDIO_THEME_OPTIONS.find((option) => option.value === studioThemePref) ??
    STUDIO_THEME_OPTIONS[0]
  const StudioThemeIcon = active.Icon

  const requestOpen = useCallback((intent: "pointer" | "first" | "last") => {
    setOpenState((prev) => ({
      intent,
      attempt: (prev?.attempt ?? 0) + 1,
    }))
  }, [])

  const triggerButton = (
    <Button
      size="icon-sm"
      variant="ghost"
      className="icon"
      aria-label="Studio theme"
      aria-haspopup="menu"
      aria-expanded={false}
      title={"Studio theme: " + active.label}
      onPointerEnter={appearanceDropdown.warm}
      onFocus={appearanceDropdown.warm}
      onClick={(event) => {
        requestOpen(event.detail === 0 ? "first" : "pointer")
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault()
          requestOpen(event.key === "ArrowUp" ? "last" : "first")
        }
      }}
    >
      <StudioThemeIcon />
    </Button>
  )

  if (!openState) return triggerButton

  const currentAttempt = openState.attempt
  return (
    <LazyErrorBoundary
      key={currentAttempt}
      fallback={triggerButton}
      onError={() => {
        appearanceDropdown.reset()
        setOpenState((prev) => (prev?.attempt === currentAttempt ? null : prev))
      }}
    >
      <Suspense fallback={triggerButton}>
        <StudioAppearanceDropdown
          studioThemePref={studioThemePref}
          onChange={onChange}
          activeLabel={active.label}
          ActiveIcon={StudioThemeIcon}
          options={STUDIO_THEME_OPTIONS}
          initialOpenIntent={openState.intent}
        />
      </Suspense>
    </LazyErrorBoundary>
  )
}
