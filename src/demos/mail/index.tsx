// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { useEffect, useRef, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import {
  AlertCircle,
  Archive,
  ArchiveX,
  ArrowLeft,
  Clock,
  File,
  Inbox,
  Menu,
  MessagesSquare,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyTitle } from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Item,
  ItemTitle,
  ItemDescription,
  ItemContent,
} from "@/components/ui/item"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  Select,
  SelectGroup,
  SelectItem,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { accounts, mails } from "./data"
import { MailDisplay, type Letter } from "./mail-display"

const folders = {
  Inbox,
  Drafts: File,
  Sent: Send,
  Junk: ArchiveX,
  Trash: Trash2,
  Archive,
  Snoozed: Clock,
}
const categories = {
  Social: Users,
  Updates: AlertCircle,
  Forums: MessagesSquare,
  Shopping: ShoppingCart,
  Promotions: Archive,
}
const initial: Letter[] = accounts.flatMap((account, j) =>
  mails.slice(j * 5, j * 5 + 10).map((mail, i) => ({
    ...mail,
    id: account.email + mail.id,
    account: account.email,
    folder: i < 8 ? "Inbox" : i === 8 ? "Drafts" : "Junk",
    category: Object.keys(categories)[i % 5],
  }))
)
const addresses = accounts.map((account) => ({
  value: account.email,
  label: (
    <span className="flex items-center gap-2">
      {account.icon}
      {account.label}
    </span>
  ),
}))

export default function Mail() {
  const root = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  const [pane, setPane] = useState("list")
  const [account, setAccount] = useState(accounts[0].email)
  const [letters, setLetters] = useState(initial)
  const [folder, setFolder] = useState("Inbox")
  const [query, setQuery] = useState("")
  const [unread, setUnread] = useState(false)
  const [selected, setSelected] = useState(initial[0].id)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const inlineSize =
        entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width
      setWide(inlineSize >= 790)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const box = letters.filter((letter) => letter.account === account)
  const inFolder = (letter: Letter, folder: string) =>
    letter.folder === folder ||
    (folder === letter.category && letter.folder === "Inbox")
  const matches = box.filter(
    (letter) =>
      inFolder(letter, folder) &&
      (!unread || !letter.read) &&
      [letter.subject, letter.name, letter.text, letter.email, ...letter.labels]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase())
  )
  const current = matches.find((letter) => letter.id === selected) ?? matches[0]
  function chooseFolder(next: string) {
    setFolder(next)
    setSelected("")
    setQuery("")
    setUnread(false)
    setPane("list")
  }
  function patch(id: string, updates: Partial<Letter>) {
    setLetters((letters) =>
      letters.map((item) => (item.id === id ? { ...item, ...updates } : item))
    )
  }
  const nav = (
    <div className="flex h-full flex-col overflow-auto">
      <div className="flex min-h-13 items-center gap-1 border-b p-2">
        {!wide && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to messages"
            onClick={() => setPane("list")}
          >
            <ArrowLeft />
          </Button>
        )}
        <Select
          items={addresses}
          value={account}
          onValueChange={(value) => {
            if (value) {
              setAccount(value)
              chooseFolder("Inbox")
            }
          }}
        >
          <SelectTrigger aria-label="Mail account" className="min-w-0 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-demo>
            <SelectGroup>
              {accounts.map(({ email, icon }) => (
                <SelectItem key={email} value={email}>
                  {icon}
                  {email}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {[folders, categories].map((group, i) => (
        <div key={i}>
          {i > 0 && <Separator />}
          <nav
            aria-label={i === 0 ? "Folders" : "Categories"}
            className="grid gap-1 p-2"
          >
            {Object.entries(group).map(([name, Icon]) => {
              const count = box.filter((letter) =>
                inFolder(letter, name)
              ).length
              return (
                <Button
                  key={name}
                  variant={name === folder ? "default" : "ghost"}
                  onClick={() => chooseFolder(name)}
                  className="justify-start"
                >
                  <Icon data-icon="inline-start" />
                  {name}
                  {!!count && <span className="ml-auto">{count}</span>}
                </Button>
              )
            })}
          </nav>
        </div>
      ))}
    </div>
  )
  const list = (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex min-h-13 flex-wrap items-center gap-1 border-b px-2">
        {!wide && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mail folders"
            onClick={() => setPane("nav")}
          >
            <Menu />
          </Button>
        )}
        <h2 className="mr-auto text-lg font-bold">{folder}</h2>
        <ToggleGroup
          variant="outline"
          aria-label="Message filter"
          spacing={0}
          value={[unread ? "unread" : "all"]}
          onValueChange={([next]) => {
            if (next) setUnread(next === "unread")
          }}
        >
          <ToggleGroupItem value="all">All mail</ToggleGroupItem>
          <ToggleGroupItem value="unread">Unread</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="p-3">
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search mail"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
          />
        </InputGroup>
      </div>
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-3 pb-3">
        {matches.length === 0 && (
          <Empty>
            <EmptyTitle>No messages</EmptyTitle>
          </Empty>
        )}
        {matches.map((mail) => (
          <Item
            key={mail.id}
            size="sm"
            variant={mail === current ? "muted" : "outline"}
            render={<button type="button" />}
            className="text-left"
            onClick={() => {
              setSelected(mail.id)
              if (!unread) patch(mail.id, { read: true })
              setPane("message")
            }}
          >
            <ItemContent className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <ItemTitle>
                  {mail.name}
                  {!mail.read && (
                    <span className="size-2 rounded-full bg-chart-3" />
                  )}
                </ItemTitle>
                <span className="text-xs">
                  {formatDistanceToNow(new Date(mail.date), {
                    addSuffix: true,
                  })}
                </span>
              </div>
              <span className="text-xs font-medium">{mail.subject}</span>
              <ItemDescription>
                <span className="text-xs break-all text-foreground/80">
                  {mail.text}
                </span>
              </ItemDescription>
              <div className="flex flex-wrap gap-1">
                {mail.labels.map((label) => (
                  <Badge
                    key={label}
                    variant={
                      label === "work"
                        ? "default"
                        : label === "personal"
                          ? "outline"
                          : "secondary"
                    }
                  >
                    {label}
                  </Badge>
                ))}
              </div>
            </ItemContent>
          </Item>
        ))}
      </div>
    </div>
  )
  const display = current ? (
    <MailDisplay
      key={current.id}
      mail={current}
      back={wide ? undefined : () => setPane("list")}
      update={(changes) => patch(current.id, changes)}
      move={(next) => {
        patch(current.id, { folder: next })
        setPane("list")
      }}
      send={(text) => {
        const outgoing = {
          ...current,
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          text,
          subject: "Re: " + current.subject,
          folder: "Sent",
          read: true,
        }
        setLetters((items) => [outgoing, ...items])
        chooseFolder("Sent")
      }}
    />
  ) : (
    <Empty>
      <EmptyTitle>No message selected</EmptyTitle>
    </Empty>
  )
  return (
    <div ref={root} className="h-full min-h-[26rem] overflow-hidden">
      {wide ? (
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="folders" minSize={176} defaultSize="21%">
            {nav}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="messages" minSize={265} defaultSize="36%">
            {list}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="reading" minSize={285} defaultSize="43%">
            {display}
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : pane === "nav" ? (
        nav
      ) : pane === "message" ? (
        display
      ) : (
        list
      )}
    </div>
  )
}
