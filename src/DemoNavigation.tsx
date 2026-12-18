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

import { primaryPages } from "./routeCodec"

export const stagePages: string[] = [...primaryPages]

type Screen = { value: string; label: string; icon: LucideIcon }

const groups = [
  {
    title: "Workspaces",
    items: [
      { value: "Issues", label: "Issue tracker", icon: CircleDot },
      { value: "Agent", label: "AI agent", icon: Sparkles },
      { value: "Mail", label: "Mail", icon: Mail },
    ],
  },
  {
    title: "Dashboards",
    items: [
      { value: "Dashboard", label: "Dashboard", icon: LayoutDashboard },
      { value: "Operations", label: "Dispatch map", icon: MapPinned },
      { value: "Reports", label: "Studio finances", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "Media",
    items: [
      { value: "Music", label: "Music", icon: AudioLines },
      { value: "Video", label: "Video", icon: MonitorPlay },
    ],
  },
  {
    title: "Commerce",
    items: [
      { value: "Catalog", label: "Shop catalog", icon: LayoutGrid },
      { value: "Product", label: "Product detail", icon: ShoppingBag },
    ],
  },
  {
    title: "Travel",
    items: [
      { value: "Rentals", label: "Rental map", icon: TreePalm },
      { value: "Rental", label: "Rental details", icon: House },
      { value: "Trips", label: "My trips", icon: Ticket },
    ],
  },
  {
    title: "Journal",
    items: [
      { value: "Blog", label: "Blog", icon: Newspaper },
      { value: "Category", label: "Category", icon: Tags },
      { value: "Post", label: "Blog post", icon: BookOpen },
    ],
  },
  {
    title: "Account",
    items: [
      { value: "Settings", label: "User settings", icon: Settings2 },
      { value: "Notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    title: "Community",
    items: [
      { value: "Board", label: "Discussion board", icon: MessagesSquare },
      { value: "Thread", label: "Thread", icon: MessageCircle },
    ],
  },
  {
    title: "Web & support",
    items: [
      { value: "Marketing", label: "Marketing", icon: PanelsTopLeft },
      { value: "FAQ", label: "Help & FAQ", icon: CircleHelp },
    ],
  },
  {
    title: "Building blocks",
    items: [
      { value: "Cards", label: "Cards", icon: GalleryVerticalEnd },
      { value: "Typography", label: "Typography", icon: Type },
      { value: "Application", label: "Application", icon: Blocks },
    ],
  },
  {
    title: "Core checks",
    items: [
      { value: "Motifs", label: "Motifs & segmented", icon: Layers },
      { value: "Overrides", label: "Local overrides", icon: Code2 },
    ],
  },
] satisfies { title: string; items: Screen[] }[]

const examples = groups.flatMap((group) => group.items)
export const pages = [...stagePages, ...examples.map((t) => t.value)]

export function DemoNavigation({
  page,
  navigate,
}: {
  page: string
  navigate: (page: string) => void
}) {
  const index = examples.findIndex((x) => x.value === page)
  const selected = examples[index]
  const Glyph = selected?.icon ?? Boxes

  return (
    <div className="nav-pages">
      <div className="nav-tabs">
        {stagePages.map((p) => (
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
