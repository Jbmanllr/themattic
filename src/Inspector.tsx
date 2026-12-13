import { useState } from "react"
import { PanelRight } from "lucide-react"
import { ThemePanel } from "@/theme"
import { Toggle } from "@/components/ui/toggle"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useMediaQuery } from "@base-ui/react/unstable-use-media-query"
import type { Workspace } from "./App"
import { Header } from "./Header"
import { Preview } from "./Preview"
import { useControlsPanel } from "./useControlsPanel"

export function Inspector(workspace: Workspace) {
  const mobile = useMediaQuery("(width < 768px)", { noSsr: true })
  const { open, setOpen, opener, panelProps } = useControlsPanel(true)
  const [sheet, setSheet] = useState(false)
  const toggle = mobile ? setSheet : setOpen
  const panel = <ThemePanel editor={workspace.editor} />
  return (
    <>
      <Header editor={workspace.editor} compact />
      <div className="flex min-h-0 flex-1">
        <Preview
          {...workspace}
          showPanel={() => toggle(true)}
          rail={!mobile}
          controls={
            <Toggle
              ref={opener}
              pressed={mobile ? sheet : open}
              onPressedChange={toggle}
              aria-label="Show controls"
              title="Show controls"
            >
              <PanelRight />
            </Toggle>
          }
        />
        {mobile ? (
          <Sheet open={sheet} onOpenChange={setSheet}>
            <SheetContent
              finalFocus={opener}
              className="data-[side=right]:w-[min(94vw,360px)]"
            >
              <SheetHeader>
                <SheetTitle>Theme controls</SheetTitle>
              </SheetHeader>
              <div className="min-h-0 flex-1">{panel}</div>
            </SheetContent>
          </Sheet>
        ) : (
          open && (
            <aside
              {...panelProps}
              className="w-[300px] shrink-0 border-l"
              aria-label="Theme controls"
            >
              {panel}
            </aside>
          )
        )}
      </div>
    </>
  )
}
