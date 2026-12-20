import { useState } from "react"
import {
  ArrowUpRight,
  Lightbulb,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  Truck,
  X,
} from "lucide-react"
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Empty, EmptyTitle } from "@/components/ui/empty"
import { mediaUrl } from "@/lib/media"
import { navigateDemoRoute } from "@/lib/navigation"
import "./help.css"

const sections = [
  {
    name: "Orders",
    icon: Package,
    answers: [
      [
        "How can I change the finish of a lamp in my bag?",
        "Remove the original lamp from your bag. On the product page, select the new finish, check the photo and add the lamp again.",
      ],
      [
        "Can I save a lamp for later?",
        "Select the heart on any lamp. Use the heart in the shop header to find your saved pieces for the rest of this visit.",
      ],
      [
        "Can I order more than one lamp?",
        "Choose a quantity on the product page. You can also adjust it with the plus and minus controls in your bag.",
      ],
      [
        "Will my card be charged?",
        "This is a preview store. Your selection stays in this browser session. No payment is collected and no order is sent.",
      ],
    ],
  },
  {
    name: "Delivery",
    icon: Truck,
    answers: [
      [
        "When will my order ship?",
        "Our pieces usually leave the studio within 2–4 business days. This is the time to prepare and pack your lamp. Transit time depends on the destination.",
      ],
      [
        "How much is shipping?",
        "Standard shipping is included in the price shown for each lamp. There is no separate delivery line to pay.",
      ],
      [
        "Why did my order arrive in two boxes?",
        "We pack tall stands and fragile shades separately. Check the packing slip on each carton before unpacking the next piece.",
      ],
    ],
  },
  {
    name: "Returns",
    icon: RotateCcw,
    answers: [
      [
        "How long do I have to return a lamp?",
        "You can return an unused lamp in its original packaging within 30 days of delivery. Keep the shaped inserts to protect the shade.",
      ],
      [
        "What should I keep from the box?",
        "Keep the outer carton, protective sleeves and inserts, plus any cables and accessories that came with the lamp.",
      ],
      [
        "What if a shade arrives damaged?",
        "Photograph the shade, its box and the delivery label before repacking it. Keep the packaging together with the order number.",
      ],
    ],
  },
  {
    name: "Lighting",
    icon: Lightbulb,
    answers: [
      [
        "What kind of light do the lamps give?",
        "The collection uses dimmable 2700 K LEDs. This warm white light suits bedside tables and quiet reading corners.",
      ],
      [
        "Can I use a lamp away from an outlet?",
        "Look for Portable in the catalog. These models have a rechargeable battery and a USB-C port. The other models use plug-in power.",
      ],
      [
        "How tall is each lamp?",
        "Open Dimensions & details on a product page for the total height in centimeters, including the shade.",
      ],
      [
        "How do I compare finishes?",
        "Choose a finish below the product description. The gallery updates to show the same piece from three angles in that finish.",
      ],
    ],
  },
]
export default function Help() {
  const [category, choose] = useState("Orders")
  const [query, search] = useState("")
  const [votes, vote] = useState<Record<string, string>>({})
  const q = query.toLowerCase().trim()
  const entries = sections.flatMap((s) =>
    s.answers.filter((a) =>
      q
        ? [s.name, ...a].join(" ").toLowerCase().includes(q)
        : s.name === category
    )
  )
  return (
    <main className="alva-help">
      <header>
        <Button
          variant="ghost"
          aria-label="Alva lighting"
          onClick={() => navigateDemoRoute("Catalog")}
        >
          <strong>
            alva<sup>®</sup>
          </strong>
        </Button>
        <span>Help center</span>
        <Button variant="outline" onClick={() => navigateDemoRoute("Catalog")}>
          <ShoppingBag data-icon="inline-start" /> Shop
        </Button>
      </header>
      <div className="help-wrap">
        <div className="help-title">
          <h1>How can we help?</h1>
          <InputGroup>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Search help"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search shipping, returns, care…"
            />
            {query && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  aria-label="Clear search"
                  onClick={() => search("")}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>
        <div className="help-body">
          <ToggleGroup
            className="help-topics"
            aria-label="Help topics"
            orientation="vertical"
            value={q ? [] : [category]}
            onValueChange={([topic]) => {
              if (topic) {
                choose(topic)
                search("")
              }
            }}
          >
            {sections.map(({ name, icon: Icon }) => (
              <ToggleGroupItem key={name} value={name}>
                <Icon data-icon="inline-start" />
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="help-articles">
            <h2>
              {q
                ? entries.length + " result" + (entries.length === 1 ? "" : "s")
                : category}
            </h2>
            {entries.length ? (
              <Accordion key={q ? "search" : category} multiple>
                {entries.map(([question, answer]) => (
                  <AccordionItem value={question} key={question}>
                    <AccordionTrigger>{question}</AccordionTrigger>
                    <AccordionContent>
                      <p>{answer}</p>
                      <div className="help-vote">
                        <span>
                          {votes[question]
                            ? "Thanks for the feedback"
                            : "Was this helpful?"}
                        </span>
                        <ToggleGroup
                          size="sm"
                          value={votes[question] ? [votes[question]] : []}
                          aria-label="Rate answer"
                          onValueChange={([v]) =>
                            vote({ ...votes, [question]: v ?? "" })
                          }
                        >
                          <ToggleGroupItem value="yes" aria-label="Helpful">
                            <ThumbsUp />
                          </ToggleGroupItem>
                          <ToggleGroupItem value="no" aria-label="Not helpful">
                            <ThumbsDown />
                          </ToggleGroupItem>
                        </ToggleGroup>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <Empty>
                <EmptyTitle>No matching answers</EmptyTitle>
                <Button variant="outline" onClick={() => search("")}>
                  Browse topics
                </Button>
              </Empty>
            )}
          </div>
        </div>
        <div className="help-feature">
          <img
            src={mediaUrl("/screens/shop/0-0-1.webp")}
            alt="Vesper table lamp in Poppy"
          />
          <div>
            <h2>Find the right light</h2>
            <p>Explore the finishes, sizes and shapes in the collection.</p>
            <Button
              variant="outline"
              onClick={() => navigateDemoRoute("Catalog")}
            >
              All lighting <ArrowUpRight data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </div>
    </main>
  )
}
