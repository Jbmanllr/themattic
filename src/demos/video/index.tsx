import { Alert, AlertDescription } from "@/components/ui/alert"
import { Toggle } from "@/components/ui/toggle"
import { useState, useRef } from "react"
import {
  Bookmark,
  Check,
  ChevronDown,
  Clapperboard,
  Maximize2,
  Minimize2,
  Search,
  Send,
  ThumbsUp,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Item } from "@/components/ui/item"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"
import { mediaUrl } from "@/lib/media"
import { INTERACTIVE_ITEM_HOVER } from "../interactiveItem"
import "./video.css"
const films = [
  [
    "Beyond the last light",
    "Mira Ito",
    "482K",
    "2 days ago",
    "A slow flight over the last ridge at sunset. Each mountain moves at its own speed, against the pulse of a low analog synthesizer.",
  ],
  [
    "A sea of blue",
    "Nico Wilder",
    "98K",
    "6 days ago",
    "A turquoise moon hangs over distant peaks. Listen for the bell tones in the second half.",
  ],
  [
    "In the orbit of Venus",
    "Mira Ito",
    "128K",
    "1 week ago",
    "A rose-colored planet rises above the clouds. A study in scale, depth and the changing quality of light.",
  ],
  [
    "Midnight transmissions",
    "Atlas & Ivy",
    "85K",
    "3 weeks ago",
    "Violet hills after midnight, made for a quiet room and a good pair of headphones.",
  ],
  [
    "Daybreak in the high desert",
    "Lou Nima",
    "106K",
    "1 month ago",
    "A bright morning among the dunes. Warmer colors meet a slow, repeating phrase.",
  ],
  [
    "The copper moon",
    "Kori Lee",
    "251K",
    "2 months ago",
    "A lone red sun in monochrome. Six layers of haze give way to a dark horizon.",
  ],
].map(([title, author, views, ago, caption], id) => ({
  title,
  author,
  views,
  ago,
  caption,
  id,
  poster: mediaUrl(`/screens/video/${id}.jpg`),
}))
type Film = (typeof films)[number]
function Channel({ film }: { film: Film }) {
  return (
    <img
      alt=""
      className="sc-avatar"
      src={mediaUrl(`/screens/music/${film.id + 5}.jpg`)}
    />
  )
}
export default function Video() {
  const [film, watch] = useState(films[0])
  const [wide, expand] = useState(false)
  const [query, search] = useState("")
  const [bookmarks, save] = useState([1, 4])
  const [liked, like] = useState<number[]>([])
  const [channels, follow] = useState<string[]>([])
  const [saved, filter] = useState(false)
  const [comments, reply] = useState<Record<number, string[]>>({})
  const [message, type] = useState("")
  const [description, more] = useState(false)
  const [failed, fail] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const player = useRef<HTMLVideoElement>(null)
  const likedNow = liked.includes(film.id),
    following = channels.includes(film.author),
    savedNow = bookmarks.includes(film.id)
  const matches = films.filter(
    (f) =>
      (saved ? bookmarks.includes(f.id) : query || f.id !== film.id) &&
      [f.title, f.author].join(" ").toLowerCase().includes(query.toLowerCase())
  )
  function choose(f: Film) {
    if (film.id === f.id)
      player.current?.play().catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) fail(true)
      })
    watch(f)
    fail(false)
    more(false)
    type("")
    search("")
    filter(false)
    root.current?.scrollTo(0, 0)
  }
  const messages = comments[film.id] ?? []
  const row = (
    <aside className="sc-related">
      <h2>{query ? "Search results" : saved ? "Saved videos" : "Up next"}</h2>
      {matches.map((f) => (
        <Item
          key={f.id}
          render={<button type="button" />}
          onClick={() => choose(f)}
          className={`text-left ${INTERACTIVE_ITEM_HOVER}`}
        >
          <span className="sc-thumb">
            <img alt="" src={f.poster} />
            <small>0:12</small>
          </span>
          <span>
            <b>{f.title}</b>
            <small>{f.author}</small>
            <small>
              {f.views} views · {f.ago}
            </small>
          </span>
        </Item>
      ))}
      {!matches.length && (
        <p>
          {query ? "No matching videos." : "Use Save to keep a video here."}
        </p>
      )}
    </aside>
  )
  return (
    <div className="screening" ref={root}>
      <header>
        <Button
          variant="ghost"
          aria-label="Screening home"
          onClick={() => choose(films[0])}
        >
          <Clapperboard />
          <b>Screening</b>
        </Button>
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            aria-label="Search videos"
            placeholder="Search videos or creators"
            onChange={(e) => {
              search(e.target.value)
              filter(false)
              root.current?.scrollTo(0, 0)
            }}
          />
        </InputGroup>
        <Toggle
          aria-label="Saved videos"
          pressed={saved}
          onPressedChange={() => {
            search("")
            filter(!saved)
            root.current?.scrollTo(0, 0)
          }}
        >
          <Bookmark />
          <span>Saved</span>
        </Toggle>
      </header>
      <div className="sc-grid" data-wide={wide} data-filter={!!query || saved}>
        <div className="sc-stage">
          <video
            ref={player}
            controls
            playsInline
            preload="metadata"
            src={mediaUrl(`/screens/video/${film.id}.mp4`)}
            poster={film.poster}
            aria-label={film.title}
            onError={() => fail(true)}
          />
          {failed && (
            <Alert>
              <AlertDescription>
                Video unavailable in this browser.
              </AlertDescription>
            </Alert>
          )}
        </div>
        <main>
          <h1>{film.title} · A motion study</h1>
          <div className="sc-bar">
            <Channel film={film} />
            <div>
              <b>{film.author}</b>
              <small>42.6K subscribers</small>
            </div>
            <Button
              variant={following ? "secondary" : "default"}
              onClick={() =>
                follow(
                  following
                    ? channels.filter((x) => x !== film.author)
                    : [...channels, film.author]
                )
              }
            >
              {following && <Check />}
              {following ? "Subscribed" : "Subscribe"}
            </Button>
            <div className="sc-actions">
              <Toggle
                aria-label="Like video"
                pressed={likedNow}
                onPressedChange={() =>
                  like(
                    likedNow
                      ? liked.filter((id) => id !== film.id)
                      : [...liked, film.id]
                  )
                }
              >
                <ThumbsUp fill={likedNow ? "currentColor" : "none"} />
                {(3124 + film.id * 218 + Number(likedNow)).toLocaleString(
                  "en-US"
                )}
              </Toggle>
              <Toggle
                pressed={savedNow}
                onPressedChange={() =>
                  save(
                    savedNow
                      ? bookmarks.filter((id) => id !== film.id)
                      : [...bookmarks, film.id]
                  )
                }
              >
                <Bookmark fill={savedNow ? "currentColor" : "none"} />
                {savedNow ? "Saved" : "Save"}
              </Toggle>
              <Toggle
                aria-label="Theater mode"
                pressed={wide}
                onPressedChange={() => expand(!wide)}
              >
                {wide ? <Minimize2 /> : <Maximize2 />}
              </Toggle>
            </div>
          </div>
          <div className="sc-description">
            <b>
              {film.views} views · {film.ago}
            </b>
            <p>{film.caption}</p>
            {description && (
              <p>
                Motion studies · Film {film.id + 1} of 6. Original instrumental
                score from Drift Records. No dialogue.
              </p>
            )}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => more(!description)}
              aria-expanded={description}
            >
              {description ? "Show less" : "Show more"}
              <ChevronDown />
            </Button>
          </div>
          <h2>{messages.length + 2} comments</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!message.trim()) return
              reply({ ...comments, [film.id]: [message.trim(), ...messages] })
              type("")
            }}
          >
            <Input
              value={message}
              onChange={(e) => type(e.target.value)}
              aria-label="New comment"
              placeholder="Add a comment…"
            />
            <Button
              aria-label="Post comment"
              size="icon"
              type="submit"
              disabled={!message.trim()}
            >
              <Send />
            </Button>
          </form>
          {[
            ...messages,
            "I could watch that horizon drift forever.",
            "The sound and colors fit together beautifully.",
          ].map((c, i) => (
            <div className="sc-comment" key={i}>
              <Channel
                film={films[i < messages.length ? 5 : i - messages.length + 1]}
              />
              <div>
                <b>
                  {i < messages.length
                    ? "You"
                    : i === messages.length
                      ? "Alice Park"
                      : "Nate Cole"}
                </b>
                <p>{c}</p>
              </div>
            </div>
          ))}
        </main>
        {row}
      </div>
    </div>
  )
}
