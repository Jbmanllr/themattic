import { useEffect, useRef, useState } from "react"
import { sizes } from "@themattic/theme"
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  GitBranch,
  Link2,
  Minus,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardFooter,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@/components/ui/select"
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import one from "./demos/assets/avatars/person-1.webp"
import two from "./demos/assets/avatars/person-2.webp"
import three from "./demos/assets/avatars/person-3.webp"
import "./overview.css"

const team = [
  ["Elias Morgan", one, "Design"],
  ["Sofia Cole", two, "Design"],
  ["Alex Rivera", three, "Engineering"],
]
const activity = [
  2, 2, 1, 3, 6, 6, 3, 2, 1, 4, 5, 3, 4, 7, 5, 4, 3, 2, 2, 4, 4, 6, 7, 3, 4, 3,
  1, 2, 6, 7, 6, 5, 4, 1, 3, 4, 6, 8, 7, 5, 2, 3, 3, 5, 8, 7, 6, 5,
]
export function Overview() {
  const [query, search] = useState("")
  const [days, range] = useState(7)
  const [density, change] = useState(1)
  const [members, update] = useState(team)
  const [name, rename] = useState("Studio North")
  const [saved, save] = useState(true)
  const [email, edit] = useState("")
  const [copied, copy] = useState(false)
  const mountedRef = useRef(true)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [])

  const matches = members.filter(([person]) =>
    person.toLowerCase().includes(query.toLowerCase())
  )
  return (
    <main className="workspace">
      <header>
        <div>
          <h1>{name || "Workspace"}</h1>
          <p>Workspace overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            aria-label="Copy workspace link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href)
                if (!mountedRef.current) return
                copy(true)
                if (copyTimerRef.current !== null) {
                  clearTimeout(copyTimerRef.current)
                }
                copyTimerRef.current = setTimeout(() => {
                  copyTimerRef.current = null
                  copy(false)
                }, 1600)
              } catch {
                window.prompt("Copy link", location.href)
              }
            }}
          >
            {copied ? <Check /> : <Link2 />}
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Dialog>
            <DialogTrigger render={<Button data-test="primary" />}>
              <Plus /> Invite
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite a teammate</DialogTitle>
                <DialogDescription>
                  Add a member to this preview. No email will be sent.
                </DialogDescription>
              </DialogHeader>
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                placeholder="name@studio.com"
                value={email}
                onChange={(e) => edit(e.target.value)}
              />
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <DialogClose
                  render={<Button disabled={!email.trim()} />}
                  onClick={() => {
                    update([...members, [email, "", "Guest"]])
                    edit("")
                  }}
                >
                  <Send /> Add member
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </header>
      <div className="gridwork">
        <Card>
          <CardHeader>
            <CardTitle>Activity</CardTitle>
            <CardDescription>Changes across all projects</CardDescription>
            <CardAction>
              <ButtonGroup aria-label="Time range">
                {[7, 14, 30].map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant={days === n ? "secondary" : "outline"}
                    aria-pressed={days === n}
                    onClick={() => range(n)}
                  >
                    {n}d
                  </Button>
                ))}
              </ButtonGroup>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <strong>
                {days === 7 ? "1,284" : days === 14 ? "2,318" : "5,107"}
              </strong>
              <Badge variant="secondary">
                <ArrowUpRight />
                {days === 7 ? "12.4" : days === 14 ? "8.2" : "15.8"}%
              </Badge>
            </div>
            <div
              className="volume"
              role="img"
              aria-label={"Activity in the past " + days + " days"}
            >
              {activity.map((_, i) => (
                <i
                  key={i}
                  style={{
                    height:
                      activity[(i + days) % activity.length] * 11 +
                      ((i * 3) % 11) +
                      "%",
                  }}
                />
              ))}
            </div>
            <div className="axis">
              <span>{days} days ago</span>
              <span>Today</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Project settings</CardTitle>
            <CardDescription>
              Manage defaults for your workspace.
            </CardDescription>
            <CardAction>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Project options"
                    />
                  }
                >
                  <SlidersHorizontal />
                </PopoverTrigger>
                <PopoverContent>
                  <Label>
                    <Checkbox defaultChecked /> Show archived projects
                  </Label>
                  <Label>
                    <Checkbox /> Sort by date
                  </Label>
                </PopoverContent>
              </Popover>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="settings">
              <div className="grid gap-2">
                <Label htmlFor="workspace">Workspace name</Label>
                <Input
                  id="workspace"
                  value={name}
                  onChange={(e) => {
                    rename(e.target.value)
                    save(false)
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="default-branch">Default branch</Label>
                <Select defaultValue="main" onValueChange={() => save(false)}>
                  <SelectTrigger
                    id="default-branch"
                    aria-label="Default branch"
                  >
                    <GitBranch />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["main", "develop", "staging"].map((k) => (
                      <SelectItem key={k} value={k}>
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <div className="flex w-full items-center justify-between gap-2">
              <Label>
                <Switch defaultChecked onCheckedChange={() => save(false)} />{" "}
                Auto deploy
              </Label>
              <Button size="sm" variant="outline" onClick={() => save(true)}>
                {saved ? (
                  <>
                    <Check /> Saved
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Team members</CardTitle>
            <CardAction>
              <Badge variant="secondary">{members.length}</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              <InputGroup>
                <InputGroupInput
                  type="search"
                  placeholder="Find a member"
                  aria-label="Find a member"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="xs" onClick={() => search("")}>
                    Clear
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              {matches.map(([person, url, role], i) => (
                <div key={i} className="member">
                  <Avatar>
                    {url && <AvatarImage src={url} alt="" />}
                    <AvatarFallback>{person[0]}</AvatarFallback>
                  </Avatar>
                  <span>{person}</span>
                  <small>{role}</small>
                </div>
              ))}
              {!matches.length && <small>No members found</small>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Compare the four button sizes.</CardDescription>
            <CardAction>
              <ButtonGroup aria-label="Copies">
                <Button
                  size="icon-sm"
                  variant="outline"
                  onClick={() => change(Math.max(1, density - 1))}
                  aria-label="Remove copy"
                >
                  <Minus />
                </Button>
                <Button
                  size="icon-sm"
                  variant="outline"
                  onClick={() => change(density + 1)}
                  aria-label="Add copy"
                >
                  <Plus />
                </Button>
              </ButtonGroup>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="sizes">
              {sizes.map((s) => (
                <div key={s}>
                  <Button size={s} onClick={() => change(density + 1)}>
                    Copy
                  </Button>
                  <small>{s}</small>
                </div>
              ))}
            </div>
          </CardContent>
          <Separator />
          <CardContent>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>
                <Copy />
                {density} {density === 1 ? "copy" : "copies"}
              </Badge>
              <Badge variant="outline">Draft</Badge>
              <Badge variant="secondary">In review</Badge>
              <Popover>
                <PopoverTrigger render={<Button variant="ghost" size="xs" />}>
                  More <ChevronDown />
                </PopoverTrigger>
                <PopoverContent>
                  <Button variant="destructive" onClick={() => change(1)}>
                    Reset copies
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
