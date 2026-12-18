import { useState } from "react"
import { z } from "zod"
import { formatPreviewUrl, formatStudioUrl } from "../../routeCodec"
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Heart,
  Lightbulb,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  Truck,
  X,
} from "lucide-react"
import { Toggle } from "@/components/ui/toggle"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetTitle,
  SheetContent,
  SheetClose,
  SheetDescription,
  SheetHeader,
  SheetFooter,
} from "@/components/ui/sheet"
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
} from "@/components/ui/popover"
import { Empty, EmptyTitle } from "@/components/ui/empty"
import { Picker, choices } from "../../Picker"
import { mediaUrl } from "@/lib/media"
import "./shop.css"

const pieces = [
  {
    name: "Vesper",
    kind: "Table",
    price: 245,
    finish: "Poppy",
    height: 32,
    copy: "A low dome in spun aluminium shades a pool of warm light. A solid brass switch sits just above the curved canopy.",
  },
  {
    name: "Alto",
    kind: "Table",
    price: 310,
    finish: "Ink",
    height: 48,
    copy: "A pair of slender arms meets at a brass pivot. Tilt the shade to bring a precise beam to the page.",
  },
  {
    name: "Sora",
    kind: "Table",
    price: 189,
    finish: "Umber",
    height: 27,
    copy: "A fine fluted base supports an opal glass globe. The rounded glass gives a soft, even light for a quiet bedside.",
  },
  {
    name: "Leda",
    kind: "Table",
    price: 355,
    finish: "Fjord",
    height: 41,
    copy: "A counterweight balances two sculpted curves on a polished steel stem. The shallow diffuser directs light across a desk.",
  },
  {
    name: "Kite",
    kind: "Portable",
    price: 155,
    finish: "Moss",
    height: 22,
    copy: "An open arch wraps around a frosted globe. Carry the light from the bookshelf to a covered terrace at dusk.",
  },
  {
    name: "Aster",
    kind: "Portable",
    price: 140,
    finish: "Marigold",
    height: 24,
    copy: "A compact shade with a brass touch dimmer. Its small footprint leaves room for dinner on a narrow table.",
  },
  {
    name: "Silo",
    kind: "Floor",
    price: 575,
    finish: "Ink",
    height: 148,
    copy: "An offset dome on a slim steel column. The long arm projects light over the shoulder of your reading chair.",
  },
  {
    name: "Duo",
    kind: "Floor",
    price: 645,
    finish: "Poppy",
    height: 166,
    copy: "Two opal spheres share a single stem. Staggered heights soften shadows on the wall and carry light into the room.",
  },
]
const colors: Record<string, string> = {
  Poppy: "#d94820",
  Ink: "#282626",
  Umber: "#52311d",
  Fjord: "#7897ae",
  Moss: "#7c845f",
  Marigold: "#e59525",
  Oat: "#ece2d5",
}
const styles = ["All", "Table", "Portable", "Floor"]
const sorting = [
  "Featured",
  "Price low to high",
  "Price high to low",
  "Name A–Z",
]
const line = z.object({
  id: z.int().min(0).lt(pieces.length),
  finish: z.int().min(0).max(2),
  qty: z.int().min(1).max(99),
})
type Line = z.infer<typeof line>
const shopState = z.object({
  id: line.shape.id.default(0),
  finish: line.shape.finish.default(0),
  cart: z.array(line).default([]),
  likes: z.array(line.shape.id).default([]),
  kind: z.enum(styles).default("All"),
  sort: z.enum(sorting).default("Featured"),
  query: z.string().default(""),
  saved: z.boolean().default(false),
  budget: z.boolean().default(false),
})
type State = z.infer<typeof shopState>
type Page = { onNavigate: (page: "Catalog" | "Product" | "FAQ") => void }
const key = "core-lab.alva"
function read() {
  try {
    return shopState.parse(JSON.parse(sessionStorage.getItem(key) ?? "{}"))
  } catch {
    return shopState.parse({})
  }
}
const photo = (id: number, finish = 0, view = 0) =>
  mediaUrl(`/screens/shop/${id}-${finish}-${view}.webp`)
function finishes(id: number) {
  const paint = pieces[id].finish
  return [paint, "Oat", paint === "Ink" ? "Moss" : "Ink"]
}
function useStore(onNavigate: Page["onNavigate"]) {
  const [state, set] = useState(read)
  const [open, bag] = useState(false)
  const [volatile, warn] = useState(false)
  function update(change: Partial<State>, page?: "Catalog" | "Product") {
    const next = { ...state, ...change }
    set(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      warn(true)
    }
    if (page) onNavigate(page)
  }
  function like(id: number) {
    update({
      likes: state.likes.includes(id)
        ? state.likes.filter((i) => i !== id)
        : [...state.likes, id],
    })
  }
  function add(item: Line) {
    const existing = state.cart.find(
      (row) => row.id === item.id && row.finish === item.finish
    )
    update({
      cart: existing
        ? state.cart.map((row) =>
            row === existing
              ? { ...row, qty: Math.min(99, row.qty + item.qty) }
              : row
          )
        : [...state.cart, item],
    })
    bag(true)
  }
  return { state, update, like, add, bag, open, volatile, onNavigate }
}
type Store = ReturnType<typeof useStore>

function Count({
  value,
  onChange,
}: {
  value: number
  onChange: (n: number) => void
}) {
  return (
    <div className="al-count">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Decrease quantity"
        disabled={value === 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span>{value}</span>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Increase quantity"
        disabled={value === 99}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
    </div>
  )
}

function ShopHeader({
  store,
  product = false,
}: {
  store: Store
  product?: boolean
}) {
  const { state, update, open, bag } = store
  const { cart, saved, kind } = state
  const count = cart.reduce((n, row) => n + row.qty, 0)
  const total = cart.reduce((n, row) => n + pieces[row.id].price * row.qty, 0)
  const [confirmed, done] = useState(false)
  function collection(changes: Partial<State>) {
    update(changes, product ? "Catalog" : undefined)
  }
  return (
    <>
      <header className="al-header">
        <Button
          variant="ghost"
          aria-label="Alva lighting"
          onClick={() =>
            collection(shopState.parse({ cart, likes: state.likes }))
          }
        >
          <span className="al-wordmark">
            alva<span>®</span>
          </span>
        </Button>
        <ToggleGroup
          size="sm"
          aria-label="Lighting category"
          value={product ? [] : [kind]}
          onValueChange={([next]) => {
            if (next) collection({ kind: next, saved: false, query: "" })
          }}
        >
          {styles.map((s) => (
            <ToggleGroupItem key={s} value={s}>
              {s === "All" ? "All lighting" : s}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="al-icons">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Help"
            title="Help"
            onClick={() => store.onNavigate("FAQ")}
          >
            <CircleHelp />
          </Button>
          <Toggle
            aria-label="Saved pieces"
            pressed={!product && saved}
            onPressedChange={(active) =>
              collection({
                saved: active,
                kind: "All",
                query: "",
                budget: false,
              })
            }
          >
            <Heart fill={!product && saved ? "currentColor" : "none"} />
          </Toggle>
          <Button
            variant="outline"
            aria-label={"Shopping bag, " + count + " items"}
            onClick={() => bag(true)}
          >
            <ShoppingBag data-icon="inline-start" />
            <span className="al-bag-label">Bag</span> ({count})
          </Button>
        </div>
      </header>
      {store.volatile && (
        <small>
          Browser storage is unavailable. Changes last on this page only.
        </small>
      )}
      <Sheet
        open={open}
        onOpenChange={(visible) => {
          bag(visible)
          if (!visible) done(false)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Shopping bag ({count})</SheetTitle>
            <SheetDescription>Alva Lighting · Preview store</SheetDescription>
          </SheetHeader>
          {count ? (
            <>
              <div className="al-bag">
                {cart.map((item) => {
                  const { id, finish, qty } = item
                  const piece = pieces[id]
                  return (
                    <div key={id + "-" + finish} className="al-cart-item">
                      <img src={photo(id, finish)} alt={piece.name} />
                      <div>
                        <strong>{piece.name}</strong>
                        <p>{finishes(id)[finish]}</p>
                        <Count
                          value={qty}
                          onChange={(n) =>
                            update({
                              cart: cart.map((row) =>
                                row === item ? { ...item, qty: n } : row
                              ),
                            })
                          }
                        />
                      </div>
                      <div>
                        <b>${piece.price * qty}</b>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={"Remove " + piece.name}
                          onClick={() =>
                            update({ cart: cart.filter((row) => row !== item) })
                          }
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <SheetFooter>
                <div className="al-between">
                  <b>Subtotal</b>
                  <b>${total}</b>
                </div>
                <p className="text-xs text-muted-foreground">
                  Demo only. No charges or shipments.
                </p>
                <Button
                  onClick={() => {
                    update({ cart: [] })
                    done(true)
                  }}
                >
                  Place demo order
                </Button>
                <SheetClose render={<Button variant="outline" />}>
                  Continue shopping
                </SheetClose>
              </SheetFooter>
            </>
          ) : (
            <Empty>
              {confirmed ? <Check /> : <ShoppingBag />}
              <EmptyTitle>
                {confirmed ? "Demo order complete" : "Your bag is empty"}
              </EmptyTitle>
              <SheetClose render={<Button variant="outline" />}>
                Continue shopping
              </SheetClose>
            </Empty>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

function Favorite({ store, id }: { store: Store; id: number }) {
  const liked = store.state.likes.includes(id)
  return (
    <Toggle
      variant="outline"
      aria-label={"Save " + pieces[id].name}
      pressed={liked}
      onPressedChange={() => store.like(id)}
    >
      <Heart fill={liked ? "currentColor" : "none"} />
    </Toggle>
  )
}
function productHref(): string {
  if (window.parent === window) return formatPreviewUrl("Product")
  try {
    return formatStudioUrl("Product", window.parent.location.search)
  } catch {
    return formatStudioUrl("Product")
  }
}

function Tile({ store, id }: { store: Store; id: number }) {
  const item = pieces[id]
  const [finish, set] = useState(store.state.id === id ? store.state.finish : 0)
  return (
    <article className="al-tile">
      <a
        href={productHref()}
        onClick={(e) => {
          if (
            e.button !== 0 ||
            e.metaKey ||
            e.ctrlKey ||
            e.shiftKey ||
            e.altKey
          ) {
            return
          }
          e.preventDefault()
          store.update({ id, finish }, "Product")
        }}
      >
        <img
          width="760"
          height="832"
          src={photo(id, finish)}
          alt={item.name + " in " + finishes(id)[finish]}
        />
        <div className="al-between">
          <strong>{item.name}</strong>
          <span>${item.price}</span>
        </div>
      </a>
      <div className="al-heart">
        <Favorite store={store} id={id} />
      </div>
      <div className="al-between">
        <small>{item.kind} light</small>
        <ToggleGroup
          aria-label={item.name + " finish"}
          size="sm"
          value={[String(finish)]}
          onValueChange={([v]) => {
            if (v) set(Number(v))
          }}
        >
          {finishes(id).map((name, i) => (
            <ToggleGroupItem
              key={name}
              value={String(i)}
              aria-label={item.name + " in " + name}
              title={name}
            >
              <span
                className="al-dot"
                style={{ backgroundColor: colors[name] }}
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </article>
  )
}

export function Catalog({ onNavigate }: Page) {
  const store = useStore(onNavigate)
  const { state, update } = store
  const { likes, query, kind, sort, saved, budget } = state
  const [search, show] = useState(!!query)
  const matches = pieces
    .map((piece, id) => ({ ...piece, id }))
    .filter(
      (p) =>
        (!saved || likes.includes(p.id)) &&
        (!budget || p.price < 250) &&
        (kind === "All" || kind === p.kind) &&
        [p.name, p.kind, ...finishes(p.id)]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
  if (sort === sorting[1]) matches.sort((a, b) => a.price - b.price)
  if (sort === sorting[2]) matches.sort((a, b) => b.price - a.price)
  if (sort === sorting[3]) matches.sort((a, b) => a.name.localeCompare(b.name))
  return (
    <main className="al-shop">
      <ShopHeader store={store} />
      <div className="al-heading">
        <h1>
          {saved
            ? "Saved pieces"
            : kind === "All"
              ? "Lighting"
              : kind + " lights"}
          <sup>{matches.length}</sup>
        </h1>
        <div className="al-tools">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Search lighting"
            aria-expanded={search}
            onClick={() => {
              if (search) update({ query: "" })
              show(!search)
            }}
          >
            {search ? <X /> : <Search />}
          </Button>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" size="sm" />}>
              <SlidersHorizontal data-icon="inline-start" />
              Filters
              {budget || saved
                ? " (" + (Number(budget) + Number(saved)) + ")"
                : ""}
            </PopoverTrigger>
            <PopoverContent align="end">
              <PopoverTitle>Filter lighting</PopoverTitle>
              <Label>
                <Checkbox
                  checked={budget}
                  onCheckedChange={(v) => update({ budget: v })}
                />
                Under $250
              </Label>
              <Label>
                <Checkbox
                  checked={saved}
                  onCheckedChange={(v) => update({ saved: v })}
                />
                Saved only
              </Label>
            </PopoverContent>
          </Popover>
          <Picker
            value={sort}
            label="Sort lighting"
            onChange={(v) => update({ sort: v })}
            items={choices(sorting)}
          >
            <ArrowUpDown />
          </Picker>
        </div>
      </div>
      {search && (
        <Input
          placeholder="Search pieces, categories and finishes"
          aria-label="Search pieces"
          value={query}
          onChange={(event) => update({ query: event.target.value })}
        />
      )}
      {budget && (
        <Button
          variant="secondary"
          size="xs"
          onClick={() => update({ budget: false })}
        >
          Under $250 <X data-icon="inline-end" />
        </Button>
      )}
      {matches.length ? (
        <div className="al-grid">
          {matches.map(({ id }) => (
            <Tile key={id} id={id} store={store} />
          ))}
        </div>
      ) : (
        <Empty>
          <EmptyTitle>No pieces found</EmptyTitle>
          <Button
            variant="outline"
            onClick={() =>
              update({ query: "", kind: "All", budget: false, saved: false })
            }
          >
            View all lighting
          </Button>
        </Empty>
      )}
    </main>
  )
}

export function Product({ onNavigate }: Page) {
  const store = useStore(onNavigate)
  const { id, finish } = store.state
  const lamp = pieces[id]
  const [qty, set] = useState(1)
  const [view, change] = useState(0)
  const views = ["Studio", "Detail", "At dusk"]
  return (
    <main className="al-shop">
      <ShopHeader product store={store} />
      <div className="al-back">
        <Button size="sm" variant="ghost" onClick={() => onNavigate("Catalog")}>
          <ArrowLeft data-icon="inline-start" />
          Lighting
        </Button>
        <span>/</span>
        <span>{lamp.name}</span>
      </div>
      <article className="al-product">
        <div className="al-gallery">
          <div className="al-shot">
            <img
              width="760"
              height="832"
              src={photo(id, finish, view)}
              alt={lamp.name + " · " + views[view]}
            />
            <div className="al-arrows">
              <Button
                size="icon"
                variant="secondary"
                aria-label="Previous image"
                onClick={() => change((view + views.length - 1) % views.length)}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="icon"
                variant="secondary"
                aria-label="Next image"
                onClick={() => change((view + 1) % views.length)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
          <ToggleGroup
            aria-label="Product images"
            value={[String(view)]}
            onValueChange={([v]) => {
              if (v) change(Number(v))
            }}
          >
            {views.map((name, i) => (
              <ToggleGroupItem
                key={name}
                value={String(i)}
                aria-label={name}
                title={name}
              >
                <img src={photo(id, finish, i)} alt="" />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="al-description">
          <Badge variant="secondary">{lamp.kind} light</Badge>
          <div className="al-between">
            <h1>{lamp.name}</h1>
            <Favorite store={store} id={id} />
          </div>
          <strong className="al-price">${lamp.price}</strong>
          <p>{lamp.copy}</p>
          <div className="al-options">
            <strong>Finish</strong>
            <ToggleGroup
              aria-label="Choose finish"
              value={[String(finish)]}
              onValueChange={([v]) => {
                if (v) store.update({ finish: Number(v) })
              }}
            >
              {finishes(id).map((name, i) => (
                <ToggleGroupItem key={name} value={String(i)}>
                  <span
                    className="al-dot"
                    style={{ backgroundColor: colors[name] }}
                  />
                  {name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="al-buy">
            <Count value={qty} onChange={set} />
            <Button size="lg" onClick={() => store.add({ id, finish, qty })}>
              Add to bag · ${qty * lamp.price}
            </Button>
          </div>
          <small>
            <Truck /> Ships in 2–4 business days
          </small>
          <Accordion>
            <AccordionItem value="specs">
              <AccordionTrigger>Dimensions & details</AccordionTrigger>
              <AccordionContent>
                <div className="al-specs">
                  <Lightbulb />
                  {lamp.height} cm tall · Dimmable LED · 2700 K ·{" "}
                  {lamp.kind === "Portable"
                    ? "USB-C rechargeable"
                    : "Plug-in power"}
                </div>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="returns">
              <AccordionTrigger>Delivery & returns</AccordionTrigger>
              <AccordionContent>
                Standard shipping is included. Return unused pieces in their
                original packaging within 30 days.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </article>
    </main>
  )
}
