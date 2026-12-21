import {
  isRovePage,
  parsePreviewSearch,
  type DemoPage,
  type RovePage,
} from "./routeCodec"
import {
  COLORS_READY_ATTR,
  COLORS_READY_EVENT,
  postToStudio,
  subscribeStudioMessages,
} from "./previewProtocol"
import { loadDisplayFonts } from "./themeFonts"
import { createRetryableLazy, LazyErrorBoundary } from "./lib/lazy"
import { isEmbeddedPreview, syncDemoRoute } from "./lib/navigation"
import { createRoot } from "react-dom/client"
import { Suspense, type ComponentType } from "react"
import { Toaster } from "sonner"
import "./base.css"
import { PreviewChunkFallback } from "@/components/PreviewChunkFallback"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Overview } from "./demos/showcase/Overview"
import { Overrides } from "./demos/showcase/Overrides"

type PreviewPageEntry = {
  readonly Component: ComponentType
  readonly reset: () => void
}

function lazyView(
  loader: () => Promise<{ readonly default: ComponentType }>
): PreviewPageEntry {
  const entry = createRetryableLazy(loader)
  return {
    Component: entry.Component,
    reset: () => {
      entry.reset()
    },
  }
}

const primitivesLazy = createRetryableLazy(() =>
  import("./primitives/Primitives").then((m) => ({ default: m.Primitives }))
)
const Primitives = primitivesLazy.Component

const roveLazy = createRetryableLazy(() => import("./demos/rove"))
const Rove = roveLazy.Component

const chartsLazy = createRetryableLazy(() => import("./demos/charts"))
const Charts = chartsLazy.Component

type StandardPreviewPage = Exclude<DemoPage, RovePage | "Charts" | "Colors">

const noop = () => {}

const views: Record<StandardPreviewPage, PreviewPageEntry> = {
  Overview: { Component: Overview, reset: noop },
  Motifs: lazyView(() =>
    import("./demos/showcase/Motifs").then((m) => ({ default: m.Motifs }))
  ),
  Overrides: { Component: Overrides, reset: noop },
  Primitives: {
    Component: () => (
      <div className="px-4">
        <Primitives
          chooseSize={(size) => {
            if (isEmbeddedPreview()) {
              postToStudio({ kind: "select-button-size", size })
            }
          }}
        />
      </div>
    ),
    reset: () => {
      primitivesLazy.reset()
    },
  },
  Issues: lazyView(() => import("./demos/issues")),
  Agent: lazyView(() => import("./demos/agent")),
  Music: lazyView(() => import("./demos/music")),
  Video: lazyView(() => import("./demos/video")),
  Catalog: lazyView(() =>
    import("./demos/shop").then((m) => ({ default: m.Catalog }))
  ),
  Product: lazyView(() =>
    import("./demos/shop").then((m) => ({ default: m.Product }))
  ),
  Operations: lazyView(() => import("./demos/operations")),
  Reports: lazyView(() => import("./demos/reports")),
  FAQ: lazyView(() => import("./demos/help")),
  Cards: lazyView(() => import("./demos/cards")),
  Typography: lazyView(() => import("./demos/typography/typography-demo")),
  Dashboard: lazyView(() => import("./demos/dashboard")),
  Mail: lazyView(() => import("./demos/mail")),
  Application: lazyView(() => import("./demos/application")),
  Marketing: lazyView(() => import("./demos/marketing")),
}

if (isEmbeddedPreview()) {
  subscribeStudioMessages((message) => {
    switch (message.kind) {
      case "load-fonts":
        if (message.fonts.length) void loadDisplayFonts(message.fonts)
        return
      default: {
        const _exhaustive: never = message.kind
        void _exhaustive
      }
    }
  })
}

function resolvePreviewPage(
  page: DemoPage,
  detail?: string
): PreviewPageEntry | null {
  if (page === "Colors") return null
  if (isRovePage(page)) {
    return {
      Component: () => <Rove page={page} detail={detail} />,
      reset: () => {
        roveLazy.reset()
      },
    }
  }
  if (page === "Charts") {
    return {
      Component: () => (
        <Charts
          initialCategory={detail}
          onCategoryChange={(category) => syncDemoRoute(`Charts/${category}`)}
        />
      ),
      reset: () => {
        chartsLazy.reset()
      },
    }
  }
  return views[page]
}

const { page, detail } = parsePreviewSearch(location.search)
const entry = resolvePreviewPage(page, detail)

if (page === "Colors") {
  const root = document.getElementById("root")
  void import("./workbench/color-demo.css")
    .catch((err: unknown) => {
      console.warn("Failed to load ColorDemo stylesheet:", err)
    })
    .finally(() => {
      if (root) {
        root.setAttribute(COLORS_READY_ATTR, "true")
        window.dispatchEvent(new Event(COLORS_READY_EVENT))
      }
    })
} else if (entry) {
  const Page = entry.Component
  createRoot(document.getElementById("root")!).render(
    <TooltipProvider>
      <div className="demo-surface @container h-dvh overflow-auto">
        <LazyErrorBoundary
          onError={entry.reset}
          onRetry={entry.reset}
          fallback={({ retry }) => (
            <PreviewChunkFallback label="preview" onRetry={retry} />
          )}
        >
          <Suspense fallback="Loading…">
            <Page />
          </Suspense>
        </LazyErrorBoundary>
      </div>
      <Toaster />
    </TooltipProvider>
  )
}
