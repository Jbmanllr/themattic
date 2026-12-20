import {
  NO_SHADOW_UTILITY,
  hoverUtility,
  parseColorToken,
  shadowUtility,
  typed,
  unit,
  v,
} from "./css-helpers.mjs"
import { gx, gy, px, py, times } from "./spacing.mjs"
import { hoverColor, semantic } from "./zones.mjs"

// Prepared once for the pinned Base stock. The consumer sees ordinary utilities.
/** @param {string} role */
const radius = (role) => v(role + "-radius", v("control-radius"))
const svg = "[&_svg:not([class*='size-'])]:size-"

/**
 * @param {import("./token-plan.mjs").TokenPlan} plan
 * @param {string} role
 * @param {string | undefined} variant
 */
function hover(plan, role, variant) {
  const id = role === "toggle" ? role : "button-" + variant
  const family =
    variant === undefined || ["outline", "ghost"].includes(variant)
      ? "neutral"
      : variant
  plan.replace(/(^|.*:)hover:(bg|text)-([^\s]+)$/, (_, prefix, prop, color) => {
    const fallback = parseColorToken(color)
    const contextual = hoverColor(family, prop, fallback)
    const surface =
      family === "secondary" && prop === "bg"
        ? "var(--_tm-pressed-hover," + contextual + ")"
        : contextual
    return hoverUtility(prefix, prop, id, "action-" + family, surface)
  })
}

/**
 * @param {string} role
 * @param {string} kind
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
function actionSize(role, kind, plan) {
  const button = role === "button"
  const icon = kind.startsWith("icon")
  const size = kind.replace(/^icon-?|^default$/, "")
  const suffix = size ? "-" + size : ""
  const height = v(
    role + "-height" + suffix,
    v("control-height" + suffix, suffix ? undefined : v("control-base-height"))
  )
  /**
   * @param {string} name
   * @param {string} fallback
   */
  const select = (name, fallback) =>
    suffix ? v(role + "-" + name + suffix, fallback) : fallback
  const compact = size === "xs" || size === "sm"
  const natural = compact
    ? v("action-radius" + suffix, v("control-radius"))
    : v("control-radius")
  const corner = select("radius", v(role + "-radius", natural))
  const outer = select(
    "radius",
    v(role + "-radius", v(role + "-group-radius", v("control-radius")))
  )

  plan.replaceOrAdd(
    icon ? /^size-\d+$/ : /^h-\d+$/,
    (icon ? "size" : "h") + "-[" + height + "]"
  )
  plan.replaceOrAdd(
    /^rounded-\[min\(var\(--radius-md\),\d+px\)\]$/,
    "rounded-[" + corner + "]"
  )

  plan.add("[--_tm-action-outer:" + outer + "]")

  if (button && compact) {
    plan.replaceOrAdd(
      "in-data-[slot=button-group]:rounded-lg",
      "in-data-[slot=button-group]:rounded-[" +
        select(
          "radius",
          v(
            "button-radius",
            v("group-radius" + suffix, "var(--_tm-action-outer)")
          )
        ) +
        "]"
    )
  }

  const iconKind = icon ? "icon" : role
  const iconSize = v(
    iconKind + "-svg" + suffix,
    unit(
      icon
        ? size === "xs"
          ? 3
          : 4
        : size === "xs"
          ? 3
          : size === "sm"
            ? 3.5
            : 4
    )
  )
  plan.replaceOrAdd(
    /^\[&_svg:not\(\[class\*='size-'\]\)\]:size-[\d.]+$/,
    svg + "[" + iconSize + "]"
  )

  if (icon) return

  /**
   * @param {string} key
   * @param {string} fallback
   */
  const family = (key, fallback) =>
    suffix ? v("action-" + key + suffix, fallback) : fallback
  const pad = select(
    "padding",
    v(
      role + "-padding",
      v(role + "-base-padding", family("padding", v("action-padding")))
    )
  )
  const cut = v("action-inset" + suffix, times(px, size === "sm" ? 1 : 0.5))
  const edge = "max(0px,calc(" + pad + "_-_" + cut + "))"

  plan.replaceOrAdd(/^px-[\d.]+$/, "px-[" + pad + "]")
  plan.replaceOrAdd(
    /^has-data-\[icon=inline-end\]:pr-[\d.]+$/,
    "has-data-[icon=inline-end]:pr-[" + edge + "]"
  )
  plan.replaceOrAdd(
    /^has-data-\[icon=inline-start\]:pl-[\d.]+$/,
    "has-data-[icon=inline-start]:pl-[" + edge + "]"
  )

  if (button) {
    if (!compact) {
      plan.replaceOrAdd(
        /^gap-[\d.]+$/,
        "gap-[" + v("button-gap", times(gx, 1.5)) + "]"
      )
    } else if (!plan.has("gap-1")) {
      plan.add("gap-1")
    }
  } else {
    plan.replaceOrAdd(/^min-w-\d+$/, "min-w-[" + height + "]")
    plan.add(
      "[--_tm-joined-padding:" +
        select(
          "padding",
          v("toggle-padding", v("toggle-group-padding", times(px, 2)))
        ) +
        "]"
    )
  }

  if (suffix) {
    /**
     * @param {string} key
     * @param {string} local
     */
    const metric = (key, local) =>
      select(key, v(role + "-" + key, family(key, "var(--_tm-" + local + ")")))
    const leading = compact
      ? select(
          "leading",
          v(
            role + "-leading",
            v(
              "action-leading" + suffix,
              button
                ? v("action-button-leading" + suffix, "inherit")
                : "inherit"
            )
          )
        )
      : metric("leading", "leading")
    plan.replaceOrAdd(
      /^text-(?:xs|\[0\.8rem\])$/,
      typed(metric("size", "type"), leading)
    )
  }
}

/**
 * @param {string} role
 * @param {string} key
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
function groupClasses(role, key, plan) {
  const base = radius(role)
  const outer = "var(--_tm-action-outer," + base + ")"
  if (key === "ButtonGroupText/cn") {
    plan.replace("rounded-lg", "rounded-[" + base + "]")
    plan.replace(
      "bg-muted",
      "bg-[color:" + v("button-group-fill", "var(--muted)") + "]"
    )
    plan.replace(
      "text-sm",
      typed(v("action-size", "var(--text-sm)"), v("action-leading", "20px"))
    )
    plan.replace(
      "font-medium",
      "font-[number:" + v("action-weight", "500") + "]"
    )
    plan.replace(svg + "4", svg + "[" + v("button-svg", unit(4)) + "]")
    plan.add(
      "[text-transform:" + v("action-case", "none") + "]",
      "border-[color:" +
        v("button-group-border", "var(--_tm-zone-border,var(--border))") +
        "]",
      "border-b-[color:" +
        v(
          "button-group-bottom",
          v("button-group-border", "var(--_tm-zone-border,var(--border))")
        ) +
        "]",
      shadowUtility("action-outline")
    )
    return
  }
  if (key === "ToggleGroup/cn") {
    const rest = "var(--_tm-group-radius," + base + ")"
    plan.replace(
      "gap-[--spacing(var(--gap))]",
      "gap-[var(--_tm-segment-gap," +
        times(gy, "var(--gap)") +
        "_" +
        times(gx, "var(--gap)") +
        ")]"
    )
    plan.replace("rounded-lg", ["tm-toggle-group", "rounded-[" + rest + "]"])
    plan.replace(
      /^(.*)rounded-\[min\(var\(--radius-md\),10px\)\]$/,
      "$1rounded-[" +
        v("toggle-radius-sm", v("toggle-radius", v("action-radius-sm", rest))) +
        "]"
    )
    plan.add(
      "data-[spacing=0]:data-[variant=outline]:" +
        shadowUtility("action-outline")
    )
    return
  }
  if (key === "ToggleGroupItem/cn") {
    const edge =
      "max(0px,calc(var(--_tm-joined-padding)_-_" +
      v("toggle-group-inset", times(px, 0.5)) +
      "))"
    plan.replace(/:px-2$/, ":px-[var(--_tm-joined-padding)]")
    plan.replace(/:(pl|pr)-1\.5$/, ":$1-[" + edge + "]")
    plan.add("group-data-[spacing=0]/toggle-group:shadow-none")
  }
  plan.replace(/rounded-([lrtb])-lg(!?)$/, "rounded-$1-[" + outer + "]$2")
  plan.replace(/rounded-([lrtb])-none$/, "rounded-$1-[var(--_tm-join,0px)]")
  plan.replace(/border-([lt])-0$/, "border-$1-[length:var(--_tm-seam,0px)]")
}

/** @param {import("./token-plan.mjs").TokenPlan} plan */
function switchClasses(plan) {
  const border = "var(--_tm-switch-inner-edge)",
    inset = v("switch-inset", "0px")
  plan.replace(
    "bg-background",
    "bg-[color:" +
      v("thumb-fill", "var(--_tm-zone-surface,var(--background))") +
      "]"
  )
  plan.replace(
    "dark:data-unchecked:bg-foreground",
    "dark:data-unchecked:bg-[color:" +
      v("thumb-fill", "var(--_tm-zone-text,var(--foreground))") +
      "]"
  )
  plan.replace(
    "dark:data-checked:bg-primary-foreground",
    "dark:data-checked:bg-[color:" +
      v("thumb-fill", "var(--_tm-zone-on-primary,var(--primary-foreground))") +
      "]"
  )
  plan.replace("rounded-full", "rounded-[" + v("switch-radius", "9999px") + "]")
  if (plan.has("border") && plan.has("border-transparent")) {
    plan.replace("border", "border-[length:" + border + "]")
    plan.add(
      "data-checked:border-[color:" +
        v("switch-on-border", "transparent") +
        "]",
      "data-unchecked:border-[color:" +
        v("switch-off-border", "transparent") +
        "]",
      shadowUtility("switch")
    )
  }
  plan.replace(
    "data-checked:bg-primary",
    "data-checked:bg-[color:" +
      v("switch-on-fill", "var(--_tm-zone-primary,var(--primary))") +
      "]"
  )
  if (
    plan.has("data-unchecked:bg-input") &&
    plan.has("dark:data-unchecked:bg-input/80")
  ) {
    plan.replace("data-unchecked:bg-input", [
      "tm-switch",
      "data-unchecked:bg-[color:" +
        v(
          "switch-off-fill",
          "var(--_tm-switch-off,var(--_tm-zone-field-edge,var(--input)))"
        ) +
        "]",
    ])
    plan.remove("dark:data-unchecked:bg-input/80")
  }
  plan.replace(
    /^(.*)(default|sm)\]:(h|w)-\[[\d.]+px\]$/,
    (_, prefix, size, axis) =>
      prefix +
      size +
      "]:" +
      axis +
      "-[" +
      v(
        "switch-" +
          (axis === "h" ? "height" : "width") +
          (size === "sm" ? "-sm" : "")
      ) +
      "]"
  )
  plan.replace(
    /^(group-data-\[size=(default|sm)\]\/switch:)size-[34]$/,
    (_, prefix, size) => {
      const suffix = size === "sm" ? "-sm" : "",
        thumb = v("thumb" + suffix)
      return [
        prefix + "h-[" + thumb + "]",
        prefix + "w-[" + v("thumb-width" + suffix, thumb) + "]",
      ]
    }
  )
  plan.replace(
    /^(.*)(default|sm)\]\/switch:data-checked:translate-x-\[calc\(100%-2px\)\]$/,
    (_, prefix, size) =>
      prefix +
      size +
      "]/switch:data-checked:translate-x-[calc(" +
      v("switch-width" + (size === "sm" ? "-sm" : "")) +
      "_-_100%_-_2_*_" +
      border +
      "_-_" +
      inset +
      ")]"
  )
  plan.replace(
    /^(.*)data-unchecked:translate-x-0$/,
    "$1data-unchecked:translate-x-[" + inset + "]"
  )
  if (plan.has("ring-0") && plan.has("transition-transform")) {
    plan.add(
      "shrink-0",
      "not-dark:[background-clip:" + v("thumb-clip", "border-box") + "]",
      shadowUtility("thumb")
    )
  }
}

/**
 * Stock AST class-list transforms for button, toggle, button-group,
 * toggle-group, and switch components.
 *
 * @param {import("./token-plan.mjs").ParsedSite} site
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
export function actionClasses(site, plan) {
  const { role, key, group: part, kind, variant } = site
  if (role === "switch" || role === "button")
    plan.replace(
      "aria-invalid:ring-3",
      "aria-invalid:ring-[length:" + v("action-invalid-width", "3px") + "]"
    )
  if (role === "switch") {
    switchClasses(plan)
    return
  }
  if (role.endsWith("-group")) {
    groupClasses(role.split("-")[0], key, plan)
    return
  }
  if (part === "size") {
    if (kind) actionSize(role, kind, plan)
    return
  }
  const button = role === "button"
  if (part === "base") {
    if (button) {
      if (plan.has("border") && plan.has("border-transparent")) {
        plan.replace(
          "border",
          "border-[length:" + v("control-edge", "1px") + "]"
        )
      }
      plan.replace(
        /^(.*)translate-y-px$/,
        "$1[translate:" + v("button-press", "0_1px") + "]"
      )
      plan.replace(
        "focus-visible:border-ring",
        "focus-visible:border-[color:" +
          v("button-focus-border", "var(--_tm-zone-ring,var(--ring))") +
          "]"
      )
    }
    plan.add(button ? "tm-action" : ["tm-action", "tm-toggle"])
    plan.remove("rounded-lg")
    plan.replace("text-sm", typed("var(--_tm-type)", "var(--_tm-leading)"))
    plan.replace(
      "font-medium",
      "font-[number:" + v("action-weight", "500") + "]"
    )
    plan.replace(
      "bg-clip-padding",
      "[background-clip:" + v("button-clip", "padding-box") + "]"
    )
    plan.remove(svg + "4")
    plan.replace("gap-1", "gap-[" + v("toggle-gap", gx) + "]")
    plan.add(
      "[text-transform:" + v("action-case", "none") + "]",
      "tracking-[" + v("action-tracking", "normal") + "]"
    )
  }
  if (button && part === "variant") {
    if (variant && ["primary", "destructive"].includes(variant)) {
      if (variant === "primary") plan.add("tm-primary")
      plan.add(
        "shadow-[shadow:var(--_tm-press-depth," +
          v(
            "button-" + variant + "-shadow",
            v("control-shadow", NO_SHADOW_UTILITY)
          ) +
          ")]"
      )
    }
    if (variant && ["secondary", "outline"].includes(variant)) {
      plan.add("tm-raised", "shadow-(shadow:--_tm-raised-shadow)")
    }
    if (variant === "secondary") {
      plan.replace(
        /^(.*)bg-secondary$/,
        "$1bg-[color:" +
          v(
            "button-secondary-fill",
            v(
              "action-secondary-fill",
              "var(--_tm-pressed-fill,var(--_tm-frost-control,var(--_tm-zone-control,var(--secondary))))"
            )
          ) +
          "]"
      )
      plan.replace(
        /^(.*)text-secondary-foreground$/,
        "$1text-[color:" +
          v(
            "button-secondary-foreground",
            "var(--_tm-pressed-ink,var(--_tm-zone-ink,var(--secondary-foreground)))"
          ) +
          "]"
      )
      plan.add("tm-secondary", "border-(color:--_tm-raised-border)")
    }
    if (variant === "outline") {
      plan.add(
        "text-[color:" +
          v("button-outline-foreground", "var(--_tm-zone-ink,inherit)") +
          "]"
      )
      plan.replace("border-border", "border-(color:--_tm-raised-border)")
      plan.replace(
        "bg-background",
        "bg-[color:var(--_tm-segment-rest,var(--_tm-frost-outline," +
          v(
            "outline-base",
            "var(--_tm-zone-control,var(--_tm-outline-tint,var(--_tm-outline-fill)))"
          ) +
          "))]"
      )
      plan.replace(
        "hover:bg-muted",
        "hover:bg-[var(--_tm-outline-active,var(--_tm-outline-hover))]"
      )
      plan.add(
        "tm-outline",
        "dark:focus-visible:border-[color:" +
          v("outline-focus", "var(--_tm-zone-ring,var(--ring))") +
          "]"
      )
      plan.remove("dark:border-input")
      plan.remove("dark:bg-input/30")
      plan.remove("dark:hover:bg-input/50")
    }
    if (variant === "ghost") {
      plan.add(
        "text-[color:" +
          v("button-ghost-foreground", "var(--_tm-zone-muted,inherit)") +
          "]"
      )
      plan.replace("hover:bg-muted", [
        "tm-ghost",
        "hover:bg-[var(--_tm-ghost-hover)]",
      ])
      plan.remove("dark:hover:bg-muted/50")
    }
    if (variant === "primary") {
      plan.replace(
        "bg-primary",
        "bg-[color:" +
          v("button-primary", "var(--_tm-zone-primary,var(--primary))") +
          "]"
      )
      plan.replace(
        "text-primary-foreground",
        "text-[color:" +
          v(
            "button-foreground",
            "var(--_tm-zone-on-primary,var(--primary-foreground))"
          ) +
          "]"
      )
    }
    if (variant && ["ghost", "outline"].includes(variant)) {
      plan.replace(
        "aria-expanded:bg-muted",
        "aria-expanded:bg-[color:" +
          v(
            "button-" + variant + "-expanded",
            "var(--_tm-zone-active,var(--muted))"
          ) +
          "]"
      )
    }
    if (variant === "destructive") {
      plan.replace("hover:bg-destructive/20", [
        "tm-destructive",
        "hover:bg-[var(--_tm-destructive-hover)]",
      ])
      plan.replace(
        "bg-destructive/10",
        "bg-[color:var(--_tm-destructive-fill)]"
      )
      plan.remove("dark:bg-destructive/20")
      plan.remove("dark:hover:bg-destructive/30")
    }
    if (variant === "link") {
      plan.add("[text-decoration-line:" + v("link-decoration", "none") + "]")
    }
  }
  if (!button && part === "base") {
    plan.replace(
      /^(?!hover:)(.*):bg-muted$/,
      "$1:bg-[" +
        v("toggle-active-fill", "var(--_tm-zone-active,var(--muted))") +
        "]"
    )
    plan.add(
      "text-[color:" +
        v("toggle-foreground", "var(--_tm-zone-ink,inherit)") +
        "]",
      "aria-pressed:text-[color:" +
        v(
          "toggle-active-foreground",
          v("toggle-foreground", "var(--_tm-zone-text,inherit)")
        ) +
        "]"
    )
  }
  if (!button && part === "variant" && kind === "default") {
    plan.replace(
      "bg-transparent",
      "bg-[color:" +
        v("toggle-fill", "var(--_tm-zone-control,transparent)") +
        "]"
    )
    plan.add(
      "border-[length:" + v("toggle-edge", "0px") + "]",
      "border-[color:" + v("toggle-border", "transparent") + "]",
      shadowUtility("toggle"),
      "aria-pressed:" +
        shadowUtility("toggle-active", v("toggle-shadow", NO_SHADOW_UTILITY))
    )
  }
  if (!button && part === "variant" && variant === "outline") {
    plan.add(shadowUtility("action-outline"))
  }
  hover(plan, role, variant)
}

/**
 * @param {import("./token-plan.mjs").ParsedSite} site
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
export function badgeClasses(site, plan) {
  const { group, kind, variant } = site
  const r = v("badge-radius", "calc(var(--radius)*2.6)")
  plan.replace(
    /rounded-(([lrtb])-)?(lg|md|xl|4xl|full|\[min\(.*?\)\])$/,
    (_, __, side = "") => "rounded-" + (side ? side + "-" : "") + "[" + r + "]"
  )
  plan.replace(
    "text-xs",
    typed(
      v("badge-size", "var(--text-xs)"),
      v("badge-leading", "var(--text-xs--line-height,1.33333)")
    )
  )
  if (group === "base") {
    plan.replace(
      "h-5",
      "h-[" + v("badge-height", "calc(var(--spacing)*5)") + "]"
    )
    plan.replace(
      "px-2",
      "px-[" + v("badge-padding", "calc(" + px + "*2)") + "]"
    )
    plan.replace(
      "font-medium",
      "font-[number:" + v("badge-weight", "500") + "]"
    )
    if (plan.has("border") && plan.has("border-transparent")) {
      plan.replace("border", "border-[length:" + v("badge-edge", "1px") + "]")
    }
    plan.replace(
      "py-0.5",
      "py-[" + v("badge-inset", "calc(" + py + "*0.5)") + "]"
    )
    plan.replace("gap-1", "gap-[" + v("badge-gap", gx) + "]")
    plan.add(
      "[text-transform:" + v("badge-case", "none") + "]",
      "tracking-[" + v("badge-tracking", "normal") + "]"
    )
  }
  if (group === "variant") {
    if (kind === "secondary")
      plan.add(
        "border-[color:" + v("badge-secondary-border", "transparent") + "]"
      )
    if (kind === "outline")
      plan.add("bg-[color:" + v("badge-outline-fill", "transparent") + "]")
    if (kind && ["default", "secondary", "destructive"].includes(kind)) {
      plan.replace(
        /^bg-([^\s]+)$/,
        (_, bg) =>
          "bg-[color:" +
          v("badge-" + variant + "-fill", semantic(bg, parseColorToken(bg))) +
          "]",
        { firstOnly: true }
      )
      plan.replace(
        "dark:bg-destructive/20",
        "dark:bg-[color:" +
          v("badge-destructive-fill", parseColorToken("destructive/20")) +
          "]"
      )
    }
    plan.replace(
      /^text-([a-z-]+)$/,
      (_, fg) =>
        "text-[color:" +
        v(
          "badge-" + variant + "-foreground",
          semantic(fg, parseColorToken(fg))
        ) +
        "]",
      { firstOnly: true }
    )
    if (kind === "ghost")
      plan.add("text-[color:" + v("badge-ghost-foreground", "inherit") + "]")
  }
}
