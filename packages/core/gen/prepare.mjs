import { glassScope, paintTargets } from "@themattic/theme"
import { existsSync, readdirSync, readFileSync as read } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { sites } from "../src/sites.mjs"
import {
  applyFileRules,
  isPlainObject,
  parseSemver,
  splitTokens,
  toLogicalToken,
} from "../src/tokens.mjs"
import { actionClasses } from "./actions.mjs"
import { parseColorToken, typed, v } from "./css-helpers.mjs"
import { fieldClasses } from "./fields-rules.mjs"
import { sha256Lf } from "./hash.mjs"
import { isDirectRun, writeOrCheckOutputs } from "./io.mjs"
import { gx, px, py, times, utilities } from "./spacing.mjs"
import { focusClasses, surfaceClasses } from "./surfaces.mjs"
import { TokenPlan } from "./token-plan.mjs"
import { attachTransitions, transitions } from "./transitions.mjs"
import { hoverColor, semantic, zoneCss } from "./zones.mjs"

const defaultGenDir = import.meta.dirname
const defaultCoreRoot = resolve(defaultGenDir, "..")

/**
 * Validate `gen/upstream.json` shape and assert that its pinned `shadcnVersion`
 * matches `packages/core/package.json`'s `devDependencies.shadcn`.
 *
 * @param {unknown} upstreamConfig
 * @param {unknown} pkg
 */
export function validateUpstreamConfig(upstreamConfig, pkg) {
  if (!isPlainObject(upstreamConfig)) {
    throw new Error("Invalid gen/upstream.json: expected a JSON object")
  }
  const cfg = /** @type {Record<string, unknown>} */ (upstreamConfig)
  if (typeof cfg.repo !== "string" || !/^[^/\s]+\/[^/\s]+$/.test(cfg.repo)) {
    throw new Error(
      `Invalid gen/upstream.json repo: expected "owner/name" (got ${JSON.stringify(cfg.repo)})`
    )
  }
  if (typeof cfg.style !== "string" || cfg.style.trim().length === 0) {
    throw new Error(
      "Invalid gen/upstream.json style: expected non-empty string"
    )
  }
  if (
    typeof cfg.shadcnVersion !== "string" ||
    !parseSemver(cfg.shadcnVersion)
  ) {
    throw new Error(
      `Invalid gen/upstream.json shadcnVersion: expected semver x.y.z (got ${JSON.stringify(cfg.shadcnVersion)})`
    )
  }
  if (typeof cfg.commit !== "string" || !/^[0-9a-f]{40}$/.test(cfg.commit)) {
    throw new Error(
      `Invalid gen/upstream.json commit: expected 40-char lowercase SHA (got ${JSON.stringify(cfg.commit)})`
    )
  }
  if (typeof cfg.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.date)) {
    throw new Error(
      `Invalid gen/upstream.json date: expected YYYY-MM-DD (got ${JSON.stringify(cfg.date)})`
    )
  }
  if (!isPlainObject(cfg.config)) {
    throw new Error("Invalid gen/upstream.json config: expected an object")
  }
  const config = /** @type {Record<string, unknown>} */ (cfg.config)
  for (const boolKey of ["rsc", "tsx", "rtl"]) {
    if (typeof config[boolKey] !== "boolean") {
      throw new Error(
        `Invalid gen/upstream.json config.${boolKey}: expected boolean`
      )
    }
  }
  for (const strKey of ["iconLibrary", "menuColor", "menuAccent"]) {
    if (
      typeof config[strKey] !== "string" ||
      config[strKey].trim().length === 0
    ) {
      throw new Error(
        `Invalid gen/upstream.json config.${strKey}: expected non-empty string`
      )
    }
  }
  if (typeof config.tailwindPrefix !== "string") {
    throw new Error(
      "Invalid gen/upstream.json config.tailwindPrefix: expected string"
    )
  }
  if (cfg.ignored !== undefined) {
    if (!isPlainObject(cfg.ignored)) {
      throw new Error(
        "Invalid gen/upstream.json ignored: expected an object mapping component names to rationales"
      )
    }
    for (const [name, rationale] of Object.entries(
      /** @type {Record<string, unknown>} */ (cfg.ignored)
    )) {
      if (typeof rationale !== "string" || rationale.trim().length === 0) {
        throw new Error(
          `Invalid gen/upstream.json ignored["${name}"]: expected non-empty rationale string`
        )
      }
    }
  }
  if (!isPlainObject(pkg)) {
    throw new Error(
      "Invalid packages/core/package.json: expected devDependencies object"
    )
  }
  const pkgObj = /** @type {Record<string, unknown>} */ (pkg)
  if (!isPlainObject(pkgObj.devDependencies)) {
    throw new Error(
      "Invalid packages/core/package.json: expected devDependencies object"
    )
  }
  const devDeps = /** @type {Record<string, unknown>} */ (
    pkgObj.devDependencies
  )
  const pinnedShadcn = devDeps.shadcn
  if (cfg.shadcnVersion !== pinnedShadcn) {
    throw new Error(
      `upstream.json shadcnVersion (${cfg.shadcnVersion}) does not match package.json devDependencies.shadcn (${String(pinnedShadcn)})`
    )
  }
}

/**
 * @param {string} file
 * @param {string} key
 * @param {string} s
 */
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
      plan.add("text-[color:var(--tm-badge-ghost-foreground,inherit)]")
  }

  fieldClasses(role, key, plan)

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
        ? hoverColor(family.slice(7), prop, parseColorToken(value))
        : parseColorToken(value)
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

/** @param {string} token */
function isDirectional(token) {
  return toLogicalToken(token) !== token
}

/**
 * @param {{ key: string, value: string, start: number }} site
 * @param {Array<{ key: string, value: string, start: number }>} sameKeySites
 * @param {{ remove: string[], replace: Record<string, string[]> }} rule
 */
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
  /** @param {string} tok */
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

// Resolve fallbacks on the painted element so local scopes are always honored.
// Zero specificity lets the neutral segment and forced-color rules win.
function paintCss() {
  /** @type {Map<string, string>} */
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

/**
 * Generate (or `--check`) `packages/core/rules.json` and `packages/core/core.css`.
 *
 * @param {object} [options]
 * @param {string} [options.coreRoot]
 * @param {boolean} [options.check]
 * @param {Record<string, unknown>} [options.pkg]
 * @param {Record<string, unknown>} [options.upstreamConfig]
 * @param {Record<string, Record<string, unknown[]>>} [options.transitionsRegistry]
 */
export function runPrepare({
  coreRoot = defaultCoreRoot,
  check = false,
  pkg,
  upstreamConfig,
  transitionsRegistry = /** @type {Record<string, Record<string, unknown[]>>} */ (
    transitions
  ),
} = {}) {
  const resolvedPkg =
    pkg ?? JSON.parse(read(join(coreRoot, "package.json"), "utf8"))
  const resolvedUpstream =
    upstreamConfig ??
    JSON.parse(read(join(coreRoot, "gen/upstream.json"), "utf8"))

  validateUpstreamConfig(resolvedUpstream, resolvedPkg)

  const stockDir = join(coreRoot, "stock")
  const stockFiles = readdirSync(stockDir)
    .filter((f) => f.endsWith(".tsx"))
    .sort()

  /** @type {Record<string, string>} */
  const components = {}
  /** @type {Record<string, Array<Record<string, unknown>>>} */
  const files = {}

  for (const file of stockFiles) {
    const src = read(join(stockDir, file), "utf8")
    components[file] = sha256Lf(src)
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

  attachTransitions(files, transitionsRegistry, String(resolvedPkg.version))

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
      repo: resolvedUpstream.repo,
      style: resolvedUpstream.style,
      shadcnVersion: resolvedUpstream.shadcnVersion,
      commit: resolvedUpstream.commit,
      date: resolvedUpstream.date,
      config: resolvedUpstream.config,
      components,
    },
    files,
  }

  const cssDir = existsSync(join(coreRoot, "gen/base.css"))
    ? join(coreRoot, "gen")
    : defaultGenDir
  const rulesJson = JSON.stringify(rulesDoc, null, 2) + "\n"
  const coreCss =
    ["base", "actions", "surfaces", "paint", "finish"]
      .map((part) =>
        part === "paint"
          ? paintCss()
          : read(join(cssDir, part + ".css"), "utf8").trimEnd()
      )
      .join("\n") +
    "\n" +
    zoneCss() +
    "\n" +
    utilities() +
    "\n"

  /** @type {Array<[string, string]>} */
  const outputs = [
    [join(coreRoot, "rules.json"), rulesJson],
    [join(coreRoot, "core.css"), coreCss],
  ]

  const io = writeOrCheckOutputs(outputs, {
    check,
    label: "Core generated files",
  })

  return {
    ...io,
    fileCount: Object.keys(files).length,
  }
}

function main() {
  const { values: flags } = parseArgs({
    options: { check: { type: "boolean", default: false } },
  })
  const result = runPrepare({ check: flags.check })
  if (!result.ok) {
    console.error(result.report)
    process.exitCode = 1
    return
  }
  console.log(
    flags.check
      ? `${result.fileCount} files (check passed)`
      : `${result.fileCount} files`
  )
}

if (isDirectRun(import.meta.url)) {
  main()
}
