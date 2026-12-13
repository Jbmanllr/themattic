// Adapted from tweakcn's editor layout for Base UI and a local theme.
import { useState } from "react"
import { PanelsTopLeft, SlidersHorizontal } from "lucide-react"
import { ThemePanel } from "@/theme"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMediaQuery } from "@base-ui/react/unstable-use-media-query"
import type { Workspace } from "./App"
import { Header } from "./Header"
import { Preview } from "./Preview"

export function Studio(workspace: Workspace) {
  const mobile = useMediaQuery("(width < 768px)", { noSsr: true })
  const [section, setSection] = useState("preview")
  const panel = <ThemePanel editor={workspace.editor} />
  const preview = (
    <Preview {...workspace} showPanel={() => setSection("controls")} />
  )
  return (
    <>
      <Header editor={workspace.editor} />
      {mobile ? (
        <Tabs
          className="min-h-0 flex-1 gap-0"
          value={section}
          onValueChange={setSection}
        >
          <TabsList className="w-full rounded-none" aria-label="Workspace">
            <TabsTrigger value="controls">
              <SlidersHorizontal /> Controls
            </TabsTrigger>
            <TabsTrigger value="preview">
              <PanelsTopLeft /> Preview
            </TabsTrigger>
          </TabsList>
          <TabsContent value="controls" className="min-h-0">
            {panel}
          </TabsContent>
          <TabsContent value="preview" className="min-h-0">
            {preview}
          </TabsContent>
        </Tabs>
      ) : (
        <ResizablePanelGroup
          orientation="horizontal"
          className="min-h-0 flex-1"
        >
          <ResizablePanel defaultSize="30%" minSize={290} maxSize="40%">
            {panel}
          </ResizablePanel>
          <ResizableHandle aria-label="Resize controls" />
          <ResizablePanel>{preview}</ResizablePanel>
        </ResizablePanelGroup>
      )}
    </>
  )
}
