// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { dateLabels } from "./date-labels"

import { useState } from "react"
import type { DateRange } from "react-day-picker"
import { addDays } from "date-fns"

import { Calendar } from "@/components/ui/calendar"
import { Card, CardContent } from "@/components/ui/card"

const start = new Date(2025, 5, 5)

export function CardsCalendar() {
  const [range, setRange] = useState<DateRange | undefined>({
    from: start,
    to: addDays(start, 8),
  })
  return (
    <Card className="items-center justify-center border shadow-xs ring-0 [--card-inline:0px] [--card-spacing:0px]">
      <CardContent>
        <Calendar
          labels={dateLabels}
          numberOfMonths={1}
          mode="range"
          defaultMonth={start}
          className="[--cell-size:--spacing(8)]"
          selected={range}
          onSelect={setRange}
        />
      </CardContent>
    </Card>
  )
}
