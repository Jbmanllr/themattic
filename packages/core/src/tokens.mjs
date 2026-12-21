import { formatSiteLiteral, sites } from "./sites.mjs"
import { compareSemver, errorMessage } from "./validate.mjs"

/**
 * @typedef {import("./sites.mjs").SiteLocation} SiteLocation
 * @typedef {import("./validate.mjs").RuleFields} RuleFields
 * @typedef {import("./validate.mjs").RuleAlternative} RuleAlternative
 * @typedef {import("./validate.mjs").FileRule} FileRule
 * @typedef {{ match: string[], remove: string[], replace: Record<string, string[]>, add: string[] }} ResolvedVariant
 * @typedef {"parse" | "missing-site" | "ambiguous-site" | "token-mismatch" | "protected-hand-authored" | "protected-replace-required"} SyncErrorKind
 * @typedef {{ file: string, kind: SyncErrorKind, detail: string, key?: string }} SyncError
 * @typedef {{ file: string, key: string, ruleIndex: number, deprecatedIn: string, removeIn: string, note: string }} SyncWarning
 */

/**
 * @param {string} value
 * @returns {string[]}
 */
export function splitTokens(value) {
  const trimmed = value.trim()
  return trimmed ? trimmed.split(/\s+/) : []
}

const LOGICAL_PREFIX_MAP = [
  ["pl-", "ps-"],
  ["pr-", "pe-"],
  ["ml-", "ms-"],
  ["-ml-", "-ms-"],
  ["mr-", "me-"],
  ["-mr-", "-me-"],
  ["rounded-l-", "rounded-s-"],
  ["rounded-r-", "rounded-e-"],
  ["border-l-", "border-s-"],
  ["border-r-", "border-e-"],
]

/**
 * @param {string} token
 * @returns {{ prefix: string, utility: string }}
 */
function splitVariantPrefix(token) {
  let bracketDepth = 0
  let parenDepth = 0
  let lastColon = -1
  for (let i = 0; i < token.length; i++) {
    const ch = token[i]
    if (ch === "[") bracketDepth++
    else if (ch === "]" && bracketDepth > 0) bracketDepth--
    else if (ch === "(") parenDepth++
    else if (ch === ")" && parenDepth > 0) parenDepth--
    else if (ch === ":" && bracketDepth === 0 && parenDepth === 0) lastColon = i
  }
  if (lastColon === -1) return { prefix: "", utility: token }
  return {
    prefix: token.slice(0, lastColon + 1),
    utility: token.slice(lastColon + 1),
  }
}

/**
 * @param {string} token
 * @returns {string}
 */
export function toLogicalToken(token) {
  const { prefix, utility } = splitVariantPrefix(token)
  for (const [physical, logical] of LOGICAL_PREFIX_MAP) {
    if (utility.startsWith(physical)) {
      return prefix + logical + utility.slice(physical.length)
    }
  }
  return token
}

/**
 * @param {RuleFields} rule
 * @param {RuleAlternative | null} [alternative]
 * @returns {ResolvedVariant}
 */
function resolveVariant(rule, alternative = null) {
  return {
    match: alternative?.match ?? rule.match ?? [],
    remove: alternative?.remove ?? rule.remove ?? [],
    replace: alternative?.replace ?? rule.replace ?? {},
    add: alternative?.add ?? rule.add ?? [],
  }
}

/**
 * @param {ResolvedVariant} variant
 * @returns {string[]}
 */
function requiredTokens(variant) {
  return [
    ...(variant.match ?? []),
    ...(variant.remove ?? []),
    ...Object.keys(variant.replace ?? {}),
  ]
}

/**
 * @param {Set<string>} tokenSet
 * @param {string} required
 * @returns {boolean}
 */
function hasTokenOrLogical(tokenSet, required) {
  if (tokenSet.has(required)) return true
  const logical = toLogicalToken(required)
  return logical !== required && tokenSet.has(logical)
}

/**
 * @param {string[]} tokens
 * @param {ResolvedVariant} variant
 * @returns {{ ok: boolean, missing: string[] }}
 */
function evaluateVariant(tokens, variant) {
  const tokenSet = new Set(tokens)
  /** @type {string[]} */
  const missing = []
  /** @type {Set<string>} */
  const seen = new Set()
  for (const req of requiredTokens(variant)) {
    if (seen.has(req)) continue
    seen.add(req)
    if (!hasTokenOrLogical(tokenSet, req)) missing.push(req)
  }
  return { ok: missing.length === 0, missing }
}

/**
 * @param {string[]} tokens
 * @param {ResolvedVariant} variant
 * @returns {string}
 */
function applyVariant(tokens, variant) {
  const tokenSet = new Set(tokens)
  const removeExact = new Set(variant.remove ?? [])
  /** @type {Set<string>} */
  const removeLogical = new Set()
  for (const rem of variant.remove ?? []) {
    if (!tokenSet.has(rem)) {
      const logical = toLogicalToken(rem)
      if (logical !== rem) removeLogical.add(logical)
    }
  }

  const replaceEntries = Object.entries(variant.replace ?? {})
  const replaceExact = new Map(replaceEntries)
  /** @type {Map<string, string[]>} */
  const replaceLogical = new Map()
  for (const [origKey, replacementList] of replaceEntries) {
    if (!tokenSet.has(origKey)) {
      const logical = toLogicalToken(origKey)
      if (logical !== origKey) {
        replaceLogical.set(
          logical,
          replacementList.map((item) => toLogicalToken(item))
        )
      }
    }
  }

  /** @type {string[]} */
  const out = []
  /** @type {Set<string>} */
  const outSet = new Set()
  /** @param {string} tok */
  const pushUnique = (tok) => {
    if (!outSet.has(tok)) {
      out.push(tok)
      outSet.add(tok)
    }
  }

  for (const tok of tokens) {
    if (removeExact.has(tok) || removeLogical.has(tok)) continue
    const exactReplacement = replaceExact.get(tok)
    if (exactReplacement) {
      for (const nextTok of exactReplacement) pushUnique(nextTok)
      continue
    }
    const logicalReplacement = replaceLogical.get(tok)
    if (logicalReplacement) {
      for (const nextTok of logicalReplacement) pushUnique(nextTok)
      continue
    }
    pushUnique(tok)
  }

  for (const addedTok of variant.add ?? []) pushUnique(addedTok)
  return out.join(" ")
}

/**
 * @param {string} filename
 * @param {string} ruleKey
 * @param {ResolvedVariant} primary
 * @param {SiteLocation[]} candidates
 * @returns {string}
 */
function formatMismatchDiff(filename, ruleKey, primary, candidates) {
  const scored = candidates.map((loc) => {
    const tokens = splitTokens(loc.value)
    const { missing } = evaluateVariant(tokens, primary)
    return { loc, tokens, missing }
  })
  scored.sort((a, b) => a.missing.length - b.missing.length)
  const best = scored[0]
  /** @type {Set<string>} */
  const requiredSet = new Set()
  for (const req of requiredTokens(primary)) {
    requiredSet.add(req)
    requiredSet.add(toLogicalToken(req))
  }
  const missingPreview = best.missing.join(", ")
  const unexpected = best.tokens.filter((tok) => !requiredSet.has(tok))
  const foundSuffix =
    unexpected.length > 0
      ? `\n  found tokens: ${unexpected.slice(0, 8).join(" ")}${unexpected.length > 8 ? " ..." : ""}`
      : ""
  return `${filename} (${ruleKey}): missing required token(s): ${missingPreview}${foundSuffix}`
}

/**
 * @param {string} filename
 * @param {string} src
 * @param {readonly FileRule[] | undefined} fileRules
 * @returns {{ text: string, changed: number, errors: SyncError[], warnings: SyncWarning[] }}
 */
export function applyFileRules(filename, src, fileRules) {
  if (!fileRules || fileRules.length === 0) {
    return {
      text: src,
      changed: 0,
      errors: /** @type {SyncError[]} */ ([]),
      warnings: /** @type {SyncWarning[]} */ ([]),
    }
  }

  let locations
  try {
    locations = sites(filename, src)
  } catch (error) {
    const detail = errorMessage(error)
    return {
      text: src,
      changed: 0,
      errors: [
        {
          file: filename,
          kind: /** @type {const} */ ("parse"),
          detail,
        },
      ],
      warnings: [],
    }
  }

  /** @type {Set<number>} */
  const usedStarts = new Set()
  /** @type {Array<SiteLocation & { after: string }>} */
  const edits = []
  /** @type {SyncError[]} */
  const errors = []
  /** @type {SyncWarning[]} */
  const warnings = []

  for (let ruleIndex = 0; ruleIndex < fileRules.length; ruleIndex++) {
    const rule = fileRules[ruleIndex]
    const candidates = locations.filter((loc) => loc.key === rule.key)
    if (candidates.length === 0) {
      errors.push({
        file: filename,
        key: rule.key,
        kind: "missing-site",
        detail: `${filename} (${rule.key}): class-list site not found`,
      })
      continue
    }

    const primary = resolveVariant(rule)
    const primaryHits = candidates.filter(
      (loc) => evaluateVariant(splitTokens(loc.value), primary).ok
    )

    /** @type {{ loc: SiteLocation, variant: ResolvedVariant, alternative: RuleAlternative | null } | null} */
    let selected = null
    if (primaryHits.length === 1) {
      selected = { loc: primaryHits[0], variant: primary, alternative: null }
    } else if (primaryHits.length > 1) {
      errors.push({
        file: filename,
        key: rule.key,
        kind: "ambiguous-site",
        detail: `${filename} (${rule.key}): ambiguous site (${primaryHits.length} class lists matched primary rule)`,
      })
      continue
    } else if (rule.alternatives && rule.alternatives.length > 0) {
      const ordered = rule.alternatives
        .map((alt, index) => ({ alt, index }))
        .sort(
          (a, b) =>
            compareSemver(b.alt.deprecatedIn, a.alt.deprecatedIn) ||
            a.index - b.index
        )
      let failedAmbiguous = false
      for (const { alt } of ordered) {
        const variant = resolveVariant(rule, alt)
        const hits = candidates.filter(
          (loc) => evaluateVariant(splitTokens(loc.value), variant).ok
        )
        if (hits.length === 1) {
          selected = { loc: hits[0], variant, alternative: alt }
          break
        }
        if (hits.length > 1) {
          errors.push({
            file: filename,
            key: rule.key,
            kind: "ambiguous-site",
            detail: `${filename} (${rule.key}): ambiguous site (${hits.length} class lists matched deprecated alternative ${alt.deprecatedIn})`,
          })
          failedAmbiguous = true
          break
        }
      }
      if (failedAmbiguous) continue
    }

    if (!selected) {
      errors.push({
        file: filename,
        key: rule.key,
        kind: "token-mismatch",
        detail: formatMismatchDiff(filename, rule.key, primary, candidates),
      })
      continue
    }

    if (usedStarts.has(selected.loc.start)) {
      errors.push({
        file: filename,
        key: rule.key,
        kind: "ambiguous-site",
        detail: `${filename} (${rule.key}): ambiguous site (multiple rules targeted the same class literal)`,
      })
      continue
    }

    usedStarts.add(selected.loc.start)
    const after = applyVariant(
      splitTokens(selected.loc.value),
      selected.variant
    )
    edits.push({ ...selected.loc, after })

    if (selected.alternative) {
      warnings.push({
        file: filename,
        key: rule.key,
        ruleIndex,
        deprecatedIn: selected.alternative.deprecatedIn,
        removeIn: selected.alternative.removeIn,
        note: selected.alternative.note,
      })
    }
  }

  if (errors.length > 0) {
    return { text: src, changed: 0, errors, warnings }
  }

  let text = src
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    const formatted = formatSiteLiteral(edit, edit.after)
    text = text.slice(0, edit.start) + formatted + text.slice(edit.end)
  }

  return { text, changed: edits.length, errors: [], warnings }
}
