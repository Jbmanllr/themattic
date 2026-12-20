import { lazy, Suspense, useState } from "react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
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

let loadDropdownPromise: Promise<
  typeof import("./StudioAppearanceDropdown")
> | null = null

function preloadStudioAppearanceDropdown() {
  if (!loadDropdownPromise) {
    loadDropdownPromise = import("./StudioAppearanceDropdown").catch((err) => {
      loadDropdownPromise = null
      throw err
    })
  }
  return loadDropdownPromise
}

function warmStudioAppearanceDropdown() {
  void preloadStudioAppearanceDropdown().catch(() => {})
}

const StudioAppearanceDropdown = lazy(() =>
  preloadStudioAppearanceDropdown().then((m) => ({
    default: m.StudioAppearanceDropdown,
  }))
)

export function StudioAppearanceMenu({
  studioThemePref,
  onChange,
}: {
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
}) {
  const [loaded, setLoaded] = useState(false)
  const active =
    STUDIO_THEME_OPTIONS.find((option) => option.value === studioThemePref) ??
    STUDIO_THEME_OPTIONS[0]
  const StudioThemeIcon = active.Icon

  function openMenu() {
    setLoaded(true)
  }

  const triggerButton = (
    <Button
      size="icon-sm"
      variant="ghost"
      className="icon"
      aria-label="Studio theme"
      aria-haspopup="menu"
      aria-expanded={false}
      title={"Studio theme: " + active.label}
      onPointerEnter={warmStudioAppearanceDropdown}
      onFocus={warmStudioAppearanceDropdown}
      onClick={openMenu}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault()
          openMenu()
        }
      }}
    >
      <StudioThemeIcon />
    </Button>
  )

  if (!loaded) return triggerButton

  return (
    <Suspense fallback={triggerButton}>
      <StudioAppearanceDropdown
        studioThemePref={studioThemePref}
        onChange={onChange}
        activeLabel={active.label}
        ActiveIcon={StudioThemeIcon}
        options={STUDIO_THEME_OPTIONS}
        defaultOpen
      />
    </Suspense>
  )
}
