import { NO_SHADOW_UTILITY, shadowUtility, typed, v } from "./css-helpers.mjs"
import { gx, gy, px, py, twSpacing, twTimes } from "./spacing.mjs"
import { surfaceHostByOwner } from "./zones.mjs"

// Maintenance only. Keep the original utility modifiers and let cn merge local classes.
const copy = typed(
  v("surface-size", "var(--text-sm)"),
  v("surface-leading", "var(--text-sm--line-height)")
)

/** @param {import("./token-plan.mjs").TokenPlan} plan */
function thumb(plan) {
  const interaction = [
    "ring-[length:" + v("slider-interaction-width", "3px") + "]",
    "ring-[color:color-mix(in_oklab,var(--_tm-zone-ring,var(--ring))_" +
      v("slider-interaction-opacity", "50%") +
      ",transparent)]",
  ]
  /** @param {string} prefix */
  const state = (prefix) => interaction.map((c) => prefix + ":" + c)
  plan.replace("size-3", [
    "h-[" + v("slider-thumb-height") + "]",
    "w-[" + v("slider-thumb-width") + "]",
    "data-vertical:h-[" + v("slider-thumb-width") + "]",
    "data-vertical:w-[" + v("slider-thumb-height") + "]",
  ])
  plan.replace("rounded-full", "rounded-[" + v("slider-radius", "9999px") + "]")
  plan.replace("border", "border-[length:" + v("slider-edge", "1px") + "]")
  plan.replace(
    "border-ring",
    "border-[color:" +
      v("slider-border", "var(--_tm-zone-ring,var(--ring))") +
      "]"
  )
  plan.replace("bg-white", "bg-[color:" + v("slider-fill", "white") + "]")
  plan.replace("ring-ring/50", [
    "ring-[length:" + v("slider-ring", "0px") + "]",
    "ring-black/10",
    shadowUtility("slider", NO_SHADOW_UTILITY),
  ])
  plan.replace("hover:ring-3", state("hover"))
  plan.replace("active:ring-3", state("active"))
  plan.replace("focus-visible:ring-3", [
    "focus-visible:ring-[length:" +
      v("slider-focus-width", v("focus-width")) +
      "]",
    "focus-visible:ring-[color:var(--_tm-focus)]",
  ])
}

/**
 * Stock AST focus-ring transforms shared across controls and surfaces.
 *
 * @param {import("./token-plan.mjs").ParsedSite} site
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
export function focusClasses(site, plan) {
  const { file, owner } = site
  if (file === "slider.tsx" && plan.has("hover:ring-3")) {
    plan.add("tm-focus")
    thumb(plan)
    return
  }
  if (file === "sidebar.tsx") {
    plan.replace(
      "focus-visible:ring-2",
      "focus-visible:ring-[length:" + v("sidebar-focus-width", "2px") + "]"
    )
    return
  }
  if (file === "resizable.tsx") {
    plan.replace(
      "focus-visible:ring-1",
      "focus-visible:ring-[length:" + v("handle-focus-width", "1px") + "]"
    )
    return
  }
  if (!plan.has((tok) => tok.includes("ring-ring/50"))) return
  let scope
  if (
    [
      "badgeVariants",
      "CalendarDayButton",
      "itemVariants",
      "ScrollArea",
      "TabsTrigger",
    ].includes(owner)
  )
    scope = "compact"
  if (owner === "toggleVariants") scope = "toggle"
  if (owner === "RadioGroupItem") scope = "radio"
  if (
    [
      "Input",
      "Textarea",
      "InputGroup",
      "InputOTPSlot",
      "NativeSelect",
      "SelectTrigger",
    ].includes(owner)
  )
    scope = "field"
  if (owner === "attachmentVariants") scope = "attachment"
  const width = scope
    ? v(scope + "-focus-width", v("focus-width"))
    : v("focus-width")
  const color = scope
    ? v(scope + "-focus-color", "var(--_tm-focus)")
    : "var(--_tm-focus)"
  // Only rewrite the width paired with this focus color. Leave invalid, disabled
  // and grouped ring-0 branches alone, including nested :has() conditions.
  const control = [
    "Input",
    "Textarea",
    "NativeSelect",
    "SelectTrigger",
    "buttonVariants",
  ].includes(owner)
  if (control) plan.replace("outline-none", "tm-control-focus")

  const tokens = plan.currentTokens()
  /** @type {string[]} */
  const prefixes = []
  for (const tok of tokens) {
    const m = /^(\S+:)ring-ring\/50$/.exec(tok)
    if (!m) continue
    const prefix = m[1]
    const hasWidth = tokens.some(
      (candidate) =>
        candidate === prefix + "ring-3" ||
        candidate === prefix + "ring-1" ||
        candidate === prefix + "ring-[3px]"
    )
    if (hasWidth && !prefixes.includes(prefix)) prefixes.push(prefix)
  }

  let changed = false
  for (const prefix of prefixes) {
    const wReplaced = plan.replace(
      (tok) =>
        tok === prefix + "ring-3" ||
        tok === prefix + "ring-1" ||
        tok === prefix + "ring-[3px]",
      prefix +
        "ring-[length:" +
        (control ? v("control-ring-width", width) : width) +
        "]"
    )
    const cReplaced = plan.replace(
      prefix + "ring-ring/50",
      prefix + "ring-[color:" + color + "]"
    )
    if (wReplaced || cReplaced) changed = true
  }
  if (changed) plan.add("tm-focus")
}

/**
 * @param {string} owner
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
function tabs(owner, plan) {
  if (owner === "tabsListVariants") {
    plan.replace("bg-muted", [
      "bg-[color:" + v("tabs-fill", "var(--muted)") + "]",
      "gap-[" + v("tab-list-gap", "0px") + "]",
    ])
    plan.replace(
      "rounded-lg",
      "rounded-[var(--_tm-tabs-corner," +
        v("tab-radius", "var(--radius)") +
        ")]"
    )
    plan.replace(
      "p-[3px]",
      "p-[var(--_tm-tabs-inset," + v("tabs-padding", "3px") + ")]"
    )
    plan.replace(
      /^(.*)tabs:h-8$/,
      "$1tabs:h-[" +
        v("tabs-height", v("control-height", v("control-base-height"))) +
        "]"
    )
    return
  }
  if (owner === "TabsContent") {
    plan.replace("text-sm", copy)
    return
  }
  if (owner !== "TabsTrigger") return
  plan.replace(
    /^(dark:)?data-active:text-foreground$/,
    "$1data-active:text-[color:var(--_tm-line-ink," +
      v("tab-active-foreground", "var(--_tm-zone-text,var(--foreground))") +
      ")]"
  )
  plan.replace(
    "text-foreground/60",
    "text-[color:" +
      v(
        "tab-rest-foreground",
        "color-mix(in_oklab,var(--_tm-zone-text,var(--foreground))_60%,transparent)"
      ) +
      "]"
  )
  plan.replace(
    "dark:text-muted-foreground",
    "dark:text-[color:" +
      v(
        "tab-rest-foreground",
        "var(--_tm-zone-muted,var(--muted-foreground))"
      ) +
      "]"
  )
  plan.replace(
    "h-[calc(100%-1px)]",
    "h-[" + v("tab-height", "calc(100%-1px)") + "]"
  )
  plan.replace("data-active:bg-background", [
    "data-active:bg-[color:" +
      v("tab-active-fill", "var(--_tm-zone-active,var(--background))") +
      "]",
    "data-active:border-[color:" + v("tab-active-border", "transparent") + "]",
  ])
  plan.replace(
    "dark:data-active:border-input",
    "dark:data-active:border-[color:" +
      v("tab-active-border", "var(--input)") +
      "]"
  )
  plan.replace(
    "dark:data-active:bg-input/30",
    "dark:data-active:bg-[color:" +
      v(
        "tab-active-fill",
        "var(--_tm-zone-active,color-mix(in_oklab,var(--input)_30%,transparent))"
      ) +
      "]"
  )
  if (plan.has("border") && plan.has("border-transparent")) {
    plan.replace("border", "border-[length:" + v("control-edge", "1px") + "]")
    plan.add(
      "group-data-[variant=default]/tabs-list:not-data-active:border-[color:" +
        v("tab-rest-border", "transparent") +
        "]",
      "group-data-[variant=default]/tabs-list:not-data-active:bg-[color:" +
        v("tab-rest-fill", "transparent") +
        "]",
      "group-data-[variant=default]/tabs-list:not-data-active:hover:bg-[color:" +
        v(
          "tab-hover",
          v(
            "action-neutral-hover",
            "var(--_tm-zone-hover," + v("tab-rest-fill", "transparent") + ")"
          )
        ) +
        "]",
      "group-data-[variant=default]/tabs-list:not-data-active:hover:border-[color:" +
        v("tab-hover-border", v("tab-rest-border", "transparent")) +
        "]",
      "group-data-[variant=default]/tabs-list:not-data-active:" +
        shadowUtility("tab-rest", NO_SHADOW_UTILITY)
    )
  }
  plan.replace(
    "rounded-md",
    "rounded-[var(--_tm-tab-corner," +
      v(
        "tab-trigger-radius",
        v("tab-radius", "max(0px,calc(var(--radius)_-_2px))")
      ) +
      ")]"
  )
  plan.replace(
    "text-sm",
    typed(
      v("tab-size", "var(--text-sm)"),
      v("tab-leading", "var(--text-sm--line-height)")
    )
  )
  plan.replace("font-medium", [
    "font-[number:" + v("tab-weight", "500") + "]",
    "tracking-[" + v("tab-tracking", "normal") + "]",
    "[text-transform:" + v("tab-case", "none") + "]",
  ])
  plan.replace("gap-1.5", "gap-[" + v("tab-gap", twTimes(gx, 1.5)) + "]")
  plan.replace(
    "px-1.5",
    "px-[var(--_tm-tab-x," + v("tab-padding", twTimes(px, 1.5)) + ")]"
  )
  plan.replace(
    "py-0.5",
    "py-[var(--_tm-tab-y," + v("tab-inset", twTimes(py, 0.5)) + ")]"
  )
  plan.replace(/:(pl|pr)-1$/, ":$1-[" + v("tab-icon-padding", px) + "]")
  plan.replace(/:size-4$/, ":size-[" + v("tab-icon-size", twSpacing(4)) + "]")
  plan.replace(
    /^(.*)data-active:shadow-sm$/,
    "$1data-active:" +
      shadowUtility("tab", "var(--_tm-seg-tab-shadow,var(--shadow-sm))")
  )
}

/**
 * @param {string} owner
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
function heading(owner, plan) {
  const card = owner === "CardTitle"
  const alert = owner === "AlertDialogTitle"
  const baseSize = v("title-size", "var(--text-base)")
  const size = card
    ? baseSize
    : v((alert ? "alert" : "dialog") + "-title-size", baseSize)
  const leading = card
    ? v("card-title-leading", "1.375")
    : alert
      ? v("alert-title-leading", "1.5")
      : v("dialog-title-leading", "1")
  plan.remove("leading-none")
  plan.remove("leading-snug")
  plan.replace("text-base", typed(size, leading))
  plan.replace(
    /^(.*)\/card:text-sm$/,
    "$1/card:" +
      typed(v("card-title-size-sm", v("title-size", "var(--text-sm)")), leading)
  )
  plan.replace("font-medium", [
    "font-[number:" + v("title-weight", "500") + "]",
    "tracking-[" + v("title-tracking", "normal") + "]",
    "[text-transform:" + v("title-case", "none") + "]",
  ])
}

/**
 * @param {string} owner
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
function card(owner, plan) {
  const radius = v("card-radius", "var(--radius-xl)")
  const inner = v("card-inner-radius", radius)
  plan.replace(/rounded-([tb])-xl$/, "rounded-$1-[" + inner + "]")
  plan.replace(/px-\(--card-spacing\)$/, "px-(--card-inline)")
  if (owner === "CardHeader") {
    plan.replace("gap-1", "gap-[" + v("card-header-gap", gy) + "]")
    return
  }
  if (owner === "CardFooter") {
    if (
      plan.has("border-t") &&
      plan.has("bg-muted/50") &&
      plan.has("p-(--card-spacing)")
    ) {
      plan.replace(
        "border-t",
        "border-t-[length:" + v("card-footer-width", "1px") + "]"
      )
      plan.replace(
        "bg-muted/50",
        "bg-[color:" +
          v(
            "card-footer-fill",
            "color-mix(in_oklab,var(--muted)_50%,transparent)"
          ) +
          "]"
      )
      plan.replace("p-(--card-spacing)", [
        "px-(--card-inline)",
        "py-[" + v("card-footer-inset", "var(--card-spacing)") + "]",
        "[.border-t]:pt-(--card-spacing)",
      ])
    }
    return
  }
  plan.replace("rounded-xl", "rounded-[" + radius + "]")
  plan.replace("gap-(--card-spacing)", "gap-(--card-gap)")
  plan.replace(
    /^(.*)\[--card-spacing:--spacing\(([34])\)\]$/,
    (_, prefix, n) => {
      const suffix = n === "3" ? "-sm" : ""
      const size = v("card-steps" + suffix, n)
      /** @param {string} axis */
      const length = (axis) => v("card-space" + suffix, twTimes(axis, size))
      return [
        prefix + "[--card-spacing:" + length(py) + "]",
        prefix + "[--card-inline:" + length(px) + "]",
        prefix + "[--card-gap:" + length(gy) + "]",
      ]
    }
  )
  plan.replace(
    /^(.*)has-data-\[slot=card-footer\]:pb-0$/,
    "$1has-data-[slot=card-footer]:pb-[" +
      twTimes("var(--card-spacing)", v("card-bottom-factor", "0")) +
      "]"
  )
}

/**
 * @param {import("./token-plan.mjs").TokenPlan} plan
 * @returns {{ token: string, fallback: string } | null}
 */
function findStockShadow(plan) {
  for (const tok of plan.currentTokens()) {
    const m = /^shadow(?:-(md|lg))?$/.exec(tok)
    if (m) {
      return {
        token: tok,
        fallback: "var(--shadow-" + (m[1] || "sm") + ")",
      }
    }
  }
  return null
}

/**
 * Stock AST class-list transforms for cards, dialogs, menus, tooltips, tabs,
 * sliders, commands, and overlays.
 *
 * @param {import("./token-plan.mjs").ParsedSite} site
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
export function surfaceClasses(site, plan) {
  const { file, key, owner } = site
  if (file === "slider.tsx" && plan.has("data-horizontal:h-1")) {
    const thickness = "[" + v("slider-track-thickness", "var(--spacing)") + "]"
    plan.replace(
      "rounded-full",
      "rounded-[" + v("slider-radius", "9999px") + "]"
    )
    plan.replace(
      "bg-muted",
      "bg-[color:" + v("slider-track-fill", "var(--muted)") + "]"
    )
    plan.replace("data-horizontal:h-1", "data-horizontal:h-" + thickness)
    plan.replace("data-vertical:w-1", "data-vertical:w-" + thickness)
    return
  }
  if (file === "tabs.tsx") {
    tabs(owner, plan)
    return
  }
  if (key === "sidebarMenuButtonVariants/base") {
    plan.replace("gap-2", "gap-[" + v("sidebar-gap", twTimes(gx, 2)) + "]")
    plan.replace(
      "rounded-md",
      "rounded-[" + v("sidebar-radius", "var(--radius-md)") + "]"
    )
    plan.replace("p-2", [
      "px-[" + v("sidebar-padding", twTimes(px, 2)) + "]",
      "py-2",
    ])
    plan.add("font-[number:" + v("sidebar-weight", "inherit") + "]")
    return
  }
  if (owner === "TableRow") {
    plan.replace(
      "data-[state=selected]:bg-muted",
      "data-[state=selected]:bg-[color:" +
        v("table-selected-fill", "var(--_tm-zone-surface,var(--muted))") +
        "]"
    )
    return
  }
  if (owner === "DialogOverlay" || owner === "AlertDialogOverlay") {
    plan.replace(
      "bg-black/10",
      "bg-[color:" + v("overlay-fill", "rgb(0_0_0/10%)") + "]"
    )
    plan.replace(
      /^(.*)backdrop-blur-xs$/,
      "$1backdrop-blur-[" + v("overlay-blur", "var(--blur-xs)") + "]"
    )
    return
  }
  if (owner === "TooltipContent") {
    if (plan.has("fill-foreground")) {
      plan.replace(
        "bg-foreground",
        "bg-[color:var(--_tm-zone-surface,var(--foreground))]"
      )
      plan.replace(
        "fill-foreground",
        "fill-[var(--_tm-zone-surface,var(--foreground))]"
      )
      plan.add("opacity-[" + v("tooltip-arrow-opacity", "100%") + "]")
      return
    }
    plan.replace(
      "rounded-md",
      "rounded-[" + v("tooltip-radius", "var(--radius-md)") + "]"
    )
    plan.replace(
      "bg-foreground",
      "bg-[color:" + v("tooltip-fill", "var(--foreground)") + "]"
    )
    plan.replace(
      "text-xs",
      typed(v("tooltip-size", "var(--text-xs)"), "var(--text-xs--line-height)")
    )
    plan.replace("text-background", [
      "text-[color:" +
        v("tooltip-foreground", "var(--_tm-zone-text,var(--background))") +
        "]",
      "ring-[length:" + v("tooltip-width", "0px") + "]",
      "ring-[color:" +
        v("tooltip-border", "var(--_tm-zone-border,transparent)") +
        "]",
      shadowUtility("tooltip", NO_SHADOW_UTILITY),
    ])
    return
  }
  if (
    /^(SelectItem|(DropdownMenu|ContextMenu|Menubar)(Item|CheckboxItem|RadioItem|SubTrigger))$/.test(
      owner
    ) &&
    plan.has("cursor-default")
  ) {
    plan.replace(
      "rounded-md",
      "rounded-[" + v("menu-item-radius", "var(--radius-md)") + "]"
    )
    plan.replace(
      "gap-1.5",
      "gap-[" + v("menu-item-gap", twTimes(gx, 1.5)) + "]"
    )
    plan.replace(
      /^(pl|px)-1\.5$/,
      "$1-[" + v("menu-item-padding", twTimes(px, 1.5)) + "]"
    )
    plan.add(
      "min-h-[" + v("menu-item-height", "0px") + "]",
      "font-[number:" + v("menu-item-weight", "inherit") + "]"
    )
    return
  }
  if (["DialogTitle", "AlertDialogTitle", "CardTitle"].includes(owner)) {
    heading(owner, plan)
    return
  }
  if (
    ["DialogDescription", "AlertDialogDescription", "CardDescription"].includes(
      owner
    )
  ) {
    plan.replace(
      "text-sm",
      typed(
        v("description-size", "var(--text-sm)"),
        v("description-leading", "var(--text-sm--line-height)")
      )
    )
    plan.add("font-[number:" + v("description-weight", "inherit") + "]")
    return
  }
  if (file === "card.tsx") card(owner, plan)
  if (owner === "SelectScrollUpButton" || owner === "SelectScrollDownButton") {
    plan.replace(
      "bg-popover",
      "bg-[color:" +
        v("menu-fill", "var(--_tm-zone-surface,var(--popover))") +
        "]"
    )
    return
  }
  if (owner === "CommandItem" && plan.has("group/command-item")) {
    plan.replace(
      "data-selected:bg-muted",
      "data-selected:bg-[color:" +
        v("command-item-active-fill", "var(--_tm-zone-active,var(--muted))") +
        "]"
    )
    plan.replace(
      "rounded-sm",
      "rounded-[" + v("command-item-radius", "var(--radius-sm)") + "]"
    )
    plan.add(
      "min-h-[" + v("command-item-height", "0px") + "]",
      "font-[number:" + v("command-item-weight", "inherit") + "]"
    )
    return
  }
  if (owner === "CommandInput" && plan.startsWith("w-full text-sm")) {
    plan.add(
      "placeholder:text-[color:" +
        v(
          "command-placeholder-color",
          "color-mix(in_oklab,currentColor_50%,transparent)"
        ) +
        "]"
    )
    return
  }
  if (owner === "CommandInput" && plan.startsWith("h-8!")) {
    plan.replace(
      "bg-input/30",
      "bg-[color:" +
        v(
          "command-field-fill",
          "color-mix(in_oklab,var(--input)_30%,transparent)"
        ) +
        "]"
    )
    plan.replace("h-8!", "h-[" + v("command-input-height", twSpacing(8)) + "]!")
    return
  }
  if (owner === "Command") {
    plan.replace(
      "rounded-xl!",
      "rounded-[" +
        v("command-radius", v("dialog-radius", "var(--radius-xl)")) +
        "]"
    )
    return
  }
  const host = surfaceHostByOwner.get(owner)
  if (!host) return

  if (host.chrome === "shadow-only") {
    const stockShadow = findStockShadow(plan)
    if (!stockShadow) return
    const sharedShadow = v(
      host.zone + "-shadow",
      v("surface-shadow", stockShadow.fallback)
    )
    const elevation = host.shadowToken
      ? shadowUtility(host.shadowToken, sharedShadow)
      : "shadow-[shadow:" + sharedShadow + "]"
    plan.replace(stockShadow.token, elevation, { firstOnly: true })
    return
  }

  if (host.chrome !== "panel") return
  if (!plan.has("bg-popover") && !plan.has("bg-card")) return

  const role = host.zone
  plan.add("tm-" + role)
  if (host.extraClass) plan.add(host.extraClass)

  let radius =
    role === "menu"
      ? v("menu-radius", "var(--radius)")
      : v(role + "-radius", "var(--radius-xl)")
  if (host.radiusToken) {
    radius = v(host.radiusToken + "-radius", radius)
  }

  const stockShadow = findStockShadow(plan)
  const fallback = stockShadow ? stockShadow.fallback : NO_SHADOW_UTILITY
  const sharedShadow = v(role + "-shadow", v("surface-shadow", fallback))
  const elevation = host.shadowToken
    ? shadowUtility(host.shadowToken, sharedShadow)
    : "shadow-[shadow:" + sharedShadow + "]"

  let border = v(
    role + "-border",
    v("surface-border", "var(--_tm-zone-border,var(--border))")
  )
  if (host.borderToken) {
    border = v(host.borderToken + "-border", border)
  }

  const paddingToken = host.paddingToken ?? role

  plan.replace(/^(.*)rounded-([tblr]-)?(?:lg|xl)$/, (_, prefix, side = "") => {
    return prefix + "rounded-" + side + "[" + radius + "]"
  })
  plan.replace(
    "ring-1",
    "ring-[length:" + v(role + "-width", v("surface-width", "1px")) + "]"
  )
  plan.replace("ring-foreground/10", "ring-[color:" + border + "]")
  plan.replace(
    /^bg-(popover|card)$/,
    (_, target) =>
      role === "menu"
        ? "bg-[color:" +
          v(
            "menu-fill",
            "var(--_tm-glass,var(--_tm-zone-surface,var(--" + target + ")))"
          ) +
          "]"
        : "bg-[color:var(--_tm-frost-panel," +
          v(role + "-fill", "var(--_tm-zone-surface,var(--" + target + "))") +
          ")]",
    { firstOnly: true }
  )
  plan.replace("text-sm", copy, { firstOnly: true })
  plan.replace(
    /^p-(1|2\.5|4)$/,
    (_, n) =>
      "p-[" +
      v(paddingToken + "-padding", twTimes(py, n) + "_" + twTimes(px, n)) +
      "]",
    { firstOnly: true }
  )
  if (stockShadow) {
    plan.replace(stockShadow.token, elevation, { firstOnly: true })
  } else {
    plan.add(elevation)
  }
}
