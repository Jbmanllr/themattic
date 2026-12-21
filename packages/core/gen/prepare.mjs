import { glassScope, paintTargets } from "@themattic/theme"
import { existsSync, readdirSync, readFileSync as read } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { sites } from "../src/sites.mjs"
import { validateRulesDoc } from "../src/sync.mjs"
import { applyFileRules, splitTokens, toLogicalToken } from "../src/tokens.mjs"
import { actionClasses, badgeClasses } from "./actions.mjs"
import { hoverUtility, parseColorToken } from "./css-helpers.mjs"
import { fieldClasses } from "./fields-rules.mjs"
import { sha256Lf } from "./hash.mjs"
import { isDirectRun, writeOrCheckOutputs } from "./io.mjs"
import { utilities } from "./spacing.mjs"
import { focusClasses, surfaceClasses } from "./surfaces.mjs"
import { TokenPlan, parseSite } from "./token-plan.mjs"
import { attachTransitions, transitions } from "./transitions.mjs"
import { loadUpstreamConfig } from "./upstream-fetch.mjs"
import { hoverColor, zoneCss } from "./zones.mjs"

const defaultGenDir = import.meta.dirname
const defaultCoreRoot = resolve(defaultGenDir, "..")

/**
 * Convert a single Stock class-list site into a token-level rule, or `null`
 * when no Core token transform applies.
 *
 * @param {string} file
 * @param {string} key
 * @param {string} value
 * @returns {import("./token-plan.mjs").TokenRule | null}
 */
export function convertSite(file, key, value) {
  const plan = new TokenPlan(value)
  const site = parseSite(file, key)

  focusClasses(site, plan)
  if (
    ["button", "toggle", "button-group", "toggle-group", "switch"].includes(
      site.role
    )
  ) {
    actionClasses(site, plan)
    return plan.toRule(site.key)
  }

  surfaceClasses(site, plan)
  if (site.role === "badge") badgeClasses(site, plan)
  fieldClasses(site, plan)

  plan.replace(
    /(^|.*:)hover:(bg|text)-([^\s]+)$/,
    (full, prefix, prop, color) => {
      if (color.includes("--tm-") || color.includes("--_tm-")) return full
      const main = site.role === "badge" && site.group === "variant"
      const id = main ? site.role + "-" + site.variant : site.role
      const family =
        main && !["outline", "ghost"].includes(site.variant ?? "")
          ? "action-" + site.variant
          : "action-neutral"
      const fallback = main
        ? hoverColor(family.slice(7), prop, parseColorToken(color))
        : parseColorToken(color)
      return hoverUtility(prefix, prop, id, family, fallback)
    }
  )

  return plan.toRule(site.key)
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
 */
export function runPrepare({ coreRoot = defaultCoreRoot, check = false } = {}) {
  const { pkg: resolvedPkg, upstreamConfig: resolvedUpstream } =
    loadUpstreamConfig(coreRoot)

  const stockDir = join(coreRoot, "stock")
  const stockFiles = readdirSync(stockDir)
    .filter((f) => f.endsWith(".tsx"))
    .sort()

  if (resolvedUpstream.ignored) {
    const stockNames = new Set(stockFiles.map((f) => f.replace(/\.tsx$/, "")))
    const overlap = Object.keys(resolvedUpstream.ignored)
      .filter((name) => stockNames.has(name))
      .sort()
    if (overlap.length > 0) {
      throw new Error(
        `gen/upstream.json ignored components also exist in stock/: ${overlap.join(", ")}`
      )
    }
  }

  /** @type {Record<string, string>} */
  const components = {}
  /** @type {Record<string, import("../src/validate.mjs").FileRule[]>} */
  const files = {}

  for (const file of stockFiles) {
    const src = read(join(stockDir, file), "utf8")
    components[file] = sha256Lf(src)
    const fileSites = sites(file, src)
    const fileRules = []

    for (const site of fileSites) {
      const rule = convertSite(file, site.key, site.value)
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

  attachTransitions(files, transitions, String(resolvedPkg.version))

  // Verify every generated rule round-trips cleanly and unambiguously on stock.
  for (const file of stockFiles) {
    const plan = files[file] ?? []
    if (plan.length === 0) continue
    const src = read(join(stockDir, file), "utf8")
    const result = applyFileRules(file, src, plan)
    if (result.errors.length > 0) {
      throw new Error(
        `Generated rules failed self-check on ${file}:\n` +
          result.errors.map((err) => err.detail).join("\n")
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
  validateRulesDoc(rulesDoc)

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
