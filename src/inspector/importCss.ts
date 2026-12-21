import postcss, { type AtRule, type Declaration, type Rule } from "postcss"
import {
  STANDARD_NON_TM_KEYS,
  defaultPalette,
  foundation,
  isColorToken,
  isZoneToken,
  parseCssColor,
  validateTokenValue,
  type CssBrowserCheck,
  type Mode,
  type Theme,
} from "@themattic/theme"
import generatedKeys from "../generated/keys.json" with { type: "json" }
import { browserCssCheck } from "../lib/browserCssCheck.ts"

type SkippedItem = {
  property: string
  value: string
  mode: Mode | "other"
  reason: string
}

export type SkippedGroup = {
  reason: string
  items: SkippedItem[]
}

export type CssImportResult =
  | {
      ok: true
      theme: Theme
      lightCount: number
      darkCount: number
      totalCount: number
      skippedCount: number
      skippedGroups: SkippedGroup[]
    }
  | {
      ok: false
      kind: "syntax" | "empty"
      message: string
      line?: number
      column?: number
      skippedCount: number
      skippedGroups: SkippedGroup[]
    }

const recognizedTmKeys = new Set<string>(generatedKeys)

function isRecognizedTokenKey(key: string): boolean {
  return (
    STANDARD_NON_TM_KEYS.has(key) ||
    recognizedTmKeys.has(key) ||
    isZoneToken(key)
  )
}

// Tailwind v3 shadcn CSS emits bare HSL triplets such as `222.2 84% 4.9%`,
// `214.3 31.8% 91.4% / 0.5`, or comma-separated `222.2, 84%, 4.9%`.
const bareHslPattern =
  /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:deg|rad|grad|turn)?)(?:\s*,\s*|\s+)([+-]?(?:\d+(?:\.\d+)?|\.\d+)%)(?:\s*,\s*|\s+)([+-]?(?:\d+(?:\.\d+)?|\.\d+)%)(?:\s*(?:\/|,)\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)%?))?$/i

function normalizeDeclarationWhitespace(raw: string): string {
  const trimmed = raw.trim()
  if (!/[\r\n\t]| {2}/.test(trimmed)) return trimmed
  let out = ""
  let quote: '"' | "'" | null = null
  let inSpace = false
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]
    if (quote) {
      out += ch
      if (ch === quote) quote = null
      continue
    }
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      if (!inSpace) {
        out += " "
        inSpace = true
      }
      continue
    }
    inSpace = false
    if (ch === '"' || ch === "'") quote = ch
    out += ch
  }
  return out
}

function normalizeImportedColorValue(key: string, raw: string): string {
  const normalized = normalizeDeclarationWhitespace(raw)
  if (!isColorToken(key)) return normalized
  const hslMatch = bareHslPattern.exec(normalized)
  if (!hslMatch) return normalized
  const [, h, s, l, a] = hslMatch
  const candidate = a ? `hsl(${h} ${s} ${l} / ${a})` : `hsl(${h} ${s} ${l})`
  return parseCssColor(candidate) ? candidate : normalized
}

const DARK_SELECTOR_RE =
  /^(?:(?::root|html)?\.dark|\.dark:root|(?::root|html)?\[\s*data-theme\s*=\s*(?:"dark"|'dark'|dark)\s*\])$/
const LIGHT_SELECTOR_RE =
  /^(?:(?::root|html)?\.light|\.light:root|(?::root|html)?\[\s*data-theme\s*=\s*(?:"light"|'light'|light)\s*\])$/

function classifySelectorModes(
  selector: string,
  mediaMode: Mode | null = null
): Mode[] {
  const result = new Set<Mode>()
  for (const part of selector.split(",")) {
    const normalized = part
      .trim()
      .replace(/\s+/g, " ")
      .replace(/:(?:root|host|not)\b|\bhtml\b|\bdata-theme(?=\s*=)/gi, (m) =>
        m.toLowerCase()
      )
    if (!normalized) continue
    if (DARK_SELECTOR_RE.test(normalized)) {
      result.add("dark")
    } else if (LIGHT_SELECTOR_RE.test(normalized)) {
      result.add("light")
    } else if (
      normalized === ":root" ||
      normalized === ":host" ||
      normalized === "html" ||
      (mediaMode === "dark" &&
        (normalized === ":root:not(.light)" ||
          normalized === "html:not(.light)"))
    ) {
      result.add(mediaMode ?? "light")
    }
  }
  return [...result]
}

function isAtRuleNode(node: postcss.Node): node is AtRule {
  return node.type === "atrule"
}

function isInsideRule(node: Rule): boolean {
  let parent: postcss.Node | undefined = node.parent
  while (parent) {
    if (parent.type === "rule") return true
    parent = parent.parent
  }
  return false
}

function isInsideAtRule(node: Rule | Declaration, name: string): boolean {
  const target = name.toLowerCase()
  let parent: postcss.Node | undefined = node.parent
  while (parent) {
    if (isAtRuleNode(parent) && parent.name.toLowerCase() === target) {
      return true
    }
    parent = parent.parent
  }
  return false
}

const colorSchemeMediaPattern =
  /^(?:(?:all|screen)\s+and\s+)?\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)$/

const SUPPORTED_WRAPPER_AT_RULES = new Set(["layer", "media"])

type AtRuleContext =
  | { kind: "ok"; mediaMode: Mode | null }
  | { kind: "unsupported"; atRule: string; params: string }

function inspectAtRuleContext(node: Rule): AtRuleContext {
  let mediaMode: Mode | null = null
  let parent: postcss.Node | undefined = node.parent
  while (parent) {
    if (isAtRuleNode(parent)) {
      const name = parent.name.toLowerCase()
      if (!SUPPORTED_WRAPPER_AT_RULES.has(name)) {
        return {
          kind: "unsupported",
          atRule: name,
          params: parent.params.trim(),
        }
      }
      if (name === "media") {
        const normalized = parent.params
          .trim()
          .toLowerCase()
          .replace(/\s+/g, " ")
        const match = colorSchemeMediaPattern.exec(normalized)
        if (!match) {
          return {
            kind: "unsupported",
            atRule: "media",
            params: parent.params.trim(),
          }
        }
        const nextMode: Mode = match[1] === "dark" ? "dark" : "light"
        if (mediaMode && mediaMode !== nextMode) {
          return {
            kind: "unsupported",
            atRule: "media",
            params: parent.params.trim(),
          }
        }
        mediaMode = nextMode
      }
    }
    parent = parent.parent
  }
  return { kind: "ok", mediaMode }
}

function groupSkipped(items: readonly SkippedItem[]): SkippedGroup[] {
  const map = new Map<string, SkippedItem[]>()
  for (const item of items) {
    const bucket = map.get(item.reason)
    if (bucket) bucket.push(item)
    else map.set(item.reason, [item])
  }
  return [...map.entries()].map(([reason, groupItems]) => ({
    reason,
    items: groupItems,
  }))
}

/**
 * AST-based PostCSS + `@themattic/theme` CSS importer supporting Studio/Core
 * (`--tm-*` and shadcn tokens), shadcn/ui v4 & tweakcn CSS, and Tailwind v3
 * bare HSL triplets.
 */
export function parseCssImport(
  text: string,
  options?: { readonly browserCheck?: CssBrowserCheck }
): CssImportResult {
  const browserCheck = options?.browserCheck ?? browserCssCheck
  if (!text.trim()) {
    return {
      ok: false,
      kind: "empty",
      message: "Paste or upload CSS with :root or .dark theme tokens.",
      skippedCount: 0,
      skippedGroups: [],
    }
  }

  let root: postcss.Root
  try {
    root = postcss.parse(text)
  } catch (err) {
    if (err instanceof postcss.CssSyntaxError) {
      const loc =
        err.line !== undefined
          ? `line ${err.line}${err.column !== undefined ? `, column ${err.column}` : ""}`
          : "input"
      return {
        ok: false,
        kind: "syntax",
        message: `CSS syntax error at ${loc}: ${err.reason}`,
        line: err.line,
        column: err.column,
        skippedCount: 0,
        skippedGroups: [],
      }
    }
    return {
      ok: false,
      kind: "syntax",
      message: err instanceof Error ? err.message : "Could not parse CSS.",
      skippedCount: 0,
      skippedGroups: [],
    }
  }

  const theme: Theme = { light: {}, dark: {} }
  const skipped: SkippedItem[] = []

  function processDeclaration(decl: Declaration, targets: readonly Mode[]) {
    if (!decl.prop.startsWith("--")) return
    const key = decl.prop.slice(2)

    if (key.startsWith("_tm-") || key.startsWith("studio-")) {
      skipped.push({
        property: decl.prop,
        value: decl.value,
        mode: targets[0] ?? "other",
        reason: "Internal or Studio-only variable ignored",
      })
      return
    }

    if (!isRecognizedTokenKey(key)) {
      skipped.push({
        property: decl.prop,
        value: decl.value,
        mode: targets[0] ?? "other",
        reason: "Unrecognized variable ignored",
      })
      return
    }

    if (decl.important) {
      skipped.push({
        property: decl.prop,
        value: decl.value + " !important",
        mode: targets[0] ?? "other",
        reason: "!important declarations are not supported",
      })
      return
    }

    const normalized = normalizeImportedColorValue(key, decl.value)
    const checked = validateTokenValue(key, normalized, { browserCheck })
    if (checked === undefined) {
      skipped.push({
        property: decl.prop,
        value: decl.value,
        mode: targets[0] ?? "other",
        reason: "Invalid or unsafe CSS value",
      })
      return
    }

    for (const mode of targets) {
      theme[mode][key] = checked
    }
  }

  for (const child of root.nodes) {
    if (child.type === "decl") {
      processDeclaration(child, ["light"])
    }
  }

  function skipNestedAtRuleDecls(atRule: AtRule) {
    if (!atRule.nodes) return
    const name = atRule.name.toLowerCase()
    const params = atRule.params.trim()
    const reason = params
      ? `Unsupported nested @${name} rule (@${name} ${params})`
      : `Unsupported nested @${name} rule`
    atRule.each((child) => {
      if (child.type === "decl" && child.prop.startsWith("--")) {
        skipped.push({
          property: child.prop,
          value: child.value,
          mode: "other",
          reason,
        })
      } else if (child.type === "atrule") {
        skipNestedAtRuleDecls(child)
      }
    })
  }

  function skipRuleDeclarations(rule: Rule, reason: string) {
    rule.each((node) => {
      if (node.type === "decl" && node.prop.startsWith("--")) {
        skipped.push({
          property: node.prop,
          value: node.value,
          mode: "other",
          reason,
        })
      } else if (node.type === "atrule") {
        skipNestedAtRuleDecls(node)
      }
    })
  }

  root.walkRules((rule) => {
    // Skip Tailwind v4 @theme / @theme inline bridge blocks cleanly so
    // self-referencing aliases (e.g. --font-sans: var(--font-sans)) never leak.
    if (isInsideAtRule(rule, "theme")) return

    if (isInsideRule(rule)) {
      skipRuleDeclarations(
        rule,
        `Unsupported nested rule (${rule.selector.trim()})`
      )
      return
    }

    const atRule = inspectAtRuleContext(rule)
    if (atRule.kind === "unsupported") {
      const reason = atRule.params
        ? `Unsupported @${atRule.atRule} rule (@${atRule.atRule} ${atRule.params})`
        : `Unsupported @${atRule.atRule} rule`
      skipRuleDeclarations(rule, reason)
      return
    }

    const targets = classifySelectorModes(rule.selector, atRule.mediaMode)
    if (targets.length === 0) {
      // Only flag skipped custom properties on unsupported selectors; ignore
      // standard element reset rules like `* { @apply ... }` or `body { ... }`.
      skipRuleDeclarations(
        rule,
        `Unsupported selector (${rule.selector.trim()})`
      )
      return
    }

    rule.each((node) => {
      if (node.type === "decl") {
        processDeclaration(node, targets)
      } else if (node.type === "atrule") {
        skipNestedAtRuleDecls(node)
      }
    })
  })

  const lightCount = Object.keys(theme.light).length
  const darkCount = Object.keys(theme.dark).length
  const totalCount = lightCount + darkCount
  const skippedGroups = groupSkipped(skipped)

  if (totalCount === 0) {
    return {
      ok: false,
      kind: "empty",
      message:
        skipped.length > 0
          ? `No recognized theme tokens found (${skipped.length} declaration${skipped.length === 1 ? "" : "s"} skipped). Include standard shadcn/ui or --tm-* custom properties inside :root or .dark.`
          : "No recognized theme tokens found. Paste or upload CSS with :root or .dark custom properties (e.g. --background, --primary, --radius).",
      skippedCount: skipped.length,
      skippedGroups,
    }
  }

  return {
    ok: true,
    theme,
    lightCount,
    darkCount,
    totalCount,
    skippedCount: skipped.length,
    skippedGroups,
  }
}

const CORE_PALETTE_KEYS = [
  "background",
  "foreground",
  "card",
  "primary",
  "border",
] as const

function hasCorePalette(tokens: Theme[Mode]): boolean {
  return CORE_PALETTE_KEYS.every((key) => Boolean(tokens[key]))
}

/**
 * Construct a clean `Imported` base Theme.
 *
 * Self-contained Themattic stylesheets (containing `--tm-*` tokens alongside
 * core `:root` palette colors) are preserved verbatim so Base Nova foundation
 * overrides (such as `tm-action-radius-sm`) do not leak into re-imported
 * Themes. Non-Themattic (shadcn/ui, tweakcn, Tailwind v3) or partial snippets
 * layer onto Base Nova foundation + Default neutral colors with zero prior
 * material/texture/frame bleed.
 */
export function buildImportedBaseTheme(imported: Theme): Theme {
  const hasTmTokens =
    Object.keys(imported.light).some((k) => k.startsWith("tm-")) ||
    Object.keys(imported.dark).some((k) => k.startsWith("tm-"))
  const isCompleteThematticSheet = hasTmTokens && hasCorePalette(imported.light)

  if (isCompleteThematticSheet) {
    return {
      light: { ...imported.light },
      dark: hasCorePalette(imported.dark)
        ? { ...imported.dark }
        : { ...defaultPalette.dark, ...imported.dark },
    }
  }

  return {
    light: {
      ...foundation,
      ...defaultPalette.light,
      ...imported.light,
    },
    dark: {
      ...defaultPalette.dark,
      ...imported.dark,
    },
  }
}
