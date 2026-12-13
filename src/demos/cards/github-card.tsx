// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"

import { Circle, Star } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

export function GithubCard() {
  return (
    <Card className={cardStyle.surface}>
      <CardHeader className={cardStyle.header}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <CardTitle>tweakcn</CardTitle>
            <CardDescription>
              A visual editor for shadcn/ui components with beautiful themes.
              Accessible. Customizable. Open Source.
            </CardDescription>
          </div>
          <a
            href="https://github.com/jnsahaj/tweakcn"
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "secondary" }))}
          >
            <Star data-icon="inline-start" /> Star
          </a>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center">
            <Circle className="mr-1 size-3 fill-chart-2 text-chart-2" />
            TypeScript
          </div>
          <div className="flex items-center">
            <Star className="mr-1 size-3" />
            20k
          </div>
          <div>Updated April 2023</div>
        </div>
      </CardContent>
    </Card>
  )
}
