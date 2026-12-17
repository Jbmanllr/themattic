// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardDescription,
  CardHeader,
  CardContent,
  CardTitle,
} from "@/components/ui/card"

const metrics = [
  {
    label: "Total Revenue",
    value: "$1,250.00",
    change: "+12.5%",
    title: "Trending up this month",
    note: "Visitors for the last 6 months",
  },
  {
    label: "New Customers",
    value: "1,234",
    change: "-20%",
    title: "Down 20% this period",
    note: "Acquisition needs attention",
  },
  {
    label: "Active Accounts",
    value: "45,678",
    change: "+12.5%",
    title: "Strong user retention",
    note: "Engagement exceeds targets",
  },
  {
    label: "Growth Rate",
    value: "4.5%",
    change: "+4.5%",
    title: "Steady performance",
    note: "Meets growth projections",
  },
]
export function SectionCards() {
  return (
    <div className="grid grid-cols-1 gap-4 @md/main:grid-cols-2 @4xl/main:grid-cols-4">
      {metrics.map(({ label, value, change, title, note }) => {
        const Trend = change.startsWith("-") ? TrendingDownIcon : TrendingUpIcon
        return (
          <Card
            key={label}
            className="@container/metric bg-linear-to-t from-primary/5 to-card shadow-xs"
          >
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <CardDescription>{label}</CardDescription>
                <Badge variant="outline">
                  <Trend data-icon="inline-start" />
                  {change}
                </Badge>
              </div>
              <CardTitle>
                <span className="text-2xl font-semibold tabular-nums @xs/metric:text-3xl">
                  {value}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="mt-auto">
              <p className="font-medium">
                {title} <Trend className="inline size-4" />
              </p>
              <p className="text-muted-foreground">{note}</p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
