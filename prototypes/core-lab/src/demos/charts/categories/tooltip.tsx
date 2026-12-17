// Adapted from shadcn/ui (MIT).

import { ChartTooltipAdvanced } from "../registry/chart-tooltip-advanced"
import { ChartTooltipDefault } from "../registry/chart-tooltip-default"
import { ChartTooltipFormatter } from "../registry/chart-tooltip-formatter"
import { ChartTooltipIcons } from "../registry/chart-tooltip-icons"
import { ChartTooltipIndicatorLine } from "../registry/chart-tooltip-indicator-line"
import { ChartTooltipIndicatorNone } from "../registry/chart-tooltip-indicator-none"
import { ChartTooltipLabelCustom } from "../registry/chart-tooltip-label-custom"
import { ChartTooltipLabelFormatter } from "../registry/chart-tooltip-label-formatter"
import { ChartTooltipLabelNone } from "../registry/chart-tooltip-label-none"

export default function TooltipChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <ChartTooltipDefault />
      <ChartTooltipIndicatorLine />
      <ChartTooltipIndicatorNone />
      <ChartTooltipLabelCustom />
      <ChartTooltipLabelFormatter />
      <ChartTooltipLabelNone />
      <ChartTooltipFormatter />
      <ChartTooltipIcons />
      <ChartTooltipAdvanced />
    </div>
  )
}
