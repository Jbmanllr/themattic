// Adapted from tweakcn's theme-control-panel and colors-tab-content (Apache-2.0).
// The preview and all controls share the same light/dark editor state.
import { RefreshCw, Search, X } from "lucide-react"
import { Accordion } from "@/components/ui/accordion"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Toggle } from "@/components/ui/toggle"
import { colorKeys, colorPairs, foregroundOf, titleOf } from "./model"
import type { EditorProps } from "./useThemeEditor"
import { ColorField } from "./ColorField"
import { Section } from "./controls"
import { Other, Typography } from "./Settings"
import { Radius } from "./RadiusPanel"
import { Contrast } from "./Contrast"

const groups = [
  ...colorPairs.slice(0, 8).map((key) => ({
    title: key === "background" ? "Base" : titleOf(key),
    rows: [
      { name: key, label: "Background" },
      { name: foregroundOf(key), label: "Foreground" },
    ],
  })),
  {
    title: "Border & Input",
    rows: ["border", "input", "ring"].map((name) => ({
      name,
      label: titleOf(name),
    })),
  },
  {
    title: "Chart",
    rows: colorKeys
      .filter((k) => k.startsWith("chart-"))
      .map((name) => ({ name, label: titleOf(name) })),
  },
  {
    title: "Sidebar",
    rows: colorKeys
      .filter((k) => k.startsWith("sidebar"))
      .map((name) => ({
        name,
        label:
          name === "sidebar"
            ? "Background"
            : titleOf(name.replace("sidebar-", "")).replace(
                " Foreground",
                " FG"
              ),
      })),
  },
]

function Colors({ editor }: EditorProps) {
  const { search, setSearch, target } = editor
  const query = search.trim().toLowerCase().replace(/^--/, "")
  const visible = groups
    .map(({ title, rows }) => ({
      title,
      rows: rows.filter(({ name, label }) =>
        [title, name, label, titleOf(name)].some((text) =>
          text.toLowerCase().includes(query)
        )
      ),
    }))
    .filter((g) => g.rows.length)
  const expanded = visible
    .filter(
      (g) =>
        query ||
        ["Primary", "Secondary"].includes(g.title) ||
        g.rows.some((r) => r.name === target?.name)
    )
    .map((g) => g.title)
  return (
    <>
      <div className="flex items-center gap-1 px-4 pb-3">
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search colors..."
            aria-label="Search colors"
          />
          {search && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Contrast editor={editor} />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {!visible.length && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No colors found</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
        <Accordion
          className="px-4 pb-20 md:pb-5"
          multiple
          key={query + ":" + target?.id}
          defaultValue={expanded}
        >
          {visible.map(({ title, rows }) => (
            <Section
              key={title}
              title={title}
              action={
                title === "Sidebar" && (
                  <Toggle
                    size="sm"
                    pressed={editor.synced}
                    onPressedChange={editor.toggleSync}
                    title="Sync sidebar with base colors"
                    aria-label="Sync sidebar with base colors"
                  >
                    <RefreshCw data-icon="inline-start" />
                    Sync
                  </Toggle>
                )
              }
            >
              {rows.map(({ name, label }) => (
                <ColorField
                  key={name}
                  name={name}
                  label={label}
                  editor={editor}
                />
              ))}
            </Section>
          ))}
        </Accordion>
      </ScrollArea>
    </>
  )
}

export function ThemePanel({ editor }: EditorProps) {
  return (
    <Tabs
      value={editor.tab}
      onValueChange={editor.setTab}
      className="@container/theme-panel h-full min-h-0 gap-2"
    >
      <div className="flex h-14 shrink-0 items-center px-4">
        <TabsList
          aria-label="Theme controls"
          variant="line"
          className="preview-tabs p-0"
        >
          {["colors", "typography", "radius", "other"].map((tab) => (
            <TabsTrigger
              key={tab}
              value={tab}
              className="flex-none rounded-full px-1.5 text-xs after:hidden @[340px]/theme-panel:px-2 @[340px]/theme-panel:text-sm"
            >
              {titleOf(tab)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value="colors" className="flex min-h-0 flex-col">
        <Colors editor={editor} />
      </TabsContent>
      <TabsContent value="typography" className="min-h-0">
        <ScrollArea className="h-full">
          <Typography editor={editor} />
        </ScrollArea>
      </TabsContent>
      <TabsContent
        value="radius"
        className="min-h-0 max-md:in-[#controls-pane]:mb-18"
      >
        <ScrollArea className="h-full">
          <Radius editor={editor} />
        </ScrollArea>
      </TabsContent>
      <TabsContent value="other" className="min-h-0">
        <h2 className="sr-only">Layout and effects</h2>
        <ScrollArea className="h-full">
          <Other editor={editor} key={editor.target?.id} />
        </ScrollArea>
      </TabsContent>
    </Tabs>
  )
}
