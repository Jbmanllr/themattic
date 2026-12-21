// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import {
  ArrowUpCircle,
  ChartNoAxesColumn,
  ClipboardList,
  Database,
  File,
  Folder,
  HelpCircle,
  LayoutDashboard,
  List,
  Monitor,
  PanelLeft,
  PlusCircle,
  Search,
  Settings,
  Users,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { SectionCards } from "./section-cards"
import { ChartAreaInteractive } from "./chart-area-interactive"
import { ChartBarMixed } from "../charts/registry/chart-bar-mixed"
import { ChartPieDonut } from "./chart-pie-donut"
import { Documents } from "./documents"
import person1 from "../assets/avatars/person-1.webp"
import person2 from "../assets/avatars/person-2.webp"
import person3 from "../assets/avatars/person-3.webp"

const TEAM_ROLES = ["Owner", "Developer", "Billing", "Viewer"] as const
type TeamRole = (typeof TEAM_ROLES)[number]

const initialTeamMembers: readonly {
  readonly name: string
  readonly email: string
  readonly avatar: string
  readonly role: TeamRole
}[] = [
  {
    name: "Sofia Davis",
    email: "m@example.com",
    avatar: person1,
    role: "Owner",
  },
  {
    name: "Jackson Lee",
    email: "p@example.com",
    avatar: person2,
    role: "Developer",
  },
  {
    name: "Isabella Nguyen",
    email: "i@example.com",
    avatar: person3,
    role: "Billing",
  },
]

function DashboardTeamList() {
  const [members, setMembers] = useState(initialTeamMembers)
  return (
    <div className="grid grid-cols-1 gap-4">
      {members.map((member) => (
        <div
          key={member.email}
          className="flex items-center justify-between gap-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="border">
              <AvatarImage src={member.avatar} alt={member.name} />
              <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="truncate text-sm leading-none font-medium">
                {member.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {member.email}
              </p>
            </div>
          </div>
          <Select
            value={member.role}
            onValueChange={(next) => {
              const role = TEAM_ROLES.find((r) => r === next)
              if (!role) return
              setMembers((prev) =>
                prev.map((person) =>
                  person.email === member.email ? { ...person, role } : person
                )
              )
            }}
          >
            <SelectTrigger size="sm" aria-label={`Role for ${member.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent data-demo align="end" alignItemWithTrigger={false}>
              {TEAM_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {role}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  )
}

const sidebarStyles = [
  { value: "inset", label: "Inset" },
  { value: "sidebar", label: "Sidebar" },
  { value: "floating", label: "Floating" },
] as const

const menu = [
  [
    { label: "Dashboard", icon: LayoutDashboard, target: "summary" },
    { label: "Lifecycle", icon: List, target: "documents" },
    { label: "Analytics", icon: ChartNoAxesColumn, target: "traffic" },
    { label: "Projects", icon: Folder, target: "documents" },
    { label: "Team", icon: Users, target: "team" },
  ],
  [
    { label: "Data Library", icon: Database, target: "sources" },
    { label: "Reports", icon: ClipboardList, target: "sources" },
    { label: "Word Assistant", icon: File, target: "create" },
  ],
  [
    { label: "Settings", icon: Settings, target: "settings" },
    { label: "Get Help", icon: HelpCircle, target: "help" },
    { label: "Search", icon: Search, target: "search" },
  ],
]

export default function Dashboard() {
  const dashboard = useRef<HTMLDivElement>(null)
  const [creating, setCreating] = useState(false)
  const [wide, setWide] = useState(false)
  const [expanded, setExpanded] = useState(true)
  const [variant, setVariant] =
    useState<(typeof sidebarStyles)[number]["value"]>("inset")
  const [menuOpen, setMenuOpen] = useState(false)
  const [panel, setPanel] = useState("")
  const [showMetrics, setShowMetrics] = useState(true)
  const [title, setTitle] = useState("Documents")

  // The resizable preview can cross the sidebar breakpoint without a window resize.
  useEffect(() => {
    const el = dashboard.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const inlineSize =
        entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width
      const nextWide = inlineSize >= 768
      setWide(nextWide)
      if (nextWide) setMenuOpen(false)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  function chooseStyle(value: string | null) {
    const choice = sidebarStyles.find((item) => item.value === value)
    if (choice) setVariant(choice.value)
  }

  function navigate(target: string, label: string) {
    setMenuOpen(false)
    if (target === "create") setCreating(true)
    else if (target === "help" || target === "settings" || target === "team")
      setPanel(target)
    else {
      const search = target === "search"
      const element = document.getElementById(
        search ? "document-search" : "demo-" + target
      )
      setTitle(label)
      element?.scrollIntoView({ block: "start" })
      if (search) element?.focus()
    }
  }

  const sidebar = (
    <aside className="flex h-full min-h-0 flex-col overflow-y-auto text-sidebar-foreground [--primary-foreground:var(--sidebar-primary-foreground)] [--primary:var(--sidebar-primary)] [--ring:var(--sidebar-ring)]">
      <SidebarHeader className="shrink-0">
        <div className="flex min-h-8 items-center gap-2 px-2 text-base font-semibold">
          <ArrowUpCircle className="size-4" />
          Acme Inc.
          {!wide && (
            <DialogClose
              render={
                <Button variant="ghost" size="icon-sm" className="ml-auto" />
              }
              aria-label="Close dashboard menu"
            >
              <PanelLeft />
            </DialogClose>
          )}
        </div>
        <Button
          className="justify-start"
          onClick={() => navigate("create", "Quick Create")}
        >
          <PlusCircle data-icon="inline-start" />
          Quick Create
        </Button>
      </SidebarHeader>
      <SidebarContent className="min-h-10">
        {menu.map((group, i) => (
          <SidebarGroup key={i} className={i === 2 ? "mt-auto" : undefined}>
            {i === 1 && <SidebarGroupLabel>Documents</SidebarGroupLabel>}
            <SidebarMenu>
              {group.map(({ icon: Icon, label, target }) => (
                <SidebarMenuItem key={label}>
                  <SidebarMenuButton
                    isActive={title === label}
                    onClick={() => navigate(target, label)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="shrink-0">
        <div className="flex items-center gap-2 px-2">
          <Avatar>
            <AvatarFallback>
              <span className="text-foreground">CN</span>
            </AvatarFallback>
          </Avatar>
          <div className="text-sm font-medium">
            shadcn<p className="text-xs font-normal">m@example.com</p>
          </div>
        </div>
      </SidebarFooter>
    </aside>
  )

  return (
    <SidebarProvider
      ref={dashboard}
      open={expanded}
      onOpenChange={setExpanded}
      style={
        {
          "--sidebar-width": "14rem",
        } as CSSProperties
      }
      className="relative h-full min-h-0 overflow-hidden bg-background"
    >
      {wide && (
        <Sidebar
          variant={variant}
          inert={!expanded}
          aria-hidden={!expanded}
          className="absolute h-full border-sidebar-border"
        >
          {sidebar}
        </Sidebar>
      )}
      <SidebarInset role="presentation" className="min-w-0 overflow-hidden">
        <header className="flex shrink-0 items-center gap-3 border-b p-2">
          {wide ? (
            <SidebarTrigger
              aria-label="Toggle dashboard menu"
              aria-expanded={expanded}
            />
          ) : (
            <Dialog
              open={menuOpen}
              onOpenChange={setMenuOpen}
              modal="trap-focus"
            >
              <DialogTrigger
                render={<Button size="icon" variant="ghost" />}
                aria-label="Toggle dashboard menu"
              >
                <PanelLeft />
              </DialogTrigger>
              <DialogPortal container={dashboard}>
                <DialogOverlay className="absolute" />
                <DialogPrimitive.Popup
                  aria-label="Dashboard menu"
                  className="absolute inset-y-0 left-0 z-50 w-48 border-r border-sidebar-border bg-sidebar shadow-md outline-none"
                >
                  {sidebar}
                </DialogPrimitive.Popup>
              </DialogPortal>
            </Dialog>
          )}
          <Separator orientation="vertical" />
          <h2 className="flex-1 truncate font-medium">{title}</h2>
          {wide ? (
            <>
              <span className="text-xs text-muted-foreground">
                Sidebar style
              </span>
              <ToggleGroup
                aria-label="Sidebar style"
                size="sm"
                variant="outline"
                spacing={0}
                value={[variant]}
                onValueChange={([next]) => chooseStyle(next)}
              >
                {sidebarStyles.map(({ value, label }) => (
                  <ToggleGroupItem key={value} value={value}>
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </>
          ) : (
            <Select
              items={sidebarStyles}
              value={variant}
              onValueChange={chooseStyle}
            >
              <SelectTrigger aria-label="Sidebar style">
                <Monitor />
                <SelectValue />
              </SelectTrigger>
              <SelectContent data-demo align="end" alignItemWithTrigger={false}>
                <SelectGroup>
                  <SelectLabel>Desktop sidebar</SelectLabel>
                  {sidebarStyles.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </header>
        <div className="@container/main min-h-0 flex-1 scroll-pt-3 overflow-auto">
          <div
            id="demo-summary"
            className="grid min-w-0 grid-cols-1 gap-5 p-3 @xl/main:p-5"
          >
            {showMetrics && <SectionCards />}
            <div id="demo-traffic">
              <ChartAreaInteractive />
            </div>
            <Documents
              creating={creating}
              onCreated={() => setCreating(false)}
            />
            <div
              className="grid grid-cols-1 gap-4 @2xl/main:grid-cols-2"
              id="demo-sources"
            >
              <ChartPieDonut />
              <ChartBarMixed />
            </div>
          </div>
        </div>
      </SidebarInset>
      <Dialog
        open={!!panel}
        onOpenChange={(open) => {
          if (!open) setPanel("")
        }}
      >
        <DialogContent data-demo>
          <DialogHeader>
            <DialogTitle>
              {panel === "team"
                ? "Team"
                : panel === "help"
                  ? "Get Help"
                  : "Settings"}
            </DialogTitle>
            <DialogDescription>Acme Inc. dashboard</DialogDescription>
          </DialogHeader>
          {panel === "team" ? (
            <DashboardTeamList />
          ) : panel === "help" ? (
            <p>
              Choose a date range above Total Visitors. In the document list,
              choose a header to edit its details or use the grip to move it.
            </p>
          ) : (
            <div className="flex justify-between gap-2">
              <Label htmlFor="metrics-toggle">Show summary cards</Label>
              <Switch
                id="metrics-toggle"
                checked={showMetrics}
                onCheckedChange={setShowMetrics}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}
