import defaults from "./zone-defaults.json" with { type: "json" };
const { zoneRoles } = defaults;

// These are component boundaries, not ancestor selectors. A portalled menu
// starts its own context just like a menu nested directly in a card.
const slots = {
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
};
const roles = [
  ...new Set([
    ...Object.values(zoneRoles),
    "surface",
    "hover",
    "action-hover",
    "field",
    "field-hover",
    "outline-edge",
  ]),
];

// Unset public tokens invalidate just the private alias. Utilities keep their
// original fallback in that case, including mode-specific and alpha values.
export function zoneCss() {
  const rules = Object.entries(slots).map(([name, hosts]) => {
    const targets = hosts.map((host) =>
      /^[a-z]/.test(host) ? '[data-slot="' + host + '"]' : host,
    );
    const automatic = targets.length
      ? ":where(" + targets.join(", ") + "):not([data-tm-surface]),\n  "
      : "";
    const vars = roles.map(
      (role) =>
        "    --_tm-zone-" +
        role +
        ": var(--tm-zone-" +
        name +
        "-" +
        role +
        ");",
    );
    return (
      "  " +
      automatic +
      '[data-tm-surface="' +
      name +
      '"] {\n' +
      vars.join("\n") +
      "\n  }"
    );
  });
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
  );
}

export function zone(role, fallback) {
  return role ? "var(--_tm-zone-" + role + "," + fallback + ")" : fallback;
}

export function semantic(name, fallback) {
  return zone(zoneRoles[name], fallback);
}

export function hoverColor(family, prop, fallback) {
  if (family === "primary")
    return zone(prop === "bg" ? "action-hover" : "on-primary", fallback);
  if (family === "neutral" || family === "secondary")
    return zone(prop === "bg" ? "hover" : "ink", fallback);
  return fallback;
}
