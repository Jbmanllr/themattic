import { useState } from "react"
import {
  ArrowUpRight,
  Boxes,
  ChevronRight,
  Crosshair,
  LocateFixed,
  Minus,
  Plus,
  Search,
  Truck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Item } from "@/components/ui/item"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { INTERACTIVE_ITEM_HOVER } from "../interactiveItem"
import "./dispatch.css"

const paths = [
  "M 184 455 L 275 399 L 325 417 L 434 350 L 410 304 L 538 239 L 641 273 L 708 191",
  "M 659 434 L 591 406 L 521 453 L 443 409 L 410 352 L 266 287 L 226 211",
  "M 135 313 L 272 254 L 407 303 L 451 227 L 534 177 L 485 101",
  "M 722 335 L 585 321 L 531 261 L 433 306 L 398 384 L 280 449 L 336 514",
  "M 295 155 L 415 213 L 456 189 L 531 261 L 482 344 L 659 434",
  "M 428 507 L 382 426 L 472 362 L 404 249 L 228 212 L 205 134",
  "M 144 202 L 226 211 L 268 285 L 404 249 L 461 141 L 605 133",
  "M 692 153 L 577 170 L 544 241 L 411 304 L 325 417 L 184 455",
]
const fleet = [
  ["Maya Chen", "Grand Market", "South Quay", "12:45", 7, 11],
  ["Theo Park", "Keel House", "Cedar Park", "12:58", 4, 9],
  ["Billie Hill", "Elm Square", "North Loop", "13:10", 5, 12],
  ["Ida Bello", "Fenwick Hall", "Union Pier", "13:25", 2, 6],
  ["Mateo Cruz", "Baker Street", "South End", "13:42", 6, 15],
  ["Alex Rivers", "Old Mill", "Hill Street", "14:05", 1, 7],
  ["Noor Shah", "Brook Lane", "Wren Court", "12:07", 8, 8],
  ["Finn Ray", "Long Wharf", "West Acre", "11:54", 10, 10],
].map(([driver, from, to, time, done, total], i) => ({
  id: 4208 - i,
  driver: String(driver),
  from: String(from),
  to: String(to),
  time: String(time),
  done: Number(done),
  total: Number(total),
  path: paths[i],
}))
type Delivery = (typeof fleet)[number]
const avenues = [
  "M0 64L266 287L494 369L620 660",
  "M-30 444L313 261L431 221L766 35",
  "M-18 280L237 198L425 287L710 387L985 393",
  "M293 -20L350 184L575 317L830 525",
  "M-12 556L415 395L611 265L974 148",
  "M260 657L475 349L636 85L660 -20",
  "M485 630L388 410L327 13",
  "M825 640L690 472L734 327L656 230L848 -10",
]
function Streets({ trip, zoom }: { trip: Delivery; zoom: number }) {
  const coords = trip.path
    .split(/ M | L /)
    .map((pair) => pair.replace("M ", "").split(" ").map(Number))
  const current =
    coords[Math.round(((coords.length - 1) * trip.done) / trip.total)]
  return (
    <svg
      className="fleet-map"
      viewBox="0 0 900 600"
      aria-label={"Route from " + trip.from + " to " + trip.to}
      role="img"
    >
      <defs>
        <pattern
          id="grid-city"
          width="147"
          height="72"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-29)"
        >
          <rect width="147" height="72" fill="var(--background)" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <rect
              key={i}
              x={(i % 3) * 49 + 2}
              y={Math.floor(i / 3) * 24 + 2}
              width={i === 5 ? 25 : 45}
              height="20"
              rx="3"
              fill="var(--foreground)"
              opacity={0.05 + (i % 4) * 0.019}
            />
          ))}
        </pattern>
        <pattern
          id="grid-east"
          href="#grid-city"
          patternTransform="rotate(19)"
        />
      </defs>
      <g
        transform={`translate(450 300) scale(${zoom}) translate(${-450 - (current[0] - 450) * (1 - 1 / zoom)} ${-300 - (current[1] - 300) * (1 - 1 / zoom)})`}
      >
        <rect
          x="-700"
          y="-600"
          width="2500"
          height="2100"
          fill="url(#grid-city)"
        />
        <path
          d="M473 -550 L293 133 L374 351 L664 632 L1000 1300 H1700 V-550Z"
          fill="url(#grid-east)"
        />
        <path
          d="M70 240 L188 170 244 269 119 330ZM565 359l96 36-33 86-96-36ZM571 67l160 54-21 56-160-54Z"
          fill="var(--chart-2)"
          opacity=".25"
        />
        <path
          d="M-250 425Q50 442 234 358 T510 289 Q734 376 680 218T1270 170"
          stroke="var(--background)"
          strokeWidth="58"
          fill="none"
        />
        <path
          d="M-250 425Q50 442 234 358 T510 289 Q734 376 680 218T1270 170"
          stroke="var(--chart-3)"
          opacity=".34"
          strokeWidth="52"
          fill="none"
        />
        {[...avenues, ...paths].map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--background)"
            strokeWidth="7"
            strokeLinejoin="round"
          />
        ))}
        {avenues.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--foreground)"
            strokeOpacity=".22"
            strokeWidth="2"
          />
        ))}
        <g
          fill="var(--muted-foreground)"
          fontSize="15"
          fontWeight="500"
          textAnchor="middle"
        >
          <text x="193" y="146">
            Cedar Park
          </text>
          <text x="372" y="201">
            North Loop
          </text>
          <text x="370" y="338">
            Central
          </text>
          <text x="622" y="210">
            East Bank
          </text>
          <text x="744" y="401">
            The Docks
          </text>
          <text x="336" y="487">
            South Quay
          </text>
        </g>
        <path
          d={trip.path}
          stroke="var(--background)"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={trip.path}
          stroke="var(--primary)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {coords.map(([x, y]) => (
          <circle
            key={x + "-" + y}
            cx={x}
            cy={y}
            r={7}
            fill="var(--card)"
            stroke="var(--primary)"
            strokeWidth={4}
          />
        ))}
        <g transform={`translate(${current.join(" ")})`}>
          <circle r={40} fill="var(--primary)" opacity=".22" />
          <circle
            r={21}
            fill="var(--primary)"
            stroke="var(--background)"
            strokeWidth="4"
          />
          <path
            d="M -8 -2 L10 -10 L2 10 L-1 1 Z"
            fill="var(--primary-foreground)"
          />
        </g>
      </g>
    </svg>
  )
}
export default function Dispatch() {
  const [routes, update] = useState(fleet)
  const [filter, selectFilter] = useState("All")
  const [query, search] = useState("")
  const [selected, select] = useState(fleet[0].id)
  const [zoom, setZoom] = useState(1)
  const [details, show] = useState(false)
  const visible = routes.filter(
    (r) =>
      (filter === "All" || (filter === "Complete") === (r.done === r.total)) &&
      [r.id, r.driver, r.from, r.to]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  const trip = visible.find((t) => t.id === selected) ?? visible[0]
  const complete = routes.filter((t) => t.done === t.total).length
  return (
    <div className="dispatch">
      <header>
        <Boxes />
        <strong>Parcel</strong>
        <span>Dispatch</span>
        <Badge variant="secondary">{routes.length - complete} on route</Badge>
      </header>
      <div className="dispatch-body">
        <div className="dispatch-list">
          <div className="dispatch-filters">
            <div className="flex items-center justify-between">
              <h1>Routes</h1>
              <span>
                {visible.length} of {routes.length}
              </span>
            </div>
            <InputGroup>
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                aria-label="Search routes"
                placeholder="Driver, route or location"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </InputGroup>
            <ToggleGroup
              size="sm"
              aria-label="Route status"
              value={[filter]}
              onValueChange={([next]) => {
                if (next) selectFilter(next)
              }}
            >
              {(["All", "On route", "Complete"] as const).map((status) => (
                <ToggleGroupItem key={status} value={status}>
                  {status}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="dispatch-rows">
            {visible.map((t) => (
              <Item
                key={t.id}
                render={<button type="button" />}
                variant={t.id === trip?.id ? "outline" : "default"}
                aria-current={t.id === trip?.id}
                onClick={() => {
                  select(t.id)
                  setZoom(1)
                }}
                className={`dispatch-item flex-nowrap text-left ${INTERACTIVE_ITEM_HOVER} aria-[current=true]:bg-muted`}
              >
                <span>
                  <b>{t.driver}</b>
                  <span>#{t.id}</span>
                </span>
                <span>
                  {t.from} → {t.to}
                </span>
                <Progress
                  value={(100 * t.done) / t.total}
                  aria-label={t.driver + " progress"}
                />
                <span>
                  {t.done} of {t.total} stops
                  <span>
                    {t.done === t.total ? "Delivered" : "ETA"} {t.time}
                  </span>
                </span>
              </Item>
            ))}
            {!visible.length && (
              <div className="grid gap-3 p-5">
                No matching routes
                <Button
                  variant="outline"
                  onClick={() => {
                    search("")
                    selectFilter("All")
                  }}
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        </div>
        {trip && (
          <div className="dispatch-map">
            <Streets trip={trip} zoom={zoom} />
            <div className="map-buttons">
              <Button
                size="icon"
                aria-label="Zoom in"
                disabled={zoom >= 2}
                variant="secondary"
                onClick={() => setZoom(zoom + 0.25)}
              >
                <Plus />
              </Button>
              <Button
                size="icon"
                aria-label="Zoom out"
                disabled={zoom <= 0.75}
                variant="secondary"
                onClick={() => setZoom(zoom - 0.25)}
              >
                <Minus />
              </Button>
              <Button
                size="icon"
                aria-label="Reset map"
                variant="secondary"
                onClick={() => setZoom(1)}
              >
                <Crosshair />
              </Button>
            </div>
            <Card size="sm">
              <CardContent>
                <div className="flex items-center gap-3">
                  <Truck className="shrink-0" />
                  <div className="flex-1">
                    <strong>{trip.driver}</strong>
                    <p>
                      {trip.to} · {trip.time}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => show(true)}>
                    Route <ArrowUpRight data-icon="inline-end" />
                  </Button>
                </div>
              </CardContent>
            </Card>
            <Dialog open={details} onOpenChange={show}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Route #{trip.id}</DialogTitle>
                  <DialogDescription>
                    {trip.driver} · {trip.done} of {trip.total} stops completed
                  </DialogDescription>
                </DialogHeader>
                <div className="flex items-center gap-2">
                  <LocateFixed />
                  {trip.from}
                  <ChevronRight />
                  {trip.to}
                </div>
                <Progress
                  value={(100 * trip.done) / trip.total}
                  aria-label="Stops completed"
                />
                <Button
                  disabled={trip.done === trip.total}
                  onClick={() => {
                    const next = trip.done + 1
                    update(
                      routes.map((t) => (t === trip ? { ...t, done: next } : t))
                    )
                    if (next === trip.total) {
                      show(false)
                      selectFilter("All")
                      select(trip.id)
                    }
                  }}
                >
                  {trip.done === trip.total
                    ? "All stops complete"
                    : "Complete next stop"}
                </Button>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>
    </div>
  )
}
