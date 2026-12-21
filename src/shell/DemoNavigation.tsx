import { useEffect, useRef } from "react"
import {
  TreePalm,
  House,
  Ticket,
  Newspaper,
  Tags,
  BookOpen,
  Settings2,
  Bell,
  MessagesSquare,
  MessageCircle,
  AudioLines,
  Blocks,
  Boxes,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleDot,
  Code2,
  GalleryVerticalEnd,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MapPinned,
  MonitorPlay,
  PanelsTopLeft,
  ShoppingBag,
  Sparkles,
  Type,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  demoNavGroups,
  pageTitles,
  primaryPages,
  type DemoPage,
  type SecondaryDemoPage,
} from "../routeCodec"

const pageIcons: Record<SecondaryDemoPage, LucideIcon> = {
  Issues: CircleDot,
  Agent: Sparkles,
  Mail,
  Dashboard: LayoutDashboard,
  Operations: MapPinned,
  Reports: ChartNoAxesCombined,
  Music: AudioLines,
  Video: MonitorPlay,
  Catalog: LayoutGrid,
  Product: ShoppingBag,
  Rentals: TreePalm,
  Rental: House,
  Trips: Ticket,
  Blog: Newspaper,
  Category: Tags,
  Post: BookOpen,
  Settings: Settings2,
  Notifications: Bell,
  Board: MessagesSquare,
  Thread: MessageCircle,
  Marketing: PanelsTopLeft,
  FAQ: CircleHelp,
  Cards: GalleryVerticalEnd,
  Typography: Type,
  Application: Blocks,
  Motifs: Layers,
  Overrides: Code2,
}

type Screen = {
  readonly value: SecondaryDemoPage
  readonly label: string
  readonly icon: LucideIcon
}

const groups: readonly { readonly title: string; readonly items: Screen[] }[] =
  demoNavGroups.map((group) => ({
    title: group.title,
    items: group.pages.map((value) => ({
      value,
      label: pageTitles[value],
      icon: pageIcons[value],
    })),
  }))

const examples: readonly Screen[] = groups.flatMap((group) => group.items)

export function DemoNavigation({
  page,
  navigate,
}: {
  page: DemoPage | "Themes"
  navigate: (page: DemoPage) => void
}) {
  const index = examples.findIndex((x) => x.value === page)
  const selected = examples[index]
  const Glyph = selected?.icon ?? Boxes
  const navPagesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = navPagesRef.current
    if (!container) return
    let userScrolled = false
    let rafId = 0
    const markUserScrolled = () => {
      userScrolled = true
    }
    const updateOverflow = () => {
      const left = container.scrollLeft > 1
      const right =
        container.scrollLeft + container.clientWidth < container.scrollWidth - 1
      if (container.hasAttribute("data-overflow-left") !== left) {
        container.toggleAttribute("data-overflow-left", left)
      }
      if (container.hasAttribute("data-overflow-right") !== right) {
        container.toggleAttribute("data-overflow-right", right)
      }
    }
    const scrollActiveIntoView = () => {
      const active = container.querySelector<HTMLElement>(
        '[aria-current="page"], .choose.active'
      )
      if (active) {
        const containerRect = container.getBoundingClientRect()
        const activeRect = active.getBoundingClientRect()
        if (containerRect.width > 0) {
          if (activeRect.left < containerRect.left) {
            container.scrollLeft += activeRect.left - containerRect.left
          } else if (activeRect.right > containerRect.right) {
            container.scrollLeft += Math.min(
              activeRect.right - containerRect.right,
              activeRect.left - containerRect.left
            )
          }
        }
      }
      updateOverflow()
    }
    const scheduleSync = () => {
      if (rafId !== 0) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        if (!userScrolled) {
          scrollActiveIntoView()
        } else {
          updateOverflow()
        }
      })
    }
    scrollActiveIntoView()
    scheduleSync()
    container.addEventListener("pointerdown", markUserScrolled, {
      passive: true,
    })
    container.addEventListener("wheel", markUserScrolled, { passive: true })
    container.addEventListener("touchstart", markUserScrolled, {
      passive: true,
    })
    container.addEventListener("scroll", updateOverflow, { passive: true })
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            scheduleSync()
          })
        : null
    observer?.observe(container)
    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId)
      container.removeEventListener("pointerdown", markUserScrolled)
      container.removeEventListener("wheel", markUserScrolled)
      container.removeEventListener("touchstart", markUserScrolled)
      container.removeEventListener("scroll", updateOverflow)
      observer?.disconnect()
    }
  }, [page])

  return (
    <div ref={navPagesRef} className="nav-pages">
      <div className="nav-tabs">
        {primaryPages.map((p) => (
          <Button
            key={p}
            variant="ghost"
            size="sm"
            className="nav-tab"
            aria-current={page === p ? "page" : undefined}
            onClick={() => navigate(p)}
          >
            {p}
          </Button>
        ))}
      </div>
      <span className="nav-sep" aria-hidden="true" />
      <Select
        items={examples}
        value={selected?.value ?? null}
        onValueChange={(next) => {
          if (next) navigate(next)
        }}
      >
        <SelectTrigger
          aria-label="Examples"
          className={selected ? "choose active" : "choose"}
          size="sm"
          title="Browse example screens and core checks"
        >
          <Glyph aria-hidden="true" />
          <SelectValue placeholder="Examples" />
        </SelectTrigger>
        <SelectContent
          align="start"
          alignItemWithTrigger={false}
          className="demo-library"
        >
          <div className="demo-sections">
            {groups.map((group) => (
              <SelectGroup key={group.title}>
                <SelectLabel>{group.title}</SelectLabel>
                {group.items.map(({ value, label, icon: Icon }) => (
                  <SelectItem key={value} value={value} label={label}>
                    <Icon aria-hidden="true" />
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </div>
        </SelectContent>
      </Select>
      {selected && (
        <div className="demo-paging">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Previous example"
            title="Previous example"
            onClick={() =>
              navigate(
                examples[(index + examples.length - 1) % examples.length].value
              )
            }
          >
            <ChevronLeft />
          </Button>
          <span>
            {index + 1} / {examples.length}
          </span>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Next example"
            title="Next example"
            onClick={() =>
              navigate(examples[(index + 1) % examples.length].value)
            }
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  )
}
