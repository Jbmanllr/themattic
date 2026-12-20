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

export type StudioThemeOption = {
  readonly value: StudioThemePref
  readonly label: string
}

export function StudioAppearanceDropdown({
  studioThemePref,
  onChange,
  activeLabel,
  ActiveIcon,
  options,
  defaultOpen = false,
}: {
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
  activeLabel: string
  ActiveIcon: LucideIcon
  options: readonly StudioThemeOption[]
  defaultOpen?: boolean
}) {
  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger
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
