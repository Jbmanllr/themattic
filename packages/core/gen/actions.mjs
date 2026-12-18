import { hoverColor } from "./zones.mjs"
import { px, gx, gy, times } from "./spacing.mjs"
// Prepared once for the pinned Base stock. The consumer sees ordinary utilities.
const v = (name, fallback) =>
  "var(--tm-" + name + (fallback ? "," + fallback : "") + ")"
const clear = "0_0_#0000"
const shadow = (name, fallback = clear) =>
  "shadow-[shadow:" + v(name + "-shadow", fallback) + "]"
const type = (size, leading) => "text-[length:" + size + "]/[" + leading + "]"
const radius = (role) => v(role + "-radius", v("control-radius"))
const svg = "[&_svg:not([class*='size-'])]:size-"
const step = (x) => "calc(var(--spacing)*" + x + ")"

function hover(plan, role, variant) {
  const id = role === "toggle" ? role : "button-" + variant
  const family = ["outline", "ghost", undefined].includes(variant)
    ? "neutral"
    : variant
  plan.replace(/(^|.*:)hover:(bg|text)-([^\s]+)$/, (_, prefix, prop, color) => {
    const [base, alpha] = color.split("/")
    const fallback = color.startsWith("[")
      ? color.slice(1, -1)
      : alpha
        ? "color-mix(in_oklab,var(--" + base + ")_" + alpha + "%,transparent)"
        : "var(--" + base + ")"
    const tail = prop === "bg" ? "-hover" : "-hover-foreground"
    const contextual = hoverColor(family, prop, fallback)
    const surface =
      family === "secondary" && prop === "bg"
        ? "var(--_tm-pressed-hover," + contextual + ")"
        : contextual
    return (
      prefix +
      "hover:" +
      prop +
      "-[color:" +
      v(id + tail, v("action-" + family + tail, surface)) +
      "]"
    )
  })
}

function actionSize(role, kind, plan) {
  const button = role === "button"
  const icon = kind.startsWith("icon")
  const size = kind.replace(/^icon-?|^default$/, "")
  const suffix = size ? "-" + size : ""
  const height = v(
    role + "-height" + suffix,
    v("control-height" + suffix, suffix ? undefined : v("control-base-height"))
  )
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

  const heightClass = (icon ? "size" : "h") + "-[" + height + "]"
  if (!plan.replace(icon ? /^size-\d+$/ : /^h-\d+$/, heightClass)) {
    plan.add(heightClass)
  }

  const radiusClass = "rounded-[" + corner + "]"
  if (
    !plan.replace(/^rounded-\[min\(var\(--radius-md\),\d+px\)\]$/, radiusClass)
  ) {
    plan.add(radiusClass)
  }

  plan.add("[--_tm-action-outer:" + outer + "]")

  if (button && compact) {
    const groupRadiusClass =
      "in-data-[slot=button-group]:rounded-[" +
      select(
        "radius",
        v(
          "button-radius",
          v("group-radius" + suffix, "var(--_tm-action-outer)")
        )
      ) +
      "]"
    if (
      !plan.replace("in-data-[slot=button-group]:rounded-lg", groupRadiusClass)
    ) {
      plan.add(groupRadiusClass)
    }
  }

  const iconKind = icon ? "icon" : role
  const iconSize = v(
    iconKind + "-svg" + suffix,
    step(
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
  const svgClass = svg + "[" + iconSize + "]"
  if (
    !plan.replace(
      /^\[&_svg:not\(\[class\*='size-'\]\)\]:size-[\d.]+$/,
      svgClass
    )
  ) {
    plan.add(svgClass)
  }

  if (icon) return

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

  if (!plan.replace(/^px-[\d.]+$/, "px-[" + pad + "]")) {
    plan.add("px-[" + pad + "]")
  }
  if (
    !plan.replace(
      /^has-data-\[icon=inline-end\]:pr-[\d.]+$/,
      "has-data-[icon=inline-end]:pr-[" + edge + "]"
    )
  ) {
    plan.add("has-data-[icon=inline-end]:pr-[" + edge + "]")
  }
  if (
    !plan.replace(
      /^has-data-\[icon=inline-start\]:pl-[\d.]+$/,
      "has-data-[icon=inline-start]:pl-[" + edge + "]"
    )
  ) {
    plan.add("has-data-[icon=inline-start]:pl-[" + edge + "]")
  }

  if (button) {
    if (!compact) {
      const gapClass = "gap-[" + v("button-gap", times(gx, 1.5)) + "]"
      if (!plan.replace(/^gap-[\d.]+$/, gapClass)) plan.add(gapClass)
    } else if (!plan.has("gap-1")) {
      plan.add("gap-1")
    }
  } else {
    const minWClass = "min-w-[" + height + "]"
    if (!plan.replace(/^min-w-\d+$/, minWClass)) plan.add(minWClass)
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
    const typeClass = type(metric("size", "type"), leading)
    if (!plan.replace(/^text-(?:xs|\[0\.8rem\])$/, typeClass)) {
      plan.add(typeClass)
    }
  }
}

function groupClasses(role, key, plan) {
  const base = radius(role)
  const outer = "var(--_tm-action-outer," + base + ")"
  if (key === "ButtonGroupText/cn") {
    plan.replace("rounded-lg", "rounded-[" + base + "]")
    plan.replace(
      "bg-muted",
      "bg-[color:var(--tm-button-group-fill,var(--muted))]"
    )
    plan.replace(
      "text-sm",
      type(v("action-size", "var(--text-sm)"), v("action-leading", "20px"))
    )
    plan.replace("font-medium", "font-[number:var(--tm-action-weight,500)]")
    plan.replace(svg + "4", svg + "[" + v("button-svg", step(4)) + "]")
    plan.add(
      "[text-transform:var(--tm-action-case,none)]",
      "border-[color:var(--tm-button-group-border,var(--_tm-zone-border,var(--border)))]",
      "border-b-[color:var(--tm-button-group-bottom,var(--tm-button-group-border,var(--_tm-zone-border,var(--border))))]",
      shadow("action-outline")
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
      "data-[spacing=0]:data-[variant=outline]:" + shadow("action-outline")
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

function switchClasses(plan) {
  const border = "var(--_tm-switch-inner-edge)",
    inset = v("switch-inset", "0px")
  plan.replace(
    "bg-background",
    "bg-[color:var(--tm-thumb-fill,var(--_tm-zone-surface,var(--background)))]"
  )
  plan.replace(
    "dark:data-unchecked:bg-foreground",
    "dark:data-unchecked:bg-[color:var(--tm-thumb-fill,var(--_tm-zone-text,var(--foreground)))]"
  )
  plan.replace(
    "dark:data-checked:bg-primary-foreground",
    "dark:data-checked:bg-[color:var(--tm-thumb-fill,var(--_tm-zone-on-primary,var(--primary-foreground)))]"
  )
  plan.replace("rounded-full", "rounded-[" + v("switch-radius", "9999px") + "]")
  if (plan.has("border") && plan.has("border-transparent")) {
    plan.replace("border", "border-[length:" + border + "]")
    plan.add(
      "data-checked:border-[color:var(--tm-switch-on-border,transparent)]",
      "data-unchecked:border-[color:var(--tm-switch-off-border,transparent)]",
      shadow("switch")
    )
  }
  plan.replace(
    "data-checked:bg-primary",
    "data-checked:bg-[color:var(--tm-switch-on-fill,var(--_tm-zone-primary,var(--primary)))]"
  )
  if (
    plan.has("data-unchecked:bg-input") &&
    plan.has("dark:data-unchecked:bg-input/80")
  ) {
    plan.replace("data-unchecked:bg-input", [
      "tm-switch",
      "data-unchecked:bg-[color:var(--tm-switch-off-fill,var(--_tm-switch-off,var(--_tm-zone-field-edge,var(--input))))]",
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
      "not-dark:[background-clip:var(--tm-thumb-clip,border-box)]",
      shadow("thumb")
    )
  }
}

export function actionClasses(file, key, plan) {
  const role = file.replace(".tsx", "")
  if (role === "switch" || role === "button")
    plan.replace(
      "aria-invalid:ring-3",
      "aria-invalid:ring-[length:var(--tm-action-invalid-width,3px)]"
    )
  if (role === "switch") {
    switchClasses(plan)
    return
  }
  if (role.endsWith("-group")) {
    groupClasses(role.split("-")[0], key, plan)
    return
  }
  const [, part, kind] = key.split("/")
  if (part === "size") {
    actionSize(role, kind, plan)
    return
  }
  const button = role === "button"
  if (part === "base") {
    if (button) {
      if (plan.has("border") && plan.has("border-transparent")) {
        plan.replace("border", "border-[length:var(--tm-control-edge,1px)]")
      }
      plan.replace(
        /^(.*)translate-y-px$/,
        "$1[translate:var(--tm-button-press,0_1px)]"
      )
      plan.replace(
        "focus-visible:border-ring",
        "focus-visible:border-[color:var(--tm-button-focus-border,var(--_tm-zone-ring,var(--ring)))]"
      )
    }
    plan.add(button ? "tm-action" : ["tm-action", "tm-toggle"])
    plan.remove("rounded-lg")
    plan.replace("text-sm", type("var(--_tm-type)", "var(--_tm-leading)"))
    plan.replace("font-medium", "font-[number:var(--tm-action-weight,500)]")
    plan.replace(
      "bg-clip-padding",
      "[background-clip:var(--tm-button-clip,padding-box)]"
    )
    plan.remove(svg + "4")
    plan.replace("gap-1", "gap-[var(--tm-toggle-gap," + gx + ")]")
    plan.add(
      "[text-transform:var(--tm-action-case,none)]",
      "tracking-[var(--tm-action-tracking,normal)]"
    )
  }
  const variant = kind === "default" ? "primary" : kind
  if (button && part === "variant") {
    if (["primary", "destructive"].includes(variant)) {
      if (variant === "primary") plan.add("tm-primary")
      plan.add(
        "shadow-[shadow:var(--_tm-press-depth," +
          v("button-" + variant + "-shadow", v("control-shadow", clear)) +
          ")]"
      )
    }
    if (["secondary", "outline"].includes(variant)) {
      plan.add("tm-raised", "shadow-(shadow:--_tm-raised-shadow)")
    }
    if (variant === "secondary") {
      plan.replace(
        /^(.*)bg-secondary$/,
        "$1bg-[color:var(--tm-button-secondary-fill,var(--tm-action-secondary-fill,var(--_tm-pressed-fill,var(--_tm-frost-control,var(--_tm-zone-control,var(--secondary))))))]"
      )
      plan.replace(
        /^(.*)text-secondary-foreground$/,
        "$1text-[color:var(--tm-button-secondary-foreground,var(--_tm-pressed-ink,var(--_tm-zone-ink,var(--secondary-foreground))))]"
      )
      plan.add("tm-secondary", "border-(color:--_tm-raised-border)")
    }
    if (variant === "outline") {
      plan.add(
        "text-[color:var(--tm-button-outline-foreground,var(--_tm-zone-ink,inherit))]"
      )
      plan.replace("border-border", "border-(color:--_tm-raised-border)")
      plan.replace(
        "bg-background",
        "bg-[color:var(--_tm-segment-rest,var(--_tm-frost-outline,var(--tm-outline-base,var(--_tm-zone-control,var(--_tm-outline-tint,var(--_tm-outline-fill))))))]"
      )
      plan.replace(
        "hover:bg-muted",
        "hover:bg-[var(--_tm-outline-active,var(--_tm-outline-hover))]"
      )
      plan.add(
        "tm-outline",
        "dark:focus-visible:border-[color:var(--tm-outline-focus,var(--_tm-zone-ring,var(--ring)))]"
      )
      plan.remove("dark:border-input")
      plan.remove("dark:bg-input/30")
      plan.remove("dark:hover:bg-input/50")
    }
    if (variant === "ghost") {
      plan.add(
        "text-[color:var(--tm-button-ghost-foreground,var(--_tm-zone-muted,inherit))]"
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
        "bg-[color:var(--tm-button-primary,var(--_tm-zone-primary,var(--primary)))]"
      )
      plan.replace(
        "text-primary-foreground",
        "text-[color:var(--tm-button-foreground,var(--_tm-zone-on-primary,var(--primary-foreground)))]"
      )
    }
    if (["ghost", "outline"].includes(variant)) {
      plan.replace(
        "aria-expanded:bg-muted",
        "aria-expanded:bg-[color:var(--tm-button-" +
          variant +
          "-expanded,var(--_tm-zone-active,var(--muted)))]"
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
      plan.add("[text-decoration-line:var(--tm-link-decoration,none)]")
    }
  }
  if (!button && part === "base") {
    plan.replace(
      /^(?!hover:)(.*):bg-muted$/,
      "$1:bg-[var(--tm-toggle-active-fill,var(--_tm-zone-active,var(--muted)))]"
    )
    plan.add(
      "text-[color:var(--tm-toggle-foreground,var(--_tm-zone-ink,inherit))]",
      "aria-pressed:text-[color:var(--tm-toggle-active-foreground,var(--tm-toggle-foreground,var(--_tm-zone-text,inherit)))]"
    )
  }
  if (!button && part === "variant" && kind === "default") {
    plan.replace(
      "bg-transparent",
      "bg-[color:var(--tm-toggle-fill,var(--_tm-zone-control,transparent))]"
    )
    plan.add(
      "border-[length:var(--tm-toggle-edge,0px)]",
      "border-[color:var(--tm-toggle-border,transparent)]",
      shadow("toggle"),
      "aria-pressed:" + shadow("toggle-active", v("toggle-shadow", clear))
    )
  }
  if (!button && part === "variant" && variant === "outline") {
    plan.add(shadow("action-outline"))
  }
  hover(plan, role, variant)
}

// Stock differences are resolved when the presets are built, never at render time.
export function actionTheme(name, light, dark) {
  function set(key, value, mode = light) {
    mode["tm-" + key] = value
  }
  for (const size of ["xs", "sm"]) {
    const old = "tm-button-radius-" + size
    if (light[old] != null) {
      set("action-radius-" + size, light[old])
      delete light[old]
    }
  }
  if (name === "Linear") {
    set("button-clip", "border-box")
    set("action-inset-sm", "2px")
    set("action-inset-xs", "2px")
    set("action-inset", "2px")
    set("action-inset-lg", "2px")
  }
  for (const size of ["sm", "xs"]) {
    const key = "tm-action-leading-" + size
    if ((size === "sm" && name === "Nova") || name === "Mira") delete light[key]
    else light[key] ??= "var(--tm-action-leading)"
  }
  if (name === "Mira") {
    set("group-radius-xs", "calc(var(--radius) - 4px)")
    set("action-button-leading-sm", "var(--tm-action-leading)")
    set("toggle-size-sm", "0.625rem")
    set("toggle-base-leading", "1.3333333333")

    set("button-gap", step(1))
    set("action-inset-sm", step(0.5))
    set("button-svg-xs", step(2.5))
    set("button-svg-sm", step(3))
    set("button-svg", step(3.5))
    set("icon-svg-xs", step(2.5))
    set("icon-svg-sm", step(3))
    set("icon-svg", step(3.5))
    set("toggle-svg-sm", step(3))
    set("action-invalid-width", "2px")
  }
  if (name === "Lyra") set("action-invalid-width", "1px")
  if (!["Nova", "Mira", "Linear"].includes(name))
    set("toggle-svg-sm", step(name === "Sera" ? 3.5 : 4))
  if (["Vega", "Rhea", "Luma", "Maia"].includes(name))
    set("button-svg-sm", step(4))
  if (name === "Vega") {
    set("action-outline-shadow", "0 1px 2px 0 rgb(0 0 0 / 5%)")
    set("switch-shadow", "0 1px 2px 0 rgb(0 0 0 / 5%)")
  }
  if (name === "Rhea") set("toggle-base-padding", step(2.5))
  if (["Rhea", "Luma", "Maia"].includes(name)) set("action-inset-lg", step(1))
  if (["Luma", "Maia"].includes(name)) set("toggle-group-padding", step(3))
  if (["Rhea", "Luma", "Maia", "Sera"].includes(name))
    set("toggle-group-rest-radius", "0px")
  if (name === "Maia") set("toggle-group-radius", "calc(var(--radius) * 2.2)")
  if (name === "Sera") {
    set("button-svg", step(3.5))
    set("button-svg-lg", step(3.5))
    set("toggle-svg", step(3.5))
    set("toggle-svg-lg", step(3.5))
    set("icon-svg", step(3.5))
    set("icon-svg-sm", step(3.5))
    set("icon-svg-lg", step(3.5))
    set("toggle-gap", step(1.5))
    set("action-inset", step(2))
    set("action-inset-xs", step(1))
    set("action-inset-lg", step(3))
    set("toggle-group-padding", step(6))
    set("toggle-group-inset", step(2))
    set("button-group-fill", "transparent")
    set("button-group-border", "transparent")
    set("button-group-bottom", "var(--input)")
    set("action-invalid-width", "2px")
    set("link-decoration", "underline")
    set("switch-inset", step(0.25))
    set("switch-off-border", "color-mix(in oklab,var(--input) 50%,transparent)")
  }
  if (name === "Luma") {
    set("thumb-width", step(6))
    set("thumb-width-sm", step(4))
  }
  if (["Rhea", "Luma", "Sera"].includes(name))
    set("switch-on-border", "var(--primary)")
  if (["Rhea", "Luma"].includes(name)) {
    set("switch-edge", "2px")
    set("thumb-clip", "padding-box")
    set(
      "thumb-shadow",
      "0 1px 3px 0 rgb(0 0 0 / 10%), 0 1px 2px -1px rgb(0 0 0 / 10%)"
    )
    set("switch-off-opacity", "90%")
  } else if (name !== "Sera") set("switch-off-opacity", "80%", dark)

  if (["Rhea", "Luma", "Sera"].includes(name)) {
    set("outline-base", "transparent", dark)
    set("outline-active", "30%", dark)
  }
  if (["Mira", "Maia"].includes(name)) {
    if (name === "Mira") set("outline-base", "transparent")
    else set("outline-tint", "30%")
    set("outline-active", "50%")
    if (name === "Mira") set("outline-base", "initial", dark)
    if (name === "Mira") set("outline-active", "30%", dark)
  }
  if (name === "Sera") set("outline-base", "transparent")
  if (["Rhea", "Luma", "Sera", "Maia", "Mira"].includes(name))
    set("outline-edge", "var(--border)", dark)
  else set("outline-focus", "var(--input)", dark)
}
