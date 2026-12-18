// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import person5 from "../assets/avatars/person-5.webp"
import person4 from "../assets/avatars/person-4.webp"
import person3 from "../assets/avatars/person-3.webp"
import person2 from "../assets/avatars/person-2.webp"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  PaperclipIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react"
import { useMemo, useState } from "react"

type ActivityType = "file-upload" | "task-completed" | "event-scheduled"

type ActivityItem = {
  type: ActivityType
  actor: { name: string; avatar?: string }
  action: string
  target: string
  badge: string
  timestamp: string
}

const activityIcons: Record<ActivityType, LucideIcon> = {
  "file-upload": PaperclipIcon,
  "task-completed": CheckCircle2Icon,
  "event-scheduled": CalendarDaysIcon,
}

const activityItems: ActivityItem[] = [
  {
    type: "event-scheduled",
    actor: { name: "Nathaniel Caldwell" },
    action: "booked a call tomorrow at",
    target: "4:00 PM - 5:00 PM",
    badge: "Team meeting",
    timestamp: "2 mins ago",
  },
  {
    type: "task-completed",
    actor: { name: "Lucy Aniston", avatar: person5 },
    action: "completed",
    target: "Sprint 12",
    badge: "All tasks completed",
    timestamp: "9 mins ago",
  },
  {
    type: "file-upload",
    actor: { name: "Lucy Aniston", avatar: person5 },
    action: "uploaded a file to",
    target: "Legal folder",
    badge: "Report.pdf",
    timestamp: "10 mins ago",
  },
  {
    type: "file-upload",
    actor: { name: "Jackson Lee", avatar: person4 },
    action: "uploaded a file to",
    target: "Design assets",
    badge: "Homepage_v3.fig",
    timestamp: "24 mins ago",
  },
  {
    type: "event-scheduled",
    actor: { name: "Emma Wilson", avatar: person3 },
    action: "scheduled a review on Friday at",
    target: "10:00 AM - 11:00 AM",
    badge: "Quarterly review",
    timestamp: "1 hour ago",
  },
  {
    type: "task-completed",
    actor: { name: "William Kim", avatar: person2 },
    action: "completed",
    target: "Onboarding flow",
    badge: "All tasks completed",
    timestamp: "2 hours ago",
  },
]

const typeFilters = [
  {
    value: "all",
    label: "All",
    types: ["file-upload", "task-completed", "event-scheduled"],
  },
  { value: "tasks", label: "Tasks", types: ["task-completed", "file-upload"] },
  { value: "meetings", label: "Meetings", types: ["event-scheduled"] },
] as const

export function ActivityFeed() {
  const [selectedFilter, setSelectedFilter] = useState<string>("all")
  const [search, setSearch] = useState("")

  const filteredItems = useMemo(() => {
    const filter = typeFilters.find(
      (typeFilter) => typeFilter.value === selectedFilter
    )
    return activityItems.filter(
      (item) =>
        (filter?.types as readonly ActivityType[] | undefined)?.includes(
          item.type
        ) && item.actor.name.toLowerCase().includes(search.trim().toLowerCase())
    )
  }, [selectedFilter, search])

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Activity</CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <Input
          aria-label="Search activities"
          placeholder="Search..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <ToggleGroup
          spacing={0}
          aria-label="Filter activities"
          className="w-full"
          variant="outline"
          size="sm"
          value={[selectedFilter]}
          onValueChange={([next]) => {
            if (next) setSelectedFilter(next)
          }}
        >
          {typeFilters.map((filter) => (
            <ToggleGroupItem
              className="flex-1"
              key={filter.value}
              value={filter.value}
            >
              {filter.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>

      <CardContent className="flex flex-col">
        {filteredItems.length > 0 ? (
          filteredItems.map((item, index) => (
            <ActivityFeedItem key={index} {...item} />
          ))
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchIcon />
              </EmptyMedia>
              <EmptyTitle>Activity feed is empty</EmptyTitle>
              <EmptyDescription>
                No activities match these filters.
              </EmptyDescription>
            </EmptyHeader>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("")
                setSelectedFilter("all")
              }}
            >
              Reset search
            </Button>
          </Empty>
        )}
      </CardContent>
    </Card>
  )
}

function ActivityFeedItem({
  type,
  actor,
  action,
  target,
  badge,
  timestamp,
}: ActivityItem) {
  const Icon = activityIcons[type]
  const initials = actor.name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")

  return (
    <div className="group/activity-feed-item relative flex gap-3">
      <div className="relative flex shrink-0 flex-col items-center gap-1">
        <Avatar>
          <AvatarImage
            src={actor.avatar}
            alt={actor.name}
            className="object-cover"
          />
          <AvatarFallback className="uppercase">
            <span className="text-foreground">{initials}</span>
          </AvatarFallback>
        </Avatar>
        <Separator
          orientation="vertical"
          className="mx-auto flex-1 group-last/activity-feed-item:hidden"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-8 group-last/activity-feed-item:pb-0">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-sm font-medium">{actor.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {timestamp}
            </span>
          </div>
          <span className="text-sm text-pretty text-muted-foreground">
            {action} <span className="text-foreground">{target}</span>
          </span>
        </div>

        <Badge variant="outline" className="max-w-full">
          <Icon className={cn(type === "task-completed" && "text-chart-2")} />
          <span className="truncate">{badge}</span>
        </Badge>
      </div>
    </div>
  )
}
