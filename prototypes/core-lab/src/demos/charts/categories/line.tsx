// Adapted from shadcn/ui (MIT).

import { ChartLineDefault } from "../registry/chart-line-default"
import { ChartLineDots } from "../registry/chart-line-dots"
import { ChartLineDotsColors } from "../registry/chart-line-dots-colors"
import { ChartLineDotsCustom } from "../registry/chart-line-dots-custom"
import { ChartLineInteractive } from "../registry/chart-line-interactive"
import { ChartLineLabel } from "../registry/chart-line-label"
import { ChartLineLabelCustom } from "../registry/chart-line-label-custom"
import { ChartLineLinear } from "../registry/chart-line-linear"
import { ChartLineMultiple } from "../registry/chart-line-multiple"
import { ChartLineStep } from "../registry/chart-line-step"

export default function LineChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <div className="min-w-0 @2xl:col-span-2 @5xl:col-span-3">
        <ChartLineInteractive />
      </div>
      <ChartLineDefault />
      <ChartLineLinear />
      <ChartLineStep />
      <ChartLineMultiple />
      <ChartLineDots />
      <ChartLineDotsCustom />
      <ChartLineDotsColors />
      <ChartLineLabel />
      <ChartLineLabelCustom />
    </div>
  )
}
