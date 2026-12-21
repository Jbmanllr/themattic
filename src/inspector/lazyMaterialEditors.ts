import { createElement, Suspense, type ComponentProps } from "react"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import { LazyChunkFallback } from "../shell/LazyChunkFallback"

type MaterialPaintProps = ComponentProps<
  typeof import("./MaterialPaint").MaterialPaint
>
type ShadowEditorProps = ComponentProps<
  typeof import("./ShadowEditor").ShadowEditor
>

const materialPaintLazy = createRetryableLazy<MaterialPaintProps>(() =>
  import("./MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)
const MaterialPaintView = materialPaintLazy.Component

const shadowEditorLazy = createRetryableLazy<ShadowEditorProps>(() =>
  import("./ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)
const ShadowEditorView = shadowEditorLazy.Component

export function MaterialPaint(props: MaterialPaintProps) {
  return createElement(
    LazyErrorBoundary,
    {
      onError: () => {
        materialPaintLazy.reset()
      },
      onRetry: () => {
        materialPaintLazy.reset()
      },
      fallback: ({ retry }) =>
        createElement(LazyChunkFallback, {
          label: "paint editor",
          onRetry: retry,
        }),
    },
    createElement(
      Suspense,
      {
        fallback: createElement(
          "small",
          { className: "hint" },
          "Loading paint editor…"
        ),
      },
      createElement(MaterialPaintView, props)
    )
  )
}

export function ShadowEditor(props: ShadowEditorProps) {
  return createElement(
    LazyErrorBoundary,
    {
      onError: () => {
        shadowEditorLazy.reset()
      },
      onRetry: () => {
        shadowEditorLazy.reset()
      },
      fallback: ({ retry }) =>
        createElement(LazyChunkFallback, {
          label: "shadow editor",
          onRetry: retry,
        }),
    },
    createElement(
      Suspense,
      {
        fallback: createElement(
          "small",
          { className: "hint" },
          "Loading shadow editor…"
        ),
      },
      createElement(ShadowEditorView, props)
    )
  )
}
