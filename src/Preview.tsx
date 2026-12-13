// Adapted from tweakcn's theme preview panel for the local Base UI editor.
import { useEffect, useState, type ReactNode } from "react"
import {
  AppWindow,
  Blocks,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  EllipsisVertical,
  Globe,
  Inspect,
  LayoutGrid,
  Mail as MailIcon,
  Maximize,
  Megaphone,
  Minimize,
  Palette as PaletteIcon,
  Type,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs } from "@base-ui/react/tabs"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Toggle } from "@/components/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Cards,
  Dashboard,
  Application,
  Marketing,
  Mail,
  Typography,
} from "@/demos"
import { Palette } from "@/theme/Palette"
import { cn } from "@/lib/utils"
import type { Workspace } from "./App"
import { Components } from "./Components"
import { Custom } from "./Custom"
import { ModeToggle } from "./Header"
import { TokenInspector } from "./TokenInspector"

const pages = [
  { id: "custom", name: "Custom", icon: Globe },
  { id: "cards", name: "Cards", icon: LayoutGrid, Demo: Cards },
  {
    id: "dashboard",
    name: "Dashboard",
    icon: ChartNoAxesCombined,
    Demo: Dashboard,
  },
  {
    id: "application",
    name: "Application",
    icon: AppWindow,
    Demo: Application,
  },
  { id: "marketing", name: "Marketing", icon: Megaphone, Demo: Marketing },
  { id: "components", name: "Components", icon: Blocks, Demo: Components },
  { id: "mail", name: "Mail", icon: MailIcon, Demo: Mail },
  { id: "typography", name: "Typography", icon: Type, Demo: Typography },
  { id: "colors", name: "Color Palette", icon: PaletteIcon },
] as const

export type Page = (typeof pages)[number]["id"]

export function initialPage(): Page {
  const value = new URLSearchParams(location.search).get("p")
  return pages.find((item) => value === item.id)?.id ?? "cards"
}

function PageMenu({
  page,
  changePage,
  compact,
}: Pick<Workspace, "page" | "changePage"> & { compact?: boolean }) {
  const current = pages.find((item) => item.id === page)!
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          compact ? (
            <Button size="sm" variant="ghost" aria-label="Choose preview">
              <current.icon data-icon="inline-start" />
              {current.name}
              <ChevronDown data-icon="inline-end" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              aria-label="More previews"
              title="More previews"
            >
              <EllipsisVertical />
            </Button>
          )
        }
      />
      <DropdownMenuContent className="w-44">
        <DropdownMenuGroup>
          {pages.slice(compact ? 0 : 5).map(({ id, name, icon: Icon }) => (
            <DropdownMenuItem key={id} onClick={() => changePage(id)}>
              <Icon /> {name}
              {page === id && <Check className="ml-auto" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type PreviewProps = Workspace & {
  controls?: ReactNode
  rail?: boolean
  floating?: boolean
  showPanel: () => void
}

export function Preview({
  page,
  editor,
  changePage,
  showPanel,
  rail,
  floating,
  controls,
}: PreviewProps) {
  const [full, fullscreen] = useState(false)
  const [inspecting, inspect] = useState(false)
  const active = pages.find((item) => item.id === page)!
  const vertical = rail && !full
  const canInspect = page !== "colors" && page !== "custom"
  const fullTitle = full ? "Exit full screen" : "Full screen"

  function edit(name: string) {
    inspect(false)
    fullscreen(false)
    showPanel()
    editor.focusColor(name)
  }

  useEffect(() => {
    function exit(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return
      if (inspecting) inspect(false)
      else fullscreen(false)
    }
    window.addEventListener("keydown", exit)
    return () => window.removeEventListener("keydown", exit)
  }, [inspecting])

  return (
    // The generated root styles all descendant tabs, including tabs in demos.
    <Tabs.Root
      orientation={vertical ? "vertical" : "horizontal"}
      value={page}
      onValueChange={changePage}
      className={cn(
        "@container/shell flex min-h-0 min-w-0 flex-1 bg-background data-horizontal:flex-col",
        full ? "fixed inset-0 z-20" : "h-full"
      )}
    >
      {vertical && (
        <div className="shrink-0 overflow-y-auto border-r bg-muted/40 p-2">
          <TabsList
            aria-label="Previews"
            variant="line"
            className="preview-tabs flex-col gap-2"
          >
            {pages.map(({ id, name, icon: Icon }) => (
              <Tooltip key={id}>
                <TooltipTrigger
                  render={
                    <TabsTrigger value={id} aria-label={name} className="p-2">
                      <Icon />
                    </TabsTrigger>
                  }
                />
                <TooltipContent side="right">{name}</TooltipContent>
              </Tooltip>
            ))}
          </TabsList>
        </div>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          className={cn(
            "flex shrink-0 items-center justify-between gap-1 px-2 @min-[560px]/shell:px-4",
            vertical ? "h-12" : "h-14",
            floating &&
              !full &&
              "mx-auto my-2 h-11 w-[calc(100%-24px)] max-w-[840px] rounded-full border shadow-sm"
          )}
        >
          {vertical ? (
            <h2 className="pl-1 text-sm font-medium">{active.name}</h2>
          ) : (
            <>
              <div className="flex items-center @max-[840px]/shell:hidden">
                <TabsList
                  aria-label="Previews"
                  variant="line"
                  className="preview-tabs h-8 p-0"
                >
                  {pages
                    .filter((item, index) => index < 5 || item.id === page)
                    .map(({ id, name }) => (
                      <TabsTrigger
                        key={id}
                        value={id}
                        className="rounded-full px-3"
                      >
                        {name}
                      </TabsTrigger>
                    ))}
                </TabsList>
                <PageMenu page={page} changePage={changePage} />
              </div>
              <div className="@min-[840px]/shell:hidden">
                <PageMenu compact page={page} changePage={changePage} />
              </div>
            </>
          )}
          <div className="flex items-center gap-0.5">
            {full ? <ModeToggle editor={editor} /> : controls}
            {canInspect && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Toggle
                      aria-label="Inspect colors"
                      pressed={inspecting}
                      onPressedChange={inspect}
                    >
                      <Inspect />
                      {inspecting && (
                        <span className="hidden @min-[901px]/shell:inline">
                          On
                        </span>
                      )}
                    </Toggle>
                  }
                />
                <TooltipContent>
                  Inspect a color, then click to edit
                </TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    aria-label={fullTitle}
                    variant="ghost"
                    size="icon"
                    onClick={() => fullscreen(!full)}
                  >
                    {full ? <Minimize /> : <Maximize />}
                  </Button>
                }
              />
              <TooltipContent>{fullTitle}</TooltipContent>
            </Tooltip>
          </div>
        </div>
        <TokenInspector
          enabled={canInspect && inspecting}
          tokens={editor.tokens}
          edit={edit}
        >
          {pages.map((item) => (
            <TabsContent
              key={item.id}
              value={item.id}
              className={cn(
                // Keep the gutters inside the scrollport so outer card rings stay visible.
                "@container relative isolate h-full min-h-0 overflow-auto overscroll-contain",
                item.id !== "colors" && "demo-surface",
                item.id === "dashboard" && "pb-[72px]",
                item.id === "cards"
                  ? "pt-1"
                  : "px-2 pt-2 @min-[560px]/shell:px-4"
              )}
            >
              {"Demo" in item ? (
                <item.Demo />
              ) : item.id === "custom" ? (
                <Custom editor={editor} />
              ) : (
                <Palette editor={editor} onEdit={edit} />
              )}
              {item.id !== "custom" && item.id !== "dashboard" && (
                <div className="h-[80px]" aria-hidden />
              )}
            </TabsContent>
          ))}
        </TokenInspector>
      </div>
    </Tabs.Root>
  )
}
