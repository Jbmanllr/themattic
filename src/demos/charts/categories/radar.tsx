// Adapted from shadcn/ui (MIT).

import { ChartRadarDefault } from "../registry/chart-radar-default"
import { ChartRadarDots } from "../registry/chart-radar-dots"
import { ChartRadarGridCircle } from "../registry/chart-radar-grid-circle"
import { ChartRadarGridCircleFill } from "../registry/chart-radar-grid-circle-fill"
import { ChartRadarGridCircleNoLines } from "../registry/chart-radar-grid-circle-no-lines"
import { ChartRadarGridCustom } from "../registry/chart-radar-grid-custom"
import { ChartRadarGridFill } from "../registry/chart-radar-grid-fill"
import { ChartRadarGridNone } from "../registry/chart-radar-grid-none"
import { ChartRadarIcons } from "../registry/chart-radar-icons"
import { ChartRadarLabelCustom } from "../registry/chart-radar-label-custom"
import { ChartRadarLegend } from "../registry/chart-radar-legend"
import { ChartRadarLinesOnly } from "../registry/chart-radar-lines-only"
import { ChartRadarMultiple } from "../registry/chart-radar-multiple"
import { ChartRadarRadius } from "../registry/chart-radar-radius"

export default function RadarChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <ChartRadarDefault />
      <ChartRadarDots />
      <ChartRadarLinesOnly />
      <ChartRadarLabelCustom />
      <ChartRadarGridCustom />
      <ChartRadarGridNone />
      <ChartRadarGridCircle />
      <ChartRadarGridCircleNoLines />
      <ChartRadarGridCircleFill />
      <ChartRadarGridFill />
      <ChartRadarMultiple />
      <ChartRadarLegend />
      <ChartRadarIcons />
      <ChartRadarRadius />
    </div>
  )
}
