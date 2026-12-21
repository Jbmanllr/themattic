import { useState } from "react"
import {
  ArrowLeft,
  ArrowUp,
  Bell,
  Hash,
  MessageCircle,
  MessagesSquare,
  Plus,
  Search,
  Send,
  Check,
} from "lucide-react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Toggle } from "@/components/ui/toggle"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DemoLink } from "@/components/DemoLink"
import { Picker, choices } from "@/components/Picker"
import { TextField } from "../fields"
import {
  navigateRove,
  photo,
  portraits,
  roveRoute,
  toggle,
  type Rove,
  type Thread,
} from "./model"
import { Modal, Nothing, type ScreenProps } from "./controls"
import "./community.css"

const groups = ["Local tips", "Questions", "Itineraries", "Food"]
const message = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Write a little more.")
    .max(1800, "Keep it under 1,800 characters."),
})
const draft = message.extend({
  title: z
    .string()
    .trim()
    .min(6, "Use at least six characters.")
    .max(120, "Use a shorter title."),
})
function mine(s: Rove, text: string) {
  return {
    mine: true,
    text,
    time: "Just now",
    portrait: s.user.portrait,
    author: s.user.name,
  }
}
function NewThread({
  s,
  close,
  group,
}: {
  s: Rove
  close: () => void
  group: string
}) {
  const form = useForm({
    resolver: zodResolver(draft),
    defaultValues: { title: "", text: "" },
  })
  const [topic, pick] = useState(groups.includes(group) ? group : groups[0])
  return (
    <Modal
      title="Start a discussion"
      description={"Posting as " + s.user.name + " in this demo only."}
      close={close}
    >
      <form
        className="rv-stack"
        onSubmit={form.handleSubmit((values) => {
          const id = crypto.randomUUID()
          const t = {
            ...mine(s, values.text),
            id,
            topic,
            title: values.title,
            replies: [],
            votes: 0,
          }
          if (
            s.update({
              threads: [t, ...s.threads],
              following: [...s.following, id],
            })
          ) {
            close()
            navigateRove("Thread", id)
          }
        })}
      >
        <Picker
          label="Topic"
          items={choices(groups)}
          value={topic}
          onChange={pick}
        />
        <TextField
          control={form.control}
          name="title"
          label="Title"
          placeholder="What would you like to discuss?"
        />
        <TextField
          type="textarea"
          control={form.control}
          name="text"
          label="Details"
          placeholder="Give other travelers some context…"
        />
        <Button type="submit">Post discussion</Button>
      </form>
    </Modal>
  )
}
function Author({ s, entry }: { s: Rove; entry: Thread["replies"][number] }) {
  return (
    <div className="rv-row">
      <img
        src={portraits[entry.mine ? s.user.portrait : entry.portrait]}
        className="rv-face"
        alt=""
      />
      <div>
        <strong>{entry.mine ? s.user.name : entry.author}</strong>
        <small className="ml-2">{entry.time}</small>
        {entry.mine && s.user.visible && (
          <p className="rv-muted rv-small">
            {[s.user.city, s.user.about].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    </div>
  )
}
function Vote({ s, t }: { s: Rove; t: Thread }) {
  const voted = s.votes.includes(t.id)
  return (
    <Toggle
      pressed={voted}
      aria-label={"Upvote " + t.title}
      onPressedChange={() => s.update({ votes: toggle(s.votes, t.id) })}
    >
      <ArrowUp />
      {t.votes + Number(voted)}
    </Toggle>
  )
}
function Follow({ s, t }: { s: Rove; t: Thread }) {
  const following = s.following.includes(t.id)
  return (
    <Toggle
      pressed={following}
      aria-label={"Follow " + t.title}
      onPressedChange={() => s.update({ following: toggle(s.following, t.id) })}
    >
      {following ? <Check /> : <Bell />}
      {following ? "Following" : "Follow"}
    </Toggle>
  )
}
function Conversation({ s, t }: { s: Rove; t: Thread }) {
  const form = useForm({
    resolver: zodResolver(message),
    defaultValues: { text: "" },
  })
  return (
    <main className="rove-content rv-conversation rv-stack">
      <div className="rv-between">
        <DemoLink route={roveRoute("Board")} className="rv-row">
          <ArrowLeft size={16} />
          All discussions
        </DemoLink>
        <Badge variant="secondary">{t.topic}</Badge>
      </div>
      <h1>{t.title}</h1>
      <Author s={s} entry={t} />
      <p className="text-base leading-relaxed whitespace-pre-line">{t.text}</p>
      <div className="rv-wrap">
        <Vote s={s} t={t} />
        <Follow s={s} t={t} />
      </div>
      <h2 className="rv-divider">
        {t.replies.length} {t.replies.length === 1 ? "reply" : "replies"}
      </h2>
      {t.replies.map((r, i) => (
        <div className="rv-stack" key={i}>
          <Author entry={r} s={s} />
          <p className="ml-10 whitespace-pre-line">{r.text}</p>
        </div>
      ))}
      <form
        className="rv-stack rv-divider"
        onSubmit={form.handleSubmit(({ text }) => {
          const next = { ...t, replies: [...t.replies, mine(s, text)] }
          s.update({
            threads: [next, ...s.threads.filter((a) => a.id !== t.id)],
          })
          form.reset()
        })}
      >
        <TextField
          type="textarea"
          control={form.control}
          label="Your reply"
          name="text"
          placeholder={"Reply as " + s.user.name + "…"}
        />
        <Button className="justify-self-end" type="submit">
          <Send />
          Post reply
        </Button>
      </form>
    </main>
  )
}
function Board({ s }: { s: Rove }) {
  const [group, pick] = useState("All topics")
  const [query, search] = useState("")
  const [sort, order] = useState("Latest activity")
  const [open, show] = useState(false)
  const visible = s.threads.filter(
    (t) =>
      (group === "All topics" ||
        group === t.topic ||
        (group === "Following" && s.following.includes(t.id))) &&
      [
        t.title,
        t.text,
        t.mine ? s.user.name : t.author,
        ...t.replies.map((r) => r.text),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  const score = (t: Thread) => t.votes + Number(s.votes.includes(t.id))
  if (sort === "Most votes") visible.sort((a, b) => score(b) - score(a))
  if (sort === "Most replies")
    visible.sort((a, b) => b.replies.length - a.replies.length)
  return (
    <main className="rove-content rv-stack rv-board">
      <div className="rv-between">
        <h1>Discussion board</h1>
        <Button onClick={() => show(true)}>
          <Plus />
          New discussion
        </Button>
      </div>
      <div className="rv-board-layout">
        <aside className="rv-sidebar rv-stack">
          <ToggleGroup
            orientation="vertical"
            aria-label="Topics"
            value={[group]}
            onValueChange={([v]) => v && pick(v)}
          >
            {["All topics", "Following", ...groups].map((name, i) => (
              <ToggleGroupItem value={name} key={name}>
                {i === 0 ? <MessagesSquare /> : i === 1 ? <Bell /> : <Hash />}
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Card size="sm">
            <CardContent>
              <div className="rv-stack">
                <strong>From the journal</strong>
                <DemoLink route={roveRoute("Post", "west")}>
                  <img
                    src={photo(36)}
                    className="mb-2 aspect-video w-full rounded-lg object-cover"
                    alt=""
                  />
                  A tide line to follow west
                </DemoLink>
              </div>
            </CardContent>
          </Card>
        </aside>
        <section className="min-w-0">
          <div className="rv-between mb-5">
            <InputGroup className="min-w-36 flex-1">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label="Search discussions"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Search discussions"
              />
            </InputGroup>
            <Picker
              label="Sort discussions"
              items={choices(["Latest activity", "Most votes", "Most replies"])}
              value={sort}
              onChange={order}
            />
          </div>
          {!visible.length && <Nothing>No discussions found</Nothing>}
          {visible.map((t) => (
            <article key={t.id} className="rv-board-row">
              <img
                src={portraits[t.mine ? s.user.portrait : t.portrait]}
                alt=""
                className="rv-face"
              />
              <DemoLink route={roveRoute("Thread", t.id)} className="min-w-0">
                <h3>{t.title}</h3>
                <div className="rv-wrap mt-2">
                  <Badge variant="secondary">{t.topic}</Badge>
                  <small>
                    {t.mine ? s.user.name : t.author} ·{" "}
                    {t.replies.at(-1)?.mine ? "Just now" : t.time}
                  </small>
                </div>
              </DemoLink>
              <div className="rv-wrap">
                <DemoLink
                  className="rv-row rv-muted"
                  aria-label={t.replies.length + " replies to " + t.title}
                  route={roveRoute("Thread", t.id)}
                >
                  <MessageCircle size={15} />
                  {t.replies.length}
                </DemoLink>
                <Vote t={t} s={s} />
              </div>
            </article>
          ))}
        </section>
      </div>
      {open && <NewThread group={group} close={() => show(false)} s={s} />}
    </main>
  )
}
export default function Community({ s, page, detail }: ScreenProps) {
  const t = s.threads.find((t) => t.id === (detail || "swim"))
  return page === "Board" ? (
    <Board s={s} />
  ) : t ? (
    <Conversation s={s} t={t} />
  ) : (
    <main className="rove-content">
      <Nothing>
        This discussion is no longer available.{" "}
        <DemoLink route={roveRoute("Board")} className="rv-link">
          All discussions
        </DemoLink>
      </Nothing>
    </main>
  )
}
