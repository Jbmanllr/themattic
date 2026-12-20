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

  return (
    <div className="nav-pages">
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
