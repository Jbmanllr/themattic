// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import person1 from "../assets/avatars/person-1.webp"
import blog1 from "../assets/marketing/blog-1.webp"
import person6 from "../assets/avatars/person-6.webp"
import blog2 from "../assets/marketing/blog-2.webp"
import person2 from "../assets/avatars/person-2.webp"
import blog3 from "../assets/marketing/blog-3.webp"
import { SectionHeading } from "./section-heading"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useState } from "react"
import { Button } from "@/components/ui/button"

const posts = [
  {
    title: "5 Ways AI Helps Teams Stay in Flow",
    body: "Discover simple ways to cut distractions and keep your team focused on meaningful work.",
    category: "Productivity",
    readTime: "8 min read",
    date: "4 Sept, 2025",
    authorName: "Sophie Tan",
    authorAvatar: person1,
    image: blog1,
  },
  {
    title: "The End of Context Switching",
    body: "How AI keeps your focus where it matters and removes the friction between your tools.",
    category: "Workflow",
    readTime: "7 min read",
    date: "4 Sept, 2025",
    authorName: "Hanna Lee",
    authorAvatar: person6,
    image: blog2,
  },
  {
    title: "Why Small Teams Win Big with AI",
    body: "Lean setups, smarter workflows, and faster delivery for teams that punch above their weight.",
    category: "Startups",
    readTime: "3 min read",
    date: "4 Sept, 2025",
    authorName: "Alex Morgan",
    authorAvatar: person2,
    image: blog3,
  },
]

export function Insights() {
  const [all, setAll] = useState(false)
  const articles = all
    ? [
        ...posts,
        {
          ...posts[0],
          title: "A clearer start to Monday",
          body: "A weekly planning routine that helps teams turn priorities into a focused list of tasks.",
          readTime: "4 min read",
        },
      ]
    : posts
  return (
    <section id="acme-insights" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-5 @4xl:gap-16 @4xl:px-8">
        <div className="flex gap-5 @4xl:gap-9">
          <SectionHeading
            align="left"
            tagline="Blog"
            title="Acme Inc. Insights"
            body="Insights, tips, and stories to help you work smarter and finish faster."
            className="flex-1"
          />

          <Button
            variant="secondary"
            className="ml-auto self-end"
            onClick={() => setAll(!all)}
          >
            {all ? "See fewer" : "See all"}
          </Button>
        </div>

        <div className="grid w-full grid-cols-1 gap-5 @2xl:grid-cols-2 @4xl:grid-cols-3 @4xl:gap-9">
          {articles.map((post) => (
            <InsightCard key={post.title} {...post} />
          ))}
        </div>
      </div>
    </section>
  )
}

function InsightCard({
  title,
  body,
  category,
  readTime,
  date,
  authorName,
  authorAvatar,
  image,
}: (typeof posts)[number]) {
  const initials = authorName
    .split(" ")
    .map((part) => part[0])
    .join("")

  return (
    <div className="group/insight-card flex flex-col">
      <div className="relative aspect-3/2 w-full overflow-hidden rounded-xl bg-muted">
        <img
          src={image}
          alt={title}
          className="size-full object-cover transition group-hover/insight-card:opacity-90"
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-primary">{category}</span>
          <span className="text-sm text-muted-foreground">{readTime}</span>
        </div>

        <div className="grid gap-1">
          <h3 className="text-lg font-medium tracking-tight text-balance">
            {title}
          </h3>
          <p className="line-clamp-3 text-sm text-pretty text-muted-foreground">
            {body}
          </p>
        </div>

        <div className="mt-auto flex items-center gap-2">
          <Avatar>
            <AvatarImage
              src={authorAvatar}
              alt={authorName}
              className="object-cover"
            />
            <AvatarFallback className="uppercase">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{authorName}</span>
            <span className="text-xs text-muted-foreground">{date}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
