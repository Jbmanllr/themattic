import { useEffect, useRef } from "react"
import { ArrowUpRight, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LEGAL_LINKS } from "./LegalFooter"
import { studioThemePrefSchema, type StudioThemePref } from "./storage"

type StudioThemeOption = {
  readonly value: StudioThemePref
  readonly label: string
}

type OpenIntent = "pointer" | "first" | "last"

export function StudioAppearanceDropdown({
  studioThemePref,
  onChange,
  activeLabel,
  ActiveIcon,
  options,
  initialOpenIntent = "pointer",
}: {
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
  activeLabel: string
  ActiveIcon: LucideIcon
  options: readonly StudioThemeOption[]
  initialOpenIntent?: OpenIntent
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (initialOpenIntent !== "first" && initialOpenIntent !== "last") {
      return
    }
    const trigger = triggerRef.current
    if (!trigger) return
    let cancelled = false
    queueMicrotask(() => {
      if (
        cancelled ||
        !trigger.isConnected ||
        trigger.getAttribute("aria-expanded") === "true"
      ) {
        return
      }
      trigger.focus()
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: initialOpenIntent === "last" ? "ArrowUp" : "ArrowDown",
          bubbles: true,
          cancelable: true,
        })
      )
    })
    return () => {
      cancelled = true
    }
  }, [initialOpenIntent])

  return (
    <DropdownMenu defaultOpen={initialOpenIntent === "pointer"}>
      <DropdownMenuTrigger
        ref={triggerRef}
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            className="icon"
            aria-label="Studio theme"
            title={"Studio theme: " + activeLabel}
          />
        }
      >
        <ActiveIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Studio theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={studioThemePref}
            onValueChange={(next) => {
              const parsed = studioThemePrefSchema.safeParse(next)
              if (parsed.success) onChange(parsed.data)
            }}
          >
            {options.map(({ value, label }) => (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>About</DropdownMenuLabel>
          {LEGAL_LINKS.map(({ href, label }) => (
            <DropdownMenuItem
              key={href}
              render={
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="studio-menu-link"
                />
              }
            >
              <span>{label}</span>
              <ArrowUpRight className="ml-auto size-3.5" />
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
