// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { FeaturedIcon } from "./featured-icon"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { TabsContent, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import {
  Building2Icon,
  CircleDollarSignIcon,
  LandmarkIcon,
  WalletIcon,
} from "lucide-react"

const transactions = [
  {
    icon: LandmarkIcon,
    title: "Tax Refund",
    description: "2024 Income Tax Refund",
    amount: 542,
    date: "Dec 20",
  },
  {
    icon: WalletIcon,
    title: "Freelance Payment",
    description: "Payment for Invoice #INV-4421 - Website redesign project",
    amount: 800,
    date: "Dec 14",
  },
  {
    icon: Building2Icon,
    title: "Salary Payment",
    description: "Monthly salary - Acme Corporation SRL, Payroll November 2025",
    amount: 2500,
    date: "Dec 01",
  },
]

const ranges = {
  "1": "Last 24 hours",
  "7": "Last 7 days",
  "30": "Last month",
  "365": "Last year",
}
const records = {
  Completed: [
    ...transactions,
    {
      icon: WalletIcon,
      title: "Consulting",
      description: "Design workshop",
      amount: 1400,
      date: "Sep 10",
    },
  ],
  Pending: [
    {
      ...transactions[0],
      title: "Subscription",
      description: "Design software",
      amount: -30,
    },
    {
      ...transactions[1],
      title: "Refund",
      description: "Travel costs",
      amount: 185,
    },
  ],
  Cancelled: [
    {
      ...transactions[0],
      title: "Equipment",
      description: "Duplicate order",
      amount: -399,
    },
    {
      ...transactions[1],
      title: "Travel",
      description: "Cancelled booking",
      amount: -150,
    },
  ],
}
export function Transactions() {
  const [range, setRange] = useState("30")
  const [all, setAll] = useState(false)
  return (
    <Card className="w-full">
      <CardHeader className="flex flex-wrap items-center justify-between">
        <CardTitle className="flex items-center gap-1.5">
          <CircleDollarSignIcon className="size-4 text-muted-foreground" />
          Transactions
        </CardTitle>
        <CardAction className="self-center">
          <Select
            items={ranges}
            value={range}
            onValueChange={(value) => {
              if (value) setRange(value)
              setAll(false)
            }}
          >
            <SelectTrigger size="sm" aria-label="Transaction period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent data-demo>
              <SelectGroup>
                {Object.entries(ranges).map(([id, label]) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>{" "}
          </Select>
        </CardAction>
      </CardHeader>

      <Separator />

      <CardContent>
        <Tabs defaultValue="Completed" className="gap-5">
          <TabsList className="w-full">
            {Object.keys(records).map((key) => (
              <TabsTrigger key={key} value={key}>
                {key}
              </TabsTrigger>
            ))}
          </TabsList>
          {Object.entries(records).map(([key, rows]) => (
            <TabsContent key={key} value={key} className="flex flex-col gap-5">
              {rows
                .filter(
                  (_, index) => all || [1, 7, 20, 101][index] <= Number(range)
                )
                .map((item) => (
                  <TransactionItem key={item.title} {...item} />
                ))}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
      <CardFooter>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => setAll(!all)}
        >
          {all ? "Back to period" : "View all"}
        </Button>
      </CardFooter>
    </Card>
  )
}

function TransactionItem({
  icon: Icon,
  title,
  description,
  amount,
  date,
}: (typeof transactions)[number]) {
  const isPositive = amount >= 0
  const formattedAmount = `${isPositive ? "+" : "-"}$${Math.abs(amount).toFixed(2)}`

  return (
    <div className="flex gap-2.5">
      <FeaturedIcon>
        <Icon className="size-4" />
      </FeaturedIcon>

      <div className="flex flex-1 flex-col gap-1">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {description}
        </p>
      </div>

      <div className="flex flex-col items-end gap-1">
        <span
          className={cn(
            "text-sm font-medium tabular-nums",
            isPositive ? "text-chart-4" : "text-destructive"
          )}
        >
          {formattedAmount}
        </span>
        <span className="text-xs text-muted-foreground">{date}</span>
      </div>
    </div>
  )
}
