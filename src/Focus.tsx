import { useState } from "react"
import { ArrowLeftRight, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ThemePanel } from "@/theme"
import { cn } from "@/lib/utils"
import type { Workspace } from "./App"
import { Header } from "./Header"
import { Preview } from "./Preview"
import { useControlsPanel } from "./useControlsPanel"

export function Focus(workspace: Workspace) {
  const { open, setOpen, opener, panelProps } = useControlsPanel(false)
  const [right, setRight] = useState(false)
  return (
    <>
      <Header editor={workspace.editor} compact />
      <div className="relative min-h-0 flex-1">
        <Preview
          {...workspace}
          showPanel={() => setOpen(true)}
          floating
          controls={
            <Toggle
              ref={opener}
              pressed={open}
              onPressedChange={setOpen}
              aria-label="Theme controls"
            >
              <SlidersHorizontal data-icon="inline-start" />
              <span className="hidden @min-[880px]/shell:inline">Controls</span>
            </Toggle>
          }
        />
        {open && (
          <aside
            {...panelProps}
            aria-label="Theme controls"
            className={cn(
              "absolute top-16 bottom-4 flex max-h-[720px] w-[min(340px,calc(100%-24px))] flex-col overflow-hidden rounded-xl border bg-background shadow-xl max-md:bottom-[72px]",
              right ? "right-3" : "left-3"
            )}
          >
            <div className="flex items-center gap-1 border-b py-2 pr-2 pl-4">
              <h2 className="mr-auto text-sm font-medium">Theme controls</h2>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hidden min-[880px]:inline-flex"
                aria-label="Move controls"
                title="Move controls"
                onClick={() => setRight(!right)}
              >
                <ArrowLeftRight />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setOpen(false)}
                aria-label="Close controls"
              >
                <X />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <ThemePanel editor={workspace.editor} />
            </div>
          </aside>
        )}
      </div>
    </>
  )
}
