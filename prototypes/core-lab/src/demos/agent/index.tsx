import { useState, useRef } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Menu,
  MessagesSquare,
  Orbit,
  Plus,
  Table2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import {
  Sheet,
  SheetTitle,
  SheetTrigger,
  SheetContent,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import lea from "../assets/avatars/person-1.webp";
import "./agent.css";

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
type Series = {
  label: string;
  prompt: string;
  match: RegExp;
  format: (v: number) => string;
  values: number[];
  previous: number[];
};
const sales: Series = {
  label: "Revenue",
  prompt: "Compare 2025 revenue with 2024. Which month was strongest?",
  match: /sales|revenue|ventes|revenu|income|money|turnover|dollar|chiffre/i,
  format: (n) => "$" + n.toLocaleString("en-US"),
  values: [
    18200, 21400, 20100, 26300, 26700, 32100, 27800, 36400, 35700, 40100, 48800,
    46200,
  ],
  previous: [
    13800, 16800, 15400, 19200, 22600, 20900, 22400, 26800, 25800, 31400, 35200,
    32400,
  ],
};
const metrics = [
  sales,
  {
    label: "Orders",
    prompt: "How many orders did we receive over the year?",
    match: /order|checkout|purchases?|commandes?/i,
    format: (v: number) => v.toLocaleString("en-US"),
    values: [198, 235, 216, 281, 262, 304, 298, 342, 340, 386, 425, 441],
    previous: [172, 178, 180, 205, 236, 227, 234, 265, 261, 288, 337, 345],
  },
  {
    label: "New customers",
    prompt: "Show new customer growth by month.",
    match: /customer|buyer|client|user|signup/i,
    format: (v: number) => v.toLocaleString("en-US"),
    values: [89, 102, 108, 124, 97, 145, 131, 160, 169, 175, 210, 177],
    previous: [51, 70, 78, 83, 94, 105, 107, 116, 112, 127, 162, 165],
  },
];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const pct = (value: number, prev: number) =>
  ((value / prev - 1) * 100).toFixed(1) + "%";
const monthName = (month: number) =>
  new Date(2025, month, 1).toLocaleString("en-US", { month: "long" });
type Exchange = { question: string; metric: Series | undefined };
type Thread = { id: number; title: string; messages: Exchange[] };
const history: Thread[] = metrics.map((metric, id) => ({
  id,
  title: metric.label + " analysis",
  messages: [{ metric, question: metric.prompt }],
}));

function Analysis({ metric }: { metric: Series }) {
  const [table, setTable] = useState(false);
  const [hover, inspect] = useState<number>();
  const { values, previous, label, format } = metric;
  const peak = Math.max(...values),
    idx = values.indexOf(peak);
  const total = sum(values),
    past = sum(previous);
  const csv = [
    "Month,2024,2025",
    ...months.map((m, i) => [m, previous[i], values[i]].join(",")),
  ].join("\n");
  return (
    <>
      <Collapsible>
        <CollapsibleTrigger
          render={<Button size="sm" variant="ghost" className="aq-source" />}
        >
          <Check />
          Analyzed 24 rows <ChevronRight />
        </CollapsibleTrigger>
        <CollapsibleContent className="aq-method">
          <FileSpreadsheet /> {label.toLowerCase().replace(" ", "-")}.csv · Jan
          2024 – Dec 2025
          <p>
            Summed the records for each calendar year and divided the increase
            by the 2024 total. All figures come from the local sample dataset.
          </p>
        </CollapsibleContent>
      </Collapsible>
      <p>
        {label} rose <strong>{pct(total, past)}</strong> in 2025, from{" "}
        {format(past)} to <strong>{format(total)}</strong>. {monthName(idx)} was
        the strongest month with {format(peak)}, up {pct(peak, previous[idx])}{" "}
        year over year.
      </p>
      <Card className="aq-report" size="sm">
        <CardHeader>
          <CardTitle>{label} by month</CardTitle>
          <CardAction className="aq-tools">
            <ToggleGroup
              aria-label="Report format"
              size="sm"
              value={[table ? "Table" : "Chart"]}
              onValueChange={([v]) => {
                if (v) setTable(v === "Table");
              }}
            >
              <ToggleGroupItem title="Chart" aria-label="Chart" value="Chart">
                <ChartNoAxesCombined />
              </ToggleGroupItem>
              <ToggleGroupItem title="Table" aria-label="Table" value="Table">
                <Table2 />
              </ToggleGroupItem>
            </ToggleGroup>
            <Button
              render={
                <a
                  href={
                    "data:text/csv;charset=utf-8," + encodeURIComponent(csv)
                  }
                  download={label.toLowerCase().replace(" ", "-") + ".csv"}
                />
              }
              nativeButton={false}
              aria-label="Download CSV"
              title="Download CSV"
              size="icon-sm"
              variant="outline"
            >
              <Download />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {table ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>2024</TableHead>
                  <TableHead>2025</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {months.map((m, i) => (
                  <TableRow key={m}>
                    <TableCell>{m}</TableCell>
                    <TableCell>{format(previous[i])}</TableCell>
                    <TableCell>{format(values[i])}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <>
              <div className="aq-key">
                <span>
                  {hover === undefined ? "Full year" : monthName(hover)}
                </span>
                <span>
                  2024{" "}
                  <b>{format(hover === undefined ? past : previous[hover])}</b>
                </span>
                <span>
                  2025{" "}
                  <b>{format(hover === undefined ? total : values[hover])}</b>
                </span>
              </div>
              <figure
                className="aq-plot"
                role="img"
                aria-label={
                  label +
                  " in 2025 compared to 2024. Switch to Table for monthly values."
                }
                onPointerLeave={() => inspect(undefined)}
              >
                {months.map((month, i) => (
                  <div
                    key={month}
                    onPointerEnter={() => inspect(i)}
                    data-point={hover === i || undefined}
                  >
                    <i style={{ height: (previous[i] / peak) * 92 + "%" }} />
                    <i style={{ height: (values[i] / peak) * 92 + "%" }} />
                    <small>{month}</small>
                  </div>
                ))}
              </figure>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
function Message({ message }: { message: Exchange }) {
  return (
    <article className="aq-message">
      <div className="aq-prompt">{message.question}</div>
      <div className="aq-response">
        <div className="aq-sender">
          <Orbit />
          Atlas
        </div>
        {message.metric ? (
          <Analysis metric={message.metric} />
        ) : (
          <p>
            I can compare 2024 and 2025 for revenue, orders or new customers in
            this sample. Choose a metric below to generate a report.
          </p>
        )}
      </div>
    </article>
  );
}
export default function Agent() {
  const [threads, setThreads] = useState(history);
  const [id, select] = useState(0);
  const [menu, toggle] = useState(false);
  const [draft, setDraft] = useState("");
  const [sources, show] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const thread = threads.find((t) => t.id === id) ?? threads[0];
  const last = thread.messages.at(-1)?.metric;
  function switchThread(next: number) {
    setDraft("");
    select(next);
    toggle(false);
    show(false);
    requestAnimationFrame(() =>
      feed.current?.lastElementChild?.scrollIntoView({ block: "start" }),
    );
  }
  function fresh() {
    const empty = threads.find((t) => !t.messages.length);
    if (empty) switchThread(empty.id);
    else {
      const next = threads.length;
      setThreads([{ id: next, title: "New chat", messages: [] }, ...threads]);
      switchThread(next);
    }
    requestAnimationFrame(() => composer.current?.focus());
  }
  function send(question: string) {
    const text = question.trim();
    if (!text) return;
    const metric =
      metrics.find((m) => m.match.test(text)) ??
      (/growth|month|peak|compare|strongest|year|trend/i.test(text)
        ? last
        : undefined);
    const next = {
      ...thread,
      title: thread.messages.length ? thread.title : text,
      messages: [...thread.messages, { question: text, metric }],
    };
    setThreads([next, ...threads.filter((t) => t.id !== id)]);
    switchThread(id);
  }
  const sidebar = (
    <div className="aq-links">
      <div className="aq-logo">
        <Orbit />
        Atlas
      </div>
      <Button variant="outline" onClick={fresh}>
        <Plus />
        New chat
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          show(true);
          toggle(false);
        }}
      >
        <Database />
        Data sources
      </Button>
      <div className="aq-kicker">Recent chats</div>
      {threads.map((t) => (
        <Button
          variant={id === t.id ? "secondary" : "ghost"}
          key={t.id}
          onClick={() => switchThread(t.id)}
        >
          <MessagesSquare />
          <span>{t.title}</span>
        </Button>
      ))}
      <div className="aq-user">
        <Avatar size="sm">
          <AvatarImage alt="" src={lea} />
          <AvatarFallback>LP</AvatarFallback>
        </Avatar>
        Lea Park
      </div>
    </div>
  );
  return (
    <div className="aq-app">
      <aside>{sidebar}</aside>
      <main>
        <header>
          <Sheet open={menu} onOpenChange={toggle}>
            <SheetTrigger
              render={
                <Button
                  size="icon-sm"
                  className="aq-menu"
                  aria-label="Chat history"
                  variant="ghost"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="aq-drawer">
              <SheetTitle className="sr-only">Chat history</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <b>{thread.title}</b>
          <Badge variant="outline">Local demo</Badge>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Show sources"
            title="Show sources"
            onClick={() => show(true)}
          >
            <FolderOpen />
          </Button>
        </header>
        <div className="aq-scroll">
          <div className="aq-body" ref={feed}>
            {thread.messages.length ? (
              thread.messages.map((message, i) => (
                <Message key={id + "-" + i} message={message} />
              ))
            ) : (
              <div className="aq-hello">
                <Orbit />
                <h1>What should we explore?</h1>
                <p>Compare two years of sales, orders and customer data.</p>
              </div>
            )}
          </div>
        </div>
        <div className="aq-compose">
          <div className="aq-suggestions">
            {metrics
              .filter((m) => m !== last)
              .map((m) => (
                <Button
                  size="sm"
                  key={m.label}
                  variant="outline"
                  onClick={() => send(m.prompt)}
                >
                  {m.label}
                  <ArrowUpRight />
                </Button>
              ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <Label htmlFor="aq-input" className="sr-only">
              Ask Atlas
            </Label>
            <Textarea
              id="aq-input"
              rows={2}
              ref={composer}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about revenue, orders or new customers…"
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send(draft);
                }
              }}
            />
            <div className="aq-send">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => show(true)}
              >
                <Database />3 sources
              </Button>
              <Button
                type="submit"
                size="icon"
                aria-label="Send message"
                disabled={!draft.trim()}
              >
                <ArrowUp />
              </Button>
            </div>
          </form>
        </div>
      </main>
      <Sheet open={sources} onOpenChange={show}>
        <SheetContent className="aq-sources">
          <SheetTitle>Data sources</SheetTitle>
          <p>
            Three sample datasets run locally in your browser. Select a file to
            analyze its monthly results.
          </p>
          {metrics.map((m) => (
            <Button
              key={m.label}
              variant="outline"
              onClick={() => send(m.prompt)}
            >
              <FileSpreadsheet />
              {m.label.toLowerCase().replace(" ", "-")}.csv
              <ArrowUpRight />
            </Button>
          ))}
        </SheetContent>
      </Sheet>
    </div>
  );
}
