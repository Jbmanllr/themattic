import { splitTokens } from "../src/tokens.mjs"

function toTokenArray(value) {
  if (Array.isArray(value)) return value.flatMap((v) => splitTokens(v))
  return splitTokens(value)
}

function matchesTarget(token, target) {
  if (typeof target === "string") return token === target
  if (target instanceof RegExp) return target.test(token)
  if (typeof target === "function") return Boolean(target(token))
  return false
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
    /** @type {string[]} */
    this.originTokens = splitTokens(source)
    /** @type {Array<{ origin: string, tokens: string[] }>} */
    this.entries = this.originTokens.map((token) => ({
      origin: token,
      tokens: [token],
    }))
    /** @type {string[]} */
    this.added = []
  }

  currentTokens() {
    return [...this.entries.flatMap((entry) => entry.tokens), ...this.added]
  }

  has(target) {
    return this.currentTokens().some((token) => matchesTarget(token, target))
  }

  startsWith(prefix) {
    return this.source.startsWith(prefix)
  }

  includes(substring) {
    return this.source.includes(substring)
  }

  // Replace every current token matching `target` (exact string, RegExp, or predicate).
  // When `replacement` is a function, it receives the matched token (and regex match if RegExp).
  replace(target, replacement, { firstOnly = false } = {}) {
    let replaced = 0
    for (const entry of this.entries) {
      const next = []
      let touched = false
      for (const tok of entry.tokens) {
        if (firstOnly && replaced > 0) {
          next.push(tok)
          continue
        }
        let matched = false
        let out = null
        if (typeof target === "string") {
          if (tok === target) {
            matched = true
            out =
              typeof replacement === "function" ? replacement(tok) : replacement
          }
        } else if (target instanceof RegExp) {
          const m = target.exec(tok)
          if (m) {
            matched = true
            out =
              typeof replacement === "function"
                ? replacement(m[0], ...m.slice(1))
                : tok.replace(target, replacement)
          }
        } else if (typeof target === "function" && target(tok)) {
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

  // Replace only the LAST current token matching `target` (e.g. final text-sm in a class list).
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
        : target instanceof RegExp
          ? tok.replace(target, replacement)
          : replacement
    lastEntry.tokens.splice(lastIdx, 1, ...toTokenArray(out))
    return true
  }

  // Rewrite a substring inside any current token (including added tokens).
  rewrite(pattern, replacement) {
    for (const entry of this.entries) {
      entry.tokens = entry.tokens.map((tok) =>
        tok.replace(pattern, replacement)
      )
    }
    this.added = this.added.map((tok) => tok.replace(pattern, replacement))
  }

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
