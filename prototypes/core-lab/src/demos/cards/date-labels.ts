import { format } from "date-fns"
import type { Modifiers } from "react-day-picker"

export const dateLabels = {
  labelDayButton(date: Date, modifiers: Modifiers) {
    return [
      format(date, "d MMMM yyyy, EEEE"),
      modifiers.today && "today",
      modifiers.selected && "selected",
    ]
      .filter(Boolean)
      .join(", ")
  },
}
