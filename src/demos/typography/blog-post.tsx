// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Toggle } from "@/components/ui/toggle"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Bookmark,
  Calendar,
  Clock,
  Heart,
  MessageCircle,
  Share2,
} from "lucide-react"
import { useState } from "react"
import { copyWithToast } from "@/lib/clipboard"
import { Composer } from "../conversation"
import author from "../assets/avatars/person-1.webp"
import image from "../assets/marketing/blog-3.webp"

export function BlogPost() {
  const [liked, setLiked] = useState(false)
  const [saved, setSaved] = useState(false)
  const [follow, setFollow] = useState(false)
  const [commenting, setCommenting] = useState(false)
  const [comments, setComments] = useState<string[]>([])
  return (
    <Card className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b bg-card px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            <div className="size-3 rounded-full bg-destructive"></div>
            <div className="size-3 rounded-full bg-chart-1"></div>
            <div className="size-3 rounded-full bg-chart-2"></div>
          </div>
        </div>
      </div>
      <div className="@container container mx-auto max-w-4xl px-4 py-8">
        <article className="flex flex-col gap-8">
          {/* Header */}
          <header className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Technology</Badge>
              <Badge variant="outline">Web Development</Badge>
              <Badge variant="outline">React</Badge>
            </div>

            <h1 className="text-4xl leading-tight font-bold tracking-tight @md:text-5xl @lg:text-6xl">
              The Future of Web Development: Embracing Modern Technologies
            </h1>

            <p className="text-xl leading-relaxed text-muted-foreground">
              Discover how cutting-edge technologies are reshaping the landscape
              of web development, from AI-powered tools to revolutionary
              frameworks that are changing how we build for the web.
            </p>

            {/* Author and Meta */}
            <div className="flex flex-col justify-between gap-4 pt-4 @sm:flex-row @sm:items-center">
              <div className="flex items-center gap-3">
                <Avatar className="size-12">
                  <AvatarImage src={author} alt="Author" />
                  <AvatarFallback>JD</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">Jane Doe</p>
                  <p className="text-sm text-muted-foreground">
                    Senior Developer
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="size-4" />
                  <span>Dec 15, 2024</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="size-4" />
                  <span>8 min read</span>
                </div>
              </div>
            </div>
          </header>

          <Separator />

          {/* Featured Image */}
          <div className="relative aspect-video overflow-hidden rounded-lg">
            <img
              src={image}
              alt="Featured article"
              className="size-full object-cover"
            />
          </div>

          {/* Content */}
          <div className="max-w-none text-base leading-relaxed">
            <p className="text-lg leading-relaxed">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do
              eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut
              enim ad minim veniam, quis nostrud exercitation ullamco laboris
              nisi ut aliquip ex ea commodo consequat.
            </p>

            <h2 className="mt-8 mb-4 text-2xl font-bold">
              The Evolution of Modern Frameworks
            </h2>

            <p>
              Duis aute irure dolor in reprehenderit in voluptate velit esse
              cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat
              cupidatat non proident, sunt in culpa qui officia deserunt mollit
              anim id est laborum.
            </p>

            <blockquote className="my-6 border-l-4 border-primary pl-6 text-lg italic">
              &quot;The best way to predict the future is to create it. In web
              development, we&apos;re not just following trends—we&apos;re
              setting them.&quot;
            </blockquote>

            <h3 className="mt-6 mb-3 text-xl font-semibold">
              Key Technologies Shaping the Future
            </h3>

            <ul className="my-4 flex flex-col gap-2">
              <li>Artificial Intelligence and Machine Learning integration</li>
              <li>Edge computing and serverless architectures</li>
              <li>Progressive Web Applications (PWAs)</li>
              <li>WebAssembly for high-performance applications</li>
              <li>Advanced CSS features and container queries</li>
            </ul>

            <p>
              Sed ut perspiciatis unde omnis iste natus error sit voluptatem
              accusantium doloremque laudantium, totam rem aperiam, eaque ipsa
              quae ab illo inventore veritatis et quasi architecto beatae vitae
              dicta sunt explicabo.
            </p>

            <div className="my-8">
              <Card>
                <CardContent>
                  <h4 className="mb-2 font-semibold">💡 Pro Tip</h4>
                  <p className="text-sm text-muted-foreground">
                    Always stay updated with the latest web standards and best
                    practices. The web development landscape evolves rapidly,
                    and continuous learning is key to staying relevant.
                  </p>
                </CardContent>
              </Card>
            </div>

            <h2 className="mt-8 mb-4 text-2xl font-bold">Looking Ahead</h2>

            <p>
              Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit
              aut fugit, sed quia consequuntur magni dolores eos qui ratione
              voluptatem sequi nesciunt. Neque porro quisquam est, qui dolorem
              ipsum quia dolor sit amet.
            </p>

            <p>
              At vero eos et accusamus et iusto odio dignissimos ducimus qui
              blanditiis praesentium voluptatum deleniti atque corrupti quos
              dolores et quas molestias excepturi sint occaecati cupiditate non
              provident.
            </p>
          </div>

          <Separator />

          {/* Engagement Actions */}
          <div className="flex flex-col items-start justify-between gap-4 @sm:flex-row @sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <Toggle
                size="sm"
                pressed={liked}
                aria-label="Like"
                onPressedChange={setLiked}
              >
                <Heart
                  data-icon="inline-start"
                  fill={liked ? "currentColor" : "none"}
                />
                {liked ? 43 : 42}
              </Toggle>
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={commenting}
                aria-label="Add comment"
                onClick={() => setCommenting(!commenting)}
              >
                <MessageCircle data-icon="inline-start" />
                {12 + comments.length}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void copyWithToast(
                    "The Future of Web Development: Embracing Modern Technologies"
                  )
                }
              >
                <Share2 data-icon="inline-start" /> Share
              </Button>
            </div>
            <Toggle
              variant="outline"
              size="sm"
              pressed={saved}
              onPressedChange={setSaved}
            >
              <Bookmark data-icon="inline-start" />{" "}
              {saved ? "Saved" : "Save for later"}
            </Toggle>
          </div>
          {commenting && (
            <div className="grid gap-3">
              {comments.map((comment, i) => (
                <p key={i} className="break-words">
                  {comment}
                </p>
              ))}
              <Composer
                send={(comment) => setComments([...comments, comment])}
              />
            </div>
          )}
          {/* Author Bio */}
          <Card>
            <CardContent>
              <div className="flex flex-col gap-4 @sm:flex-row">
                <Avatar className="size-16">
                  <AvatarImage src={author} alt="Author" />
                  <AvatarFallback>JD</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold">Jane Doe</h3>
                  <p className="mb-2 text-muted-foreground">
                    Senior Developer & Tech Writer
                  </p>
                  <p className="text-sm">
                    Jane is a passionate developer with over 8 years of
                    experience in web development. She specializes in React,
                    TypeScript, and modern web technologies. When she&apos;s not
                    coding, you can find her writing about the latest trends in
                    tech.
                  </p>
                </div>
                <Toggle
                  variant="outline"
                  size="sm"
                  className="self-start"
                  pressed={follow}
                  onPressedChange={setFollow}
                >
                  {follow ? "Following" : "Follow"}
                </Toggle>
              </div>
            </CardContent>
          </Card>
        </article>
      </div>
    </Card>
  )
}
