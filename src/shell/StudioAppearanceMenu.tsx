import { ArrowUpRight, Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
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
import { LEGAL_LINKS } from "../LegalFooter"
import { studioThemePrefSchema, type StudioThemePref } from "../storage"

const STUDIO_THEME_OPTIONS: readonly {
  readonly value: StudioThemePref
  readonly label: string
  readonly Icon: LucideIcon
}[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "match", label: "Match preview", Icon: Monitor },
]

export function StudioAppearanceMenu({
  studioThemePref,
  onChange,
}: {
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
}) {
  const active =
    STUDIO_THEME_OPTIONS.find((option) => option.value === studioThemePref) ??
    STUDIO_THEME_OPTIONS[0]
  const StudioThemeIcon = active.Icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            className="icon"
            aria-label="Studio theme"
            title={"Studio theme: " + active.label}
          />
        }
      >
        <StudioThemeIcon />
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
            {STUDIO_THEME_OPTIONS.map(({ value, label }) => (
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
