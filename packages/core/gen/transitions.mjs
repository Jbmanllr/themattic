import {
  compareSemver,
  isPlainObject,
  isReplaceMap,
  isStringArray,
  parseSemver,
} from "../src/tokens.mjs"

export const MAX_ALTERNATIVES_PER_SITE = 2

const ALLOWED_ALTERNATIVE_KEYS = new Set([
  "targetMatch",
  "deprecatedIn",
  "removeIn",
  "note",
  "match",
  "remove",
  "replace",
  "add",
])

/**
 * Centrally declared, strictly bounded transition alternatives for prior
 * upstream shadcn/ui Base Nova token shapes.
 *
 * Each entry targets a specific `(file, key)` site rule (with optional
 * `targetMatch: string[]` when a `(file, key)` has multiple rules) and
 * declares ONLY token deltas (`match`, `remove`, `replace`, `add`) plus
 * lifecycle metadata (`deprecatedIn`, `removeIn`, `note`).
 *
 * Constraints enforced by `validateTransitions` and unit tests:
 * - At most 2 alternatives per `(file, key)` site rule.
 * - For `0.x` releases, `removeIn` must be at most one minor release after
 *   `deprecatedIn` (e.g. `deprecatedIn: "0.1.1"` -> `removeIn: "0.2.0"`).
 * - Every active alternative must satisfy `removeIn > package.json version`.
 *
 * Shape:
 * {
 *   "button.tsx": {
 *     "buttonVariants/variant/secondary": [
 *       {
 *         deprecatedIn: "0.1.1",
 *         removeIn: "0.2.0",
 *         note: "Prior Base Nova hover utility",
 *         replace: { ... },
 *       }
 *     ]
 *   }
 * }
 */
export const transitions = {}

function isNonEmptyStringArray(value) {
  return (
    isStringArray(value) &&
    value.length > 0 &&
    value.every((item) => item.trim().length > 0)
  )
}

export function validateTransitions(registry, packageVersion) {
  const pkgSemver = parseSemver(packageVersion)
  if (!pkgSemver) {
    throw new Error(`Invalid package version: ${packageVersion}`)
  }

  for (const [file, siteMap] of Object.entries(registry)) {
    if (!isPlainObject(siteMap)) {
      throw new Error(`Invalid transitions map for ${file}`)
    }
    for (const [key, list] of Object.entries(siteMap)) {
      if (!Array.isArray(list)) {
        throw new Error(`Transitions for ${file} (${key}) must be an array`)
      }
      const countsByTarget = new Map()
      for (const alt of list) {
        if (!isPlainObject(alt)) {
          throw new Error(
            `Alternative in ${file} (${key}) must be a plain object`
          )
        }
        for (const prop of Object.keys(alt)) {
          if (!ALLOWED_ALTERNATIVE_KEYS.has(prop)) {
            throw new Error(
              `Disallowed key "${prop}" in transition ${file} (${key})`
            )
          }
        }
        if (
          alt.targetMatch !== undefined &&
          !isNonEmptyStringArray(alt.targetMatch)
        ) {
          throw new Error(
            `Invalid targetMatch in transition ${file} (${key}): must be a non-empty array of strings`
          )
        }
        const targetSig = alt.targetMatch
          ? [...new Set(alt.targetMatch)].sort().join("\0")
          : ""
        const nextCount = (countsByTarget.get(targetSig) ?? 0) + 1
        if (nextCount > MAX_ALTERNATIVES_PER_SITE) {
          throw new Error(
            `${file} (${key}) has ${nextCount} alternatives; max allowed is ${MAX_ALTERNATIVES_PER_SITE}`
          )
        }
        countsByTarget.set(targetSig, nextCount)
        const dep = parseSemver(alt.deprecatedIn)
        const rem = parseSemver(alt.removeIn)
        if (!dep) {
          throw new Error(
            `Invalid deprecatedIn "${alt.deprecatedIn}" in ${file} (${key})`
          )
        }
        if (!rem) {
          throw new Error(
            `Invalid removeIn "${alt.removeIn}" in ${file} (${key})`
          )
        }
        if (typeof alt.note !== "string" || alt.note.trim().length === 0) {
          throw new Error(
            `Transition in ${file} (${key}) must include a non-empty note`
          )
        }
        if (compareSemver(alt.removeIn, alt.deprecatedIn) <= 0) {
          throw new Error(
            `Transition in ${file} (${key}) has removeIn (${alt.removeIn}) <= deprecatedIn (${alt.deprecatedIn})`
          )
        }
        if (dep.major === 0) {
          if (
            rem.major !== 0 ||
            rem.minor > dep.minor + 1 ||
            (rem.minor === dep.minor + 1 && rem.patch > 0)
          ) {
            throw new Error(
              `Transition in ${file} (${key}) exceeds one 0.x minor window: deprecatedIn ${alt.deprecatedIn}, removeIn ${alt.removeIn}`
            )
          }
        } else if (rem.major > dep.major + 1) {
          throw new Error(
            `Transition in ${file} (${key}) exceeds one major window: deprecatedIn ${alt.deprecatedIn}, removeIn ${alt.removeIn}`
          )
        }
        if (compareSemver(alt.removeIn, packageVersion) <= 0) {
          throw new Error(
            `Expired transition in ${file} (${key}): removeIn ${alt.removeIn} <= package version ${packageVersion}`
          )
        }
        if (alt.match !== undefined && !isStringArray(alt.match)) {
          throw new Error(`Invalid match array in transition ${file} (${key})`)
        }
        if (alt.remove !== undefined && !isStringArray(alt.remove)) {
          throw new Error(`Invalid remove array in transition ${file} (${key})`)
        }
        if (alt.replace !== undefined && !isReplaceMap(alt.replace)) {
          throw new Error(`Invalid replace map in transition ${file} (${key})`)
        }
        if (alt.add !== undefined && !isStringArray(alt.add)) {
          throw new Error(`Invalid add array in transition ${file} (${key})`)
        }
      }
    }
  }
}

export function attachTransitions(filesRules, registry, packageVersion) {
  validateTransitions(registry, packageVersion)
  for (const [file, siteMap] of Object.entries(registry)) {
    const rules = Object.hasOwn(filesRules, file) ? filesRules[file] : undefined
    if (!rules) {
      throw new Error(`Transition targets unknown file ${file}`)
    }
    for (const [key, list] of Object.entries(siteMap)) {
      if (list.length === 0) continue
      const keyMatches = rules.filter((rule) => rule.key === key)
      const byRule = new Map()
      for (const alt of list) {
        const matches = alt.targetMatch
          ? keyMatches.filter((rule) => {
              const ruleMatchSet = new Set(rule.match ?? [])
              return alt.targetMatch.every((token) => ruleMatchSet.has(token))
            })
          : keyMatches
        if (matches.length !== 1) {
          const selectorDesc = alt.targetMatch
            ? ` [targetMatch: ${alt.targetMatch.join(", ")}]`
            : ""
          throw new Error(
            `Transition ${file} (${key})${selectorDesc} matched ${matches.length} rules; expected 1`
          )
        }
        const targetRule = matches[0]
        const runtimeAlt = { ...alt }
        delete runtimeAlt.targetMatch
        const bucket = byRule.get(targetRule) ?? []
        bucket.push(runtimeAlt)
        byRule.set(targetRule, bucket)
      }
      for (const [targetRule, bucket] of byRule.entries()) {
        if (bucket.length > MAX_ALTERNATIVES_PER_SITE) {
          throw new Error(
            `${file} (${key}) has ${bucket.length} alternatives; max allowed is ${MAX_ALTERNATIVES_PER_SITE}`
          )
        }
        targetRule.alternatives = [...bucket].sort((a, b) =>
          compareSemver(b.deprecatedIn, a.deprecatedIn)
        )
      }
    }
  }
}
