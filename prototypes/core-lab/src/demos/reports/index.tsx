import { useState } from "react";
import {
  Layers,
  Plus,
  ChevronRight,
  CircleCheck,
  Clock,
  CircleAlert,
} from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Picker, choices } from "../../Picker";
import "./reports.css";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const states = ["Paid", "Pending", "Overdue"] as const;
const icons = [CircleCheck, Clock, CircleAlert];
type Invoice = {
  id: number;
  client: string;
  month: number;
  amount: number;
  state: (typeof states)[number];
};
const clients = [
  "Forma Works",
  "Eden Press",
  "Harbour",
  "Studio Koi",
  "Canopy",
  "Lumen",
  "Alloy",
  "Bureau Milo",
];
const initial: Invoice[] = [41, 65, 57, 79, 56, 95, 71, 62, 85, 105, 73, 118]
  .flatMap((base, month) =>
    [0, 1, 2].map(
      (n) =>
        ({
          id: 1201 + month * 3 + n,
          client: clients[(month * 3 + n) % clients.length],
          month,
          amount: base * [95, 55, 30][n],
          state:
            month >= 10 && n === 2
              ? "Pending"
              : month >= 8 && month < 11 && n === 1
                ? "Overdue"
                : ("Paid" as const),
        }) satisfies Invoice,
    ),
  )
  .reverse();
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const money = (n: number) => dollars.format(n);
const sum = (list: Invoice[]) => list.reduce((v, i) => v + i.amount, 0);

export default function Reports() {
  const [invoices, setInvoices] = useState(initial);
  const [month, selectMonth] = useState<number | null>(null);
  const [filter, setFilter] = useState("All statuses");
  const [dialog, open] = useState<Invoice | "new" | null>(null);
  const entries =
    month === null ? invoices : invoices.filter((i) => i.month === month);
  const shown = entries.filter(
    (i) => filter === "All statuses" || i.state === filter,
  );
  const totals = states.map((state) =>
    sum(entries.filter((i) => i.state === state)),
  );
  const bars = months.map((_, m) => sum(invoices.filter((i) => i.month === m)));
  const total = sum(entries);
  const paid = (totals[0] / total) * 100;
  const period = month === null ? "Jan – Dec 2025" : months[month] + " 2025";
  return (
    <div className="folio">
      <header className="flex items-center gap-3 border-b pb-5">
        <Layers aria-hidden="true" />
        <strong className="text-xl tracking-tight">Folio</strong>
        <span className="hidden text-muted-foreground sm:inline">
          / &nbsp; North Studio
        </span>
        <Button className="ml-auto" onClick={() => open("new")}>
          <Plus data-icon="inline-start" />
          New invoice
        </Button>
      </header>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-heading text-2xl font-semibold">Studio finances</h1>
        {month === null ? (
          <span className="text-sm text-muted-foreground">{period}</span>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => selectMonth(null)}>
            Show full year
          </Button>
        )}
      </div>
      <div className="folio-grid">
        <Card>
          <CardHeader>
            <CardDescription>Invoiced · {period}</CardDescription>
            <CardTitle>
              <span className="text-3xl tracking-tight">{money(total)}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ToggleGroup
              aria-label="Invoice month"
              className="folio-bars"
              value={month === null ? [] : [months[month]]}
              onValueChange={([next]) =>
                selectMonth(next ? months.indexOf(next) : null)
              }
            >
              {bars.map((v, m) => (
                <ToggleGroupItem
                  value={months[m]}
                  key={m}
                  title={months[m] + " · " + money(v)}
                  aria-label={months[m] + " invoices, " + money(v)}
                >
                  <span
                    style={{ height: (v / Math.max(...bars)) * 100 + "%" }}
                  />
                  <small>{months[m]}</small>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payment status</CardTitle>
            <CardDescription>
              {entries.length} invoices · {period}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <div className="folio-status">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  {totals.map((v, n) => (
                    <circle
                      key={n}
                      cx="50"
                      cy="50"
                      r="44"
                      pathLength={100}
                      fill="none"
                      strokeWidth="10"
                      stroke={`var(--chart-${n + 1})`}
                      strokeDasharray={`${(v / total) * 100} 100`}
                      strokeDashoffset={
                        (-totals.slice(0, n).reduce((a, b) => a + b, 0) /
                          total) *
                        100
                      }
                    />
                  ))}
                </svg>
                <div className="text-center">
                  <strong className="block text-2xl">
                    {Math.round(paid)}%
                  </strong>
                  Paid
                </div>
              </div>
              {states.map((s, n) => {
                const Icon = icons[n];
                return (
                  <div key={s} className="flex items-center gap-2">
                    <Icon
                      size={16}
                      style={{ color: `var(--chart-${n + 1})` }}
                    />
                    {s}
                    <strong className="ml-auto">{money(totals[n])}</strong>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold">
            Invoices{" "}
            <span className="text-muted-foreground">{shown.length}</span>
          </h2>
          <Picker
            label="Invoice status"
            value={filter}
            onChange={setFilter}
            items={choices(["All statuses", ...states])}
          />
        </div>
        {shown.map((i) => (
          <Item
            key={i.id}
            render={<button type="button" />}
            className="folio-line rounded-none border-0 text-left focus-visible:ring-inset hover:bg-[color:var(--tm-item-hover,var(--tm-action-neutral-hover,var(--muted)))]"
            onClick={() => open(i)}
          >
            <span className="hidden font-mono text-muted-foreground sm:block">
              INV-{i.id}
            </span>
            <strong className="truncate">{i.client}</strong>
            <span className="hidden text-muted-foreground sm:block">
              {months[i.month]} 2025
            </span>
            <Badge
              variant={
                i.state === "Paid"
                  ? "secondary"
                  : i.state === "Pending"
                    ? "outline"
                    : "destructive"
              }
            >
              {i.state}
            </Badge>
            <span className="text-right">{money(i.amount)}</span>
            <ChevronRight className="size-4 shrink-0" />
          </Item>
        ))}
        {!shown.length && (
          <Button variant="outline" onClick={() => setFilter("All statuses")}>
            Show all invoices for {period}
          </Button>
        )}
      </section>
      <Dialog
        open={dialog !== null}
        onOpenChange={(v) => {
          if (!v) open(null);
        }}
      >
        <DialogContent>
          {dialog === "new" ? (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const client = String(form.get("client")).trim();
                if (!client) return;
                setInvoices([
                  {
                    id: invoices[0].id + 1,
                    client,
                    month: month ?? 11,
                    amount: Number(form.get("amount")),
                    state: "Pending",
                  },
                  ...invoices,
                ]);
                setFilter("All statuses");
                open(null);
              }}
            >
              <DialogHeader>
                <DialogTitle>New invoice</DialogTitle>
                <DialogDescription>
                  {months[month ?? 11]} 2025 · Saved in this preview only
                </DialogDescription>
              </DialogHeader>
              <Label htmlFor="client">Client</Label>
              <Input
                id="client"
                name="client"
                required
                maxLength={60}
                pattern=".*\S.*"
              />
              <Label htmlFor="amount">Amount (USD)</Label>
              <Input
                id="amount"
                type="number"
                name="amount"
                min={1}
                max={999999}
                required
              />
              <Button type="submit">Create invoice</Button>
            </form>
          ) : (
            dialog && (
              <>
                <DialogHeader>
                  <DialogTitle>INV-{dialog.id}</DialogTitle>
                  <DialogDescription>
                    {months[dialog.month]} 2025 · {dialog.state}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap justify-between gap-3 text-lg">
                  <span className="break-all">{dialog.client}</span>
                  <strong>{money(dialog.amount)}</strong>
                </div>
                <Button
                  onClick={() => {
                    setInvoices(
                      invoices.map((i) =>
                        i === dialog
                          ? {
                              ...i,
                              state: i.state === "Paid" ? "Pending" : "Paid",
                            }
                          : i,
                      ),
                    );
                    open(null);
                  }}
                >
                  {dialog.state === "Paid" ? "Reopen invoice" : "Mark as paid"}
                </Button>
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
