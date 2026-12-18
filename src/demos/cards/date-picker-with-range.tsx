// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import { dateLabels } from "./date-labels"

import { addDays, format } from "date-fns"
import { Calendar as CalendarIcon } from "lucide-react"
import * as React from "react"
import type { DateRange } from "react-day-picker"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export function DatePickerWithRange({
  className,
}: React.HTMLAttributes<HTMLDivElement>) {
  const [date, setDate] = React.useState<DateRange | undefined>({
    from: new Date(2022, 0, 20),
    to: addDays(new Date(2022, 0, 20), 20),
  })

  return (
    <Card className={cn(cardStyle.surface, className)}>
      <CardHeader className={cardStyle.header}>
        <CardTitle>Date picker with range</CardTitle>
        <CardDescription>Select a date range.</CardDescription>
      </CardHeader>

      <CardContent>
        <Popover>
          <PopoverTrigger
            render={
              <Button variant={"outline"} className="w-full justify-start" />
            }
          >
            <CalendarIcon data-icon="inline-start" />
            {date?.from ? (
              date.to ? (
                <span className="truncate">
                  {format(date.from, "LLL dd, y")} -{" "}
                  {format(date.to, "LLL dd, y")}
                </span>
              ) : (
                format(date.from, "LLL dd, y")
              )
            ) : (
              <span>Pick a date</span>
            )}
          </PopoverTrigger>
          <PopoverContent data-demo className="w-auto" align="start">
            <Calendar
              labels={dateLabels}
              mode="range"
              defaultMonth={date?.from}
              selected={date}
              onSelect={setDate}
              numberOfMonths={1}
            />
          </PopoverContent>
        </Popover>
      </CardContent>
    </Card>
  )
}
