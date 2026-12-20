import {
  isRovePage,
  parsePreviewSearch,
  type DemoPage,
  type RovePage,
} from "./routeCodec"
import { parseStudioToPreviewMessage, postToStudio } from "./previewProtocol"
import { loadDisplayFonts } from "./themeFonts"
import {
  isEmbeddedPreview,
  navigateDemoRoute,
  syncDemoRoute,
} from "./lib/navigation"
import { createRoot } from "react-dom/client"
import { lazy, Suspense, type ComponentType } from "react"
import { Toaster } from "sonner"
import "./base.css"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Overview } from "./Overview"
import { Overrides } from "./Overrides"

const Primitives = lazy(() =>
  import("./primitives/Primitives").then((m) => ({ default: m.Primitives }))
)
const Rove = lazy(() => import("./demos/rove"))
const Charts = lazy(() => import("./demos/charts"))

function withNavigation(
  load: () => Promise<
    ComponentType<{
      onNavigate: (screen: "Catalog" | "Product" | "FAQ") => void
    }>
  >
) {
  return lazy(async () => {
    const Page = await load()
    return {
      default: () => <Page onNavigate={navigateDemoRoute} />,
    }
  })
}

type StandardPreviewPage = Exclude<DemoPage, RovePage | "Charts" | "Colors">

const views: Record<StandardPreviewPage, ComponentType> = {
  Overview,
  Motifs: lazy(() => import("./Motifs").then((m) => ({ default: m.Motifs }))),
  Overrides,
  Primitives: () => (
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
  Issues: lazy(() => import("./demos/issues")),
  Agent: lazy(() => import("./demos/agent")),
  Music: lazy(() => import("./demos/music")),
  Video: lazy(() => import("./demos/video")),
  Catalog: withNavigation(() => import("./demos/shop").then((m) => m.Catalog)),
  Product: withNavigation(() => import("./demos/shop").then((m) => m.Product)),
  Operations: lazy(() => import("./demos/operations")),
  Reports: lazy(() => import("./demos/reports")),
  FAQ: withNavigation(() => import("./demos/help").then((m) => m.default)),
  Cards: lazy(() => import("./demos/cards")),
  Typography: lazy(() => import("./demos/typography/typography-demo")),
  Dashboard: lazy(() => import("./demos/dashboard")),
  Mail: lazy(() => import("./demos/mail")),
  Application: lazy(() => import("./demos/application")),
  Marketing: lazy(() => import("./demos/marketing")),
}

if (isEmbeddedPreview()) {
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.parent) {
      return
    }
    const message = parseStudioToPreviewMessage(event.data)
    if (!message) return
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
): ComponentType | null {
  if (page === "Colors") return null
  if (isRovePage(page)) {
    return () => <Rove page={page} detail={detail} />
  }
  if (page === "Charts") {
    return () => (
      <Charts
        initialCategory={detail}
        onCategoryChange={(category) => syncDemoRoute(`Charts/${category}`)}
      />
    )
  }
  return views[page]
}

const { page, detail } = parsePreviewSearch(location.search)
const Page = resolvePreviewPage(page, detail)

if (page === "Colors") {
  const root = document.getElementById("root")
  void import("./color-demo.css")
    .catch((err: unknown) => {
      console.warn("Failed to load ColorDemo stylesheet:", err)
    })
    .finally(() => {
      if (root) {
        root.dataset.colorsReady = "true"
        window.dispatchEvent(new Event("themattic:colors-ready"))
      }
    })
} else if (Page) {
  createRoot(document.getElementById("root")!).render(
    <TooltipProvider>
      <div className="demo-surface @container h-dvh overflow-auto">
        <Suspense fallback="Loading…">
          <Page />
        </Suspense>
      </div>
      <Toaster />
    </TooltipProvider>
  )
}
