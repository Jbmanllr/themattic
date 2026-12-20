import zoneDefaultsData from "./zone-defaults.json" with { type: "json" }

export const zones = [
  "page",
  "dialog",
  "menu",
  "card",
  "sidebar",
  "selected",
  "tooltip",
] as const
export type Surface = (typeof zones)[number]
export type DerivedSurface = Exclude<Surface, "page">
export const derivedZones: readonly DerivedSurface[] = zones.filter(
  (z): z is DerivedSurface => z !== "page"
)
export type PlanScope = Surface | "all"

export const roles = [
  "surface",
  "control",
  "hover",
  "ink",
  "muted",
  "border",
  "primary",
  "actionHover",
  "onPrimary",
  "text",
  "field",
  "fieldEdge",
  "fieldHover",
  "ring",
  "active",
] as const
export type Role = (typeof roles)[number]

export const originNames = ["base", "accent", ...roles] as const
export type Origin = (typeof originNames)[number]

export const surfaces: Record<Surface, string> = {
  page: "Page",
  dialog: "Dialog",
  menu: "Menu",
  card: "Card",
  sidebar: "Sidebar",
  selected: "Selection",
  tooltip: "Tooltip",
}

export const labels: Record<Role, string> = {
  surface: "Surface",
  control: "Control",
  hover: "Control hover",
  ink: "Control foreground",
  muted: "Muted foreground",
  border: "Border",
  primary: "Primary",
  actionHover: "Primary hover",
  onPrimary: "Primary foreground",
  text: "Foreground",
  field: "Field",
  fieldEdge: "Field border",
  fieldHover: "Field border on hover",
  ring: "Ring",
  active: "Accent",
}

export const origins: Record<Origin, string> = {
  base: "Page base",
  accent: "Accent input",
  ...labels,
}

export function roleToKebab(role: Role): string {
  return role.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())
}

export function zoneKey(zone: Surface | "custom", key: Role): string {
  return "tm-zone-" + zone + "-" + roleToKebab(key)
}

/**
 * CSS-only role outside computed Surface plan rows, allowing outline borders
 * to override a Surface edge before falling back to `--_tm-zone-border`.
 */
export const EXTRA_ZONE_ROLES = ["outline-edge"] as const

export const zoneRoleNames: readonly string[] = [
  ...roles.map(roleToKebab),
  ...EXTRA_ZONE_ROLES,
]

export const { zoneDefaults, zoneRoles, zoneOverrides } = zoneDefaultsData

const zoneNames = [...zones, "custom"] as const
const perZoneTokenKeySet: ReadonlySet<string> = new Set(
  zoneNames.flatMap((zone) =>
    zoneRoleNames.map((role) => `tm-zone-${zone}-${role}`)
  )
)

/**
 * Direct `--tm-zone-*` override targets from `zone-defaults.json#zoneOverrides`
 * that do not belong to a per-Surface `tm-zone-<surface>-<role>` slot.
 */
export const DIRECT_ZONE_TOKENS: readonly string[] = [
  ...new Set(
    Object.values(zoneOverrides).filter(
      (target) => !perZoneTokenKeySet.has(target)
    )
  ),
]

const zoneSet: ReadonlySet<string> = new Set(zones)
function isSurface(value: string): value is Surface {
  return zoneSet.has(value)
}

const surfaceTargetPattern = /^tm-zone-([a-z-]+)-surface$/

/**
 * Map from Surface background token names (derived from
 * `zone-defaults.json#zoneOverrides`) to their canonical `Surface` name.
 */
export const surfaceByToken: Readonly<Record<string, Surface>> =
  Object.fromEntries(
    Object.entries(zoneOverrides).flatMap(([token, target]) => {
      const match = surfaceTargetPattern.exec(target)
      const zone = match?.[1]
      return zone && isSurface(zone) ? [[token, zone]] : []
    })
  )

/**
 * Map from backdrop token names to their canonical `Surface` name for
 * contextual surface adaptation (`surfaceByToken` plus `accent` -> `selected`).
 */
export const backdropSurfaceByToken: Readonly<Record<string, Surface>> = {
  ...surfaceByToken,
  accent: "selected",
}

const primaryTokenBySurface = new Map<Surface, string>()
for (const [token, zone] of Object.entries(surfaceByToken)) {
  const existing = primaryTokenBySurface.get(zone)
  if (!existing || (existing.startsWith("tm-") && !token.startsWith("tm-"))) {
    primaryTokenBySurface.set(zone, token)
  }
}

const roleByKebab = new Map<string, Role>(
  roles.map((role) => [roleToKebab(role), role])
)

const derivedPageCompiledKeys: Partial<Record<Role, string>> = {}
const pageSurfaceToken = primaryTokenBySurface.get("page")
if (pageSurfaceToken) {
  derivedPageCompiledKeys.surface = pageSurfaceToken
}
for (const [token, kebab] of Object.entries(zoneRoles)) {
  const role = roleByKebab.get(kebab)
  if (role) derivedPageCompiledKeys[role] = token
}

export const pageCompiledKeys: Readonly<Partial<Record<Role, string>>> =
  derivedPageCompiledKeys

export const compiledSurfaceFillKeys: readonly (readonly [Surface, string])[] =
  derivedZones.flatMap((zone) => {
    const token = primaryTokenBySurface.get(zone)
    return token ? [[zone, token] as const] : []
  })

export const surfaceBorderZones = ["card", "dialog", "menu"] as const
