// Adapted from shadcn/ui (MIT).

import * as React from "react"

import { PreviewChunkFallback } from "@/components/PreviewChunkFallback"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  createRetryableLazy,
  LazyErrorBoundary,
  type RetryableLazy,
} from "@/lib/lazy"
import {
  chartCategories,
  isChartCategory,
  type ChartCategory,
} from "@/routeCodec"

const chartCategoryLabels: Record<ChartCategory, string> = {
  area: "Area Charts",
  bar: "Bar Charts",
  line: "Line Charts",
  pie: "Pie Charts",
  radar: "Radar Charts",
  radial: "Radial Charts",
  tooltip: "Tooltips",
}

const categoryViews: Record<ChartCategory, RetryableLazy> = {
  area: createRetryableLazy(() => import("./categories/area")),
  bar: createRetryableLazy(() => import("./categories/bar")),
  line: createRetryableLazy(() => import("./categories/line")),
  pie: createRetryableLazy(() => import("./categories/pie")),
  radar: createRetryableLazy(() => import("./categories/radar")),
  radial: createRetryableLazy(() => import("./categories/radial")),
  tooltip: createRetryableLazy(() => import("./categories/tooltip")),
}

function CategoryFallback() {
  return (
    <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
      <Skeleton className="h-[340px] w-full @2xl:col-span-2 @5xl:col-span-3" />
      <Skeleton className="h-[320px] w-full" />
      <Skeleton className="h-[320px] w-full" />
      <Skeleton className="h-[320px] w-full" />
    </div>
  )
}

export default function ChartsDemo({
  initialCategory,
  onCategoryChange,
}: {
  initialCategory?: string
  onCategoryChange?: (category: ChartCategory) => void
}) {
  const [category, setCategory] = React.useState<ChartCategory>(() =>
    isChartCategory(initialCategory) ? initialCategory : "area"
  )

  return (
    <div className="@container flex min-w-0 flex-col gap-6 p-4 @xl:p-6">
      <Tabs
        value={category}
        onValueChange={(value) => {
          if (typeof value === "string" && isChartCategory(value)) {
            setCategory(value)
            onCategoryChange?.(value)
          }
        }}
        className="min-w-0 gap-6"
      >
        <div className="min-w-0 overflow-x-auto border-b pb-1">
          <TabsList variant="line" className="w-max">
            {chartCategories.map((id) => (
              <TabsTrigger key={id} value={id}>
                {chartCategoryLabels[id]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {chartCategories.map((id) => {
          const entry = categoryViews[id]
          const CategoryView = entry.Component
          return (
            <TabsContent key={id} value={id} className="min-w-0">
              {category === id ? (
                <LazyErrorBoundary
                  resetKey={id}
                  onError={() => {
                    entry.reset()
                  }}
                  onRetry={() => {
                    entry.reset()
                  }}
                  fallback={({ retry }) => (
                    <PreviewChunkFallback
                      label={chartCategoryLabels[id].toLowerCase()}
                      onRetry={retry}
                    />
                  )}
                >
                  <React.Suspense fallback={<CategoryFallback />}>
                    <CategoryView />
                  </React.Suspense>
                </LazyErrorBoundary>
              ) : null}
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}
