import { useState } from "react"
import { z } from "zod"
import {
  addDays,
  formatISO,
  parseISO,
  differenceInCalendarDays,
  format,
} from "date-fns"
import type { RovePage } from "../../demoRoutes"
import { formatPreviewUrl, formatStudioUrl } from "../../routeCodec"
import { mediaUrl } from "@/lib/media"
import p1 from "../assets/avatars/person-1.webp"
import p2 from "../assets/avatars/person-2.webp"
import p3 from "../assets/avatars/person-3.webp"
import p4 from "../assets/avatars/person-4.webp"
import p5 from "../assets/avatars/person-5.webp"
import p6 from "../assets/avatars/person-6.webp"

export const portraits = [p1, p2, p3, p4, p5, p6]
export function photo(n: number) {
  return mediaUrl(`/screens/rove/${n}.webp`)
}
function parentSearch(): string {
  try {
    return window.parent.location.search
  } catch {
    return ""
  }
}

export function roveRoute(page: RovePage, slug?: string) {
  return slug ? `${page}/${slug}` : page
}

export function href(page: RovePage, slug?: string) {
  const route = roveRoute(page, slug)
  return window.parent === window
    ? formatPreviewUrl(route)
    : formatStudioUrl(route, parentSearch())
}

export function navigateRove(page: RovePage, slug?: string) {
  const route = roveRoute(page, slug)
  if (window.parent === window) {
    location.assign(formatPreviewUrl(route))
    return
  }
  window.parent.postMessage({ studioRoute: route }, location.origin)
}

export const homes = [
  {
    id: "maris",
    name: "Villa Maris",
    area: "West Bay",
    x: 27,
    y: 33,
    rate: 284,
    score: "4.98",
    beds: 3,
    pool: true,
    photos: [1, 3, 15, 4, 36],
    host: "Elena",
    intro:
      "A private courtyard opens straight onto the pool. Pick lemons for breakfast, then take the short path through the dunes to the west beach.",
  },
  {
    id: "fig",
    name: "The Fig House",
    area: "Old Town",
    x: 47,
    y: 15,
    rate: 138,
    score: "4.92",
    beds: 1,
    pool: false,
    photos: [14, 16, 13, 15, 22],
    host: "Jules",
    intro:
      "A sunny apartment above the old flower market. Listen for the morning bell, or read beside the tall windows after the square settles down.",
  },
  {
    id: "porto",
    name: "Porto Azul",
    area: "East Point",
    x: 78,
    y: 49,
    rate: 212,
    score: "4.96",
    beds: 2,
    pool: true,
    photos: [8, 2, 4, 15, 37],
    host: "Noa",
    intro:
      "A quiet retreat on the eastern headland with long views over the water. Start the day with a swim before the fishing boats come in.",
  },
  {
    id: "pine",
    name: "Stone & Pine",
    area: "North Hills",
    x: 21,
    y: 15,
    rate: 174,
    score: "4.89",
    beds: 2,
    pool: false,
    photos: [6, 5, 12, 4, 24],
    host: "Sam",
    intro:
      "An airy house tucked into a stand of pines, with a shaded porch, a generous kitchen and a walking trail that begins at the gate.",
  },
  {
    id: "luz",
    name: "Casa Luz",
    area: "Old Town",
    x: 39,
    y: 50,
    rate: 119,
    score: "4.95",
    beds: 1,
    pool: false,
    photos: [13, 16, 15, 14, 23],
    host: "Pia",
    intro:
      "A restored home on a pedestrian lane, a block from the bakeries. The thick walls keep the rooms cool even on a bright afternoon.",
  },
  {
    id: "jetty",
    name: "The Jetty Suite",
    area: "South Pier",
    x: 65,
    y: 67,
    rate: 195,
    score: "4.91",
    beds: 1,
    pool: false,
    photos: [32, 12, 4, 36, 37],
    host: "Alex",
    intro:
      "Step out onto a deck facing the water. The pier is close enough for a morning coffee run and far enough for an uninterrupted night.",
  },
  {
    id: "alto",
    name: "Alto Retreat",
    area: "North Hills",
    x: 72,
    y: 12,
    rate: 265,
    score: "4.99",
    beds: 3,
    pool: true,
    photos: [18, 5, 15, 16, 24],
    host: "Leo",
    intro:
      "Sunset falls across a private terrace framed by palms. A long table and a sheltered garden make this an easy place to gather.",
  },
  {
    id: "lime",
    name: "Lime Tree Loft",
    area: "South Pier",
    x: 37,
    y: 68,
    rate: 154,
    score: "4.93",
    beds: 2,
    pool: false,
    photos: [2, 4, 15, 16, 22],
    host: "Inez",
    intro:
      "A light-filled loft just up the steps from the marina. A reading nook and a well-stocked kitchen make staying in as appealing as going out.",
  },
  {
    id: "dune",
    name: "Dune House",
    area: "West Bay",
    x: 13,
    y: 56,
    rate: 325,
    score: "4.97",
    beds: 4,
    pool: true,
    photos: [17, 3, 15, 5, 36],
    host: "Mira",
    intro:
      "Bring the whole family to a spacious home with a private pool. The sheltered swimming cove is a five-minute stroll down a sandy lane.",
  },
  {
    id: "palm",
    name: "Palm Court",
    area: "East Point",
    x: 62,
    y: 36,
    rate: 229,
    score: "4.94",
    beds: 2,
    pool: true,
    photos: [31, 12, 3, 4, 23],
    host: "Theo",
    intro:
      "Watch the sky turn pink from a palm-lined courtyard. Two bedrooms sit on opposite sides of the house, each with a small terrace.",
  },
]
export type Home = (typeof homes)[number]
export const homeById = (id: string) =>
  homes.find((h) => h.id === id) ?? homes[0]
export const iso = (offset: number) =>
  formatISO(addDays(new Date(), offset), { representation: "date" })
export const day = (date: string) => format(parseISO(date), "MMM d")
export const money = (n: number) => "$" + n.toLocaleString("en-US")
const dates = z.object({ start: z.iso.date(), end: z.iso.date() })
export type Dates = z.infer<typeof dates>
export const nights = (d: Dates) =>
  differenceInCalendarDays(parseISO(d.end), parseISO(d.start))
export function price(h: Home, d: Dates) {
  const stay = nights(d) * h.rate,
    clean = 30 + h.beds * 10,
    fee = Math.round(stay * 0.08)
  return { stay, clean, fee, total: stay + clean + fee }
}
const trip = dates.extend({
  id: z.string(),
  home: z.string(),
  guests: z.number().int().positive(),
  cancelled: z.boolean(),
  details: z
    .object({
      name: z.string(),
      message: z.string(),
      arrival: z.string(),
      children: z.number(),
      split: z.boolean(),
    })
    .optional(),
})
export type Trip = z.infer<typeof trip>
export function available(h: Home, d: Dates, trips: Trip[]) {
  return (
    d.start >= iso(0) &&
    nights(d) >= 1 &&
    nights(d) <= 28 &&
    !trips.some(
      (t) =>
        t.home === h.id && !t.cancelled && d.start < t.end && d.end > t.start
    )
  )
}
const reply = z.object({
  mine: z.boolean().optional(),
  author: z.string(),
  portrait: z.number(),
  text: z.string(),
  time: z.string(),
})
const thread = reply.extend({
  id: z.string(),
  title: z.string(),
  topic: z.string(),
  votes: z.number(),
  replies: z.array(reply),
})
export type Thread = z.infer<typeof thread>
const member = z.object({
  name: z.string(),
  city: z.string(),
  about: z.string(),
  portrait: z.number(),

  visible: z.boolean(),
  booking: z.boolean(),
  digest: z.boolean(),
  community: z.boolean(),
})

const notice = z.object({
  id: z.string(),
  group: z.enum(["Trips", "Community", "Journal"]),
  title: z.string(),
  body: z.string(),
  read: z.boolean(),
  archived: z.boolean(),
  time: z.string(),
  target: z.enum(["Trips", "Thread", "Post"]),
  slug: z.string(),
})
export type Notice = z.infer<typeof notice>
const store = z.object({
  user: member,
  trips: z.array(trip),
  notes: z.array(notice),
  threads: z.array(thread),
  dates,
  adults: z.number().int().min(1).max(8),
  children: z.number().int().min(0).max(7),
  likes: z.array(z.string()),
  saved: z.array(z.string()),
  votes: z.array(z.string()),
  following: z.array(z.string()),
  filters: z.object({
    query: z.string(),
    pool: z.boolean(),
    favorites: z.boolean(),
    max: z.number(),
    sort: z.string(),
  }),
})
type Data = z.infer<typeof store>
export const filters = {
  query: "",
  pool: false,
  favorites: false,
  max: 350,
  sort: "Recommended",
}
export const toggle = (values: string[], id: string) =>
  values.includes(id) ? values.filter((v) => v !== id) : [...values, id]
const topics = [
  [
    "swim",
    "Where do you swim before breakfast?",
    "Local tips",
    "Nina Park",
    "I’m staying in Old Town with an early riser. Is there a quiet spot we can reach on foot before the cafés open?",
    "Take the steps below the west market. The little cove there stays in the shade until nine.",
    "We went twice last week. The walk back along the pier is lovely, too.",
  ],
  [
    "walk",
    "A long weekend here without a car",
    "Itineraries",
    "Hugo Silva",
    "We spent three days walking between the harbor, the market and North Hills. The best part was leaving a whole afternoon free.",
    "Did you start the hill walk from Old Town?",
    "Yes, just behind the fountain. The steps are easier in the morning.",
  ],
  [
    "bakery",
    "The bakery beside the fig trees is back",
    "Food",
    "Kai Lee",
    "The shutters are open again on Market Lane. The olive bread comes out around eight and sells out early.",
    "Can confirm the lemon tart is worth a detour.",
  ],
  [
    "work",
    "Somewhere quiet for a video call?",
    "Questions",
    "Alice May",
    "I need an hour of quiet and a decent connection near East Point. Has anyone tried the library?",
    "The upstairs reading room has two booths. Ask at the desk.",
  ],
  [
    "picnic",
    "What would you pack for a picnic at South Pier?",
    "Food",
    "Rui Alves",
    "Planning an evening by the water. Would love to hear your favorite things to pick up at the stalls.",
    "The smoked almonds from the blue cart and a bag of peaches.",
  ],
  [
    "art",
    "A tiny print studio on the way to the bay",
    "Local tips",
    "Noor Ali",
    "Look for the painted blue door next to the stone arch. The owner was pulling a series of fishing boat prints when we visited.",
  ],
  [
    "kids",
    "Easy walks with a stroller",
    "Questions",
    "Lena Li",
    "Any suggestions for paths without steps? We have a morning free before heading home.",
    "The promenade along West Bay is flat all the way to the market.",
  ],
  [
    "train",
    "Two slow days around the port",
    "Itineraries",
    "Jude King",
    "I wrote down our favorite route through the harbor. Start by the boats, turn inland at the clock tower and stop for lunch in the square.",
  ],
]
function initial(): Data {
  return {
    user: {
      name: "Ada Ellis",
      city: "London",
      portrait: 1,
      about: "I travel for long swims, small museums and a good bakery.",

      visible: true,
      booking: true,
      digest: true,
      community: true,
    },
    filters,
    dates: { start: iso(7), end: iso(10) },
    adults: 2,
    children: 0,
    likes: [],
    saved: [],
    votes: [],
    following: ["swim"],
    trips: [
      {
        home: "fig",
        id: "RV-3241",
        start: iso(21),
        end: iso(25),
        guests: 2,
        cancelled: false,
      },
      {
        home: "pine",
        id: "RV-3078",
        start: iso(-40),
        end: iso(-35),
        guests: 3,
        cancelled: false,
      },
    ],
    notes: [
      {
        id: "a",
        title: "Nina replied to a discussion",
        body: "Where do you swim before breakfast?",
        group: "Community",
        target: "Thread",
        slug: "swim",
        time: "12 min ago",
        read: false,
        archived: false,
      },
      {
        id: "b",
        title: "Your stay is confirmed",
        body: "The Fig House · " + day(iso(21)) + " – " + day(iso(25)),
        group: "Trips",
        target: "Trips",
        slug: "",
        time: "2 hours ago",
        read: false,
        archived: false,
      },
      {
        id: "c",
        title: "New in the journal",
        body: "The hour before the boats come in",
        group: "Journal",
        target: "Post",
        slug: "harbor",
        time: "Yesterday",
        read: false,
        archived: false,
      },
      {
        id: "d",
        title: "Hugo shared an itinerary",
        body: "A long weekend here without a car",
        group: "Community",
        target: "Thread",
        slug: "walk",
        time: "Yesterday",
        read: true,
        archived: false,
      },
      {
        id: "e",
        title: "A note from the editors",
        body: "A house built around a tree",
        group: "Journal",
        target: "Post",
        slug: "courtyard",
        time: "Monday",
        read: true,
        archived: false,
      },
      {
        id: "f",
        title: "Your trip has ended",
        body: "Stone & Pine · We hope you enjoyed the hills.",
        group: "Trips",
        target: "Trips",
        slug: "",
        time: "Last month",
        read: true,
        archived: false,
      },
    ],
    threads: topics.map(
      ([id, title, topic, author, text, ...responses], i) => ({
        id,
        title,
        topic,
        author,
        text,
        portrait: (i + 2) % 6,
        votes: [38, 29, 25, 17, 13, 9, 7, 3][i],
        time: [
          "12 min ago",
          "1 hour ago",
          "3 hours ago",
          "6 hours ago",
          "Yesterday",
          "Monday",
          "Last week",
          "Last month",
        ][i],
        replies: responses.map((text, j) => ({
          text,
          author: j ? author : "Max Hart",
          portrait: j ? (i + 2) % 6 : 0,
          time: "Recently",
        })),
      })
    ),
  }
}
const key = "rove.preview.1"
function load() {
  try {
    const raw = sessionStorage.getItem(key)
    const data = raw ? store.parse(JSON.parse(raw)) : initial()
    if (data.dates.start < iso(0)) data.dates = initial().dates
    return { data, warning: "" }
  } catch {
    return {
      data: initial(),
      warning: "Could not restore this preview session.",
    }
  }
}
export function useRove() {
  const [{ data, warning }, set] = useState(load)
  function update(patch: Partial<Data>) {
    const next = { ...data, ...patch }
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
      set({ data: next, warning: "" })
      return true
    } catch {
      set({
        data: next,
        warning: "Storage unavailable. Changes last on this screen only.",
      })
      return false
    }
  }
  function changeTrip(t: Trip) {
    const home = homeById(t.home)
    const event: Notice = {
      id: crypto.randomUUID(),
      title: t.cancelled ? "Reservation cancelled" : "Your stay is confirmed",
      body: home.name + " · " + day(t.start) + " – " + day(t.end),
      group: "Trips",
      time: "Just now",
      read: false,
      archived: false,
      target: "Trips",
      slug: "",
    }
    return update({
      trips: [t, ...data.trips.filter((x) => x.id !== t.id)],
      notes: data.user.booking ? [event, ...data.notes] : data.notes,
    })
  }
  const inbox = data.notes.filter((n) =>
    n.group === "Trips"
      ? data.user.booking
      : n.group === "Community"
        ? data.user.community
        : data.user.digest
  )
  return {
    ...data,
    guests: data.adults + data.children,
    inbox,
    warning,
    update,
    changeTrip,
  }
}
export type Rove = ReturnType<typeof useRove>
