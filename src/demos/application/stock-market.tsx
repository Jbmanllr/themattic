// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Separator } from "@/components/ui/separator"

import { ArrowUpRightIcon, CircleDollarSignIcon } from "lucide-react"
import { useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

const timePeriods = ["1W", "1M", "1Y"] as const

export function StockMarket() {
  const [timePeriod, setTimePeriod] = useState("1W")

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <CircleDollarSignIcon className="size-4 text-muted-foreground" />
          Stock Market
        </CardTitle>
      </CardHeader>

      <CardContent>
        <ToggleGroup
          spacing={0}
          className="w-full"
          size="sm"
          aria-label="Stock range"
          value={[timePeriod]}
          variant="outline"
          onValueChange={([next]) => {
            if (next) setTimePeriod(next)
          }}
        >
          {timePeriods.map((period) => (
            <ToggleGroupItem key={period} value={period} className="flex-1">
              {period}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>

      <CardContent className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-2xl font-medium tracking-tight tabular-nums">
            $120,748.00
          </span>
          <Badge variant="outline" className="tabular-nums">
            {timePeriod === "1W"
              ? "+1.25%"
              : timePeriod === "1M"
                ? "+2.41%"
                : "+8.13%"}
            <ArrowUpRightIcon />
          </Badge>
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          Shadcn Inc. (SDCN)
        </span>
      </CardContent>

      <CardContent>
        <StockMarketChart period={timePeriod} />
      </CardContent>

      <Separator />

      <CardContent className="grid grid-cols-[1fr_auto_1fr] gap-2.5">
        <div className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs text-muted-foreground">Market Cap</span>
          <span className="text-sm font-medium tabular-nums">$119K</span>
        </div>

        <Separator orientation="vertical" />

        <div className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs text-muted-foreground">Volume</span>
          <span className="text-sm font-medium tabular-nums">$122K</span>
        </div>
      </CardContent>
    </Card>
  )
}

const weeklyData = [
  { label: "Mon", stock: 186000 },
  { label: "Tue", stock: 301000 },
  { label: "Wed", stock: 237000 },
  { label: "Thu", stock: 73000 },
  { label: "Fri", stock: 209000 },
  { label: "Sat", stock: 214000 },
  { label: "Sun", stock: 220000 },
]

const chartConfig = {
  stock: {
    label: "Stock",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

function StockMarketChart({ period }: { period: string }) {
  const values =
    period === "1W"
      ? weeklyData
      : period === "1M"
        ? [169, 215, 196, 186, 244, 268].map((value, i) => ({
            label: ["1", "7", "13", "19", "25", "31"][i],
            stock: value * 1000,
          }))
        : [190, 294, 260, 134, 212, 310].map((value, i) => ({
            label: ["Jan", "Mar", "May", "Jul", "Sep", "Dec"][i],
            stock: value * 1000,
          }))
  return (
    <ChartContainer
      config={chartConfig}
      className="h-50 w-full max-w-full overflow-hidden"
    >
      <AreaChart
        accessibilityLayer
        data={values}
        margin={{
          left: 12,
          right: 12,
        }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="dot" hideLabel />}
        />
        <Area
          isAnimationActive={false}
          dataKey="stock"
          type="linear"
          fill="var(--color-stock)"
          fillOpacity={0.4}
          stroke="var(--color-stock)"
        />
      </AreaChart>
    </ChartContainer>
  )
}
