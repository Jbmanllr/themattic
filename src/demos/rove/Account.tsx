import { useState } from "react"
import {
  Archive,
  ArchiveRestore,
  Bell,
  CheckCheck,
  Circle,
  CircleCheck,
  Compass,
  MessageCircle,
  Newspaper,
  Settings2,
  Shield,
  UserRound,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button, buttonVariants } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import { DemoLink } from "@/components/DemoLink"
import { TextField } from "../fields"
import { portraits, roveRoute, type Rove, type Notice } from "./model"
import { Nothing, type ScreenProps } from "./controls"
import "./account.css"

const member = z.object({
  name: z.string().trim().min(2, "Use at least two characters").max(40),
  city: z.string().trim().max(48),
  about: z.string().trim().max(180, "Maximum 180 characters"),
})
function Profile({ s }: { s: Rove }) {
  const form = useForm({
    resolver: zodResolver(member),
    defaultValues: {
      name: s.user.name,
      city: s.user.city,
      about: s.user.about,
    },
  })
  const [portrait, choose] = useState(s.user.portrait)
  const [saved, done] = useState(false)
  const changed = form.formState.isDirty || s.user.portrait !== portrait
  return (
    <form
      className="rv-stack"
      onSubmit={form.handleSubmit((values) => {
        if (s.update({ user: { ...s.user, ...values, portrait } })) {
          form.reset(values)
          done(true)
        }
      })}
    >
      <div>
        <h2>Public profile</h2>
        <p className="rv-muted mt-2">
          Your name and photo appear beside your posts and replies.
        </p>
      </div>
      <div className="rv-wrap">
        <img
          className="rv-portrait"
          src={portraits[portrait]}
          alt="Your photo"
        />
        <ToggleGroup
          aria-label="Profile photo"
          className="flex-wrap"
          value={[String(portrait)]}
          onValueChange={([v]) => v && choose(Number(v))}
        >
          {portraits.map((url, i) => (
            <ToggleGroupItem
              key={url}
              value={String(i)}
              aria-label={"Photo " + (i + 1)}
            >
              <img
                className="size-5 rounded-full object-cover"
                alt=""
                src={url}
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <TextField control={form.control} name="name" label="Display name" />
      <TextField control={form.control} name="city" label="Home city" />
      <TextField
        type="textarea"
        control={form.control}
        name="about"
        label="About me"
      />
      <div className="rv-between rv-divider">
        <small>
          {saved && !changed ? "Changes saved" : "Saved in this tab only"}
        </small>
        <div className="rv-row">
          <Button
            type="button"
            disabled={!changed}
            variant="ghost"
            onClick={() => {
              form.reset()
              choose(s.user.portrait)
            }}
          >
            Discard
          </Button>
          <Button type="submit" disabled={!changed}>
            Save changes
          </Button>
        </div>
      </div>
    </form>
  )
}
const preferences = [
  {
    id: "booking",
    label: "Booking updates",
    text: "Show reservation confirmations and cancellations.",
  },
  {
    id: "community",
    label: "Community activity",
    text: "Show updates from discussions you follow.",
  },
  {
    id: "digest",
    label: "Journal stories",
    text: "Show reading suggestions from the editors.",
  },
] as const
function Settings({ s, detail }: ScreenProps) {
  return (
    <main className="rove-content rv-stack rv-settings">
      <h1>Account settings</h1>
      <Tabs
        defaultValue={detail === "alerts" ? "alerts" : "profile"}
        className="rv-panels"
      >
        <TabsList variant="line" className="rv-settings-list">
          <TabsTrigger value="profile">
            <UserRound />
            Profile
          </TabsTrigger>
          <TabsTrigger value="alerts">
            <Bell />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <Shield />
            Privacy
          </TabsTrigger>
        </TabsList>
        <div className="min-w-0 flex-1">
          <TabsContent value="profile">
            <Profile s={s} />
          </TabsContent>
          <TabsContent value="alerts">
            <div className="rv-stack">
              <h2>Notification preferences</h2>
              {preferences.map(({ id, label, text }) => (
                <div key={id} className="rv-between rv-divider">
                  <div>
                    <Label htmlFor={id}>{label}</Label>
                    <p className="rv-muted mt-1">{text}</p>
                  </div>
                  <Switch
                    id={id}
                    checked={s.user[id]}
                    onCheckedChange={(v) =>
                      s.update({ user: { ...s.user, [id]: v } })
                    }
                  />
                </div>
              ))}
              <DemoLink className="rv-link" route={roveRoute("Notifications")}>
                Open notification center
              </DemoLink>
            </div>
          </TabsContent>
          <TabsContent value="privacy">
            <div className="rv-stack">
              <h2>Privacy</h2>
              <div className="rv-between">
                <Label htmlFor="visible">Show city and bio on my posts</Label>
                <Switch
                  id="visible"
                  checked={s.user.visible}
                  onCheckedChange={(visible) =>
                    s.update({ user: { ...s.user, visible } })
                  }
                />
              </div>
              <Card>
                <CardContent>
                  <div className="rv-row">
                    <img
                      src={portraits[s.user.portrait]}
                      className="rv-face"
                      alt=""
                    />
                    <div>
                      <strong>{s.user.name}</strong>
                      {s.user.visible && (
                        <>
                          <p>{s.user.city}</p>
                          <p className="rv-muted">{s.user.about}</p>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
              <p className="rv-muted">
                This is how you appear to other readers. Profile details, posts
                and reservations stay in this browser tab.
              </p>
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </main>
  )
}
const symbols = {
  Community: MessageCircle,
  Journal: Newspaper,
  Trips: Compass,
}
function Notifications({ s }: { s: Rove }) {
  const [filter, pick] = useState("Inbox")
  const unread = s.inbox.filter((n) => !n.read && !n.archived)
  const visible = s.inbox.filter((n) =>
    filter === "Archived"
      ? n.archived
      : !n.archived &&
        (filter === "Inbox" ||
          (filter === "Unread" && !n.read) ||
          n.group === filter)
  )
  function patch(n: Notice, change: Partial<Notice>) {
    s.update({
      notes: s.notes.map((x) => (n === x ? { ...x, ...change } : x)),
    })
  }
  return (
    <main className="rove-content rv-stack rv-inbox">
      <div className="rv-between">
        <div className="rv-row">
          <h1>Notifications</h1>
          <Badge variant="secondary">{unread.length}</Badge>
        </div>
        <div className="rv-row">
          <Button
            disabled={!unread.length}
            variant="outline"
            onClick={() =>
              s.update({
                notes: s.notes.map((n) =>
                  unread.includes(n) ? { ...n, read: true } : n
                ),
              })
            }
          >
            <CheckCheck />
            Mark all as read
          </Button>
          <DemoLink
            route={roveRoute("Settings", "alerts")}
            aria-label="Notification preferences"
            className={buttonVariants({ size: "icon", variant: "ghost" })}
          >
            <Settings2 />
          </DemoLink>
        </div>
      </div>
      <ToggleGroup
        className="flex-wrap"
        size="sm"
        aria-label="Filter notifications"
        value={[filter]}
        onValueChange={([v]) => v && pick(v)}
      >
        {["Inbox", "Unread", "Trips", "Community", "Journal", "Archived"].map(
          (v) => (
            <ToggleGroupItem key={v} value={v}>
              {v}
            </ToggleGroupItem>
          )
        )}
      </ToggleGroup>
      <div>
        {visible.map((n) => {
          const Icon = symbols[n.group]
          return (
            <article className="rv-note" key={n.id} data-unread={!n.read}>
              <div className="rv-symbol">
                <Icon size={20} />
              </div>
              <DemoLink
                route={roveRoute(n.target, n.slug)}
                onClick={() => patch(n, { read: true })}
              >
                <small>
                  {n.group} · {n.time}
                </small>
                <h3 className="my-1">{n.title}</h3>
                <span className="rv-muted">{n.body}</span>
              </DemoLink>
              <div className="rv-wrap">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={
                    (n.read ? "Mark unread " : "Mark read ") + n.title
                  }
                  title={n.read ? "Mark unread" : "Mark read"}
                  onClick={() => patch(n, { read: !n.read })}
                >
                  {n.read ? <CircleCheck /> : <Circle fill="currentColor" />}
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  title={n.archived ? "Restore" : "Archive"}
                  aria-label={(n.archived ? "Restore " : "Archive ") + n.title}
                  onClick={() => patch(n, { archived: !n.archived })}
                >
                  {n.archived ? <ArchiveRestore /> : <Archive />}
                </Button>
              </div>
            </article>
          )
        })}
      </div>
      {!visible.length && (
        <Nothing>
          {filter === "Unread" ? "All caught up" : "No notifications here"}
        </Nothing>
      )}
    </main>
  )
}
export default function Account(props: ScreenProps) {
  return props.page === "Settings" ? (
    <Settings {...props} />
  ) : (
    <Notifications s={props.s} />
  )
}
