// Adapted from shadcn/ui (MIT).

import { ChartRadialGrid } from "../registry/chart-radial-grid"
import { ChartRadialLabel } from "../registry/chart-radial-label"
import { ChartRadialShape } from "../registry/chart-radial-shape"
import { ChartRadialSimple } from "../registry/chart-radial-simple"
import { ChartRadialStacked } from "../registry/chart-radial-stacked"
import { ChartRadialText } from "../registry/chart-radial-text"

export default function RadialChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <ChartRadialSimple />
      <ChartRadialLabel />
      <ChartRadialGrid />
      <ChartRadialText />
      <ChartRadialShape />
      <ChartRadialStacked />
    </div>
  )
}
