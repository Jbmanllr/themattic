// Adapted from shadcn/ui (MIT).

import { ChartPieDonut } from "../registry/chart-pie-donut"
import { ChartPieDonutActive } from "../registry/chart-pie-donut-active"
import { ChartPieDonutText } from "../registry/chart-pie-donut-text"
import { ChartPieInteractive } from "../registry/chart-pie-interactive"
import { ChartPieLabel } from "../registry/chart-pie-label"
import { ChartPieLabelCustom } from "../registry/chart-pie-label-custom"
import { ChartPieLabelList } from "../registry/chart-pie-label-list"
import { ChartPieLegend } from "../registry/chart-pie-legend"
import { ChartPieSeparatorNone } from "../registry/chart-pie-separator-none"
import { ChartPieSimple } from "../registry/chart-pie-simple"
import { ChartPieStacked } from "../registry/chart-pie-stacked"

export default function PieChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <ChartPieSimple />
      <ChartPieSeparatorNone />
      <ChartPieLabel />
      <ChartPieLabelCustom />
      <ChartPieLabelList />
      <ChartPieLegend />
      <ChartPieDonut />
      <ChartPieDonutActive />
      <ChartPieDonutText />
      <ChartPieStacked />
      <ChartPieInteractive />
    </div>
  )
}
