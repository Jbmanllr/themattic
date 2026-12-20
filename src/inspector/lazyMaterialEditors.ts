import { lazy } from "react"

export const MaterialPaint = lazy(() =>
  import("./MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)

export const ShadowEditor = lazy(() =>
  import("./ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)
