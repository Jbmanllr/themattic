// Adapted from shadcn/ui (MIT).

import { ChartAreaAxes } from "../registry/chart-area-axes"
import { ChartAreaDefault } from "../registry/chart-area-default"
import { ChartAreaGradient } from "../registry/chart-area-gradient"
import { ChartAreaIcons } from "../registry/chart-area-icons"
import { ChartAreaInteractive } from "../registry/chart-area-interactive"
import { ChartAreaLegend } from "../registry/chart-area-legend"
import { ChartAreaLinear } from "../registry/chart-area-linear"
import { ChartAreaStacked } from "../registry/chart-area-stacked"
import { ChartAreaStackedExpand } from "../registry/chart-area-stacked-expand"
import { ChartAreaStep } from "../registry/chart-area-step"

export default function AreaChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <div className="min-w-0 @2xl:col-span-2 @5xl:col-span-3">
        <ChartAreaInteractive />
      </div>
      <ChartAreaDefault />
      <ChartAreaLinear />
      <ChartAreaStep />
      <ChartAreaLegend />
      <ChartAreaStacked />
      <ChartAreaStackedExpand />
      <ChartAreaIcons />
      <ChartAreaGradient />
      <ChartAreaAxes />
    </div>
  )
}
