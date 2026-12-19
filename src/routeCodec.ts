export const primaryPages = [
  "Overview",
  "Primitives",
  "Charts",
  "Colors",
] as const
export type PrimaryDemoPage = (typeof primaryPages)[number]

export const coreCheckPages = ["Motifs", "Overrides"] as const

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
] as const
export type RovePage = (typeof rovePages)[number]

export const examplePages = [
  "Issues",
  "Agent",
  "Mail",
  "Dashboard",
  "Operations",
  "Reports",
  "Music",
  "Video",
  "Catalog",
  "Product",
  ...rovePages,
  "Marketing",
  "FAQ",
  "Cards",
  "Typography",
  "Application",
] as const

export const allDemoPages = [
  ...primaryPages,
  ...coreCheckPages,
  ...examplePages,
] as const
export type DemoPage = (typeof allDemoPages)[number]
export type SecondaryDemoPage = Exclude<DemoPage, PrimaryDemoPage>

export type DemoNavGroup = {
  readonly title: string
  readonly pages: readonly SecondaryDemoPage[]
}

export const demoNavGroups: readonly DemoNavGroup[] = [
  { title: "Workspaces", pages: ["Issues", "Agent", "Mail"] },
  { title: "Dashboards", pages: ["Dashboard", "Operations", "Reports"] },
  { title: "Media", pages: ["Music", "Video"] },
  { title: "Commerce", pages: ["Catalog", "Product"] },
  { title: "Travel", pages: ["Rentals", "Rental", "Trips"] },
  { title: "Journal", pages: ["Blog", "Category", "Post"] },
  { title: "Account", pages: ["Settings", "Notifications"] },
  { title: "Community", pages: ["Board", "Thread"] },
  { title: "Web & support", pages: ["Marketing", "FAQ"] },
  { title: "Building blocks", pages: ["Cards", "Typography", "Application"] },
  { title: "Core checks", pages: ["Motifs", "Overrides"] },
]

export const chartCategories = [
  "area",
  "bar",
  "line",
  "pie",
  "radar",
  "radial",
  "tooltip",
] as const
export type ChartCategory = (typeof chartCategories)[number]

export const slugPages = [
  "Rental",
  "Category",
  "Post",
  "Thread",
  "Settings",
] as const

export type StudioPanel = "surfaces" | "materials"

export type StudioTarget =
  | { kind: "themes" }
  | { kind: "demo"; page: DemoPage; route: string; detail?: string }

export type ParsedStudioLocation = {
  target: StudioTarget
  panel: StudioPanel | null
  canonicalUrl: string
  needsReplace: boolean
}

export type ParsedPreviewRoute = {
  page: DemoPage
  route: string
  detail?: string
}

const SLUG_RE = /^[a-z0-9-]{1,60}$/

const pageByLower = new Map<string, DemoPage>(
  allDemoPages.map((page) => [page.toLowerCase(), page])
)
const rovePageSet = new Set<string>(rovePages)
const chartCategorySet = new Set<string>(chartCategories)
const slugPageSet = new Set<string>(slugPages)

export const pageTitles: Record<DemoPage, string> = {
  Overview: "Overview",
  Primitives: "Primitives",
  Charts: "Charts",
  Colors: "Colors",
  Motifs: "Motifs & segmented",
  Overrides: "Local overrides",
  Issues: "Issue tracker",
  Agent: "AI agent",
  Mail: "Mail",
  Dashboard: "Dashboard",
  Operations: "Dispatch map",
  Reports: "Studio finances",
  Music: "Music",
  Video: "Video",
  Catalog: "Shop catalog",
  Product: "Product detail",
  Rentals: "Rental map",
  Rental: "Rental details",
  Trips: "My trips",
  Blog: "Blog",
  Category: "Category",
  Post: "Blog post",
  Settings: "User settings",
  Notifications: "Notifications",
  Board: "Discussion board",
  Thread: "Thread",
  Marketing: "Marketing",
  FAQ: "Help & FAQ",
  Cards: "Cards",
  Typography: "Typography",
  Application: "Application",
}

const overviewTarget: StudioTarget = {
  kind: "demo",
  page: "Overview",
  route: "Overview",
}

export function isDemoPage(value: string): value is DemoPage {
  return pageByLower.has(value.toLowerCase())
}

export function isRovePage(value: string): value is RovePage {
  return rovePageSet.has(value)
}

export function isChartCategory(
  value: string | undefined
): value is ChartCategory {
  return typeof value === "string" && chartCategorySet.has(value)
}

export function parsePanelParam(search: string): StudioPanel | null {
  const raw = new URLSearchParams(search).get("panel")?.toLowerCase()
  if (raw === "surfaces" || raw === "materials") return raw
  return null
}

function panelQuery(panel: StudioPanel | null): string {
  return panel ? `?panel=${panel}` : ""
}

function parseDetail(page: DemoPage, rawDetail: string): string | undefined {
  const lower = rawDetail.toLowerCase()
  if (page === "Charts") {
    return chartCategorySet.has(lower) ? lower : undefined
  }
  if (slugPageSet.has(page)) {
    return SLUG_RE.test(lower) ? lower : undefined
  }
  return undefined
}

/**
 * Strictly parses a raw route string (path segment, legacy hash body, or
 * postMessage payload) into a canonical StudioTarget, or null if unknown.
 */
export function parseStudioTarget(raw: string): StudioTarget | null {
  const trimmed = raw.replace(/^\/+|\/+$/g, "")
  if (!trimmed) return overviewTarget
  const segments = trimmed.split("/")
  const first = segments[0]?.toLowerCase() ?? ""
  if (first === "themes") {
    return segments.length === 1 ? { kind: "themes" } : null
  }
  const page = pageByLower.get(first)
  if (!page) return null
  if (segments.length === 2) {
    const detail = parseDetail(page, segments[1])
    if (detail) {
      return { kind: "demo", page, detail, route: `${page}/${detail}` }
    }
  }
  // Unknown or extra sub-segments on a valid demo page normalize back to the
  // canonical base page so parseStudioLocation replaces the URL consistently.
  return { kind: "demo", page, route: page }
}

/**
 * Formats a StudioTarget or route string (e.g. "Overview", "Themes",
 * "Charts/area", "Rental/villa-sol") as a canonical lowercase clean path.
 */
export function formatStudioPath(targetOrRoute: StudioTarget | string): string {
  const target =
    typeof targetOrRoute === "string"
      ? (parseStudioTarget(targetOrRoute) ?? overviewTarget)
      : targetOrRoute
  if (target.kind === "themes") return "/themes"
  if (target.page === "Overview") return "/"
  const base = "/" + target.page.toLowerCase()
  return target.detail ? `${base}/${target.detail}` : base
}

/**
 * Formats a Studio URL preserving `?panel=surfaces|materials` when present.
 */
export function formatStudioUrl(
  targetOrRoute: StudioTarget | string,
  search = ""
): string {
  const path = formatStudioPath(targetOrRoute)
  return path + panelQuery(parsePanelParam(search))
}

/**
 * Parses `window.location` parts into canonical Studio state, handling:
 * - One-way migration from legacy `#Route` bookmarks (`/#Themes` -> `/themes`)
 * - Case-insensitive clean paths (`/Overview` -> `/`, `/Charts/Area` -> `/charts/area`)
 * - Preservation of `?panel=surfaces|materials`
 */
export function parseStudioLocation({
  pathname,
  search,
  hash,
}: {
  pathname: string
  search: string
  hash: string
}): ParsedStudioLocation {
  const panel = parsePanelParam(search)
  const query = panelQuery(panel)

  const rawHash = hash.startsWith("#") ? hash.slice(1) : hash
  if (rawHash) {
    const fromHash = parseStudioTarget(rawHash)
    if (fromHash) {
      const canonicalUrl = formatStudioPath(fromHash) + query
      return {
        target: fromHash,
        panel,
        canonicalUrl,
        needsReplace: true,
      }
    }
  }

  const normalizedPathname = pathname === "/index.html" ? "/" : pathname || "/"
  const parsed = parseStudioTarget(normalizedPathname)
  const target = parsed ?? overviewTarget
  const canonicalPath = formatStudioPath(target)
  const canonicalUrl = canonicalPath + query
  const needsReplace =
    pathname !== canonicalPath || (panel !== null && search !== query)

  return {
    target,
    panel,
    canonicalUrl,
    needsReplace,
  }
}

export function formatPreviewUrl(route: string): string {
  const target = parseStudioTarget(route)
  if (!target || target.kind === "themes") return "/preview.html?overview"
  const slug = target.detail
    ? `${target.page.toLowerCase()}/${target.detail}`
    : target.page.toLowerCase()
  return `/preview.html?${slug}`
}

export function parsePreviewSearch(search: string): ParsedPreviewRoute {
  const raw = search.startsWith("?") ? search.slice(1) : search
  const target = parseStudioTarget(raw)
  if (!target || target.kind === "themes") {
    return { page: "Overview", route: "Overview" }
  }
  return target.detail
    ? { page: target.page, detail: target.detail, route: target.route }
    : { page: target.page, route: target.route }
}

export function studioDocumentTitle(
  targetOrRoute: StudioTarget | string
): string {
  const target =
    typeof targetOrRoute === "string"
      ? (parseStudioTarget(targetOrRoute) ?? overviewTarget)
      : targetOrRoute
  if (target.kind === "themes") return "Themes · Themattic"
  if (target.page === "Overview") {
    return "Themattic — Theme Studio for shadcn/ui"
  }
  return `${pageTitles[target.page]} · Themattic`
}
