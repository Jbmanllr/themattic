// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import { cn } from "@/lib/utils"

import { toast } from "sonner"
import { MinusIcon, PlusIcon } from "lucide-react"
import * as React from "react"
import { Bar, BarChart } from "recharts"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { type ChartConfig, ChartContainer } from "@/components/ui/chart"

const data = [
  {
    goal: 400,
  },
  {
    goal: 300,
  },
  {
    goal: 200,
  },
  {
    goal: 300,
  },
  {
    goal: 200,
  },
  {
    goal: 278,
  },
  {
    goal: 189,
  },
  {
    goal: 239,
  },
  {
    goal: 300,
  },
  {
    goal: 200,
  },
  {
    goal: 278,
  },
  {
    goal: 189,
  },
  {
    goal: 349,
  },
]

const chartConfig = {
  goal: {
    label: "Goal",
    color: "var(--primary)",
  },
} satisfies ChartConfig

export function CardsActivityGoal() {
  const [goal, setGoal] = React.useState(350)

  function onClick(adjustment: number) {
    setGoal(Math.max(200, Math.min(400, goal + adjustment)))
  }

  return (
    <Card className={cn(cardStyle.surface, "flex h-full flex-col")}>
      <CardHeader className={cardStyle.header}>
        <CardTitle>Move Goal</CardTitle>
        <CardDescription>Set your daily activity goal.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="outline"
            size="icon-sm"
            className="rounded-full"
            onClick={() => onClick(-10)}
            disabled={goal <= 200}
          >
            <MinusIcon />
            <span className="sr-only">Decrease</span>
          </Button>
          <div className="text-center">
            <div className="text-4xl font-bold tracking-tighter tabular-nums">
              {goal}
            </div>
            <div className="text-xs text-muted-foreground uppercase">
              Calories/day
            </div>
          </div>
          <Button
            variant="outline"
            size="icon-sm"
            className="rounded-full"
            onClick={() => onClick(10)}
            disabled={goal >= 400}
          >
            <PlusIcon />
            <span className="sr-only">Increase</span>
          </Button>
        </div>
        <ChartContainer config={chartConfig} className="max-h-20 w-full">
          <BarChart data={data}>
            <Bar
              isAnimationActive={false}
              dataKey="goal"
              radius={4}
              fill="var(--color-goal)"
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className={cardStyle.footer}>
        <Button
          className="w-full"
          variant="secondary"
          onClick={() =>
            toast.success(
              "Daily goal set to " + goal + " calories in this preview"
            )
          }
        >
          Set Goal
        </Button>
      </CardFooter>
    </Card>
  )
}
