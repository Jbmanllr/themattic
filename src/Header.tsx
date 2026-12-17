import { useId } from "react"
import { Moon, Settings, Sun } from "lucide-react"
import { ThemeActions, ThemePresets } from "@/theme"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Toggle } from "@/components/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { Editor } from "./App"

function InterfaceSettings({ editor }: { editor: Editor }) {
  const id = useId()
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Interface settings"
            title="Interface settings"
          />
        }
      >
        <Settings />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))]">
        <PopoverTitle>Interface settings</PopoverTitle>
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={id}>Follow selected theme</FieldLabel>
            <FieldDescription id={id + "-description"}>
              Use the theme’s colors, font, shadows and corners in Themattic.
            </FieldDescription>
          </FieldContent>
          <Switch
            id={id}
            aria-describedby={id + "-description"}
            checked={editor.settings.followTheme}
            onCheckedChange={(followTheme) =>
              editor.updateSettings({ ...editor.settings, followTheme })
            }
          />
        </Field>
      </PopoverContent>
    </Popover>
  )
}

export function ModeToggle({ editor }: { editor: Editor }) {
  const isDark = editor.mode === "dark"
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            aria-label="Dark mode"
            className="rounded-full px-2"
            pressed={isDark}
            onPressedChange={editor.toggleMode}
          >
            {isDark ? <Moon /> : <Sun />}
          </Toggle>
        }
      />
      <TooltipContent>{isDark ? "Light mode" : "Dark mode"}</TooltipContent>
    </Tooltip>
  )
}

export function Header({
  editor,
  compact = false,
}: {
  editor: Editor
  compact?: boolean
}) {
  return (
    <header
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b px-3 py-2 md:flex-nowrap md:px-4 md:py-0",
        compact ? "md:h-12" : "md:h-16"
      )}
    >
      <h1 className="flex items-center gap-2 font-semibold tracking-tight">
        <svg
          aria-hidden
          className="size-6"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M2 4h13l-2 4H0zM17 4h6l-2 4h-6zM9 10h6L9 22H3z" />
        </svg>
        <span className="max-[400px]:sr-only">Themattic</span>
      </h1>
      <Separator
        orientation="vertical"
        className="mx-2 my-auto hidden md:block data-vertical:h-5 data-vertical:self-center"
      />
      <div className="order-last flex w-full min-w-0 items-center md:order-none md:w-auto md:max-w-[320px] md:flex-1">
        <ThemePresets editor={editor} />
      </div>
      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <ModeToggle editor={editor} />
        <InterfaceSettings editor={editor} />
        <Separator
          orientation="vertical"
          className="hidden md:block data-vertical:h-6 data-vertical:self-center"
        />
        <ThemeActions editor={editor} />
      </div>
    </header>
  )
}
