import {
  chartCategories,
  parseStudioTarget,
  rovePages,
  type RovePage,
} from "./routeCodec.ts"

export { chartCategories, rovePages, type RovePage }

export function demoRoute(raw: string, allowedPages?: readonly string[]) {
  const parsed = parseStudioTarget(raw)
  if (!parsed || parsed.kind !== "demo") return "Overview"
  if (allowedPages && !allowedPages.includes(parsed.page)) return "Overview"
  return parsed.route
}
