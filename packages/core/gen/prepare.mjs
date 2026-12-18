import { zoneCss, semantic, hoverColor } from "./zones.mjs"
import { utilities, px, py, gx, times } from "./spacing.mjs"
import { actionClasses } from "./actions.mjs"
import { focusClasses, surfaceClasses } from "./surfaces.mjs"
import { TokenPlan } from "./token-plan.mjs"
import { attachTransitions, transitions } from "./transitions.mjs"
import { glassScope, paintTargets } from "@themattic/theme"
import { sites } from "../src/sites.mjs"
import { applyFileRules, splitTokens, toLogicalToken } from "../src/tokens.mjs"
import { createHash } from "node:crypto"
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

const v = (key, fallback) =>
  "var(--tm-" + key + (fallback ? "," + fallback : "") + ")"
const fieldInset = (field) => v(field + "-padding", v("field-padding"))
const typed = (size, lead = "var(--_tm-leading)") =>
  "text-[length:" + size + "]/[" + lead + "]"
const color = (name) => {
  if (name.startsWith("[")) return name.slice(1, -1)
  const [base, a] = name.split("/")
  return a
    ? "color-mix(in_oklab,var(--" + base + ")_" + a + "%,transparent)"
    : "var(--" + base + ")"
}

function sha256Normalized(content) {
  const lf = content.replace(/\r\n/g, "\n")
  return "sha256:" + createHash("sha256").update(lf, "utf8").digest("hex")
}

function convert(file, key, s) {
  const plan = new TokenPlan(s)
  const [owner, group, kind] = key.split("/")
  const role = file.replace(".tsx", "")
  const variant = kind === "default" ? "primary" : kind

  focusClasses(file, key, plan)
  if (
    ["button", "toggle", "button-group", "toggle-group", "switch"].includes(
      role
    )
  ) {
    actionClasses(file, key, plan)
    return plan.toRule(key)
  }

  surfaceClasses(file, key, plan)

  if (owner === "sidebarMenuButtonVariants" && group === "base") {
    plan.replace("gap-2", "gap-[var(--tm-sidebar-gap," + times(gx, 2) + ")]")
    plan.replace(
      "rounded-md",
      "rounded-[var(--tm-sidebar-radius,var(--radius-md))]"
    )
    plan.replace("p-2", [
      "px-[var(--tm-sidebar-padding," + times(px, 2) + ")]",
      "py-2",
    ])
    plan.add("font-[number:var(--tm-sidebar-weight,inherit)]")
  }
  if (owner === "Checkbox") {
    plan.replace(
      "size-4",
      "size-[var(--tm-checkbox-size,calc(var(--spacing)*4))]"
    )
    plan.replace(
      /^(.*)border-input$/,
      "$1border-[color:var(--tm-checkbox-border,var(--_tm-zone-field-edge,var(--input)))]"
    )
    plan.replace(
      "dark:bg-input/30",
      "dark:bg-[color:var(--tm-checkbox-fill,color-mix(in_oklab,var(--input)_30%,transparent))]"
    )
    plan.replace(
      "rounded-[4px]",
      "rounded-[var(--tm-checkbox-radius,min(4px,calc(var(--radius)*0.5)))]"
    )
  }
  if (role === "badge") {
    const r = v("badge-radius", "calc(var(--radius)*2.6)")
    plan.replace(
      /rounded-(([lrtb])-)?(lg|md|xl|4xl|full|\[min\(.*?\)\])$/,
      (_, __, side = "") =>
        "rounded-" + (side ? side + "-" : "") + "[" + r + "]"
    )
    plan.replace(
      "text-xs",
      typed(
        v("badge-size", "var(--text-xs)"),
        v("badge-leading", "var(--text-xs--line-height,1.33333)")
      )
    )
    if (group === "base") {
      plan.replace("h-5", "h-[var(--tm-badge-height,calc(var(--spacing)*5))]")
      plan.replace("px-2", "px-[var(--tm-badge-padding,calc(" + px + "*2))]")
      plan.replace("font-medium", "font-[number:var(--tm-badge-weight,500)]")
      if (plan.has("border") && plan.has("border-transparent")) {
        plan.replace("border", "border-[length:var(--tm-badge-edge,1px)]")
      }
      plan.replace("py-0.5", "py-[var(--tm-badge-inset,calc(" + py + "*0.5))]")
      plan.replace("gap-1", "gap-[var(--tm-badge-gap," + gx + ")]")
      plan.add(
        "[text-transform:var(--tm-badge-case,none)]",
        "tracking-[var(--tm-badge-tracking,normal)]"
      )
    }
  }
  if (role === "badge" && group === "variant") {
    if (kind === "secondary")
      plan.add("border-[color:var(--tm-badge-secondary-border,transparent)]")
    if (kind === "outline")
      plan.add("bg-[color:var(--tm-badge-outline-fill,transparent)]")
    if (["default", "secondary", "destructive"].includes(kind)) {
      plan.replace(
        /^bg-([^\s]+)$/,
        (_, bg) =>
          "bg-[color:" +
          v("badge-" + variant + "-fill", semantic(bg, color(bg))) +
          "]",
        { firstOnly: true }
      )
      plan.replace(
        "dark:bg-destructive/20",
        "dark:bg-[color:" +
          v("badge-destructive-fill", color("destructive/20")) +
          "]"
      )
    }
    plan.replace(
      /^text-([a-z-]+)$/,
      (_, fg) =>
        "text-[color:" +
        v("badge-" + variant + "-foreground", semantic(fg, color(fg))) +
        "]",
      { firstOnly: true }
    )
    if (kind === "ghost")
      plan.add("text-[color:var(--tm-badge-ghost-foreground,inherit)]")
  }
  if (owner === "SelectTrigger" && group === "className") {
    plan.replace(
      "size-4",
      "size-[var(--tm-select-icon-size,calc(var(--spacing)*4))]"
    )
  }
  if (
    owner === "NativeSelect" &&
    group === "className" &&
    plan.startsWith("pointer-events-none")
  ) {
    plan.replace(
      "size-4",
      "size-[var(--tm-select-icon-size,calc(var(--spacing)*4))]"
    )
  }
  const fields = [
    "Input",
    "Textarea",
    "InputGroup",
    "NativeSelect",
    "SelectTrigger",
  ]
  if (fields.includes(owner) && plan.has("border-input")) {
    const select = owner.includes("Select")
    // Keep the actual declarations in Tailwind. A plain local h-*, rounded-* or
    // bg-* can replace them even when a size or a mode selected their value.
    plan.add("tm-field")
    if (select) plan.add("tm-select")
    if (plan.has("border") && plan.has("border-input")) {
      plan.replace("border", "border-[length:var(--tm-control-edge,1px)]")
      plan.replace(
        "border-input",
        "border-[color:var(--_tm-hover-edge,var(--_tm-edges))]"
      )
    }
    plan.replace("bg-transparent", "bg-[color:var(--_tm-fill)]", {
      firstOnly: true,
    })
    plan.remove("dark:bg-input/30")
    plan.replace("rounded-lg", "rounded-[var(--_tm-field-radius)]", {
      firstOnly: true,
    })
    plan.replaceLast(/(^|.*:)text-sm$/, "$1" + typed("var(--_tm-type)"))
    plan.replace(
      /^(.*)disabled:bg-input\/50$/,
      "$1disabled:bg-[color:var(--_tm-disabled-fill)]"
    )
    plan.remove("dark:disabled:bg-input/80")
    plan.replace(
      "focus-visible:border-ring",
      "focus-visible:border-[color:var(--_tm-field-focus)]"
    )
    plan.replace(
      "aria-invalid:border-destructive",
      "aria-invalid:border-[color:var(--_tm-field-invalid)]"
    )
    plan.remove("dark:aria-invalid:border-destructive/50")
    plan.replace(
      "aria-invalid:ring-3",
      "aria-invalid:ring-[length:var(--tm-field-invalid-width,3px)]"
    )
    if (select) {
      const native = owner === "NativeSelect"
      plan.rewrite("var(--_tm-edges)", "var(--_tm-select-edge)")
      plan.rewrite("var(--_tm-fill)", "var(--_tm-select-bg)")
      plan.rewrite("var(--_tm-field-focus)", "var(--_tm-select-focus)")
      plan.replace(
        /^(?:data-\[size=default\]:)?h-8$/,
        "h-[var(--_tm-select-height)]",
        { firstOnly: true }
      )
      plan.remove("data-[size=sm]:h-7")
      plan.remove("data-[size=sm]:rounded-[min(var(--radius-md),10px)]")
      plan.replace("pl-2.5", "pl-[var(--_tm-select-start)]")
      plan.replace(
        /^pr-(?:2|8)$/,
        native
          ? "pr-[var(--tm-native-select-inset,calc(" + px + "*8))]"
          : "pr-[var(--_tm-select-end)]"
      )
      plan.replace(/^py-(?:1|2)$/, "py-[var(--_tm-select-y)]")
      plan.remove("data-[size=sm]:py-0.5")
      plan.replace(
        "dark:hover:bg-input/50",
        "hover:bg-[color:var(--tm-" +
          role +
          "-hover,var(--tm-action-neutral-hover,var(--_tm-zone-hover,var(--_tm-select-hover))))]"
      )
      plan.add(
        "font-[number:var(--tm-select-weight,400)]",
        "text-[color:var(--tm-select-foreground,var(--_tm-zone-ink,inherit))]"
      )
    } else {
      plan.replace(
        "h-8",
        "h-[var(--tm-input-height,var(--tm-control-height,var(--tm-input-base-height,var(--tm-control-base-height))))]"
      )
      plan.replace("px-2.5", "px-[" + fieldInset("input") + "]")
      plan.replace("py-1", "py-[var(--tm-input-padding-y," + py + ")]")
      plan.replace(
        "py-2",
        "py-[var(--tm-textarea-padding-y,calc(" + py + "*2))]"
      )
      plan.replace(
        "text-base",
        typed(
          v("field-mobile-size", "var(--text-base)"),
          v("field-mobile-leading", "var(--text-base--line-height,1.5)")
        )
      )
      if (owner === "InputGroup") {
        plan.replace(
          /^(.*)(pl|pr)-1\.5$/,
          "$1$2-[" + v("input-gap", "calc(" + gx + "*1.5)") + "]"
        )
        plan.add("bg-[color:var(--_tm-fill)]")
      } else {
        plan.add(
          "font-[number:var(--tm-input-weight,400)]",
          "tracking-[var(--tm-input-tracking,normal)]"
        )
      }
    }
    const shadow = v("field-shadow", v("control-shadow", "0_0_#0000"))
    if (owner === "SelectTrigger") {
      plan.replace(
        "border-[color:var(--_tm-hover-edge,var(--_tm-select-edge))]",
        "border-(color:--_tm-raised-border)"
      )
      plan.add("tm-raised", "shadow-(shadow:--_tm-raised-shadow)")
    } else {
      plan.add(
        "shadow-[shadow:" + (select ? v("select-shadow", shadow) : shadow) + "]"
      )
    }
  }
  if (owner === "inputGroupAddonVariants" && group === "base") {
    plan.replace(
      "text-sm",
      typed(v("field-size", "var(--text-sm)"), v("field-leading", "20px"))
    )
    plan.replace("gap-2", "gap-[var(--tm-addon-gap,calc(" + gx + "*2))]")
    plan.replace("py-1.5", "py-[var(--tm-addon-inset,calc(" + py + "*1.5))]")
  }
  if (owner === "InputGroupTextarea") {
    plan.replace(
      "py-2",
      "py-[var(--tm-group-textarea-inset,calc(" + py + "*2))]"
    )
  }
  if (owner === "inputGroupAddonVariants" && group === "align") {
    plan.replace(
      /^(.*)(pt|pb)-2$/,
      "$1$2-[var(--tm-addon-padding-y,calc(" + py + "*2))]"
    )
    plan.replace(/^(pl|pr|px)-2(?:\.5)?$/, "$1-[" + fieldInset("input") + "]", {
      firstOnly: true,
    })
    plan.remove(/^has-\[>(?:button|kbd)\]:m[lr]-\[-[.\d]+rem\]$/)
  }
  if (owner === "InputGroupInput") plan.add("h-full")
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
    plan.replace(/^(h|size)-\d+$/, "$1-" + h)
    plan.replace(
      "rounded-[calc(var(--radius)-3px)]",
      "rounded-[max(0px,calc(var(--tm-input-radius,var(--tm-control-radius))_-_3px))]"
    )
    if (kind === "sm") plan.add("h-" + h)
  }
  if (owner === "Label") {
    plan.replace(
      "text-sm",
      "text-[length:var(--tm-label-size,var(--text-sm))]/[var(--text-sm--line-height,1.42857)]"
    )
    plan.replace("font-medium", "font-[number:var(--tm-label-weight,500)]")
  }
  plan.replace(
    /(^|.*:)hover:(bg|text)-([^\s]+)$/,
    (full, prefix, prop, value) => {
      if (value.includes("--tm-") || value.includes("--_tm-")) return full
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
        prefix +
        "hover:" +
        prop +
        "-[color:" +
        v(id + tail, v(family + tail, fallback)) +
        "]"
      )
    }
  )

  return plan.toRule(key)
}

function isDirectional(token) {
  return toLogicalToken(token) !== token
}

function chooseMatchTokens(site, sameKeySites, rule) {
  const siteTokens = splitTokens(site.value)
  if (siteTokens.length === 0) return []

  const existingRequired = new Set([
    ...rule.remove,
    ...Object.keys(rule.replace),
  ])
  const isPureAdd = existingRequired.size === 0
  const isMultiSite = sameKeySites.length > 1
  if (!isMultiSite && !isPureAdd) return []

  const others = sameKeySites
    .filter((candidate) => candidate.start !== site.start)
    .map((candidate) => new Set(splitTokens(candidate.value)))

  // Prefer stable, non-directional structural/semantic tokens so match
  // discriminators hold across canonical and rtl: true consumer outputs.
  const scoreToken = (tok) => {
    let score = 0
    if (isDirectional(tok)) score -= 50
    if (/^(?:group\/|peer\/|data-|aria-)/.test(tok)) score += 20
    if (
      /^(?:bg-|border-|text-|fill-|ring-|pointer-events-|flex-|w-full|h-)/.test(
        tok
      )
    )
      score += 10
    if (existingRequired.has(tok)) score -= 5
    return score
  }

  const ranked = [...siteTokens].sort((a, b) => scoreToken(b) - scoreToken(a))

  if (isMultiSite) {
    // Pick the minimal set of tokens that excludes every other site with the same key.
    const chosen = []
    let remaining = others
    // First prefer tokens that uniquely distinguish this site from ALL others at once.
    const uniqueToThis = ranked.filter((tok) =>
      others.every((other) => !other.has(tok))
    )
    if (uniqueToThis.length > 0) {
      chosen.push(uniqueToThis[0])
      if (uniqueToThis.length > 1 && existingRequired.size === 0) {
        chosen.push(uniqueToThis[1])
      }
      return chosen
    }
    for (const tok of ranked) {
      const nextRemaining = remaining.filter((other) => other.has(tok))
      if (nextRemaining.length < remaining.length) {
        chosen.push(tok)
        remaining = nextRemaining
        if (remaining.length === 0) break
      }
    }
    if (remaining.length > 0) {
      throw new Error(
        `Could not compute unique match discriminator for ${site.key}`
      )
    }
    return chosen
  }

  // Pure-add non-empty site: pick up to 2 stable anchor tokens so sync still
  // fails closed if upstream rewrites the variant into something unrelated.
  return ranked.slice(0, Math.min(2, ranked.length))
}

const pkg = JSON.parse(read(join(coreRoot, "package.json"), "utf8"))
const upstreamConfig = JSON.parse(read(join(genDir, "upstream.json"), "utf8"))
const stockDir = join(coreRoot, "stock")
const stockFiles = readdirSync(stockDir)
  .filter((f) => f.endsWith(".tsx"))
  .sort()

const components = {}
const files = {}

for (const file of stockFiles) {
  const src = read(join(stockDir, file), "utf8")
  components[file] = sha256Normalized(src)
  const fileSites = sites(file, src)
  const fileRules = []

  for (const site of fileSites) {
    const rule = convert(file, site.key, site.value)
    if (!rule) continue
    const sameKeySites = fileSites.filter((s) => s.key === site.key)
    const match = chooseMatchTokens(site, sameKeySites, rule)
    const serialized =
      match.length > 0
        ? {
            key: rule.key,
            match,
            remove: rule.remove,
            replace: rule.replace,
            add: rule.add,
          }
        : {
            key: rule.key,
            remove: rule.remove,
            replace: rule.replace,
            add: rule.add,
          }
    fileRules.push(serialized)
  }

  if (fileRules.length > 0) files[file] = fileRules
}

attachTransitions(files, transitions, pkg.version)

// Verify every generated rule round-trips cleanly and unambiguously on stock.
for (const file of stockFiles) {
  const plan = files[file] ?? []
  if (plan.length === 0) continue
  const src = read(join(stockDir, file), "utf8")
  const result = applyFileRules(file, src, plan)
  if (result.errors.length > 0) {
    throw new Error(
      `Generated rules failed self-check on ${file}:\n` +
        result.errors.join("\n")
    )
  }
  if (result.changed !== plan.length) {
    throw new Error(
      `Generated rules mismatch on ${file}: expected ${plan.length} edits, applied ${result.changed}`
    )
  }
}

const rulesDoc = {
  schemaVersion: 1,
  upstream: {
    repo: upstreamConfig.repo,
    style: upstreamConfig.style,
    shadcnVersion: upstreamConfig.shadcnVersion,
    commit: upstreamConfig.commit,
    date: upstreamConfig.date,
    config: upstreamConfig.config,
    components,
  },
  files,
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

const rulesJson = JSON.stringify(rulesDoc, null, 2) + "\n"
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
  console.log(Object.keys(files).length, "files (check passed)")
} else {
  for (const [file, content] of outputs) write(file, content)
  console.log(Object.keys(files).length, "files")
}
