// Adapted from shadcn/ui (MIT).

import { ChartBarActive } from "../registry/chart-bar-active"
import { ChartBarDefault } from "../registry/chart-bar-default"
import { ChartBarHorizontal } from "../registry/chart-bar-horizontal"
import { ChartBarInteractive } from "../registry/chart-bar-interactive"
import { ChartBarLabel } from "../registry/chart-bar-label"
import { ChartBarLabelCustom } from "../registry/chart-bar-label-custom"
import { ChartBarMixed } from "../registry/chart-bar-mixed"
import { ChartBarMultiple } from "../registry/chart-bar-multiple"
import { ChartBarNegative } from "../registry/chart-bar-negative"
import { ChartBarStacked } from "../registry/chart-bar-stacked"

export default function BarChartsCategory() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <div className="min-w-0 @2xl:col-span-2 @5xl:col-span-3">
        <ChartBarInteractive />
      </div>
      <ChartBarDefault />
      <ChartBarHorizontal />
      <ChartBarMultiple />
      <ChartBarStacked />
      <ChartBarLabel />
      <ChartBarLabelCustom />
      <ChartBarMixed />
      <ChartBarActive />
      <ChartBarNegative />
    </div>
  )
}
