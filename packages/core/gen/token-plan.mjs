import { splitTokens } from "../src/tokens.mjs"

/**
 * @typedef {string | RegExp | ((token: string) => boolean)} TokenTarget
 * @typedef {string | string[]} TokenReplacementValue
 * @typedef {TokenReplacementValue | ((...args: string[]) => TokenReplacementValue)} TokenReplacement
 */

/**
 * @param {TokenReplacementValue} value
 * @returns {string[]}
 */
function toTokenArray(value) {
  if (Array.isArray(value)) return value.flatMap((v) => splitTokens(v))
  return splitTokens(value)
}

/**
 * @param {string} token
 * @param {TokenTarget} target
 * @returns {boolean}
 */
function matchesTarget(token, target) {
  if (typeof target === "string") return token === target
  if (target instanceof RegExp) return target.test(token)
  if (typeof target === "function") return Boolean(target(token))
  return false
}

/**
 * @typedef {object} ParsedSite
 * @property {string} file
 * @property {string} role
 * @property {string} key
 * @property {string} owner
 * @property {string} group
 * @property {string | undefined} kind
 * @property {string | undefined} variant
 */

/**
 * Parse a Stock filename and site key once into its structured descriptor.
 *
 * @param {string} file
 * @param {string} key
 * @returns {ParsedSite}
 */
export function parseSite(file, key) {
  const [owner = "", group = "", kind] = key.split("/")
  return {
    file,
    role: file.replace(/\.[^.]+$/, ""),
    key,
    owner,
    group,
    kind,
    variant: kind === "default" ? "primary" : kind,
  }
}

/**
 * @typedef {object} TokenRule
 * @property {string} key
 * @property {string[]} remove
 * @property {Record<string, string[]>} replace
 * @property {string[]} add
 */

// Tracks per-stock-token provenance across chained Core transforms so every
// emitted rule expresses exact semantic `remove`, 1-to-many `replace`, and `add`.
export class TokenPlan {
  /** @param {string} source */
  constructor(source) {
    this.source = source
    /** @type {Array<{ origin: string, tokens: string[] }>} */
    this.entries = splitTokens(source).map((token) => ({
      origin: token,
      tokens: [token],
    }))
    /** @type {string[]} */
    this.added = []
  }

  currentTokens() {
    return [...this.entries.flatMap((entry) => entry.tokens), ...this.added]
  }

  /** @param {TokenTarget} target */
  has(target) {
    return this.currentTokens().some((token) => matchesTarget(token, target))
  }

  /** @param {string} prefix */
  startsWith(prefix) {
    return this.source.startsWith(prefix)
  }

  /**
   * @param {TokenTarget} target
   * @param {TokenReplacement} replacement
   * @param {{ firstOnly?: boolean }} [options]
   */
  replace(target, replacement, { firstOnly = false } = {}) {
    let replaced = 0
    for (const entry of this.entries) {
      /** @type {string[]} */
      const next = []
      let touched = false
      for (const tok of entry.tokens) {
        if (firstOnly && replaced > 0) {
          next.push(tok)
          continue
        }
        let matched = false
        /** @type {TokenReplacementValue} */
        let out = ""
        if (target instanceof RegExp) {
          const m = target.exec(tok)
          if (m) {
            matched = true
            out =
              typeof replacement === "function"
                ? replacement(m[0], ...m.slice(1))
                : typeof replacement === "string"
                  ? tok.replace(target, replacement)
                  : replacement
          }
        } else if (matchesTarget(tok, target)) {
          matched = true
          out =
            typeof replacement === "function" ? replacement(tok) : replacement
        }
        if (matched) {
          touched = true
          replaced++
          next.push(...toTokenArray(out))
        } else {
          next.push(tok)
        }
      }
      if (touched) entry.tokens = next
    }
    return replaced > 0
  }

  /**
   * @param {TokenTarget} target
   * @param {TokenReplacementValue} replacement
   */
  replaceOrAdd(target, replacement) {
    if (!this.replace(target, replacement)) {
      this.add(replacement)
    }
  }

  /**
   * @param {TokenTarget} target
   * @param {TokenReplacement} replacement
   */
  replaceLast(target, replacement) {
    let lastEntry = null
    let lastIdx = -1
    for (const entry of this.entries) {
      for (let i = 0; i < entry.tokens.length; i++) {
        if (matchesTarget(entry.tokens[i], target)) {
          lastEntry = entry
          lastIdx = i
        }
      }
    }
    if (!lastEntry || lastIdx === -1) return false
    const tok = lastEntry.tokens[lastIdx]
    const out =
      typeof replacement === "function"
        ? replacement(tok)
        : target instanceof RegExp && typeof replacement === "string"
          ? tok.replace(target, replacement)
          : replacement
    lastEntry.tokens.splice(lastIdx, 1, ...toTokenArray(out))
    return true
  }

  /** @param {TokenTarget} target */
  remove(target) {
    let removed = 0
    for (const entry of this.entries) {
      const kept = entry.tokens.filter((tok) => {
        if (matchesTarget(tok, target)) {
          removed++
          return false
        }
        return true
      })
      entry.tokens = kept
    }
    return removed > 0
  }

  /** @param {...TokenReplacementValue} values */
  add(...values) {
    for (const val of values) {
      for (const tok of toTokenArray(val)) {
        if (!this.added.includes(tok)) this.added.push(tok)
      }
    }
  }

  /**
   * @param {string} key
   * @returns {TokenRule | null}
   */
  toRule(key) {
    /** @type {string[]} */
    const remove = []
    /** @type {Record<string, string[]>} */
    const replace = {}
    for (const entry of this.entries) {
      if (entry.tokens.length === 1 && entry.tokens[0] === entry.origin) {
        continue
      }
      if (entry.tokens.length === 0) {
        remove.push(entry.origin)
      } else {
        replace[entry.origin] = [...entry.tokens]
      }
    }
    const add = [...this.added]
    if (
      remove.length === 0 &&
      Object.keys(replace).length === 0 &&
      add.length === 0
    ) {
      return null
    }
    return { key, remove, replace, add }
  }
}
