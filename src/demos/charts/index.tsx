// Adapted from shadcn/ui (MIT).

import * as React from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export const chartCategories = [
  { id: "area", label: "Area Charts" },
  { id: "bar", label: "Bar Charts" },
  { id: "line", label: "Line Charts" },
  { id: "pie", label: "Pie Charts" },
  { id: "radar", label: "Radar Charts" },
  { id: "radial", label: "Radial Charts" },
  { id: "tooltip", label: "Tooltips" },
] as const

export type ChartCategoryId = (typeof chartCategories)[number]["id"]

function isChartCategoryId(
  value: string | undefined
): value is ChartCategoryId {
  return chartCategories.some((category) => category.id === value)
}

const categoryViews: Record<
  ChartCategoryId,
  React.LazyExoticComponent<React.ComponentType>
> = {
  area: React.lazy(() => import("./categories/area")),
  bar: React.lazy(() => import("./categories/bar")),
  line: React.lazy(() => import("./categories/line")),
  pie: React.lazy(() => import("./categories/pie")),
  radar: React.lazy(() => import("./categories/radar")),
  radial: React.lazy(() => import("./categories/radial")),
  tooltip: React.lazy(() => import("./categories/tooltip")),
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
  onCategoryChange?: (category: ChartCategoryId) => void
}) {
  const [category, setCategory] = React.useState<ChartCategoryId>(() =>
    isChartCategoryId(initialCategory) ? initialCategory : "area"
  )

  return (
    <div className="@container flex min-w-0 flex-col gap-6 p-4 @xl:p-6">
      <Tabs
        value={category}
        onValueChange={(value) => {
          if (typeof value === "string" && isChartCategoryId(value)) {
            setCategory(value)
            onCategoryChange?.(value)
          }
        }}
        className="min-w-0 gap-6"
      >
        <div className="min-w-0 overflow-x-auto border-b pb-1">
          <TabsList variant="line" className="w-max">
            {chartCategories.map((item) => (
              <TabsTrigger key={item.id} value={item.id}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {chartCategories.map((item) => {
          const CategoryView = categoryViews[item.id]
          return (
            <TabsContent key={item.id} value={item.id} className="min-w-0">
              {category === item.id ? (
                <React.Suspense fallback={<CategoryFallback />}>
                  <CategoryView />
                </React.Suspense>
              ) : null}
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}
