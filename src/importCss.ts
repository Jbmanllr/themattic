import postcss, { type AtRule, type Declaration, type Rule } from "postcss"
import {
  colorKeys,
  defaultPalette,
  foundation,
  parseCssColor,
  roles,
  zones,
  type Mode,
  type Theme,
} from "@themattic/theme"
import generatedKeys from "./generated/keys.json" with { type: "json" }
import { empty, isColorToken, tokenValue } from "./editor.ts"

export type SkippedItem = {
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

const recognizedNonTmKeys = new Set<string>([
  ...colorKeys,
  "sidebar-border",
  "sidebar-ring",
  "font-sans",
  "font-serif",
  "font-mono",
  "radius",
  "radius-xs",
  "radius-sm",
  "radius-md",
  "radius-lg",
  "radius-xl",
  "radius-2xl",
  "radius-3xl",
  "radius-4xl",
  "spacing",
  "tracking-tighter",
  "tracking-tight",
  "tracking-normal",
  "tracking-wide",
  "tracking-wider",
  "tracking-widest",
  "text-xs",
  "text-xs--line-height",
  "text-sm",
  "text-sm--line-height",
  "text-base",
  "text-base--line-height",
  "text-lg",
  "text-lg--line-height",
  "text-xl",
  "text-xl--line-height",
  "text-2xl",
  "text-2xl--line-height",
  "text-3xl",
  "text-3xl--line-height",
  "text-4xl",
  "text-4xl--line-height",
  "shadow",
  "shadow-2xs",
  "shadow-xs",
  "shadow-sm",
  "shadow-md",
  "shadow-lg",
  "shadow-xl",
  "shadow-2xl",
  "shadow-color",
  "shadow-opacity",
  "shadow-blur",
  "shadow-spread",
  "shadow-x",
  "shadow-y",
  "shadow-offset-x",
  "shadow-offset-y",
])

const recognizedTmKeys = new Set<string>(generatedKeys)

const zoneNames = [...zones, "custom"].join("|")
const zoneRoleNames = [
  ...roles.map((role) => role.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())),
  "outline-edge",
].join("|")
const validZoneTokenPattern = new RegExp(
  `^tm-zone-(?:(?:${zoneNames})-(?:${zoneRoleNames})|accent-foreground|sidebar-accent-foreground)$`
)

function isRecognizedTokenKey(key: string): boolean {
  return (
    recognizedNonTmKeys.has(key) ||
    recognizedTmKeys.has(key) ||
    validZoneTokenPattern.test(key)
  )
}

// Tailwind v3 shadcn CSS emits bare HSL triplets such as `222.2 84% 4.9%`,
// `214.3 31.8% 91.4% / 0.5`, or comma-separated `222.2, 84%, 4.9%`.
const bareHslPattern =
  /^([+-]?(?:\d+\.?\d*|\.\d+)(?:deg|rad|grad|turn)?)\s*,?\s*([+-]?(?:\d+\.?\d*|\.\d+)%)\s*,?\s*([+-]?(?:\d+\.?\d*|\.\d+)%)(?:\s*(?:\/|,)\s*([+-]?(?:\d+\.?\d*|\.\d+)%?))?$/i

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
    if (
      normalized === ".dark" ||
      normalized === ":root.dark" ||
      normalized === ".dark:root" ||
      normalized === "html.dark" ||
      normalized === '[data-theme="dark"]' ||
      normalized === "[data-theme='dark']" ||
      normalized === ':root[data-theme="dark"]' ||
      normalized === ":root[data-theme='dark']"
    ) {
      result.add("dark")
    } else if (
      normalized === ".light" ||
      normalized === ":root.light" ||
      normalized === "html.light" ||
      normalized === '[data-theme="light"]' ||
      normalized === "[data-theme='light']" ||
      normalized === ':root[data-theme="light"]' ||
      normalized === ":root[data-theme='light']"
    ) {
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

type MediaContext =
  | { kind: "ok"; mediaMode: Mode | null }
  | { kind: "unsupported"; params: string }

function inspectMediaContext(node: Rule): MediaContext {
  let mediaMode: Mode | null = null
  let parent: postcss.Node | undefined = node.parent
  while (parent) {
    if (isAtRuleNode(parent) && parent.name.toLowerCase() === "media") {
      const normalized = parent.params.trim().toLowerCase().replace(/\s+/g, " ")
      const match = colorSchemeMediaPattern.exec(normalized)
      if (!match) {
        return { kind: "unsupported", params: parent.params.trim() }
      }
      const nextMode: Mode = match[1] === "dark" ? "dark" : "light"
      if (mediaMode && mediaMode !== nextMode) {
        return { kind: "unsupported", params: parent.params.trim() }
      }
      mediaMode = nextMode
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
 * AST-based PostCSS + culori CSS importer supporting Studio/Core (`--tm-*` and
 * shadcn tokens), shadcn/ui v4 & tweakcn CSS, and Tailwind v3 bare HSL triplets.
 */
export function parseCssImport(text: string): CssImportResult {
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

  const theme = empty()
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
    const checked = tokenValue(key, normalized)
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

  // Handle top-level bare custom property declarations as light (:root)
  for (const child of root.nodes) {
    if (child.type === "decl") {
      processDeclaration(child, ["light"])
    }
  }

  root.walkRules((rule) => {
    // Skip Tailwind v4 @theme / @theme inline bridge blocks cleanly so
    // self-referencing aliases (e.g. --font-sans: var(--font-sans)) never leak.
    if (isInsideAtRule(rule, "theme")) return

    const media = inspectMediaContext(rule)
    if (media.kind === "unsupported") {
      rule.each((node) => {
        if (node.type === "decl" && node.prop.startsWith("--")) {
          skipped.push({
            property: node.prop,
            value: node.value,
            mode: "other",
            reason: `Unsupported @media rule (@media ${media.params})`,
          })
        }
      })
      return
    }

    const targets = classifySelectorModes(rule.selector, media.mediaMode)
    if (targets.length === 0) {
      // Only flag skipped custom properties on unsupported selectors; ignore
      // standard element reset rules like `* { @apply ... }` or `body { ... }`.
      rule.each((node) => {
        if (node.type === "decl" && node.prop.startsWith("--")) {
          skipped.push({
            property: node.prop,
            value: node.value,
            mode: "other",
            reason: `Unsupported selector (${rule.selector.trim()})`,
          })
        }
      })
      return
    }

    rule.each((node) => {
      if (node.type === "decl") {
        processDeclaration(node, targets)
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
