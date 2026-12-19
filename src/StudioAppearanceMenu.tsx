import { ArrowUpRight, Monitor, Moon, Sun } from "lucide-react"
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
import { studioThemePrefSchema, type StudioThemePref } from "./storage"

export function StudioAppearanceMenu({
  open,
  onOpenChange,
  studioThemePref,
  onChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  studioThemePref: StudioThemePref
  onChange: (next: StudioThemePref) => void
}) {
  const StudioThemeIcon =
    studioThemePref === "dark"
      ? Moon
      : studioThemePref === "match"
        ? Monitor
        : Sun

  const title =
    "Studio theme: " +
    (studioThemePref === "match"
      ? "Match preview"
      : studioThemePref === "dark"
        ? "Dark"
        : "Light")

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            className="icon"
            aria-label="Studio theme"
            title={title}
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
            <DropdownMenuRadioItem value="light" closeOnClick>
              Light
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark" closeOnClick>
              Dark
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="match" closeOnClick>
              Match preview
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>About</DropdownMenuLabel>
          <DropdownMenuItem
            render={
              <a
                href="/NOTICE"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-menu-link"
              />
            }
          >
            <span>Licenses &amp; Notices</span>
            <ArrowUpRight className="ml-auto size-3.5" />
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href="/dependencies.md"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-menu-link"
              />
            }
          >
            <span>Dependencies</span>
            <ArrowUpRight className="ml-auto size-3.5" />
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
