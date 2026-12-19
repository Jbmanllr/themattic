import { roles as chromaRoles, zoneRoles, zones } from "@themattic/theme"

/**
 * Convert a camelCase chroma role name (e.g. `fieldEdge`) into its CSS token
 * segment (`field-edge`), matching `@themattic/theme`'s `zoneKey`.
 *
 * @param {string} role
 */
const toKebab = (role) => role.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())

// These are component boundaries, not ancestor selectors. A portalled menu
// starts its own context just like a menu nested directly in a card.
/** @type {Record<string, readonly string[]>} */
const SURFACE_SLOTS = {
  page: [":root", "sidebar-inset"],
  dialog: [
    "dialog-content",
    "alert-dialog-content",
    "drawer-content",
    "sheet-content",
  ],
  menu: [
    "select-content",
    "popover-content",
    "combobox-content",
    "hover-card-content",
    "dropdown-menu-content",
    "dropdown-menu-sub-content",
    "context-menu-content",
    "context-menu-sub-content",
    "menubar-content",
    "menubar-sub-content",
    "navigation-menu-content",
    ".tm-navigation-popup",
  ],
  card: ["card"],
  sidebar: ["sidebar", "sidebar-inner"],
  selected: ['[data-slot="table-row"][data-state="selected"]'],
  tooltip: ["tooltip-content"],
  custom: [],
}

// CSS-only role outside @themattic/theme's computed chroma rows, allowing
// outline borders to override a surface edge before falling back to --_tm-zone-border.
export const EXTRA_CSS_ROLES = ["outline-edge"]

export const zoneNames = [...zones, "custom"]

export const zoneRoleNames = [
  ...new Set([
    ...Object.values(zoneRoles),
    ...chromaRoles.map(toKebab),
    ...EXTRA_CSS_ROLES,
  ]),
]

// Fail closed if @themattic/theme adds or removes a surface zone without updating slots.
const expectedZoneSet = new Set(zoneNames)
for (const name of zoneNames) {
  if (!Object.hasOwn(SURFACE_SLOTS, name)) {
    throw new Error(`Missing component slot mapping for surface zone "${name}"`)
  }
}
for (const name of Object.keys(SURFACE_SLOTS)) {
  if (!expectedZoneSet.has(name)) {
    throw new Error(
      `Unexpected surface slot mapping "${name}" not in @themattic/theme zones`
    )
  }
}

// Unset public tokens invalidate just the private alias. Utilities keep their
// original fallback in that case, including mode-specific and alpha values.
export function zoneCss() {
  const rules = zoneNames.map((name) => {
    const hosts = SURFACE_SLOTS[name]
    const targets = hosts.map((host) =>
      /^[a-z]/.test(host) ? '[data-slot="' + host + '"]' : host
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
export function zone(role, fallback) {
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
