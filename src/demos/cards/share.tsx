// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { useId, useState } from "react"
import { ChevronDown, Link2, LockKeyhole } from "lucide-react"
import { cardStyle } from "./card-style"
import person3 from "../assets/avatars/person-3.webp"
import person4 from "../assets/avatars/person-4.webp"
import person5 from "../assets/avatars/person-5.webp"
import { copyWithToast } from "@/lib/clipboard"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
  PopoverDescription,
} from "@/components/ui/popover"
import {
  Select,
  SelectGroup,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"

const people = [
  {
    name: "Olivia Martin",
    email: "m@example.com",
    avatar: person3,
    access: "Owner",
  },
  {
    name: "Isabella Nguyen",
    email: "b@example.com",
    avatar: person4,
    access: "Can edit",
  },
  {
    name: "Sofia Davis",
    email: "p@example.com",
    avatar: person5,
    access: "Can edit",
  },
  { name: "Ethan Thompson", email: "e@example.com", access: "Can view" },
]
const link = "https://example.com/doc"
const permissions = ["Can view", "Can edit"]

function Profile({ person }: { person: (typeof people)[number] }) {
  const profile = "Profile of " + person.name
  const initials = person.name
    .split(" ")
    .map((part) => part[0])
    .join("")
  return (
    <Popover>
      <PopoverTrigger
        aria-label={person.avatar ? profile : `${initials} · ${profile}`}
        render={
          <Avatar
            render={<button type="button" />}
            className="focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        }
      >
        {person.avatar && <AvatarImage src={person.avatar} alt="" />}
        <AvatarFallback className="text-foreground/80">
          {initials}
        </AvatarFallback>
        {person.access === "Owner" && (
          <AvatarBadge
            role="img"
            aria-label="Online"
            className="bg-chart-3 ring-card"
          />
        )}
      </PopoverTrigger>
      <PopoverContent data-demo align="start" className="w-56">
        <PopoverTitle>{person.name}</PopoverTitle>
        <PopoverDescription>{person.email}</PopoverDescription>
        <Badge variant="secondary">
          {person.access === "Owner" ? "Document owner" : "Team member"}
        </Badge>
      </PopoverContent>
    </Popover>
  )
}

function People() {
  return (
    <div className="grid grid-cols-1 gap-4">
      {people.map((person) => (
        <div
          key={person.email}
          className="flex items-center justify-between gap-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Profile person={person} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{person.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {person.email}
              </p>
            </div>
          </div>
          {person.access === "Owner" ? (
            <Badge variant="secondary">Owner</Badge>
          ) : (
            <Select defaultValue={person.access}>
              <SelectTrigger aria-label={"Access for " + person.name}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent data-demo align="end">
                <SelectGroup>
                  {permissions.map((choice) => (
                    <SelectItem key={choice} value={choice}>
                      {choice}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>
      ))}
    </div>
  )
}

function LinkSettings({ shared }: { shared: boolean }) {
  const [permission, setPermission] = useState("Can view")
  const id = useId()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">Anyone with the link</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Link permission · ${permission}`}
            disabled={!shared}
            render={<Button size="sm" variant="outline" />}
          >
            {permission} <ChevronDown data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent data-demo align="end" className="w-auto">
            <DropdownMenuRadioGroup
              value={permission}
              onValueChange={setPermission}
            >
              {permissions.map((choice) => (
                <DropdownMenuRadioItem key={choice} closeOnClick value={choice}>
                  {choice}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>Allow downloads</Label>
        <Switch id={id} size="sm" disabled={!shared} />
      </div>
      <p className="text-sm text-muted-foreground">
        {shared
          ? "People you added keep their individual permissions."
          : "Only people you added have access. Turn on Public link to change link settings."}
      </p>
    </div>
  )
}

export function CardsShare() {
  const [shared, setShared] = useState(true)
  const id = useId()
  return (
    <Card
      role="region"
      aria-labelledby={id + "-title"}
      className={cardStyle.surface}
    >
      <CardHeader className={cardStyle.header}>
        <CardTitle id={id + "-title"}>Share this document</CardTitle>
        <CardAction>
          <Badge variant={shared ? "default" : "secondary"}>
            {shared ? "Public" : "Restricted"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={id}>
            {shared ? (
              <Link2 className="size-4" />
            ) : (
              <LockKeyhole className="size-4" />
            )}
            Public link
          </Label>
          <Switch id={id} checked={shared} onCheckedChange={setShared} />
        </div>
        <div className="flex items-center gap-2">
          <Input
            aria-label="Document link"
            className="text-[13px] @xs:text-sm"
            value={link}
            readOnly
            disabled={!shared}
          />
          <Button
            variant="outline"
            disabled={!shared}
            onClick={() => void copyWithToast(link)}
          >
            Copy Link
          </Button>
        </div>
        <Tabs defaultValue="people" className="gap-4">
          <TabsList className="w-full" aria-label="Document sharing">
            <TabsTrigger value="people">People</TabsTrigger>
            <TabsTrigger value="link">Link settings</TabsTrigger>
          </TabsList>
          <TabsContent value="people" keepMounted>
            <People />
          </TabsContent>
          <TabsContent value="link" keepMounted>
            <LinkSettings shared={shared} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
