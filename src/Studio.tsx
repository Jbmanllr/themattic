// Adapted from tweakcn's editor layout for Base UI and a local theme.
import { useState } from "react"
import { PanelsTopLeft, SlidersHorizontal } from "lucide-react"
import { ThemePanel } from "@/theme"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMediaQuery } from "@base-ui/react/unstable-use-media-query"
import type { Workspace } from "./App"
import { Header } from "./Header"
import { Preview } from "./Preview"

export function Studio(workspace: Workspace) {
  const mobile = useMediaQuery("(width < 768px)", { noSsr: true })
  const [section, setSection] = useState("preview")

  // Stack the panes on phones so even hidden charts keep their dimensions.
  function pane(name: string) {
    return {
      id: name + "-pane",
      role: mobile ? "tabpanel" : undefined,
      "aria-labelledby": mobile ? name + "-tab" : undefined,
      inert: mobile && section !== name,
    }
  }

  return (
    <>
      <Header editor={workspace.editor} />
      <Tabs
        className="min-h-0 flex-1 gap-0"
        value={section}
        onValueChange={setSection}
      >
        {mobile && (
          <TabsList className="w-full rounded-none" aria-label="Workspace">
            <TabsTrigger
              value="controls"
              id="controls-tab"
              aria-controls="controls-pane"
            >
              <SlidersHorizontal /> Controls
            </TabsTrigger>
            <TabsTrigger
              value="preview"
              id="preview-tab"
              aria-controls="preview-pane"
            >
              <PanelsTopLeft /> Preview
            </TabsTrigger>
          </TabsList>
        )}
        <ResizablePanelGroup
          orientation="horizontal"
          disabled={mobile}
          className="relative min-h-0 flex-1 *:inert:invisible max-md:*:absolute max-md:*:inset-0"
        >
          <ResizablePanel
            {...pane("controls")}
            className="max-md:[&_[data-slot=scroll-area-viewport]]:scroll-pb-20"
            defaultSize="30%"
            minSize={mobile ? 0 : 290}
            maxSize="40%"
          >
            <ThemePanel editor={workspace.editor} />
          </ResizablePanel>
          {!mobile && <ResizableHandle aria-label="Resize controls" />}
          <ResizablePanel {...pane("preview")}>
            <Preview {...workspace} showPanel={() => setSection("controls")} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </Tabs>
    </>
  )
}
