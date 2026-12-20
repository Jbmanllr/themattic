import { Toggle } from "@/components/ui/toggle"
import { useRef, useState, useEffect } from "react"
import {
  AudioLines,
  Heart,
  House,
  Library,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Item } from "@/components/ui/item"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Slider } from "@/components/ui/slider"
import { mediaUrl } from "@/lib/media"
import { INTERACTIVE_ITEM_HOVER } from "../interactiveItem"
import "./music.css"

const MOBILE_QUEUE_BREAKPOINT = 1070
const tracks = [
  ["On Repeat", "Mischa Day", "Electronic"],
  ["Still Water", "Yuki Shima", "Ambient"],
  ["Lateral", "Studio 22", "Electronic"],
  ["Static", "Oscar Wells", "Electronic"],
  ["Downstream", "Atlas & Ivy", "Ambient"],
  ["Air Time", "Kori Lee", "Electronic"],
  ["Flora", "Lou Nima", "Ambient"],
  ["Coast", "Pale June", "Electronic"],
  ["Glass Planet", "Sona Rae", "Ambient"],
  ["Push", "Kinetic Club", "Electronic"],
  ["Blue Hour", "Nico Wilder", "Ambient"],
  ["Echo", "Leo Aden", "Electronic"],
].map(([title, artist, genre], id) => ({ title, artist, genre, id }))
const art = (id: number) => (
  <img alt="" src={mediaUrl(`/screens/music/${id}.jpg`)} />
)
const time = (s: number) => "0:" + String(Math.floor(s)).padStart(2, "0")
function nextTrackIndex(
  current: number,
  count: number,
  step: number,
  shuffle: boolean
) {
  const delta =
    shuffle && step > 0 ? 1 + Math.floor(Math.random() * (count - 1)) : step
  return (current + delta + count) % count
}
export default function Music() {
  const [current, select] = useState(4)
  const [playing, setPlaying] = useState(false)
  const [shuffle, mix] = useState(false)
  const [repeat, loop] = useState(false)
  const [elapsed, seek] = useState(0)
  const [volume, adjust] = useState(0.7)
  const [muted, mute] = useState(false)
  const [liked, save] = useState([1, 4, 9])
  const [queue, setQueue] = useState(
    () => window.innerWidth > MOBILE_QUEUE_BREAKPOINT
  )
  useEffect(() => {
    const desktop = window.matchMedia(
      `(min-width: ${MOBILE_QUEUE_BREAKPOINT + 1}px)`
    )
    const update = () => setQueue(desktop.matches)
    desktop.addEventListener("change", update)
    return () => desktop.removeEventListener("change", update)
  }, [])
  const [query, search] = useState("")
  const [filter, pick] = useState("For you")
  const [issue, fail] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  const now = tracks[current]
  const toggle = () =>
    save(
      liked.includes(current)
        ? liked.filter((n) => n !== current)
        : [current, ...liked]
    )
  function play(id: number) {
    const a = audio.current
    if (!a) return
    if (id === current && !a.paused) {
      a.pause()
      return
    }
    if (id !== current) {
      select(id)
      seek(0)
      a.src = mediaUrl(`/screens/music/${id}.mp3`)
    }
    fail(false)
    a.volume = volume
    a.play().catch((e) => {
      if (!(e instanceof DOMException && e.name === "AbortError")) fail(true)
    })
  }
  function skip(step: number) {
    play(nextTrackIndex(current, tracks.length, step, shuffle))
  }
  const all = filter === "For you" && !query
  const results = tracks.filter(
    (t) =>
      (filter === "For you" ||
        (filter === "Liked" ? liked.includes(t.id) : filter === t.genre)) &&
      [t.title, t.artist, t.genre]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase())
  )
  const home = () => {
    pick("For you")
    search("")
    if (window.innerWidth <= MOBILE_QUEUE_BREAKPOINT) setQueue(false)
  }
  const icon = (id: number, className?: string) =>
    current === id && playing ? (
      <Pause className={className} />
    ) : (
      <Play className={className} />
    )
  const upcoming = tracks.slice(current + 1).concat(tracks.slice(0, current))
  const library = (
    <div className="dr-list">
      {upcoming.map((t) => (
        <Item
          key={t.id}
          render={<button type="button" />}
          onClick={() => play(t.id)}
          className={`flex-nowrap text-left ${INTERACTIVE_ITEM_HOVER}`}
        >
          {art(t.id)}
          <span>
            <b>{t.title}</b>
            <small>{t.artist}</small>
          </span>
          {icon(t.id, "size-4 shrink-0")}
        </Item>
      ))}
    </div>
  )
  return (
    <div className="drift">
      <audio
        ref={audio}
        src={mediaUrl("/screens/music/4.mp3")}
        loop={repeat}
        muted={muted}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => skip(1)}
      />
      <header>
        <Button variant="ghost" onClick={home} aria-label="Drift home">
          <AudioLines />
          <strong>Drift</strong>
        </Button>
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search tracks"
            placeholder="What do you want to play?"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              pick("For you")
              if (window.innerWidth <= MOBILE_QUEUE_BREAKPOINT) setQueue(false)
            }}
          />
        </InputGroup>
        <Toggle
          aria-label="Play queue"
          pressed={queue}
          onPressedChange={() => setQueue(!queue)}
        >
          <ListMusic />
        </Toggle>
      </header>
      <div className="dr-body">
        <div className="dr-rail">
          <Button
            aria-label="Discover"
            variant="ghost"
            size="icon"
            onClick={home}
          >
            <House />
          </Button>
          <Button
            aria-label="Library"
            variant="ghost"
            size="icon"
            onClick={() => {
              if (window.innerWidth <= MOBILE_QUEUE_BREAKPOINT) setQueue(false)
              pick("Liked")
              search("")
            }}
          >
            <Library />
          </Button>
          {tracks.slice(0, 8).map((t) => (
            <Item
              key={t.id}
              render={<button type="button" />}
              aria-label={"Play " + t.title}
              onClick={() => play(t.id)}
              className="flex-nowrap overflow-hidden rounded-md border-0"
            >
              {art(t.id)}
            </Item>
          ))}
        </div>
        <main className="dr-discover" data-queue={queue}>
          <div className="dr-tabs">
            {["For you", "Electronic", "Ambient", "Liked"].map((x) => (
              <Button
                key={x}
                size="sm"
                variant={filter === x ? "default" : "secondary"}
                onClick={() => {
                  pick(x)
                  search("")
                }}
              >
                {x}
              </Button>
            ))}
          </div>
          {all && (
            <div className="dr-shortcuts">
              {tracks.slice(0, 6).map((t) => (
                <Item
                  key={t.id}
                  render={<button type="button" />}
                  variant="muted"
                  onClick={() => play(t.id)}
                  className="flex-nowrap text-left font-medium"
                >
                  {art(t.id)}
                  <span>{t.title}</span>
                  {current === t.id && playing && (
                    <AudioLines className="size-4 shrink-0" />
                  )}
                </Item>
              ))}
            </div>
          )}
          <h2>
            {query
              ? "Search results"
              : all
                ? "Made for you"
                : filter === "Liked"
                  ? "Liked songs"
                  : filter}
          </h2>
          {!results.length && (
            <p>
              {query
                ? "No tracks match your search."
                : "Use the heart in the player to save a track."}
            </p>
          )}
          <div className="dr-covers">
            {(all ? tracks.slice(6) : results).map((t) => (
              <Item
                key={t.id}
                render={<button type="button" />}
                onClick={() => play(t.id)}
                className="border-0 text-left"
              >
                {art(t.id)}
                <b>{t.title}</b>
                <small>{t.artist}</small>
              </Item>
            ))}
          </div>
          {all && (
            <>
              <h2>Rediscover</h2>
              <div className="dr-covers">
                {tracks
                  .slice(0, 6)
                  .reverse()
                  .map((t) => (
                    <Item
                      key={t.id}
                      render={<button type="button" />}
                      onClick={() => play(t.id)}
                      className="border-0 text-left"
                    >
                      {art(t.id)}
                      <b>{t.title}</b>
                      <small>{t.artist}</small>
                    </Item>
                  ))}
              </div>
            </>
          )}
        </main>
        {queue && (
          <aside className="dr-next">
            <div>
              <h3>Up next</h3>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Close play queue"
                onClick={() => setQueue(false)}
              >
                <X />
              </Button>
            </div>
            {library}
          </aside>
        )}
      </div>
      <footer>
        <div className="dr-now">
          {art(current)}
          <span>
            <b>{now.title}</b>
            <small>{issue ? "Audio unavailable" : now.artist}</small>
          </span>
          <Toggle
            size="sm"
            aria-label="Like track"
            pressed={liked.includes(current)}
            onPressedChange={toggle}
          >
            <Heart fill={liked.includes(current) ? "currentColor" : "none"} />
          </Toggle>
        </div>
        <div className="dr-transport">
          <div>
            <Toggle
              size="sm"
              aria-label="Shuffle"
              pressed={shuffle}
              onPressedChange={() => mix(!shuffle)}
            >
              <Shuffle />
            </Toggle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous track"
              onClick={() => skip(-1)}
            >
              <SkipBack />
            </Button>
            <Button
              size="icon-lg"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => play(current)}
            >
              {icon(current)}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next track"
              onClick={() => skip(1)}
            >
              <SkipForward />
            </Button>
            <Toggle
              size="sm"
              aria-label="Repeat track"
              pressed={repeat}
              onPressedChange={() => loop(!repeat)}
            >
              <Repeat />
            </Toggle>
          </div>
          <div className="dr-time">
            {time(elapsed)}
            <Slider
              aria-label="Playback position"
              value={[elapsed]}
              max={24}
              step={0.1}
              onValueChange={(v) => {
                if (audio.current)
                  audio.current.currentTime = typeof v === "number" ? v : v[0]
              }}
            />
            0:24
          </div>
        </div>
        <div className="dr-volume">
          <Button
            variant="ghost"
            size="icon"
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => mute(!muted)}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
          <Slider
            aria-label="Volume"
            value={[muted ? 0 : volume]}
            step={0.01}
            max={1}
            onValueChange={(v) => {
              mute(false)
              adjust(typeof v === "number" ? v : v[0])
              if (audio.current)
                audio.current.volume = typeof v === "number" ? v : v[0]
            }}
          />
        </div>
      </footer>
    </div>
  )
}
