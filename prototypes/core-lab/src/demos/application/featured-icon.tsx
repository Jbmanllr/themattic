// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import * as React from "react"

import { cn } from "@/lib/utils"

export function FeaturedIcon({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted [&_svg:not([class*='text-'])]:text-primary",
        className
      )}
      {...props}
    />
  )
}
