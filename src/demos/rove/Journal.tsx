import { useState } from "react"
import { Bookmark, Search, ArrowLeft, ArrowUpRight } from "lucide-react"
import { Toggle } from "@/components/ui/toggle"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { DemoLink } from "@/components/DemoLink"
import { photo, portraits, roveRoute, toggle, type Rove } from "./model"
import { Nothing, type ScreenProps } from "./controls"
import "./journal.css"

const stories = [
  {
    id: "harbor",
    topic: "Places",
    title: "The hour before the boats come in",
    author: "Mina Ortiz",
    image: 22,
    second: 24,
    date: "Sep 16",
    intro:
      "A walk through Porto Sol while the shutters are still closed and the harbor belongs to the people who work there.",
    parts: [
      [
        "Before the bell",
        "At a quarter past six, a man in a blue apron puts three chairs on the pavement and sits in the middle one. The café is still closed. Behind him, the coffee machine makes the sound of a bus pulling up a hill. We take the long way down to the water.",
      ],
      [
        "Follow the empty crates",
        "On the quay, yellow crates arrive in little towers. Someone has written the name of a boat across each lid. A gull balances on the lip of an ice machine. The first boat comes around the breakwater so quietly that we only notice when the gull leaves.",
      ],
      [
        "The walk back",
        "By the time we get back up the hill, all three chairs are occupied. The man in the apron finds us a fourth and brings out a warm roll, cut in half. Tomorrow, he says, the boats will be an hour later.",
      ],
    ],
  },
  {
    id: "courtyard",
    topic: "Design",
    title: "A house built around a tree",
    author: "Luis Pinto",
    image: 6,
    second: 14,
    date: "Sep 11",
    intro:
      "At Stone & Pine, the oldest resident chose where the windows went. We spent a day watching the shadows move.",
    parts: [
      [
        "A line in the plan",
        "The first drawing showed a straight wall across the middle of the plot. A visit with a tape measure put the trunk of a mature pine directly in the kitchen. The family moved the wall and opened a small courtyard in the bend.",
      ],
      [
        "A table for ten",
        "The new corner became the dining room. Two benches meet under a low window, with a square of glass at the end so you can see the bark from a child’s height. At noon the table is a patchwork of needles and sky.",
      ],
      [
        "After dark",
        "There are no spotlights under the tree. Close the kitchen door and the courtyard turns into a dark pocket between two warm rooms. For a moment the glass reflects everyone at the table, as if dinner had moved outside.",
      ],
    ],
  },
  {
    id: "market",
    topic: "Food",
    title: "Lunch from the market, in one bag",
    author: "Nina Park",
    image: 28,
    second: 16,
    date: "Sep 4",
    intro:
      "A loaf, a handful of tomatoes and a question for the person behind the counter.",
    parts: [
      [
        "Follow the queue",
        "The shortest counter has the longest line. Here, people wait for a loaf the width of a bicycle wheel, sold by the quarter. Our piece goes into the bottom of a cotton bag, wrapped in a sheet of paper that will become a tablecloth.",
      ],
      [
        "Ask what is ready",
        "The tomato seller asks when we plan to eat. In an hour, we tell her. She puts the perfect round ones back and picks out three split at the shoulders. Take these, she says. They will never make it to dinner.",
      ],
      [
        "No kitchen required",
        "We sit on a low wall and tear the loaf open. The tomato juice soaks through the crumb. A little salt, a piece of cheese and two plums finish a lunch that took the length of the market to make.",
      ],
    ],
  },
  {
    id: "west",
    topic: "Places",
    title: "A tide line to follow west",
    author: "Alma Brooks",
    image: 36,
    second: 37,
    date: "Aug 29",
    intro:
      "We let a row of tiny shells decide how far we would walk on a free afternoon in West Bay.",
    parts: [
      [
        "The last houses",
        "The promenade stops a little before the houses do. For another hundred steps there are garden gates opening straight onto sand. A painted board outside the last gate offers lemons by the bowl.",
      ],
      [
        "A second shore",
        "A few yards from the water, a narrow ribbon of shells marks the morning tide. There are fragments of blue glass and the occasional intact spiral, small enough to rest on a fingernail. We follow the line to a bend in the dunes.",
      ],
      [
        "Back by the fields",
        "The return path runs behind the beach, through a patch of wild fennel. For most of the walk home we can hear the sea without seeing it. We find the lemon bowl again, empty now, on the other side of the fence.",
      ],
    ],
  },
  {
    id: "windows",
    topic: "Design",
    title: "What a window seat can do",
    author: "Mina Ortiz",
    image: 2,
    second: 13,
    date: "Aug 23",
    intro:
      "A shallow ledge over a busy lane changes the rhythm of a week away.",
    parts: [
      [
        "An extra room",
        "A cushion, a reading light and a shelf no wider than a paperback. That was the full inventory of the smallest space in the loft. By the end of our first morning it was the place everyone wanted to sit.",
      ],
      [
        "A familiar street",
        "From here we learned the small routines of the lane. A dog stopped at the same doorstep every morning. A courier propped his bicycle against the wall to eat an apple. At four, a striped awning rolled down across the street.",
      ],
      [
        "One small change",
        "Back home, I moved a chair away from my desk and turned it to face the window. It cost nothing. The first thing I noticed was a pair of swifts nesting in the eaves across the road.",
      ],
    ],
  },
  {
    id: "coffee",
    topic: "Food",
    title: "Two coffees at the end of the pier",
    author: "Kai Lee",
    image: 27,
    second: 23,
    date: "Aug 15",
    intro:
      "The tiny kiosk that measures the seasons in cups and keeps a chair for anyone waiting on a boat.",
    parts: [
      [
        "An early start",
        "I meet Jo at the pier while she is still unfolding the metal counter of her kiosk. She plugs in a grinder and lays out a stack of saucers. The first two cups, she tells me, are always for the crew of the morning ferry.",
      ],
      [
        "A different order",
        "In summer most orders come with ice. When the light starts to change, Jo reaches for the milk jug again. By November the regulars bring their own mugs and leave them on a shelf by the till.",
      ],
      [
        "A place to wait",
        "A folding chair beside the counter has a view straight down the channel. The ferry is running late, so we sit and share a pastry. When the boat appears, Jo has already started the next two coffees.",
      ],
    ],
  },
]
type Story = (typeof stories)[number]
function Credit({ story }: { story: Story }) {
  return (
    <div className="rv-row">
      <img
        src={portraits[stories.indexOf(story) % portraits.length]}
        className="rv-face"
        alt=""
      />
      <div>
        <strong>{story.author}</strong>
        <div className="rv-muted rv-small">{story.date} · 2 min read</div>
      </div>
    </div>
  )
}
function Mark({ s, story }: { s: Rove; story: Story }) {
  const saved = s.saved.includes(story.id)
  return (
    <Toggle
      aria-label={"Bookmark " + story.title}
      pressed={saved}
      onPressedChange={() => s.update({ saved: toggle(s.saved, story.id) })}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </Toggle>
  )
}
function Topic({ story }: { story: Story }) {
  return (
    <DemoLink
      className="rv-link"
      route={roveRoute("Category", story.topic.toLowerCase())}
    >
      {story.topic}
    </DemoLink>
  )
}
function Tile({ s, story }: { s: Rove; story: Story }) {
  return (
    <article className="rv-story">
      <DemoLink route={roveRoute("Post", story.id)}>
        <img src={photo(story.image)} alt={story.title} />
      </DemoLink>
      <div className="rv-between my-2">
        <Topic story={story} />
        <Mark s={s} story={story} />
      </div>
      <h3>
        <DemoLink route={roveRoute("Post", story.id)}>{story.title}</DemoLink>
      </h3>
      <small>
        {story.author} · {story.date}
      </small>
    </article>
  )
}
function Post({ s, story }: { s: Rove; story: Story }) {
  return (
    <main className="rove-content rv-post">
      <div className="rv-between">
        <DemoLink className="rv-row" route={roveRoute("Blog")}>
          <ArrowLeft size={16} />
          The Journal
        </DemoLink>
        <Mark s={s} story={story} />
      </div>
      <header className="rv-stack">
        <Topic story={story} />
        <h1>{story.title}</h1>
        <p>{story.intro}</p>
        <Credit story={story} />
      </header>
      <img className="rv-cover" src={photo(story.image)} alt={story.title} />
      {story.parts.map(([title, text], i) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
          {i === 1 && (
            <img className="rounded-xl" src={photo(story.second)} alt="" />
          )}
        </section>
      ))}
      <h2 className="rv-divider mt-10 mb-5">Keep reading</h2>
      <div className="rv-story-grid">
        {stories
          .filter((a) => a !== story)
          .sort(
            (a, b) =>
              Number(b.topic === story.topic) - Number(a.topic === story.topic)
          )
          .slice(0, 3)
          .map((a) => (
            <Tile key={a.id} s={s} story={a} />
          ))}
      </div>
    </main>
  )
}
export default function Journal({ s, page, detail }: ScreenProps) {
  const [query, search] = useState("")
  const [saved, only] = useState(false)
  if (page === "Post")
    return (
      <Post story={stories.find((a) => a.id === detail) ?? stories[0]} s={s} />
    )
  const topic =
    page === "Blog"
      ? "All"
      : (stories.find((a) => a.topic.toLowerCase() === detail)?.topic ??
        "Places")
  const list = stories.filter(
    (a) =>
      (topic === "All" || a.topic === topic) &&
      (!saved || s.saved.includes(a.id)) &&
      [a.title, a.author, a.intro, a.topic]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim())
  )
  const hero = page === "Blog" && !query && !saved ? list[0] : undefined
  return (
    <main className="rove-content rv-journal rv-stack">
      <div className="rv-between">
        <h1>{topic === "All" ? "The Journal" : topic}</h1>
        <div className="rv-row min-w-0">
          <InputGroup>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="Search stories"
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search stories"
            />
          </InputGroup>
          <Toggle
            aria-label="Reading list"
            pressed={saved}
            onPressedChange={only}
          >
            <Bookmark />
          </Toggle>
        </div>
      </div>
      <nav aria-label="Categories" className="rv-wrap">
        {["All", "Places", "Design", "Food"].map((t) => (
          <DemoLink
            key={t}
            aria-current={topic === t ? "page" : undefined}
            route={
              t === "All"
                ? roveRoute("Blog")
                : roveRoute("Category", t.toLowerCase())
            }
          >
            {t}
          </DemoLink>
        ))}
      </nav>
      {hero && (
        <article className="rv-hero">
          <DemoLink route={roveRoute("Post", hero.id)}>
            <img
              className="rv-photo"
              src={photo(hero.image)}
              alt={hero.title}
            />
          </DemoLink>
          <div className="rv-stack">
            <div className="rv-between">
              <Topic story={hero} />
              <Mark s={s} story={hero} />
            </div>
            <h2>
              <DemoLink route={roveRoute("Post", hero.id)}>
                {hero.title}
              </DemoLink>
            </h2>
            <p>{hero.intro}</p>
            <Credit story={hero} />
            <DemoLink className="rv-row" route={roveRoute("Post", hero.id)}>
              Read story <ArrowUpRight size={16} />
            </DemoLink>
          </div>
        </article>
      )}
      {hero && <h2 className="mt-4">Latest stories</h2>}
      {!list.length && (
        <Nothing>
          {saved ? "No saved stories here" : "No matching stories"}
        </Nothing>
      )}
      <div className="rv-story-grid">
        {list
          .filter((a) => a !== hero)
          .map((a) => (
            <Tile key={a.id} s={s} story={a} />
          ))}
      </div>
    </main>
  )
}
