import {
  roleToKebab,
  roles as chromaRoles,
  zoneRoles,
  zones,
} from "@themattic/theme"

/**
 * @typedef {"panel" | "shadow-only" | "custom" | "zone-only"} SurfaceChrome
 */

/**
 * Canonical Surface host descriptor shared between Surface CSS scoping
 * (`zones.mjs`) and panel chrome transforms (`surfaces.mjs`).
 *
 * @typedef {object} SurfaceHost
 * @property {string} zone
 * @property {string} selector
 * @property {string} [owner]
 * @property {SurfaceChrome} chrome
 * @property {string} [extraClass]
 * @property {string} [radiusToken]
 * @property {string} [paddingToken]
 * @property {string} [shadowToken]
 * @property {string} [borderToken]
 * @property {string} [note]
 */

// These are component boundaries, not ancestor selectors. A portalled menu
// starts its own context just like a menu nested directly in a card.
/** @type {readonly SurfaceHost[]} */
export const SURFACE_HOSTS = Object.freeze([
  // page (2 zone-only hosts)
  { zone: "page", selector: ":root", chrome: "zone-only" },
  {
    zone: "page",
    selector: "sidebar-inset",
    owner: "SidebarInset",
    chrome: "zone-only",
  },
  // dialog (4 panel hosts)
  {
    zone: "dialog",
    selector: "dialog-content",
    owner: "DialogContent",
    chrome: "panel",
  },
  {
    zone: "dialog",
    selector: "alert-dialog-content",
    owner: "AlertDialogContent",
    chrome: "panel",
  },
  {
    zone: "dialog",
    selector: "drawer-popup",
    owner: "DrawerContent",
    chrome: "panel",
  },
  {
    zone: "dialog",
    selector: "sheet-content",
    owner: "SheetContent",
    chrome: "panel",
  },
  // menu (12 hosts)
  {
    zone: "menu",
    selector: "select-content",
    owner: "SelectContent",
    chrome: "panel",
  },
  {
    zone: "menu",
    selector: "popover-content",
    owner: "PopoverContent",
    chrome: "panel",
    radiusToken: "popover",
    paddingToken: "popover",
  },
  {
    zone: "menu",
    selector: "combobox-content",
    owner: "ComboboxContent",
    chrome: "panel",
  },
  {
    zone: "menu",
    selector: "hover-card-content",
    owner: "HoverCardContent",
    chrome: "panel",
    radiusToken: "hover-card",
    paddingToken: "popover",
  },
  {
    zone: "menu",
    selector: "dropdown-menu-content",
    owner: "DropdownMenuContent",
    chrome: "panel",
    borderToken: "dropdown",
  },
  {
    zone: "menu",
    selector: "dropdown-menu-sub-content",
    owner: "DropdownMenuSubContent",
    chrome: "panel",
    shadowToken: "submenu",
  },
  {
    zone: "menu",
    selector: "context-menu-content",
    owner: "ContextMenuContent",
    chrome: "panel",
  },
  {
    zone: "menu",
    selector: "context-menu-sub-content",
    owner: "ContextMenuSubContent",
    chrome: "shadow-only",
    shadowToken: "submenu",
    note: "Delegates base menu chrome to ContextMenuContent and overrides only shadow-lg; adding tm-menu here would duplicate it through cn().",
  },
  {
    zone: "menu",
    selector: "menubar-content",
    owner: "MenubarContent",
    chrome: "panel",
  },
  {
    zone: "menu",
    selector: "menubar-sub-content",
    owner: "MenubarSubContent",
    chrome: "panel",
    shadowToken: "submenu",
  },
  {
    zone: "menu",
    selector: "navigation-menu-content",
    owner: "NavigationMenuContent",
    chrome: "zone-only",
    note: "Viewport-delegated to NavigationMenuPositioner (.tm-navigation-popup): @base-ui/react@1.9.0 exposes no viewport prop or data-viewport state, stock NavigationMenu unconditionally mounts NavigationMenuPositioner, and NavigationMenuPrimitive.Content always portals into the viewport. Stock group-data-[viewport=false]/navigation-menu:* classes are unreachable Radix carryover.",
  },
  {
    zone: "menu",
    selector: ".tm-navigation-popup",
    owner: "NavigationMenuPositioner",
    chrome: "panel",
    extraClass: "tm-navigation-popup",
    radiusToken: "navigation",
    shadowToken: "navigation",
  },
  // card (1 panel host)
  { zone: "card", selector: "card", owner: "Card", chrome: "panel" },
  // sidebar (1 zone-only host spanning 2 slots)
  {
    zone: "sidebar",
    selector: "sidebar",
    owner: "Sidebar",
    chrome: "zone-only",
    note: "Sidebar container keeps stock layout/floating chrome; menu items are styled via sidebarMenuButtonVariants/base.",
  },
  {
    zone: "sidebar",
    selector: "sidebar-inner",
    owner: "Sidebar",
    chrome: "zone-only",
  },
  // selected (1 custom host)
  {
    zone: "selected",
    selector: '[data-slot="table-row"][data-state="selected"]',
    owner: "TableRow",
    chrome: "custom",
  },
  // tooltip (1 custom host)
  {
    zone: "tooltip",
    selector: "tooltip-content",
    owner: "TooltipContent",
    chrome: "custom",
  },
])

// CSS-only role outside @themattic/theme's computed chroma rows, allowing
// outline borders to override a surface edge before falling back to --_tm-zone-border.
const EXTRA_CSS_ROLES = ["outline-edge"]

const VALID_CHROME_MODES = new Set([
  "panel",
  "shadow-only",
  "custom",
  "zone-only",
])

const zoneNames = [...zones, "custom"]

const zoneRoleNames = [
  ...new Set([
    ...Object.values(zoneRoles),
    ...chromaRoles.map(roleToKebab),
    ...EXTRA_CSS_ROLES,
  ]),
]

/**
 * Validate a Surface host table against `@themattic/theme`'s canonical `zones`
 * plus opt-in `custom`, and build per-zone and per-owner indices.
 *
 * @param {readonly SurfaceHost[]} hosts
 * @returns {{
 *   byZone: Map<string, SurfaceHost[]>,
 *   byOwner: Map<string, SurfaceHost>,
 * }}
 */
export function validateSurfaceHosts(hosts) {
  /** @type {Map<string, SurfaceHost[]>} */
  const byZone = new Map(zoneNames.map((name) => [name, []]))
  /** @type {Map<string, SurfaceHost>} */
  const byOwner = new Map()

  for (const host of hosts) {
    if (host.zone === "custom") {
      throw new Error(
        `Surface zone "custom" is opt-in only and cannot declare automatic host "${host.selector}"`
      )
    }
    const bucket = byZone.get(host.zone)
    if (!bucket) {
      throw new Error(
        `Unexpected surface host zone "${host.zone}" not in @themattic/theme zones`
      )
    }
    if (!VALID_CHROME_MODES.has(host.chrome)) {
      throw new Error(
        `Invalid surface chrome mode "${host.chrome}" for "${host.selector}"`
      )
    }
    if (host.chrome !== "zone-only") {
      if (!host.owner) {
        throw new Error(
          `Transformed surface host "${host.selector}" (${host.chrome}) must declare an owner`
        )
      }
      if (byOwner.has(host.owner)) {
        throw new Error(
          `Duplicate transformed surface host owner "${host.owner}"`
        )
      }
      byOwner.set(host.owner, host)
    }
    bucket.push(host)
  }

  for (const name of zones) {
    if ((byZone.get(name)?.length ?? 0) === 0) {
      throw new Error(
        `Missing component host mapping for surface zone "${name}"`
      )
    }
  }

  return { byZone, byOwner }
}

// Fail closed at module load if @themattic/theme adds or removes a surface zone
// or if SURFACE_HOSTS declares conflicting transformed owners.
const { byZone: surfaceHostsByZone, byOwner: surfaceHostByOwner } =
  validateSurfaceHosts(SURFACE_HOSTS)

export { surfaceHostByOwner }

// Unset public tokens invalidate just the private alias. Utilities keep their
// original fallback in that case, including mode-specific and alpha values.
export function zoneCss() {
  const rules = zoneNames.map((name) => {
    const hosts = surfaceHostsByZone.get(name) ?? []
    const targets = hosts.map((host) =>
      /^[a-z]/.test(host.selector)
        ? '[data-slot="' + host.selector + '"]'
        : host.selector
    )
    const automatic = targets.length
      ? ":where(" + targets.join(", ") + "):not([data-tm-surface]),\n  "
      : ""
    const vars = zoneRoleNames.map(
      (role) =>
        "    --_tm-zone-" + role + ": var(--tm-zone-" + name + "-" + role + ");"
    )
    return (
      "  " +
      automatic +
      '[data-tm-surface="' +
      name +
      '"] {\n' +
      vars.join("\n") +
      "\n  }"
    )
  })
  return (
    "@layer components {\n" +
    rules.join("\n") +
    `
  :where([data-tm-surface]) {
    background-color: var(--_tm-zone-surface, transparent);
    color: var(--_tm-zone-text, inherit);
  }
  :where([data-slot="table-row"][data-state="selected"]) {
    color: var(--_tm-zone-text, inherit);
  }
}`
  )
}

/**
 * @param {string | undefined} role
 * @param {string} fallback
 */
function zone(role, fallback) {
  return role ? "var(--_tm-zone-" + role + "," + fallback + ")" : fallback
}

/**
 * @param {string} name
 * @param {string} fallback
 */
export function semantic(name, fallback) {
  const mapped = Object.hasOwn(zoneRoles, name)
    ? /** @type {Record<string, string>} */ (zoneRoles)[name]
    : undefined
  return zone(mapped, fallback)
}

/**
 * @param {string} family
 * @param {string} prop
 * @param {string} fallback
 */
export function hoverColor(family, prop, fallback) {
  if (family === "primary")
    return zone(prop === "bg" ? "action-hover" : "on-primary", fallback)
  if (family === "neutral" || family === "secondary")
    return zone(prop === "bg" ? "hover" : "ink", fallback)
  return fallback
}
