import { zoneCss, semantic, hoverColor } from "./zones.mjs"
import { utilities, px, py, gx, times } from "./spacing.mjs"
import { actionClasses } from "./actions.mjs"
import { focusClasses, surfaceClasses } from "./surfaces.mjs"
import { glassScope, paintTargets } from "@themattic/theme"
import { sites } from "../sites.mjs"
import { parseArgs } from "node:util"
import { join, resolve } from "node:path"
import {
  existsSync,
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
} from "node:fs"

const { values: flags } = parseArgs({
  options: { check: { type: "boolean", default: false } },
})
const genDir = import.meta.dirname
const coreRoot = resolve(genDir, "..")

const rules = {}
const v = (key, fallback) =>
  "var(--tm-" + key + (fallback ? "," + fallback : "") + ")"
const fieldInset = (field) => v(field + "-padding", v("field-padding"))
const typed = (size, lead = "var(--_tm-leading)") =>
  "text-[length:" + size + "]/[" + lead + "]"
const corners = (s, r) =>
  s.replace(
    /rounded-(([lrtb])-)?(lg|md|xl|4xl|full|\[min\(.*?\)\])/g,
    (_, side = "") => "rounded-" + side + "[" + r + "]"
  )
const color = (name) => {
  if (name.startsWith("[")) return name.slice(1, -1)
  const [base, a] = name.split("/")
  return a
    ? "color-mix(in_oklab,var(--" + base + ")_" + a + "%,transparent)"
    : "var(--" + base + ")"
}
function convert(file, key, s) {
  const [owner, group, kind] = key.split("/")
  const role = file.replace(".tsx", "")
  const variant = kind === "default" ? "primary" : kind
  s = focusClasses(file, key, s)
  if (
    ["button", "toggle", "button-group", "toggle-group", "switch"].includes(
      role
    )
  )
    return actionClasses(file, key, s)
  s = surfaceClasses(file, key, s)
  if (owner === "sidebarMenuButtonVariants" && group === "base")
    s =
      s
        .replace("gap-2", "gap-[var(--tm-sidebar-gap," + times(gx, 2) + ")]")
        .replace(
          "rounded-md",
          "rounded-[var(--tm-sidebar-radius,var(--radius-md))]"
        )
        .replace(
          " p-2 ",
          " px-[var(--tm-sidebar-padding," + times(px, 2) + ")] py-2 "
        ) + " font-[number:var(--tm-sidebar-weight,inherit)]"
  if (owner === "Checkbox")
    s = s
      .replace(
        "size-4",
        "size-[var(--tm-checkbox-size,calc(var(--spacing)*4))]"
      )
      .replaceAll(
        "border-input",
        "border-[color:var(--tm-checkbox-border,var(--_tm-zone-field-edge,var(--input)))]"
      )
      .replace(
        "dark:bg-input/30",
        "dark:bg-[color:var(--tm-checkbox-fill,color-mix(in_oklab,var(--input)_30%,transparent))]"
      )
      .replace(
        "rounded-[4px]",
        "rounded-[var(--tm-checkbox-radius,min(4px,calc(var(--radius)*0.5)))]"
      )
  if (role === "badge") {
    s = corners(s, v("badge-radius", "calc(var(--radius)*2.6)")).replace(
      "text-xs",
      typed(
        v("badge-size", "var(--text-xs)"),
        v("badge-leading", "var(--text-xs--line-height,1.33333)")
      )
    )
    if (group === "base")
      s =
        s
          .replace("h-5", "h-[var(--tm-badge-height,calc(var(--spacing)*5))]")
          .replace("px-2 ", "px-[var(--tm-badge-padding,calc(" + px + "*2))] ")
          .replace("font-medium", "font-[number:var(--tm-badge-weight,500)]")
          .replace(
            "border border-transparent",
            "border-[length:var(--tm-badge-edge,1px)] border-transparent"
          )
          .replace("py-0.5", "py-[var(--tm-badge-inset,calc(" + py + "*0.5))]")
          .replace("gap-1 ", "gap-[var(--tm-badge-gap," + gx + ")] ") +
        " [text-transform:var(--tm-badge-case,none)] tracking-[var(--tm-badge-tracking,normal)]"
  }
  if (role === "badge" && group === "variant") {
    if (kind === "secondary")
      s += " border-[color:var(--tm-badge-secondary-border,transparent)]"
    if (kind === "outline")
      s += " bg-[color:var(--tm-badge-outline-fill,transparent)]"
    if (["default", "secondary", "destructive"].includes(kind)) {
      s = s
        .replace(
          /^bg-([^ ]+)/,
          (_, bg) =>
            "bg-[color:" +
            v("badge-" + variant + "-fill", semantic(bg, color(bg))) +
            "]"
        )
        .replace(
          "dark:bg-destructive/20",
          "dark:bg-[color:" +
            v("badge-destructive-fill", color("destructive/20")) +
            "]"
        )
    }
    s = s.replace(
      /(^| )text-([a-z-]+)/,
      (_, space, fg) =>
        space +
        "text-[color:" +
        v("badge-" + variant + "-foreground", semantic(fg, color(fg))) +
        "]"
    )
    if (kind === "ghost")
      s += " text-[color:var(--tm-badge-ghost-foreground,inherit)]"
  }
  if (owner === "SelectTrigger" && group === "className")
    s = s.replace(
      "size-4",
      "size-[var(--tm-select-icon-size,calc(var(--spacing)*4))]"
    )
  if (
    owner === "NativeSelect" &&
    group === "className" &&
    s.startsWith("pointer-events-none")
  )
    s = s.replace(
      "size-4",
      "size-[var(--tm-select-icon-size,calc(var(--spacing)*4))]"
    )
  const fields = [
    "Input",
    "Textarea",
    "InputGroup",
    "NativeSelect",
    "SelectTrigger",
  ]
  if (fields.includes(owner) && s.includes("border-input")) {
    const select = owner.includes("Select")
    // Keep the actual declarations in Tailwind. A plain local h-*, rounded-* or
    // bg-* can replace them even when a size or a mode selected their value.
    s =
      "tm-field " +
      (select ? "tm-select " : "") +
      s
        .replace(
          " border border-input",
          " border-[length:var(--tm-control-edge,1px)] border-[color:var(--_tm-hover-edge,var(--_tm-edges))]"
        )
        .replace("bg-transparent", "bg-[color:var(--_tm-fill)]")
        .replace(" dark:bg-input/30", "")
        .replace("rounded-lg", "rounded-[var(--_tm-field-radius)]")
        .replace(/\btext-sm\b(?!.*\btext-sm\b)/, typed("var(--_tm-type)"))
    s = s
      .replaceAll(
        "disabled:bg-input/50",
        "disabled:bg-[color:var(--_tm-disabled-fill)]"
      )
      .replaceAll(" dark:disabled:bg-input/80", "")
      .replace(
        "focus-visible:border-ring",
        "focus-visible:border-[color:var(--_tm-field-focus)]"
      )
      .replace(
        "aria-invalid:border-destructive ",
        "aria-invalid:border-[color:var(--_tm-field-invalid)] "
      )
      .replace(" dark:aria-invalid:border-destructive/50", "")
      .replace(
        "aria-invalid:ring-3",
        "aria-invalid:ring-[length:var(--tm-field-invalid-width,3px)]"
      )
    if (select) {
      const native = owner === "NativeSelect"
      s = s
        .replace("var(--_tm-edges)", "var(--_tm-select-edge)")
        .replace("var(--_tm-fill)", "var(--_tm-select-bg)")
        .replace("var(--_tm-field-focus)", "var(--_tm-select-focus)")
        .replace(
          /(?:data-\[size=default\]:)?h-8\b/,
          "h-[var(--_tm-select-height)]"
        )
        .replace(" data-[size=sm]:h-7", "")
        .replace(" data-[size=sm]:rounded-[min(var(--radius-md),10px)]", "")
        .replace("pl-2.5", "pl-[var(--_tm-select-start)]")
        .replace(
          /pr-(?:2|8)\b/,
          native
            ? "pr-[var(--tm-native-select-inset,calc(" + px + "*8))]"
            : "pr-[var(--_tm-select-end)]"
        )
        .replace(/py-(?:1|2)\b/, "py-[var(--_tm-select-y)]")
        .replace(" data-[size=sm]:py-0.5", "")
        .replace(
          "dark:hover:bg-input/50",
          "hover:bg-[color:var(--tm-" +
            role +
            "-hover,var(--tm-action-neutral-hover,var(--_tm-zone-hover,var(--_tm-select-hover))))]"
        )
      s +=
        " font-[number:var(--tm-select-weight,400)] text-[color:var(--tm-select-foreground,var(--_tm-zone-ink,inherit))]"
    } else {
      s = s
        .replace(
          "h-8 ",
          "h-[var(--tm-input-height,var(--tm-control-height,var(--tm-input-base-height,var(--tm-control-base-height))))] "
        )
        .replace("px-2.5", "px-[" + fieldInset("input") + "]")
        .replace("py-1 ", "py-[var(--tm-input-padding-y," + py + ")] ")
        .replace(
          "py-2 ",
          "py-[var(--tm-textarea-padding-y,calc(" + py + "*2))] "
        )
        .replace(
          "text-base",
          typed(
            v("field-mobile-size", "var(--text-base)"),
            v("field-mobile-leading", "var(--text-base--line-height,1.5)")
          )
        )
      if (owner === "InputGroup") {
        s = s.replace(
          /(pl|pr)-1\.5(?= |$)/g,
          "$1-[" + v("input-gap", "calc(" + gx + "*1.5)") + "]"
        )
        s += " bg-[color:var(--_tm-fill)]"
      } else
        s +=
          " font-[number:var(--tm-input-weight,400)] tracking-[var(--tm-input-tracking,normal)]"
    }
    const shadow = v("field-shadow", v("control-shadow", "0_0_#0000"))
    if (owner === "SelectTrigger")
      s =
        s.replace(
          "border-[color:var(--_tm-hover-edge,var(--_tm-select-edge))]",
          "border-(color:--raised-border)"
        ) + " tm-raised shadow-(shadow:--raised-shadow)"
    else
      s +=
        " shadow-[shadow:" +
        (select ? v("select-shadow", shadow) : shadow) +
        "]"
  }
  if (owner === "inputGroupAddonVariants" && group === "base") {
    s = s
      .replace(
        "text-sm",
        typed(v("field-size", "var(--text-sm)"), v("field-leading", "20px"))
      )
      .replace("gap-2", "gap-[var(--tm-addon-gap,calc(" + gx + "*2))]")
      .replace("py-1.5", "py-[var(--tm-addon-inset,calc(" + py + "*1.5))]")
  }
  if (owner === "InputGroupTextarea")
    s = s.replace(
      "py-2",
      "py-[var(--tm-group-textarea-inset,calc(" + py + "*2))]"
    )
  if (owner === "inputGroupAddonVariants" && group === "align") {
    s = s.replace(
      /(pt|pb)-2(?= |$)/g,
      "$1-[var(--tm-addon-padding-y,calc(" + py + "*2))]"
    )
    s = s
      .replace(
        /(pl|pr|px)-2(?:\.5)?(?= |$)/,
        "$1-[" + fieldInset("input") + "]"
      )
      .replace(/ has-\[>(?:button|kbd)\]:m[lr]-\[-[.\d]+rem\]/g, "")
  }
  if (owner === "InputGroupInput") s += " h-full"
  if (owner === "inputGroupButtonVariants" && group === "size") {
    const unit = kind.includes("xs") ? "xs" : "sm"
    const h =
      "[min(" +
      v("control-height-" + unit) +
      ",calc(" +
      v(
        "input-height",
        v("control-height", v("input-base-height", v("control-base-height")))
      ) +
      "_-_4px))]"
    s = s
      .replace(/^(h|size)-\d+/, "$1-" + h)
      .replace(
        "rounded-[calc(var(--radius)-3px)]",
        "rounded-[max(0px,calc(var(--tm-input-radius,var(--tm-control-radius))_-_3px))]"
      )
    if (kind === "sm") s = "h-" + h
  }
  if (owner === "Label")
    s = s
      .replace(
        "text-sm",
        "text-[length:var(--tm-label-size,var(--text-sm))]/[var(--text-sm--line-height,1.42857)]"
      )
      .replace("font-medium", "font-[number:var(--tm-label-weight,500)]")
  return s.replace(/hover:(bg|text)-([^ ]+)/g, (_, prop, value) => {
    if (value.includes("--tm-") || value.includes("--_tm-")) return _
    const main = role === "badge" && group === "variant"
    const id = main ? role + "-" + variant : role
    const family =
      main && !["outline", "ghost"].includes(variant)
        ? "action-" + variant
        : "action-neutral"
    const tail = "-hover" + (prop === "text" ? "-foreground" : "")
    const fallback = main
      ? hoverColor(family.slice(7), prop, color(value))
      : color(value)
    return (
      "hover:" +
      prop +
      "-[color:" +
      v(id + tail, v(family + tail, fallback)) +
      "]"
    )
  })
}
const stockDir = join(coreRoot, "stock")
for (const file of readdirSync(stockDir)
  .filter((f) => f.endsWith(".tsx"))
  .sort()) {
  for (const { key, value } of sites(
    file,
    read(join(stockDir, file), "utf8")
  )) {
    const next = convert(file, key, value)
    if (next !== value) (rules[file] ??= []).push([key, value, next])
  }
}

// Resolve fallbacks on the painted element so local scopes are always honored.
// Zero specificity lets the neutral segment and forced-color rules win.
function paintCss() {
  const values = new Map()
  const lines = ["@layer components {"]
  for (const target of paintTargets) {
    const { key, selector, parent, state } = target
    const fallback = parent ? values.get(parent) : "none"
    if (!fallback) throw Error("Missing paint parent " + parent + " for " + key)
    const value = "var(--" + key + ", " + fallback + ")"
    values.set(key, value)
    if (!selector) continue
    const glass = glassScope(target)
    const local = glass
      ? ["filter", "opacity"]
          .map((k) => ` --_tm-local-${k}: var(--${glass.prefix}${k});`)
          .join("")
      : ""
    const rule = `:where(${selector}) { background-image: ${value};${local} }`
    lines.push(
      state === "hover"
        ? "  @media (hover: hover) { " + rule + " }"
        : "  " + rule
    )
  }
  return [...lines, "}"].join("\n")
}

const rulesJson = JSON.stringify(rules)
const coreCss =
  ["base", "actions", "surfaces", "paint", "finish"]
    .map((part) =>
      part === "paint"
        ? paintCss()
        : read(join(genDir, part + ".css"), "utf8").trimEnd()
    )
    .join("\n") +
  "\n" +
  zoneCss() +
  "\n" +
  utilities() +
  "\n"

const outputs = [
  [join(coreRoot, "rules.json"), rulesJson],
  [join(coreRoot, "core.css"), coreCss],
]

if (flags.check) {
  const drifted = outputs
    .filter(
      ([file, content]) => !existsSync(file) || read(file, "utf8") !== content
    )
    .map(([file]) => file)
  if (drifted.length) {
    console.error(
      "Core generated files are out of date:\n" + drifted.join("\n")
    )
    process.exit(1)
  }
  console.log(Object.keys(rules).length, "files (check passed)")
} else {
  for (const [file, content] of outputs) write(file, content)
  console.log(Object.keys(rules).length, "files")
}
