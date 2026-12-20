/**
 * Zero-dependency validation and semver helpers shared by `@themattic/core`
 * runtime (`src/`) and codegen (`gen/`) without loading `@babel/parser`.
 *
 * Must remain Node `>=20.18.0` compatible (no `import.meta.dirname`, no external
 * runtime imports).
 */

/**
 * @typedef {object} SemverParts
 * @property {number} major
 * @property {number} minor
 * @property {number} patch
 *
 * @typedef {object} RuleFields
 * @property {string[]} [match]
 * @property {string[]} [remove]
 * @property {Record<string, string[]>} [replace]
 * @property {string[]} [add]
 *
 * @typedef {RuleFields & { deprecatedIn: string, removeIn: string, note: string }} RuleAlternative
 * @typedef {RuleFields & { key: string, alternatives?: RuleAlternative[] }} FileRule
 */

/**
 * Format an unknown thrown value into a concise message string.
 *
 * @param {unknown} error
 * @returns {string}
 */
export function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

/**
 * @param {unknown} value
 * @returns {value is string[]}
 */
export function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, string[]>}
 */
function isReplaceMap(value) {
  if (!isPlainObject(value)) return false
  return Object.entries(value).every(
    ([k, v]) => typeof k === "string" && isStringArray(v)
  )
}

/**
 * Validate optional `match`, `remove`, `replace`, and `add` token-rule fields.
 *
 * @param {Record<string, unknown>} obj
 * @param {string} label
 * @param {(detail: string) => Error} createError
 */
export function validateRuleFields(obj, label, createError) {
  if (obj.match !== undefined && !isStringArray(obj.match)) {
    throw createError(`invalid match in ${label}`)
  }
  if (obj.remove !== undefined && !isStringArray(obj.remove)) {
    throw createError(`invalid remove in ${label}`)
  }
  if (obj.replace !== undefined && !isReplaceMap(obj.replace)) {
    throw createError(`invalid replace in ${label}`)
  }
  if (obj.add !== undefined && !isStringArray(obj.add)) {
    throw createError(`invalid add in ${label}`)
  }
}

/**
 * @param {unknown} version
 * @returns {SemverParts | null}
 */
export function parseSemver(version) {
  if (typeof version !== "string") return null
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) throw new Error(`Invalid semver comparison: ${a} vs ${b}`)
  return pa.major - pb.major || pa.minor - pb.minor || pa.patch - pb.patch
}
