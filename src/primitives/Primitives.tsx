import { Backdrops, BackdropBar, SpecimenRow } from "./Backdrops"
import { useRef, useState } from "react"
import type { ControlSize } from "@themattic/theme"
import { Ruler, Search, X } from "lucide-react"
import { Bar, BarChart } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Toggle } from "@/components/ui/toggle"
import { Conversation } from "@/demos/conversation"
import { useActions } from "./Actions"
import { fields, choices } from "./Fields"
import { display, layout } from "./Display"
import { navigation, overlays } from "./Navigation"
import type { Specimen } from "./Sample"
import "./primitives.css"

const extraLayout: Specimen[] = [
  {
    name: "Chart",
    keywords: "BarChart data visualization",
    content: (
      <ChartContainer
        className="h-24 w-full max-w-sm"
        config={{
          views: { label: "Views", color: "var(--chart-1)" },
          visits: { label: "Visits", color: "var(--chart-2)" },
        }}
      >
        <BarChart
          accessibilityLayer
          data={[20, 54, 30, 40, 65, 56, 81, 50, 62, 70, 44, 74].map((v) => ({
            views: v,
            visits: Math.round(v * 0.65),
          }))}
        >
          <ChartTooltip content={<ChartTooltipContent hideLabel />} />
          <Bar
            dataKey="views"
            fill="var(--color-views)"
            radius={3}
            isAnimationActive={false}
          />
          <Bar
            dataKey="visits"
            fill="var(--color-visits)"
            radius={3}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    ),
  },
  {
    name: "Message",
    keywords: "Bubble MessageScroller chat conversation",
    content: (
      <div className="h-28 min-w-0 flex-1">
        <Conversation
          messages={[
            { content: "Which version?", variant: "received" },
            { content: "The compact one.", variant: "sent" },
            { content: "Saved to the library.", variant: "received" },
          ]}
        />
      </div>
    ),
  },
]
const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "")
export function Primitives({
  chooseSize,
}: {
  chooseSize: (size: ControlSize) => void
}) {
  const actions = useActions(chooseSize)
  const groups = {
    Actions: actions,
    Fields: fields,
    Choice: choices,
    Display: display,
    Navigation: navigation,
    Overlays: overlays,
    Layout: [...layout, ...extraLayout],
  }
  const [category, select] = useState("All")
  const [query, search] = useState("")
  const [measure, showMeasure] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  const categories = ["All", ...Object.keys(groups)]
  const entries = Object.entries(groups).flatMap(([group, items]) => {
    if (category !== "All" && category !== group) return []
    const list = items.filter(({ name, keywords }) =>
      normalize(group + " " + name + " " + (keywords ?? "")).includes(
        normalize(query)
      )
    )
    return list.length ? [{ group, list }] : []
  })
  const count = entries.reduce((n, entry) => n + entry.list.length, 0)
  function filter(next: string, term = "") {
    select(next)
    search(term)
    const area = root.current?.querySelector(".primitive-list")?.parentElement
    if (area) area.scrollTop = 0
  }
  const list = (
    <div className="primitive-list">
      {entries.map(({ group, list }) => (
        <section
          key={group}
          aria-label={group + " examples"}
          className="primitive-section"
        >
          {category === "All" && <h3 className="primitive-heading">{group}</h3>}
          {list.map((item) => (
            <SpecimenRow key={item.name} {...item} />
          ))}
        </section>
      ))}
      {count === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No matching primitives</EmptyTitle>
          </EmptyHeader>
          <Button variant="outline" onClick={() => filter("All")}>
            Clear search
          </Button>
        </Empty>
      )}
    </div>
  )
  return (
    <Backdrops>
      <div ref={root} className="primitive-catalogue" data-measure={measure}>
        <Tabs
          value={category}
          onValueChange={(v) => filter(v)}
          className="gap-0"
        >
          <header className="primitive-tools" data-themattic="local">
            <div className="primitive-bar">
              <h2>Primitives</h2>
              <div className="primitive-search">
                <InputGroup>
                  <InputGroupAddon>
                    <Search />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="search"
                    aria-label="Find a primitive"
                    placeholder="Find a primitive…"
                    value={query}
                    onChange={(e) => filter("All", e.target.value)}
                  />
                  {query && (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label="Clear primitive search"
                        onClick={() => filter("All")}
                      >
                        <X />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>
              </div>
              <Toggle
                className="shrink-0"
                variant="outline"
                aria-label="Show measured heights"
                title="Rendered heights in pixels"
                pressed={measure}
                onPressedChange={showMeasure}
              >
                <Ruler />
                <span>Heights</span>
              </Toggle>
            </div>
            <TabsList
              aria-label="Primitive families"
              variant="line"
              className="primitive-families"
            >
              {categories.map((group) => (
                <TabsTrigger key={group} value={group}>
                  {group}
                </TabsTrigger>
              ))}
            </TabsList>
            <BackdropBar />
            <span className="sr-only" aria-live="polite">
              {count} example rows
            </span>
          </header>
          {categories.map((group) => (
            <TabsContent value={group} key={group} className="min-w-0">
              {category === group && list}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </Backdrops>
  )
}
