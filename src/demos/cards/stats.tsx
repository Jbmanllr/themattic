// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import { cn } from "@/lib/utils"

import { Area, AreaChart, Line, LineChart } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

const data = [
  {
    revenue: 10400,
    subscription: 40,
  },
  {
    revenue: 14405,
    subscription: 90,
  },
  {
    revenue: 9400,
    subscription: 200,
  },
  {
    revenue: 8200,
    subscription: 278,
  },
  {
    revenue: 7000,
    subscription: 89,
  },
  {
    revenue: 9600,
    subscription: 239,
  },
  {
    revenue: 11244,
    subscription: 78,
  },
  {
    revenue: 26475,
    subscription: 89,
  },
]

const chartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--primary)",
  },
  subscription: {
    label: "Subscriptions",
    color: "var(--primary)",
  },
} satisfies ChartConfig

export function CardsStats() {
  return (
    <div className="grid gap-4 @xl:grid-cols-2">
      <Card className={cardStyle.surface}>
        <CardHeader className={cardStyle.header}>
          <CardDescription>Total Revenue</CardDescription>
          <CardTitle>
            <span className="text-3xl font-semibold">$15,231.89</span>
          </CardTitle>
          <CardDescription>+20.1% from last month</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[90px] w-full">
            <LineChart
              data={data}
              margin={{
                top: 5,
                right: 10,
                left: 10,
                bottom: 0,
              }}
            >
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Line
                isAnimationActive={false}
                dot={false}
                type="monotone"
                strokeWidth={2}
                dataKey="revenue"
                stroke="var(--color-revenue)"
                activeDot={{
                  r: 6,
                }}
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <Card
        className={cn(
          cardStyle.surface,
          "relative flex flex-col overflow-hidden"
        )}
      >
        <CardHeader className={cardStyle.header}>
          <CardDescription>Subscriptions</CardDescription>
          <CardTitle>
            <span className="text-3xl font-semibold">+2,350</span>
          </CardTitle>
          <CardDescription>+180.1% from last month</CardDescription>
        </CardHeader>
        <CardContent className="relative mt-auto flex-1 [--card-inline:0px] [--card-spacing:0px]">
          <ChartContainer
            config={chartConfig}
            className="relative h-[90px] w-full"
          >
            <AreaChart
              data={data}
              margin={{
                left: 0,
                right: 0,
              }}
            >
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Area
                isAnimationActive={false}
                dataKey="subscription"
                fill="var(--color-subscription)"
                fillOpacity={0.05}
                stroke="var(--color-subscription)"
                strokeWidth={2}
                type="monotone"
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
