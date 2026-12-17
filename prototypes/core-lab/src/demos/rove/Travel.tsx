import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { format, parseISO, startOfDay } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  ArrowLeft,
  BedDouble,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  List,
  Map as MapIcon,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  Wifi,
  Waves,
  Utensils,
  Car,
  Wind,
  Sun,
} from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Picker, choices } from "../../Picker";
import { Modal, Nothing, TextField, type ScreenProps } from "./controls";
import {
  type Rove,
  type Home,
  type Trip,
  available,
  homes,
  homeById,
  photo,
  portraits,
  href,
  day,
  money,
  price,
  nights,
  toggle,
  filters,
} from "./model";
import { RentalMap } from "./Map";
import "./travel.css";

function Save({ s, h }: { s: Rove; h: Home }) {
  const liked = s.likes.includes(h.id);
  return (
    <Toggle
      aria-label={"Save " + h.name}
      pressed={liked}
      onPressedChange={() => s.update({ likes: toggle(s.likes, h.id) })}
    >
      <Heart fill={liked ? "currentColor" : "none"} />
    </Toggle>
  );
}
function Dates({ s, h }: { s: Rove; h?: Home }) {
  const [open, show] = useState(false);
  const [range, set] = useState<DateRange>();
  const { start, end } = s.dates;
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        show(v);
        if (v) set({ from: parseISO(start), to: parseISO(end) });
      }}
    >
      <PopoverTrigger
        render={<Button variant="outline" />}
        aria-label="Choose dates"
      >
        <CalendarDays data-icon="inline-start" />
        {day(start)} – {day(end)}
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-[96vw] overflow-auto max-h-[var(--available-height)]">
        <Calendar
          mode="range"
          min={1}
          max={28}
          resetOnSelect
          disabled={(date) => {
            if (date < startOfDay(new Date())) return true;
            if (!h) return false;
            const selected = format(date, "yyyy-MM-dd");
            if (range?.from && !range.to) {
              const start = format(range.from, "yyyy-MM-dd");
              if (selected > start)
                return !available(h, { start, end: selected }, s.trips);
            }
            return s.trips.some(
              (t) =>
                t.home === h.id &&
                !t.cancelled &&
                t.start <= selected &&
                selected < t.end,
            );
          }}
          defaultMonth={parseISO(start)}
          selected={range}
          onSelect={(r) => {
            set(r);
            if (r?.from && r.to) {
              s.update({
                dates: {
                  start: format(r.from, "yyyy-MM-dd"),
                  end: format(r.to, "yyyy-MM-dd"),
                },
              });
              show(false);
            }
          }}
        />
        <small>
          {range?.from && !range.to ? "Choose check-out" : "Choose check-in"} ·
          up to 28 nights
        </small>
      </PopoverContent>
    </Popover>
  );
}
function Guests({ s, max = 8 }: { s: Rove; max?: number }) {
  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="outline" />}
        aria-label="Choose guests"
      >
        <Users data-icon="inline-start" />
        {s.guests} {s.guests === 1 ? "guest" : "guests"}
      </PopoverTrigger>
      <PopoverContent>
        <div className="rv-stack">
          <strong>Up to {max} guests</strong>
          {(["adults", "children"] as const).map((key) => {
            const adult = key === "adults";
            const singular = adult ? "adult" : "child";
            return (
              <div className="rv-between" key={key}>
                <div>
                  {adult ? "Adults" : "Children"}
                  <div className="rv-muted rv-small">
                    {adult ? "Age 18+" : "Under 18"}
                  </div>
                </div>
                <div className="rv-row">
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={"Remove " + singular}
                    disabled={s[key] <= (adult ? 1 : 0)}
                    onClick={() => s.update({ [key]: s[key] - 1 })}
                  >
                    <Minus />
                  </Button>
                  {s[key]}
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={"Add " + singular}
                    disabled={s.guests >= max}
                    onClick={() => s.update({ [key]: s[key] + 1 })}
                  >
                    <Plus />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>{" "}
      </PopoverContent>
    </Popover>
  );
}
function Photo({ h }: { h: Home }) {
  const [i, set] = useState(0);
  return (
    <div className="rv-preview">
      <a
        href={href("Rental", h.id)}
        target="_top"
        aria-label={"View " + h.name}
      >
        <img src={photo(h.photos[i])} alt={h.name} className="rv-photo" />
      </a>
      {[ChevronLeft, ChevronRight].map((Icon, j) => (
        <Button
          key={j}
          size="icon-xs"
          variant="secondary"
          aria-label={(j ? "Next" : "Previous") + " photo of " + h.name}
          onClick={() =>
            set((i + (j ? 1 : -1) + h.photos.length) % h.photos.length)
          }
        >
          <Icon />
        </Button>
      ))}
      <div className="rv-dots">
        {h.photos.map((v, k) => (
          <i key={v} data-current={i === k} />
        ))}
      </div>
    </div>
  );
}
function Rentals({ s }: { s: Rove }) {
  const [map, show] = useState(false);
  const [focus, select] = useState("");
  const f = s.filters;
  function filter(p: Partial<typeof filters>) {
    s.update({ filters: { ...f, ...p } });
  }
  const found = homes.filter(
    (h) =>
      [h.name, h.area, "Porto Sol"]
        .join(" ")
        .toLowerCase()
        .includes(f.query.trim().toLowerCase()) &&
      (!f.favorites || s.likes.includes(h.id)) &&
      (!f.pool || h.pool) &&
      h.rate <= f.max &&
      s.guests <= h.beds * 2 &&
      available(h, s.dates, s.trips),
  );
  if (f.sort === "Lowest price") found.sort((a, b) => a.rate - b.rate);
  if (f.sort === "Top rated")
    found.sort((a, b) => Number(b.score) - Number(a.score));
  return (
    <>
      <div className="rv-search">
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search stays"
            type="search"
            value={f.query}
            onChange={(e) => filter({ query: e.target.value })}
            placeholder="Porto Sol, area or home"
          />
        </InputGroup>
        <Dates s={s} />
        <Guests s={s} />
        <Popover>
          <PopoverTrigger
            render={<Button variant="outline" />}
            aria-label="Filters"
          >
            <SlidersHorizontal />
            <span>Filters</span>
            {(f.pool || f.max < 350) && " •"}
          </PopoverTrigger>
          <PopoverContent>
            <div className="rv-stack">
              <Label>Up to {money(f.max)} per night</Label>
              <Slider
                aria-label="Price limit"
                min={100}
                max={350}
                step={5}
                value={[f.max]}
                onValueChange={(v) =>
                  filter({ max: Array.isArray(v) ? v[0] : v })
                }
              />
              <div className="rv-between">
                <Label htmlFor="pool">Private pool</Label>
                <Switch
                  id="pool"
                  checked={f.pool}
                  onCheckedChange={(pool) => filter({ pool })}
                />
              </div>
              <Picker
                label="Sort stays"
                value={f.sort}
                items={choices(["Recommended", "Lowest price", "Top rated"])}
                onChange={(sort) => filter({ sort })}
              />
              <Button variant="secondary" onClick={() => s.update({ filters })}>
                Clear filters
              </Button>
            </div>
          </PopoverContent>
        </Popover>
        <Toggle
          aria-label="Saved stays"
          pressed={f.favorites}
          onPressedChange={(favorites) => filter({ favorites })}
        >
          <Heart fill={f.favorites ? "currentColor" : "none"} />
        </Toggle>
      </div>
      <div className="rv-results" data-map={map}>
        <section className="rv-list">
          <div className="rv-between mb-5">
            <h1>
              {found.length} {found.length === 1 ? "stay" : "stays"} in Porto
              Sol
            </h1>
            <span className="rv-muted">{duration(s.dates)}</span>
          </div>
          <div className="rv-list-grid">
            {found.map((h) => (
              <article
                key={h.id}
                id={"stay-" + h.id}
                data-focus={focus === h.id}
                onMouseEnter={() => select(h.id)}
                onMouseLeave={() => select("")}
                onFocus={() => select(h.id)}
              >
                <Photo h={h} />
                <div className="rv-row mt-2">
                  <a
                    href={href("Rental", h.id)}
                    target="_top"
                    className="min-w-0 flex-1"
                  >
                    <strong>{h.name}</strong>
                  </a>
                  <span className="inline-flex items-center gap-1">
                    <Star size={12} fill="currentColor" />
                    {h.score}
                  </span>
                  <Save s={s} h={h} />
                </div>
                <div className="rv-muted">
                  {h.area} · {h.beds} {h.beds === 1 ? "bedroom" : "bedrooms"}
                </div>
                <div>
                  <strong>{money(h.rate)}</strong> / night
                </div>
              </article>
            ))}
          </div>
          {!found.length && (
            <Nothing>
              No matching stays{" "}
              <Button
                variant="outline"
                onClick={() => s.update({ filters, adults: 2, children: 0 })}
              >
                Reset search
              </Button>
            </Nothing>
          )}
        </section>
        <RentalMap homes={found} focus={focus} select={select} />
        <div className="rv-mobile-map">
          <Button onClick={() => show(!map)}>
            {map ? <List /> : <MapIcon />}
            {map ? "List" : "Map"} ({found.length})
          </Button>
        </div>
      </div>
    </>
  );
}
function duration(d: Rove["dates"]) {
  return nights(d) + (nights(d) === 1 ? " night" : " nights");
}
function party(guests: number, children: number) {
  const adults = guests - children;
  return (
    adults +
    (adults === 1 ? " adult" : " adults") +
    (children
      ? ", " + children + (children === 1 ? " child" : " children")
      : "")
  );
}
function Bill({ h, d }: { h: Home; d: Rove["dates"] }) {
  const cost = price(h, d);
  return (
    <dl className="rv-stack">
      {[
        [money(h.rate) + " × " + duration(d), money(cost.stay)],
        ["Cleaning", money(cost.clean)],
        ["Service fee", money(cost.fee)],
        ["Total (USD)", money(cost.total)],
      ].map(([label, v], i) => (
        <div
          key={label}
          className={
            "rv-between " + (i === 3 ? "border-t pt-3 font-semibold" : "")
          }
        >
          <dt>{label}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
const guest = z.object({
  name: z.string().trim().min(2, "Enter a guest name"),
  message: z.string().max(500, "Use up to 500 characters"),
});
function Booking({ h, s }: { h: Home; s: Rove }) {
  const [step, set] = useState<"review" | "done" | null>(null);
  const [accepted, agree] = useState(false);
  const [split, payLater] = useState(false);
  const total = price(h, s.dates).total;
  const deposit = Math.ceil(total / 2);
  const [arrival, choose] = useState("After 3 pm");
  const form = useForm({
    resolver: zodResolver(guest),
    defaultValues: { name: s.user.name, message: "" },
  });
  const max = h.beds * 2;
  const valid = available(h, s.dates, s.trips) && s.guests <= max;
  return (
    <Card>
      <CardContent>
        <div className="rv-stack">
          <div>
            <strong className="text-xl">{money(h.rate)}</strong> / night
          </div>
          <Dates s={s} h={h} />
          <Guests max={max} s={s} />
          {valid ? (
            <Bill h={h} d={s.dates} />
          ) : (
            <Alert>
              <AlertDescription>
                {s.guests > max
                  ? "Choose up to " + max + " guests."
                  : "These dates are already booked. Choose new dates."}
              </AlertDescription>
            </Alert>
          )}
          <Button
            size="lg"
            disabled={!valid}
            onClick={() => {
              agree(false);
              set("review");
            }}
          >
            Reserve
          </Button>
          <small className="text-center">
            Demo booking · No payment required
          </small>
        </div>
      </CardContent>
      {step === "review" && (
        <Modal
          title={"Reserve " + h.name}
          description={
            day(s.dates.start) +
            " – " +
            day(s.dates.end) +
            " · " +
            party(s.guests, s.children) +
            " · " +
            money(total) +
            " total"
          }
          close={() => set(null)}
        >
          <form
            className="rv-stack"
            onSubmit={form.handleSubmit((values) => {
              if (
                valid &&
                accepted &&
                s.changeTrip({
                  id: "RV-" + crypto.randomUUID().slice(0, 8),
                  home: h.id,
                  ...s.dates,
                  guests: s.guests,
                  cancelled: false,
                  details: { ...values, arrival, children: s.children, split },
                })
              )
                set("done");
            })}
          >
            <TextField control={form.control} name="name" label="Guest name" />
            <Label htmlFor="arrival">Arrival time</Label>
            <Picker
              id="arrival"
              label="Arrival time"
              items={choices(["After 3 pm", "After 6 pm", "After 9 pm"])}
              value={arrival}
              onChange={choose}
            />
            <TextField
              multi
              control={form.control}
              name="message"
              label="Note to host (optional)"
              placeholder="Any special requests?"
            />
            <div className="rv-stack">
              <div className="rv-between">
                <Label htmlFor="split">Split payment (demo)</Label>
                <Switch id="split" checked={split} onCheckedChange={payLater} />
              </div>
              <small>
                {split
                  ? money(deposit) +
                    " now and " +
                    money(total - deposit) +
                    " at check-in."
                  : money(total) + " now."}{" "}
                No money will be charged.
              </small>
            </div>
            <Label>
              <Checkbox checked={accepted} onCheckedChange={(v) => agree(v)} />I
              agree to the house rules
            </Label>
            <small>
              Quiet hours from 10 pm to 8 am. No parties or smoking. Cancel for
              free before check-in. Use sample information only.
            </small>
            <Button type="submit" disabled={!accepted || !valid}>
              Confirm booking
            </Button>
            {s.warning && (
              <Alert>
                <AlertDescription>{s.warning}</AlertDescription>
              </Alert>
            )}
          </form>
        </Modal>
      )}
      {step === "done" && (
        <Modal
          title="Stay confirmed"
          description={
            "Your demo reservation at " + h.name + " is saved in this tab."
          }
          close={() => set(null)}
        >
          <a target="_top" className={buttonVariants()} href={href("Trips")}>
            View my trips
          </a>
        </Modal>
      )}
    </Card>
  );
}
function Rental({ s, h }: { s: Rove; h: Home }) {
  const [pic, view] = useState<number | null>(null);
  const host = portraits[homes.indexOf(h) % portraits.length];
  return (
    <main className="rove-content rv-stack">
      <div className="rv-between">
        <a target="_top" href={href("Rentals")} className="rv-row">
          <ArrowLeft size={16} />
          All stays
        </a>
        <Save s={s} h={h} />
      </div>
      <div className="rv-title">
        <h1>{h.name}</h1>
        <div className="rv-row mt-2">
          <Star size={15} fill="currentColor" />
          {h.score} · {h.area}, Porto Sol
        </div>
      </div>
      <div className="rv-gallery">
        {h.photos.map((n, i) => (
          <a
            href={photo(n)}
            aria-label={"Show photo " + (i + 1)}
            key={n}
            onClick={(e) => {
              e.preventDefault();
              view(i);
            }}
          >
            <img
              src={photo(n)}
              alt={h.name + " view " + (i + 1)}
              className="rv-photo"
            />
          </a>
        ))}
        <Button size="sm" variant="secondary" onClick={() => view(0)}>
          <LayoutGrid />
          All photos
        </Button>
      </div>
      {pic !== null && (
        <Modal
          title={h.name}
          description={"Photo " + (pic + 1) + " of " + h.photos.length}
          close={() => view(null)}
        >
          <img
            alt={h.name}
            className="max-h-[50dvh] w-full rounded-lg object-contain"
            src={photo(h.photos[pic])}
          />
          <div className="rv-between">
            <Button
              variant="outline"
              onClick={() =>
                view((pic + h.photos.length - 1) % h.photos.length)
              }
            >
              Previous
            </Button>
            <Button onClick={() => view((pic + 1) % h.photos.length)}>
              Next
            </Button>
          </div>
        </Modal>
      )}
      <div className="rv-columns mt-3">
        <div className="rv-stack">
          <div className="rv-between">
            <div>
              <h2>Entire home in {h.area}</h2>
              <p className="rv-muted mt-2">
                {h.beds * 2} guests · {h.beds}{" "}
                {h.beds === 1 ? "bedroom" : "bedrooms"} ·{" "}
                {Math.ceil(h.beds / 2)} {h.beds > 2 ? "baths" : "bath"}
              </p>
            </div>
            <img className="rv-face" src={host} alt="" />
          </div>
          <strong>Hosted by {h.host}</strong>
          <p className="text-base leading-relaxed">{h.intro}</p>
          <h2 className="rv-divider">What this place offers</h2>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Wifi, name: "Fast Wi-Fi" },
              {
                icon: h.pool ? Waves : Sun,
                name: h.pool ? "Private pool" : "Sunny terrace",
              },
              { icon: Car, name: "Parking" },
              { icon: Wind, name: "Air conditioning" },
              { icon: Utensils, name: "Kitchen" },
              { icon: BedDouble, name: "Fresh linen" },
            ].map(({ icon: Icon, name }) => (
              <div key={name} className="rv-row">
                <Icon size={20} />
                {name}
              </div>
            ))}
          </div>
          <h2 className="rv-divider">Guest reviews</h2>
          {[
            "The directions from " +
              h.host +
              " made finding the place easy. We slept beautifully.",
            "The kitchen had everything we needed. We’d gladly stay another week.",
          ].map((text, i) => (
            <div className="rv-row" key={text}>
              <img className="rv-face" src={portraits[i + 3]} alt="" />
              <div>
                <strong>{i ? "Max" : "Maya"}</strong>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
        <aside className="rv-book">
          <Booking s={s} h={h} />
        </aside>
      </div>
    </main>
  );
}
function Trips({ s }: { s: Rove }) {
  const [mode, pick] = useState("Upcoming");
  const [trip, show] = useState<Trip>();
  const [cancel, ask] = useState(false);
  const filtered = s.trips
    .filter(
      (t) =>
        mode ===
        (t.cancelled
          ? "Cancelled"
          : parseISO(t.end) <= new Date()
            ? "Past"
            : "Upcoming"),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    <main className="rove-content rv-stack">
      <div className="rv-between">
        <h1>My trips</h1>
        <a
          target="_top"
          className={buttonVariants({ variant: "outline" })}
          href={href("Rentals")}
        >
          Find a stay
        </a>
      </div>
      <ToggleGroup
        size="sm"
        className="flex-wrap"
        aria-label="Trip status"
        value={[mode]}
        onValueChange={([v]) => v && pick(v)}
      >
        {["Upcoming", "Past", "Cancelled"].map((m) => (
          <ToggleGroupItem key={m} value={m}>
            {m}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {!filtered.length && <Nothing>No {mode.toLowerCase()} stays</Nothing>}
      {filtered.map((t) => {
        const h = homeById(t.home);
        return (
          <article className="rv-trip" key={t.id}>
            <a href={href("Rental", h.id)} target="_top">
              <img className="rv-photo" src={photo(h.photos[0])} alt={h.name} />
            </a>
            <div className="rv-stack">
              <span className="rv-muted">{h.area}, Porto Sol</span>
              <h2>{h.name}</h2>
              <p>
                {format(parseISO(t.start), "MMM d, yyyy")} –{" "}
                {format(parseISO(t.end), "MMM d, yyyy")} · {t.guests}{" "}
                {t.guests === 1 ? "guest" : "guests"}
              </p>
              <div className="rv-wrap">
                <Button
                  onClick={() => {
                    show(t);
                    ask(false);
                  }}
                >
                  Reservation details
                </Button>
                <a
                  target="_top"
                  href={href("Rental", h.id)}
                  className="rv-link"
                >
                  View home
                </a>
              </div>
            </div>
          </article>
        );
      })}
      {trip && (
        <Modal
          title={cancel ? "Cancel this stay?" : homeById(trip.home).name}
          description={
            trip.id + " · " + day(trip.start) + " – " + day(trip.end)
          }
          close={() => show(undefined)}
        >
          {trip.details && (
            <div>
              {trip.details.name} · {trip.details.arrival}
              <p>
                {party(trip.guests, trip.details.children)} ·{" "}
                {trip.details.split ? "Split payment" : "Pay in full"}
              </p>
              <p>{trip.details.message}</p>
            </div>
          )}
          <Bill h={homeById(trip.home)} d={trip} />
          {mode === "Upcoming" && (
            <Button
              variant="destructive"
              onClick={() => {
                if (!cancel) {
                  ask(true);
                  return;
                }
                if (s.changeTrip({ ...trip, cancelled: true })) {
                  show(undefined);
                  pick("Cancelled");
                }
              }}
            >
              {cancel ? "Confirm cancellation" : "Cancel reservation"}
            </Button>
          )}
        </Modal>
      )}
    </main>
  );
}
export default function Travel({ s, page, detail }: ScreenProps) {
  if (page === "Trips") return <Trips s={s} />;
  if (page === "Rental") return <Rental s={s} h={homeById(detail)} />;
  return <Rentals s={s} />;
}
