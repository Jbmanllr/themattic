export const rovePages = [
  "Rentals",
  "Rental",
  "Trips",
  "Blog",
  "Category",
  "Post",
  "Settings",
  "Notifications",
  "Board",
  "Thread",
] as const;
export type RovePage = (typeof rovePages)[number];
export const chartCategories = [
  "area",
  "bar",
  "line",
  "pie",
  "radar",
  "radial",
  "tooltip",
] as const;
export function demoRoute(raw: string, pages: string[]) {
  const [page, detail, extra] = raw.split("/");
  if (!pages.includes(page)) return "Overview";
  if (
    detail &&
    !extra &&
    page === "Charts" &&
    (chartCategories as readonly string[]).includes(detail)
  )
    return page + "/" + detail;
  if (
    detail &&
    !extra &&
    ["Rental", "Category", "Post", "Thread", "Settings"].includes(page) &&
    /^[a-z0-9-]{1,60}$/.test(detail)
  )
    return page + "/" + detail;
  return page;
}
