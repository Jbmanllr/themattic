import { Card } from "@/components/ui/card";
import { useState } from "react";
import {
  Aperture,
  ArrowUpRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDashed,
  CircleDot,
  CircleDotDashed,
  Columns3,
  Diamond,
  Filter,
  Layers3,
  List,
  Menu,
  Plus,
  Search,
  SignalHigh,
  SignalLow,
  SignalMedium,
  SquarePen,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogTitle,
  DialogDescription,
  DialogContent,
  DialogFooter,
  DialogClose,
  DialogHeader,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Picker, choices } from "@/Picker";
import lea from "../assets/avatars/person-1.webp";
import miles from "../assets/avatars/person-2.webp";
import noa from "../assets/avatars/person-3.webp";
import eli from "../assets/avatars/person-4.webp";
import ava from "../assets/avatars/person-5.webp";
import "./issues.css";

const people = [
  { name: "Lea Park", image: lea },
  { name: "Miles Costa", image: miles },
  { name: "Noa Lee", image: noa },
  { name: "Eli Taylor", image: eli },
  { name: "Ava Olsen", image: ava },
];
const projects = [
  { name: "Design system", Icon: Diamond, color: "var(--chart-1)" },
  { name: "Mobile app", Icon: Box, color: "var(--chart-4)" },
  { name: "Platform", Icon: Layers3, color: "var(--chart-2)" },
];
const states = [
  { name: "In progress", Icon: CircleDot, color: "var(--chart-4)" },
  { name: "In review", Icon: CircleDotDashed, color: "var(--chart-1)" },
  { name: "Todo", Icon: Circle, color: "var(--muted-foreground)" },
  { name: "Done", Icon: CheckCircle2, color: "var(--chart-3)" },
];
const priorities = [
  { name: "High", Icon: SignalHigh },
  { name: "Medium", Icon: SignalMedium },
  { name: "Low", Icon: SignalLow },
];
type Issue = {
  id: number;
  title: string;
  notes: string;
  project: number;
  status: number;
  priority: number;
  owner: number;
  date: string;
};
const backlog: [string, string, number, number, number, number, string][] = [
  [
    "Unify focus rings across form controls",
    "Check keyboard navigation on high contrast backgrounds. Include nested menus and search fields.",
    0,
    0,
    0,
    0,
    "Dec 17",
  ],
  [
    "Keep filter state when returning to search",
    "Preserve the selected team and sort order when navigating back from a result.",
    1,
    0,
    1,
    1,
    "Dec 17",
  ],
  [
    "Add streaming support to the export API",
    "Move large CSV exports to the streaming endpoint to avoid request timeouts.",
    2,
    0,
    0,
    2,
    "Dec 16",
  ],
  [
    "Compact sidebar on smaller displays",
    "Keep navigation accessible in split view. Test at widths between 768 and 1024 px.",
    1,
    0,
    1,
    3,
    "Dec 15",
  ],
  [
    "Document the spacing scale",
    "Include compact and comfortable examples in the component library.",
    0,
    1,
    2,
    4,
    "Dec 15",
  ],
  [
    "Fix duplicate webhook events",
    "Use the delivery ID to prevent processing duplicate payloads on retry.",
    2,
    1,
    0,
    1,
    "Dec 14",
  ],
  [
    "Review dark mode color contrast",
    "Measure muted labels and links on panels and dialogs.",
    0,
    1,
    1,
    0,
    "Dec 14",
  ],
  [
    "Add haptic feedback to quick actions",
    "Use one short pulse when a swipe action completes.",
    1,
    2,
    1,
    3,
    "Dec 13",
  ],
  [
    "Improve empty states for new teams",
    "Give new teams a direct path to create their first project.",
    0,
    2,
    2,
    2,
    "Dec 12",
  ],
  [
    "Allow custom workspace domains",
    "Show DNS validation and pending certificate status in settings.",
    2,
    2,
    0,
    1,
    "Dec 12",
  ],
  [
    "Support larger dynamic text sizes",
    "Keep the primary action visible when system text is enlarged.",
    1,
    2,
    1,
    4,
    "Dec 11",
  ],
  [
    "Move audit events to cold storage",
    "Retain the latest 90 days in the hot index.",
    2,
    2,
    2,
    3,
    "Dec 10",
  ],
  [
    "Publish the new icon library",
    "Ship optimized icons along with developer usage notes.",
    0,
    3,
    1,
    0,
    "Dec 10",
  ],
  [
    "Reduce startup time on Android",
    "Defer background sync until after the first frame.",
    1,
    3,
    0,
    2,
    "Dec 9",
  ],
  [
    "Refresh API key management",
    "Support key rotation and show the last access date.",
    2,
    3,
    1,
    1,
    "Dec 8",
  ],
];
const seed = backlog.map(
  ([title, notes, project, status, priority, owner, date], index) => ({
    id: 482 - index,
    title,
    notes,
    project,
    status,
    priority,
    owner,
    date,
  }),
);
function face(person: (typeof people)[number]) {
  return (
    <Avatar size="sm" title={person.name}>
      <AvatarImage src={person.image} alt={person.name} />
      <AvatarFallback>{person.name[0]}</AvatarFallback>
    </Avatar>
  );
}
function IssueEditor({
  draft,
  save,
}: {
  draft: Issue;
  save: (issue: Issue) => void;
}) {
  const [item, edit] = useState(draft);
  const settings = {
    status: states,
    owner: people,
    project: projects,
    priority: priorities,
  };
  function property(key: keyof typeof settings, label: string) {
    const values = settings[key].map((option) => option.name);
    return (
      <div>
        <Label htmlFor={"iq-" + key}>{label}</Label>
        <Picker
          id={"iq-" + key}
          label={label}
          items={choices(values)}
          value={values[item[key]]}
          onChange={(v) => edit({ ...item, [key]: values.indexOf(v) })}
        />
      </div>
    );
  }
  return (
    <DialogContent className="iq-editor">
      <DialogHeader>
        <DialogTitle>{item.id ? "NTH-" + item.id : "New issue"}</DialogTitle>
        <DialogDescription>Northstar · Engineering</DialogDescription>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({ ...item, title: item.title.trim() });
        }}
      >
        <Label htmlFor="iq-title">Title</Label>
        <Input
          id="iq-title"
          value={item.title}
          onChange={(e) => edit({ ...item, title: e.target.value })}
          placeholder="Issue title"
          required
          maxLength={150}
        />
        <Label htmlFor="iq-notes">Description</Label>
        <Textarea
          id="iq-notes"
          rows={3}
          value={item.notes}
          onChange={(e) => edit({ ...item, notes: e.target.value })}
          placeholder="Add context or acceptance criteria…"
        />
        <div className="iq-props">
          {property("status", "Status")}
          {property("owner", "Assignee")}
          {property("project", "Project")}
          {property("priority", "Priority")}
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancel
          </DialogClose>
          <Button type="submit" disabled={!item.title.trim()}>
            {item.id ? "Save changes" : "Create issue"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export default function Issues() {
  const [items, setItems] = useState<Issue[]>(seed);
  const [filter, setFilter] = useState("All issues");
  const [query, search] = useState("");
  const [priority, setPriority] = useState("All priorities");
  const [board, showBoard] = useState(false);
  const [editing, open] = useState<Issue | null>(null);
  const [hidden, collapse] = useState<number[]>([]);
  const [menu, setMenu] = useState(false);
  const views = [
    { name: "All issues", Icon: Layers3, accept: () => true },
    { name: "My issues", Icon: UserRound, accept: (i: Issue) => i.owner === 0 },
    { name: "Active", Icon: CircleDashed, accept: (i: Issue) => i.status < 2 },
    {
      name: "Completed",
      Icon: CheckCircle2,
      accept: (i: Issue) => i.status === 3,
    },
  ];
  const matches = (i: Issue) => {
    const selected = views.find((view) => view.name === filter);
    return (
      (selected ? selected.accept(i) : projects[i.project].name === filter) &&
      (priority === "All priorities" ||
        priorities[i.priority].name === priority) &&
      [
        "NTH-" + i.id,
        i.title,
        i.notes,
        people[i.owner].name,
        projects[i.project].name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  };
  const visible = items.filter(matches);
  function select(view: string) {
    setFilter(view);
    search("");
    setPriority("All priorities");
    setMenu(false);
    collapse([]);
  }
  function create(
    status = filter === "Completed" ? 3 : filter === "Active" ? 0 : 2,
  ) {
    open({
      id: 0,
      title: "",
      notes: "",
      status,
      project: Math.max(
        0,
        projects.findIndex((p) => p.name === filter),
      ),
      priority:
        priority === "All priorities"
          ? 1
          : priorities.findIndex((p) => p.name === priority),
      owner: 0,
      date: "Now",
    });
  }
  function save(issue: Issue) {
    if (issue.id) setItems(items.map((i) => (i.id === issue.id ? issue : i)));
    else {
      setItems([{ ...issue, id: 483 + items.length - seed.length }, ...items]);
      if (!matches(issue)) select("All issues");
    }
    collapse((h) => h.filter((s) => s !== issue.status));
    open(null);
  }
  const sidebar = (
    <div className="iq-links">
      <div className="iq-brand">
        <Aperture />
        Northstar
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Compose issue"
          onClick={() => {
            setMenu(false);
            create();
          }}
        >
          <SquarePen />
        </Button>
      </div>
      <div className="iq-category">Workspace</div>
      {views.map(({ name, Icon, accept }) => (
        <Button
          key={name}
          variant={filter === name ? "secondary" : "ghost"}
          aria-label={name}
          onClick={() => select(name)}
        >
          <Icon />
          {name}
          <span>{items.filter(accept).length}</span>
        </Button>
      ))}
      <div className="iq-category">Projects</div>
      {projects.map(({ name, Icon, color }) => (
        <Button
          key={name}
          variant={filter === name ? "secondary" : "ghost"}
          aria-label={name}
          onClick={() => select(name)}
        >
          <Icon style={{ color }} />
          {name}
        </Button>
      ))}
      <div className="iq-account">
        {face(people[0])}
        <div>
          {people[0].name}
          <small>Engineering</small>
        </div>
      </div>
    </div>
  );
  return (
    <div className="iq-app">
      <aside>{sidebar}</aside>
      <main>
        <header>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger
              render={
                <Button
                  className="iq-mobile"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Workspace menu"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="iq-drawer">
              <SheetTitle className="sr-only">Workspace menu</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <span className="iq-team">
            <Aperture /> Engineering <ChevronRight />
          </span>
          <b>{filter}</b>
          <Button size="sm" onClick={() => create()}>
            <Plus />
            New issue
          </Button>
        </header>
        <div className="iq-bar">
          <div className="iq-search">
            <Search />
            <Input
              placeholder="Search issues…"
              aria-label="Search issues"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <Button
                aria-label="Clear search"
                size="icon-xs"
                variant="ghost"
                onClick={() => search("")}
              >
                <X />
              </Button>
            )}
          </div>
          <Picker
            label="Filter priority"
            value={priority}
            items={choices([
              "All priorities",
              ...priorities.map((p) => p.name),
            ])}
            onChange={setPriority}
          >
            <Filter />
          </Picker>
          <ToggleGroup
            size="sm"
            aria-label="Issue view"
            value={[board ? "Board" : "List"]}
            onValueChange={([v]) => {
              if (v) showBoard(v === "Board");
            }}
          >
            <ToggleGroupItem value="List" aria-label="List" title="List">
              <List />
            </ToggleGroupItem>
            <ToggleGroupItem value="Board" aria-label="Board" title="Board">
              <Columns3 />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className={board ? "iq-groups iq-board" : "iq-groups"}>
          {states.map(({ name, Icon, color }, index) => {
            const group = visible.filter((i) => i.status === index);
            if (!group.length && !board) return null;
            const closed = hidden.includes(index);
            const Arrow = closed ? ChevronRight : ChevronDown;
            return (
              <div className="iq-group" key={name}>
                <div className="iq-group-head">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-expanded={!closed}
                    onClick={() =>
                      collapse(
                        closed
                          ? hidden.filter((n) => n !== index)
                          : [...hidden, index],
                      )
                    }
                  >
                    <Arrow />
                    <Icon style={{ color }} />
                    {name}
                    <span>{group.length}</span>
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={"Add to " + name}
                    onClick={() => create(index)}
                  >
                    <Plus />
                  </Button>
                </div>
                {!closed &&
                  group.map((item) => {
                    const { Icon: Priority, name: level } =
                      priorities[item.priority];
                    const project = projects[item.project];
                    const row = (
                      <Item
                        key={item.id}
                        render={<button type="button" />}
                        className="iq-row flex-nowrap border-0 text-left whitespace-nowrap focus-visible:ring-inset hover:bg-[color:var(--tm-item-hover,var(--tm-action-neutral-hover,var(--muted)))]"
                        onClick={() => open(item)}
                        aria-label={"NTH-" + item.id + " " + item.title}
                      >
                        <span className="iq-id" title={level + " priority"}>
                          <Priority className="size-4 shrink-0" />
                          NTH-{item.id}
                        </span>
                        <Icon className="size-4 shrink-0" style={{ color }} />
                        <span className="iq-title">{item.title}</span>
                        <Badge variant="outline">
                          <project.Icon style={{ color: project.color }} />
                          {project.name}
                        </Badge>
                        <span className="iq-date">{item.date}</span>
                        {face(people[item.owner])}
                      </Item>
                    );
                    return board ? (
                      <Card size="sm" key={item.id}>
                        {row}
                      </Card>
                    ) : (
                      row
                    );
                  })}
              </div>
            );
          })}
          {!visible.length && (
            <Empty className="iq-empty">
              <Search />
              <EmptyDescription>No matching issues</EmptyDescription>
              <Button
                variant="outline"
                size="sm"
                onClick={() => select("All issues")}
              >
                Clear filters <ArrowUpRight />
              </Button>
            </Empty>
          )}
        </div>
      </main>
      <Dialog
        open={!!editing}
        onOpenChange={(shown) => {
          if (!shown) open(null);
        }}
      >
        {editing && <IssueEditor draft={editing} save={save} />}
      </Dialog>
    </div>
  );
}
