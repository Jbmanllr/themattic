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
import { actionClasses, badgeClasses } from "./actions.mjs"
import { hoverUtility, parseColorToken } from "./css-helpers.mjs"
import { fieldClasses } from "./fields-rules.mjs"
import { sha256Lf } from "./hash.mjs"
import { isDirectRun, writeOrCheckOutputs } from "./io.mjs"
import { utilities } from "./spacing.mjs"
import { focusClasses, surfaceClasses } from "./surfaces.mjs"
import { TokenPlan } from "./token-plan.mjs"
import { attachTransitions, transitions } from "./transitions.mjs"
import { COMMIT_SHA_RE, ISO_DATE_RE } from "./upstream-fetch.mjs"
import { hoverColor, zoneCss } from "./zones.mjs"

const defaultGenDir = import.meta.dirname
const defaultCoreRoot = resolve(defaultGenDir, "..")

/**
 * Validate `gen/upstream.json` shape and assert that its pinned `shadcnVersion`
 * matches `packages/core/package.json`'s `devDependencies.shadcn`.
 *
 * @param {unknown} upstreamConfig
 * @param {unknown} pkg
 */
function validateUpstreamConfig(upstreamConfig, pkg) {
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
  if (typeof cfg.commit !== "string" || !COMMIT_SHA_RE.test(cfg.commit)) {
    throw new Error(
      `Invalid gen/upstream.json commit: expected 40-char lowercase SHA (got ${JSON.stringify(cfg.commit)})`
    )
  }
  if (typeof cfg.date !== "string" || !ISO_DATE_RE.test(cfg.date)) {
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
  const [, group, kind] = key.split("/")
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
  if (role === "badge") badgeClasses(key, plan)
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
      const fallback = main
        ? hoverColor(family.slice(7), prop, parseColorToken(value))
        : parseColorToken(value)
      return hoverUtility(prefix, prop, id, family, fallback)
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
 */
export function runPrepare({ coreRoot = defaultCoreRoot, check = false } = {}) {
  const resolvedPkg = JSON.parse(read(join(coreRoot, "package.json"), "utf8"))
  const resolvedUpstream = JSON.parse(
    read(join(coreRoot, "gen/upstream.json"), "utf8")
  )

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

  attachTransitions(
    files,
    /** @type {Record<string, Record<string, unknown[]>>} */ (transitions),
    String(resolvedPkg.version)
  )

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
