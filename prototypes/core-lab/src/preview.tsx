import { rovePages } from "./demoRoutes";
import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { Toaster } from "sonner";
import "./base.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Overview } from "./Overview";
import { Overrides } from "./Overrides";
const Primitives = lazy(() =>
  import("./primitives/Primitives").then((m) => ({ default: m.Primitives })),
);
function shopPage(name: "Catalog" | "Product" | "FAQ") {
  return lazy(async () => {
    const Page =
      name === "FAQ"
        ? (await import("./demos/help")).default
        : (await import("./demos/shop"))[name];
    return {
      default: () => (
        <Page
          onNavigate={(screen: "Catalog" | "Product" | "FAQ") => {
            if (window.parent === window) location.search = screen;
            else
              window.parent.postMessage({ shopPage: screen }, location.origin);
          }}
        />
      ),
    };
  });
}
const views: Record<string, React.ComponentType> = {
  Overview,
  Motifs: lazy(() => import("./Motifs").then((m) => ({ default: m.Motifs }))),
  Overrides,
  Primitives: () => (
    <div className="px-4">
      <Primitives
        chooseSize={(size) =>
          window.parent.postMessage({ size }, location.origin)
        }
      />
    </div>
  ),
  Issues: lazy(() => import("./demos/issues")),
  Agent: lazy(() => import("./demos/agent")),
  Music: lazy(() => import("./demos/music")),
  Video: lazy(() => import("./demos/video")),
  Catalog: shopPage("Catalog"),
  Product: shopPage("Product"),
  Operations: lazy(() => import("./demos/operations")),
  Reports: lazy(() => import("./demos/reports")),
  FAQ: shopPage("FAQ"),
  Cards: lazy(() => import("./demos/cards")),
  Typography: lazy(() => import("./demos/typography/typography-demo")),
  Dashboard: lazy(() => import("./demos/dashboard")),
  Mail: lazy(() => import("./demos/mail")),
  Application: lazy(() => import("./demos/application")),
  Marketing: lazy(() => import("./demos/marketing")),
};
const [name, detail] = location.search.slice(1).split("/");
const rove = rovePages.find((p) => p === name);
const Rove = lazy(() => import("./demos/rove"));
const Charts = lazy(() => import("./demos/charts"));
const Page = rove
  ? () => <Rove page={rove} detail={detail} />
  : name === "Charts"
    ? () => <Charts initialCategory={detail} />
    : (views[name] ?? Overview);
if (location.search !== "?Colors")
  createRoot(document.getElementById("root")!).render(
    <TooltipProvider>
      <div className="demo-surface @container h-dvh overflow-auto">
        <Suspense fallback="Loading…">
          <Page />
        </Suspense>
      </div>
      <Toaster />
    </TooltipProvider>,
  );
