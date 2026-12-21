import { Alert, AlertDescription } from "@/components/ui/alert"
import { lazy, Suspense } from "react"
import { Bell, Compass, Newspaper, MessagesSquare, Luggage } from "lucide-react"
import type { RovePage } from "@/routeCodec"
import { DemoLink } from "@/components/DemoLink"
import { portraits, roveRoute, useRove } from "./model"
import "./rove.css"
const Travel = lazy(() => import("./Travel"))
const Journal = lazy(() => import("./Journal"))
const Account = lazy(() => import("./Account"))
const Community = lazy(() => import("./Community"))
const sections = [
  {
    page: "Rentals",
    name: "Stays",
    icon: Compass,
    group: ["Rentals", "Rental"] as readonly RovePage[],
    View: Travel,
  },
  {
    page: "Blog",
    name: "Journal",
    icon: Newspaper,
    group: ["Blog", "Post", "Category"] as readonly RovePage[],
    View: Journal,
  },
  {
    page: "Board",
    name: "Community",
    icon: MessagesSquare,
    group: ["Board", "Thread"] as readonly RovePage[],
    View: Community,
  },
  {
    page: "Trips",
    name: "Trips",
    icon: Luggage,
    group: ["Trips"] as readonly RovePage[],
    View: Travel,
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
  const View = ACCOUNT_PAGES.includes(page)
    ? Account
    : (sections.find((section) => section.group.includes(page))?.View ?? Travel)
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
      <Suspense fallback="Loading…">
        <View {...props} />
      </Suspense>
    </div>
  )
}
