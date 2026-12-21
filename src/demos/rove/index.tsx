import { Alert, AlertDescription } from "@/components/ui/alert"
import { Suspense } from "react"
import { Bell, Compass, Newspaper, MessagesSquare, Luggage } from "lucide-react"
import type { RovePage } from "@/routeCodec"
import { DemoLink } from "@/components/DemoLink"
import { PreviewChunkFallback } from "@/components/PreviewChunkFallback"
import { createRetryableLazy, LazyErrorBoundary } from "@/lib/lazy"
import { portraits, roveRoute, useRove } from "./model"
import "./rove.css"
const travelLazy = createRetryableLazy(() => import("./Travel"))
const journalLazy = createRetryableLazy(() => import("./Journal"))
const accountLazy = createRetryableLazy(() => import("./Account"))
const communityLazy = createRetryableLazy(() => import("./Community"))
const sections = [
  {
    page: "Rentals",
    name: "Stays",
    icon: Compass,
    group: ["Rentals", "Rental"] as readonly RovePage[],
    view: travelLazy,
  },
  {
    page: "Blog",
    name: "Journal",
    icon: Newspaper,
    group: ["Blog", "Post", "Category"] as readonly RovePage[],
    view: journalLazy,
  },
  {
    page: "Board",
    name: "Community",
    icon: MessagesSquare,
    group: ["Board", "Thread"] as readonly RovePage[],
    view: communityLazy,
  },
  {
    page: "Trips",
    name: "Trips",
    icon: Luggage,
    group: ["Trips"] as readonly RovePage[],
    view: travelLazy,
  },
] as const

const ACCOUNT_PAGES: readonly RovePage[] = ["Settings", "Notifications"]
export default function App({
  page,
  detail,
}: {
  page: RovePage
  detail?: string
}) {
  const s = useRove()
  const unread = s.inbox.filter((n) => !n.read && !n.archived).length
  const props = { s, page, detail: detail ?? "" }
  const activeView = ACCOUNT_PAGES.includes(page)
    ? accountLazy
    : (sections.find((section) => section.group.includes(page))?.view ??
      travelLazy)
  const View = activeView.Component
  return (
    <div className="rove" data-page={page}>
      <header className="rove-top">
        <DemoLink
          route={roveRoute("Rentals")}
          className="rv-logo"
          aria-label="Rove home"
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 28 14 7Q18 0 22 7L32 28Q35 36 24 30L10 19Q3 16 4 25Q4 35 13 30L26 19Q33 15 32 26" />
          </svg>
          rove
        </DemoLink>
        <nav aria-label="Rove">
          {sections.map(({ page: id, name, group, icon: Icon }) => (
            <DemoLink
              key={id}
              route={roveRoute(id)}
              aria-current={group.includes(page) ? "page" : undefined}
              aria-label={name}
            >
              <Icon size={17} />
              <span>{name}</span>
            </DemoLink>
          ))}
        </nav>
        <div className="rv-row">
          <DemoLink
            route={roveRoute("Notifications")}
            className="rv-bell"
            aria-label={"Notifications, " + unread + " unread"}
          >
            <Bell size={19} />
            {unread > 0 && <i />}
          </DemoLink>
          <DemoLink route={roveRoute("Settings")} aria-label="User settings">
            <img src={portraits[s.user.portrait]} className="rv-face" alt="" />
          </DemoLink>
        </div>
      </header>
      {s.warning && (
        <Alert>
          <AlertDescription>{s.warning}</AlertDescription>
        </Alert>
      )}
      <LazyErrorBoundary
        resetKey={page}
        onError={() => {
          activeView.reset()
        }}
        onRetry={() => {
          activeView.reset()
        }}
        fallback={({ retry }) => (
          <PreviewChunkFallback label="view" onRetry={retry} />
        )}
      >
        <Suspense fallback="Loading…">
          <View {...props} />
        </Suspense>
      </LazyErrorBoundary>
    </div>
  )
}
