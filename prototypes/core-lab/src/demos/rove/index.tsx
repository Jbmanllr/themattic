import { Alert, AlertDescription } from "@/components/ui/alert";
import { lazy, Suspense } from "react";
import {
  Bell,
  Compass,
  Newspaper,
  MessagesSquare,
  Luggage,
} from "lucide-react";
import type { RovePage } from "../../demoRoutes";
import { href, portraits, useRove } from "./model";
import "./rove.css";
const Travel = lazy(() => import("./Travel"));
const Journal = lazy(() => import("./Journal"));
const Account = lazy(() => import("./Account"));
const Community = lazy(() => import("./Community"));
const links = [
  {
    page: "Rentals",
    name: "Stays",
    icon: Compass,
    group: ["Rentals", "Rental"],
  },
  {
    page: "Blog",
    name: "Journal",
    icon: Newspaper,
    group: ["Blog", "Post", "Category"],
  },
  {
    page: "Board",
    name: "Community",
    icon: MessagesSquare,
    group: ["Board", "Thread"],
  },
  { page: "Trips", name: "Trips", icon: Luggage, group: ["Trips"] },
] as const;
export default function App({
  page,
  detail,
}: {
  page: RovePage;
  detail?: string;
}) {
  const s = useRove();
  const unread = s.inbox.filter((n) => !n.read && !n.archived).length;
  const props = { s, page, detail: detail ?? "" };
  return (
    <div className="rove" data-page={page}>
      <header className="rove-top">
        <a
          href={href("Rentals")}
          target="_top"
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
        </a>
        <nav aria-label="Rove">
          {links.map(({ page: id, name, group, icon: Icon }) => (
            <a
              target="_top"
              key={id}
              href={href(id)}
              aria-current={group.some((p) => p === page) ? "page" : undefined}
              aria-label={name}
            >
              <Icon size={17} />
              <span>{name}</span>
            </a>
          ))}
        </nav>
        <div className="rv-row">
          <a
            href={href("Notifications")}
            target="_top"
            className="rv-bell"
            aria-label={"Notifications, " + unread + " unread"}
          >
            <Bell size={19} />
            {unread > 0 && <i />}
          </a>
          <a href={href("Settings")} target="_top" aria-label="User settings">
            <img src={portraits[s.user.portrait]} className="rv-face" alt="" />
          </a>
        </div>
      </header>
      {s.warning && (
        <Alert>
          <AlertDescription>{s.warning}</AlertDescription>
        </Alert>
      )}
      <Suspense fallback="Loading…">
        {page === "Board" || page === "Thread" ? (
          <Community {...props} />
        ) : page === "Settings" || page === "Notifications" ? (
          <Account {...props} />
        ) : page === "Blog" || page === "Category" || page === "Post" ? (
          <Journal {...props} />
        ) : (
          <Travel {...props} />
        )}
      </Suspense>
    </div>
  );
}
