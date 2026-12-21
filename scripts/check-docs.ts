import {
  EXTRA_ZONE_ROLES,
  isZoneToken,
  roles,
  roleToKebab,
  STANDARD_NON_TM_KEYS,
  themeCatalogSchema,
  zoneRoleNames,
  zones,
} from "@themattic/theme"
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { basename, dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import postcss, { type AtRule, type Declaration } from "postcss"
import * as prettier from "prettier"
import ts from "typescript"
import { z } from "zod"
import { atomicWriteFile, isDirectRun } from "../packages/core/gen/io.mjs"
import { fontCatalog } from "../src/fontCatalog.ts"
import { deriveFontInstallHints } from "../src/inspector/fontHints.ts"
import { gitEnvForCwd } from "./ci-gate-integrity.ts"
import { walkFiles } from "./lib.ts"

const ROOT = resolve(import.meta.dirname, "..")

export type CheckCategory =
  "examples" | "coverage" | "cross-links" | "links" | "urls" | "redirects"

export interface DocViolation {
  readonly check: CheckCategory
  readonly file: string
  readonly line?: number
  readonly message: string
}

export interface CheckResult {
  readonly ok: boolean
  readonly violations: readonly DocViolation[]
}

export interface GitRedirectsResult extends CheckResult {
  readonly skippedReason?: string
}

export interface UrlInventory {
  readonly pages: Record<string, string[]>
}

export interface RedirectsManifest {
  readonly pages: Record<string, string>
  readonly anchors: Record<string, string>
}

export interface CliOptionSpec {
  readonly name: string
  readonly flag: string
  readonly type: "string" | "boolean"
  readonly short?: string
}

export interface CliSpec {
  readonly binName: string
  readonly subcommands: readonly string[]
  readonly options: readonly CliOptionSpec[]
  readonly longFlags: ReadonlySet<string>
  readonly shortFlags: ReadonlySet<string>
  readonly stringFlags: ReadonlySet<string>
  readonly stringShortFlags: ReadonlySet<string>
}

interface MarkdownCodeBlock {
  readonly file: string
  readonly fenceLine: number
  readonly contentStartLine: number
  readonly info: string
  readonly language: string
  readonly metaTokens: readonly string[]
  readonly content: string
  readonly unclosed: boolean
}

interface MarkdownHeading {
  readonly level: number
  readonly raw: string
  readonly anchor: string
  readonly line: number
}

interface MarkdownProseLine {
  readonly line: number
  readonly text: string
}

interface MarkdownProseBlock {
  readonly lines: readonly MarkdownProseLine[]
  readonly text: string
  readonly lineOffsets: readonly number[]
  readonly isHeading: boolean
  readonly sectionH2: MarkdownHeading | null
}

interface MarkdownH2Section {
  readonly heading: MarkdownHeading
  readonly proseBlocks: readonly MarkdownProseBlock[]
  readonly codeBlocks: readonly MarkdownCodeBlock[]
}

interface MarkdownDocument {
  readonly file: string
  readonly headings: readonly MarkdownHeading[]
  readonly codeBlocks: readonly MarkdownCodeBlock[]
  readonly proseBlocks: readonly MarkdownProseBlock[]
  readonly h2Sections: readonly MarkdownH2Section[]
  readonly refDefs: ReadonlyMap<string, string>
}

type InlineToken =
  | { readonly kind: "bare-code"; readonly code: string; readonly line: number }
  | {
      readonly kind: "link"
      readonly target: string
      readonly codeSpans: readonly string[]
      readonly line: number
    }
  | { readonly kind: "image"; readonly target: string; readonly line: number }
  | {
      readonly kind: "malformed-link"
      readonly raw: string
      readonly line: number
    }

interface CoreExportsInfo {
  readonly entrySymbols: readonly string[]
  readonly themeFiles: readonly string[]
  readonly jsSpecifiers: ReadonlySet<string>
  readonly cssSpecifiers: ReadonlySet<string>
  readonly hasRootCssExport: boolean
}

interface CoreTokenCatalog {
  readonly liveTmTokens: ReadonlySet<string>
  readonly liveDataTmHooks: ReadonlySet<string>
  readonly liveCardTokens: ReadonlySet<string>
  readonly coreOwnedUnprefixed: readonly string[]
  readonly multiSegmentPrefixes: ReadonlySet<string>
  readonly singleSegmentTokens: ReadonlySet<string>
  readonly directZoneTokens: readonly string[]
  readonly presetHasZoneTokens: ReadonlyMap<string, boolean>
}

interface DocsContext {
  readonly rootDir: string
  getDoc(relFile: string): MarkdownDocument | null
  getPublishedFiles(): readonly string[]
  getAllLinkCheckedFiles(): readonly string[]
  getReferenceFiles(): readonly string[]
  getCoreExports(): CoreExportsInfo
  getCoreTokenCatalog(): CoreTokenCatalog
  getCliSpec(): CliSpec
  getUrlInventory(): UrlInventory
  getValidFontSpecifiers(): ReadonlySet<string>
  checkPathCase(resolvedRel: string): "ok" | "missing" | "case-mismatch"
}

interface BabelParserModule {
  parse(code: string, options: { sourceType: "module" }): unknown
}

const urlInventorySchema = z.strictObject({
  pages: z.record(z.string(), z.array(z.string())),
})

const redirectsSchema = z.strictObject({
  pages: z.record(z.string(), z.string()),
  anchors: z.record(z.string(), z.string()),
})

const corePackageJsonSchema = z.object({
  bin: z.record(z.string(), z.string()).optional(),
  exports: z.record(
    z.string(),
    z.union([z.string(), z.record(z.string(), z.string())])
  ),
})

const PUBLISHED_SUBDIRS = [
  "docs/quick-starts",
  "docs/learn",
  "docs/guides",
  "docs/reference",
] as const

const EXTRA_LINK_CHECK_FILES = [
  "README.md",
  "packages/core/README.md",
  "AGENTS.md",
  "GLOSSARY.md",
] as const

const REQUIRED_REFERENCE_FILES = [
  "docs/reference/package-exports.md",
  "docs/reference/cli.md",
  "docs/reference/presets.md",
  "docs/reference/html-hooks.md",
  "docs/reference/tokens.md",
  "docs/reference/environment.md",
] as const

const CHECKED_CODE_LANGUAGES = new Set(["tsx", "ts", "css", "json"])
const NON_CODE_LANGUAGES = new Set(["text", "console"])
const SHELL_LANGUAGES = new Set(["bash", "sh"])
const EXTERNAL_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i
const LEARN_FILE_NUM_RE = /^(\d+)-.+\.md$/
const FINAL_UNLOCK_HEADING_RE = /^(?:what\s+(?:this|it)\s+unlocks|next)\b/i
const EXACT_BACKTICK_SYMBOL_RE = /^`([^`]+)`$/
const DECLARATION_RE = /(?<![\w-])(--[\w-]+)\s*:/g
const FOLD_MARKER_RE = /^\s*\/\/\s*fold-(?:start|end)\b.*$/

const PRETTIER_JSON_OPTIONS: prettier.Options = {
  parser: "json",
  tabWidth: 2,
  printWidth: 80,
  endOfLine: "lf",
}

let cachedTailwindNamespaces: ReadonlySet<string> | null = null
let cachedBabelParser: BabelParserModule | null = null

function toPosix(filePath: string): string {
  return filePath.split("\\").join("/")
}

function relPosix(rootDir: string, absPath: string): string {
  return toPosix(relative(rootDir, absPath))
}

function normalizeThemeFileName(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() + ".css"
}

function getTailwindNamespaces(): ReadonlySet<string> {
  if (cachedTailwindNamespaces) return cachedTailwindNamespaces
  const themeCssPath = fileURLToPath(
    import.meta.resolve("tailwindcss/theme.css")
  )
  const text = readFileSync(themeCssPath, "utf8")
  const namespaces = new Set<string>()
  for (const match of text.matchAll(DECLARATION_RE)) {
    const name = match[1]
    if (name) {
      namespaces.add(name.slice(2).split("-")[0])
    }
  }
  cachedTailwindNamespaces = namespaces
  return namespaces
}

function isBabelParserModule(value: unknown): value is BabelParserModule {
  return (
    typeof value === "object" &&
    value !== null &&
    "parse" in value &&
    typeof value.parse === "function"
  )
}

function getBabelParser(): BabelParserModule {
  if (cachedBabelParser) return cachedBabelParser
  const req = createRequire(
    new URL("../packages/core/package.json", import.meta.url)
  )
  const loaded: unknown = req("@babel/parser")
  if (!isBabelParserModule(loaded)) {
    throw new Error("Failed to load @babel/parser from packages/core")
  }
  cachedBabelParser = loaded
  return loaded
}

export function slugifyHeading(raw: string): string {
  const plain = raw
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .trim()
    .toLowerCase()
  return plain.replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-")
}

export function listPublishedDocFiles(rootDir: string = ROOT): string[] {
  const files: string[] = []
  const readmePath = join(rootDir, "docs/README.md")
  if (existsSync(readmePath)) {
    files.push("docs/README.md")
  }
  for (const subdir of PUBLISHED_SUBDIRS) {
    for (const absPath of walkFiles(join(rootDir, subdir))) {
      if (absPath.endsWith(".md")) {
        files.push(relPosix(rootDir, absPath))
      }
    }
  }
  return files.sort()
}

function listAllLinkCheckedMarkdownFiles(rootDir: string): string[] {
  const files = new Set<string>()
  for (const absPath of walkFiles(join(rootDir, "docs"))) {
    if (absPath.endsWith(".md")) {
      files.add(relPosix(rootDir, absPath))
    }
  }
  for (const extra of EXTRA_LINK_CHECK_FILES) {
    if (existsSync(join(rootDir, extra))) {
      files.add(extra)
    }
  }
  return [...files].sort()
}

function countIndentWidth(indent: string): number {
  let width = 0
  for (const ch of indent) {
    width += ch === "\t" ? 4 : 1
  }
  return width
}

function stripLeadingQuotes(
  raw: string,
  maxQuotes: number
): { readonly count: number; readonly rest: string } {
  let rest = raw
  let count = 0
  while (count < maxQuotes) {
    const m = /^[ \t]*>[ \t]?/.exec(rest)
    if (!m) break
    rest = rest.slice(m[0].length)
    count += 1
  }
  return { count, rest }
}

function stripAllLeadingQuotes(raw: string): string {
  let rest = raw
  for (;;) {
    const m = /^[ \t]*>[ \t]?/.exec(rest)
    if (!m) return rest
    rest = rest.slice(m[0].length)
  }
}

function stripIndentWidth(line: string, maxIndent: number): string {
  let removed = 0
  let idx = 0
  while (idx < line.length && removed < maxIndent) {
    if (line[idx] === " ") {
      removed += 1
      idx += 1
    } else if (line[idx] === "\t") {
      removed += 4
      idx += 1
    } else {
      break
    }
  }
  return line.slice(idx)
}

function stripHtmlCommentsFromLine(
  raw: string,
  inComment: boolean
): { readonly text: string; readonly inComment: boolean } {
  let out = ""
  let i = 0
  let commented = inComment

  while (i < raw.length) {
    if (commented) {
      const close = raw.indexOf("-->", i)
      if (close === -1) {
        return { text: out, inComment: true }
      }
      commented = false
      i = close + 3
      continue
    }

    const ch = raw[i]
    if (ch === "\\" && i + 1 < raw.length) {
      out += raw.slice(i, i + 2)
      i += 2
      continue
    }
    if (ch === "`") {
      let tickCount = 0
      while (i + tickCount < raw.length && raw[i + tickCount] === "`") {
        tickCount += 1
      }
      const closeIdx = findMatchingBackticks(raw, i, tickCount)
      if (closeIdx !== -1) {
        out += raw.slice(i, closeIdx + tickCount)
        i = closeIdx + tickCount
        continue
      }
      out += raw.slice(i, i + tickCount)
      i += tickCount
      continue
    }
    if (raw.startsWith("<!--", i)) {
      commented = true
      i += 4
      continue
    }
    out += ch
    i += 1
  }

  return { text: out, inComment: commented }
}

function createProseBlock(
  lines: readonly MarkdownProseLine[],
  isHeading: boolean,
  sectionH2: MarkdownHeading | null
): MarkdownProseBlock {
  const lineOffsets: number[] = []
  let offset = 0
  for (let i = 0; i < lines.length; i++) {
    lineOffsets.push(offset)
    offset += lines[i].text.length + 1
  }
  return {
    lines,
    text: lines.map((l) => l.text).join("\n"),
    lineOffsets,
    isHeading,
    sectionH2,
  }
}

function lineAtOffset(block: MarkdownProseBlock, offset: number): number {
  let lo = 0
  let hi = block.lineOffsets.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (block.lineOffsets[mid] <= offset) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }
  return block.lines[lo]?.line ?? block.lines[0]?.line ?? 1
}

function parseMarkdownDocument(
  relFile: string,
  content: string
): MarkdownDocument {
  const lines = content.split(/\r?\n/)
  const headings: MarkdownHeading[] = []
  const codeBlocks: MarkdownCodeBlock[] = []
  const proseBlocks: MarkdownProseBlock[] = []
  const refDefs = new Map<string, string>()

  const slugCounts = new Map<string, number>()
  const seenSlugs = new Set<string>()

  let inFence = false
  let fenceChar = ""
  let fenceLen = 0
  let fenceLine = 0
  let fenceInfo = ""
  let fenceQuoteDepth = 0
  let fenceIndent = 0
  let fenceBody: string[] = []

  let inComment = false
  let pendingRefKey: string | null = null
  let currentH2: MarkdownHeading | null = null
  let currentParagraph: MarkdownProseLine[] = []

  const flushParagraph = (): void => {
    if (currentParagraph.length > 0) {
      proseBlocks.push(createProseBlock(currentParagraph, false, currentH2))
      currentParagraph = []
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const lineNum = i + 1

    if (inFence) {
      const { count, rest } = stripLeadingQuotes(raw, fenceQuoteDepth)
      const closing = /^([ \t]*)(`{3,}|~{3,})[ \t]*$/.exec(rest)
      if (
        closing &&
        countIndentWidth(closing[1]) <= fenceIndent + 3 &&
        closing[2][0] === fenceChar &&
        closing[2].length >= fenceLen &&
        (fenceQuoteDepth === 0 || count === fenceQuoteDepth)
      ) {
        const tokens = fenceInfo.trim().split(/\s+/).filter(Boolean)
        const language = (tokens[0] ?? "").toLowerCase()
        const metaTokens = tokens.slice(1).map((t) => t.toLowerCase())
        codeBlocks.push({
          file: relFile,
          fenceLine,
          contentStartLine: fenceLine + 1,
          info: fenceInfo.trim(),
          language,
          metaTokens,
          content: fenceBody.join("\n"),
          unclosed: false,
        })
        inFence = false
        fenceChar = ""
        fenceLen = 0
        fenceQuoteDepth = 0
        fenceIndent = 0
        fenceBody = []
        continue
      }
      fenceBody.push(stripIndentWidth(rest, fenceIndent))
      continue
    }

    const stripped = stripHtmlCommentsFromLine(raw, inComment)
    inComment = stripped.inComment
    const line = stripped.text
    if (line !== raw && line.trim() === "") {
      continue
    }

    if (pendingRefKey !== null) {
      const targetMatch = /^[ \t]*<?([^>\s]+)>?(?:[ \t]+|$)/.exec(line)
      const looksLikeBlockStart =
        line.trim() === "" ||
        /^((?:[ \t]*>[ \t]?)*)([ \t]*)(`{3,}|~{3,})/.test(line) ||
        /^ {0,3}#{1,6}[ \t]+/.test(line)
      if (!looksLikeBlockStart && targetMatch) {
        if (!refDefs.has(pendingRefKey)) {
          refDefs.set(pendingRefKey, targetMatch[1])
        }
        pendingRefKey = null
        continue
      }
      pendingRefKey = null
    }

    const opening = /^((?:[ \t]*>[ \t]?)*)([ \t]*)(`{3,}|~{3,})(.*)$/.exec(line)
    if (opening && !(opening[3].startsWith("`") && opening[4].includes("`"))) {
      flushParagraph()
      inFence = true
      fenceQuoteDepth = (opening[1].match(/>/g) ?? []).length
      fenceIndent = countIndentWidth(opening[2])
      fenceChar = opening[3][0]
      fenceLen = opening[3].length
      fenceLine = lineNum
      fenceInfo = opening[4]
      fenceBody = []
      continue
    }

    if (line.trim() === "") {
      flushParagraph()
      continue
    }

    const refDefMatch =
      /^ {0,3}\[([^\]]+)\]:[ \t]*<?([^>\s]+)>?(?:[ \t]+|$)/.exec(line)
    if (refDefMatch) {
      flushParagraph()
      const key = refDefMatch[1].trim().toLowerCase()
      if (!refDefs.has(key)) {
        refDefs.set(key, refDefMatch[2])
      }
      continue
    }

    const refDefMultiline = /^ {0,3}\[([^\]]+)\]:[ \t]*$/.exec(line)
    if (refDefMultiline) {
      flushParagraph()
      pendingRefKey = refDefMultiline[1].trim().toLowerCase()
      continue
    }

    const headingMatch = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(
      line
    )
    if (headingMatch) {
      flushParagraph()
      const level = headingMatch[1].length
      const headingRaw = headingMatch[2].trim()
      const baseSlug = slugifyHeading(headingRaw)
      let suffix = slugCounts.get(baseSlug) ?? 0
      let anchor = suffix === 0 ? baseSlug : `${baseSlug}-${suffix}`
      while (seenSlugs.has(anchor)) {
        suffix += 1
        anchor = `${baseSlug}-${suffix}`
      }
      slugCounts.set(baseSlug, suffix + 1)
      seenSlugs.add(anchor)

      const heading: MarkdownHeading = {
        level,
        raw: headingRaw,
        anchor,
        line: lineNum,
      }
      headings.push(heading)
      if (level === 2) {
        currentH2 = heading
      } else if (level === 1) {
        currentH2 = null
      }
      proseBlocks.push(
        createProseBlock([{ line: lineNum, text: line }], true, currentH2)
      )
      continue
    }

    currentParagraph.push({
      line: lineNum,
      text: stripAllLeadingQuotes(line),
    })
  }

  flushParagraph()

  if (inFence) {
    const tokens = fenceInfo.trim().split(/\s+/).filter(Boolean)
    codeBlocks.push({
      file: relFile,
      fenceLine,
      contentStartLine: fenceLine + 1,
      info: fenceInfo.trim(),
      language: (tokens[0] ?? "").toLowerCase(),
      metaTokens: tokens.slice(1).map((t) => t.toLowerCase()),
      content: fenceBody.join("\n"),
      unclosed: true,
    })
  }

  const h2Headings = headings.filter((h) => h.level === 2)
  const h2Sections: MarkdownH2Section[] = []
  for (const h2 of h2Headings) {
    const nextBoundary = headings.find(
      (h) => h.line > h2.line && h.level <= 2
    )?.line
    const endLine = nextBoundary !== undefined ? nextBoundary - 1 : lines.length
    const sectionBlocks = proseBlocks.filter((b) => {
      const firstLine = b.lines[0]?.line ?? 0
      return firstLine > h2.line && firstLine <= endLine
    })
    const sectionCodeBlocks = codeBlocks.filter(
      (b) => b.fenceLine > h2.line && b.fenceLine <= endLine
    )
    h2Sections.push({
      heading: h2,
      proseBlocks: sectionBlocks,
      codeBlocks: sectionCodeBlocks,
    })
  }

  return {
    file: relFile,
    headings,
    codeBlocks,
    proseBlocks,
    h2Sections,
    refDefs,
  }
}

function findMatchingBackticks(
  text: string,
  openIndex: number,
  tickCount: number
): number {
  let i = openIndex + tickCount
  while (i < text.length) {
    if (text[i] === "`") {
      let run = 0
      while (i + run < text.length && text[i + run] === "`") run += 1
      if (run === tickCount) return i
      i += run
      continue
    }
    i += 1
  }
  return -1
}

function extractInlineCodeText(rawInner: string): string {
  if (
    rawInner.length >= 2 &&
    rawInner.startsWith(" ") &&
    rawInner.endsWith(" ") &&
    rawInner.trim().length > 0
  ) {
    return rawInner.slice(1, -1)
  }
  return rawInner
}

function decodeBasicHtmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
}

function isMarkdownSpace(ch: string | undefined): boolean {
  return ch === " " || ch === "\t" || ch === "\r" || ch === "\n"
}

type ParsedLinkDestination =
  | {
      readonly kind: "valid"
      readonly target: string
      readonly closeParenIdx: number
    }
  | {
      readonly kind: "malformed"
      readonly raw: string
      readonly closeParenIdx: number
    }

function parseLinkDestination(
  text: string,
  openParenIdx: number
): ParsedLinkDestination | null {
  let i = openParenIdx + 1
  while (i < text.length && isMarkdownSpace(text[i])) i += 1
  if (i >= text.length) return null

  if (text[i] === ")") {
    return { kind: "valid", target: "", closeParenIdx: i }
  }

  let target: string
  if (text[i] === "<") {
    let j = i + 1
    while (j < text.length) {
      const ch = text[j]
      if (ch === "\\") {
        j += 2
        continue
      }
      if (ch === ">" || ch === "\n" || ch === "<") break
      j += 1
    }
    if (j >= text.length || text[j] !== ">") return null
    target = text.slice(i + 1, j)
    i = j + 1
  } else {
    const start = i
    let parenDepth = 0
    while (i < text.length) {
      const ch = text[i]
      if (ch === "\\") {
        i += 2
        continue
      }
      if (ch === "(") {
        parenDepth += 1
      } else if (ch === ")") {
        if (parenDepth === 0) break
        parenDepth -= 1
      } else if (isMarkdownSpace(ch)) {
        break
      }
      i += 1
    }
    target = text.slice(start, i)
  }

  const wsStart = i
  while (i < text.length && isMarkdownSpace(text[i])) i += 1
  const hadWhitespace = i > wsStart
  if (i >= text.length) return null

  if (text[i] === ")") {
    return { kind: "valid", target: target.trim(), closeParenIdx: i }
  }

  const titleOpen = text[i]
  if (
    hadWhitespace &&
    (titleOpen === '"' || titleOpen === "'" || titleOpen === "(")
  ) {
    const titleClose = titleOpen === "(" ? ")" : titleOpen
    let j = i + 1
    let validTitle = false
    while (j < text.length) {
      const ch = text[j]
      if (ch === "\\") {
        j += 2
        continue
      }
      if (titleOpen === "(" && ch === "(") {
        break
      }
      if (ch === titleClose) {
        validTitle = true
        j += 1
        break
      }
      j += 1
    }
    if (validTitle) {
      while (j < text.length && isMarkdownSpace(text[j])) j += 1
      if (j < text.length && text[j] === ")") {
        return { kind: "valid", target: target.trim(), closeParenIdx: j }
      }
    }
  }

  let scan = i
  let depth = 0
  while (scan < text.length) {
    const ch = text[scan]
    if (ch === "\\") {
      scan += 2
      continue
    }
    if (ch === "(") {
      depth += 1
    } else if (ch === ")") {
      if (depth === 0) {
        return {
          kind: "malformed",
          raw: text.slice(openParenIdx + 1, scan).trim(),
          closeParenIdx: scan,
        }
      }
      depth -= 1
    }
    scan += 1
  }
  return null
}

function findHtmlTagClose(text: string, openAngleIdx: number): number {
  let i = openAngleIdx + 1
  let quote: '"' | "'" | null = null
  while (i < text.length) {
    const ch = text[i]
    if (quote) {
      if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === ">") {
      return i
    }
    i += 1
  }
  return -1
}

function parseInlineHtmlCodeTag(
  text: string,
  openAngleIdx: number
): { readonly code: string; readonly endIdx: number } | null {
  if (!/^<code(?=[\s>])/i.test(text.slice(openAngleIdx))) return null
  const openTagEnd = findHtmlTagClose(text, openAngleIdx)
  if (openTagEnd === -1) return null
  const closeMatch = /<\/code\s*>/i.exec(text.slice(openTagEnd + 1))
  if (!closeMatch) return null
  const innerRaw = text.slice(openTagEnd + 1, openTagEnd + 1 + closeMatch.index)
  return {
    code: decodeBasicHtmlEntities(innerRaw),
    endIdx: openTagEnd + 1 + closeMatch.index + closeMatch[0].length,
  }
}

function extractInlineCodeSpansFromFragment(fragment: string): string[] {
  const spans: string[] = []
  let i = 0
  while (i < fragment.length) {
    const ch = fragment[i]
    if (ch === "\\") {
      i += 2
      continue
    }
    if (ch === "`") {
      let tickCount = 0
      while (
        i + tickCount < fragment.length &&
        fragment[i + tickCount] === "`"
      ) {
        tickCount += 1
      }
      const closeIdx = findMatchingBackticks(fragment, i, tickCount)
      if (closeIdx !== -1) {
        spans.push(
          extractInlineCodeText(fragment.slice(i + tickCount, closeIdx))
        )
        i = closeIdx + tickCount
        continue
      }
      i += tickCount
      continue
    }
    if (ch === "<") {
      const codeTag = parseInlineHtmlCodeTag(fragment, i)
      if (codeTag) {
        spans.push(codeTag.code)
        i = codeTag.endIdx
        continue
      }
    }
    i += 1
  }
  return spans
}

function parseBracketLabel(
  text: string,
  openBracketIdx: number
): {
  readonly label: string
  readonly closeBracketIdx: number
  readonly codeSpans: readonly string[]
} | null {
  let i = openBracketIdx + 1
  let depth = 0
  const codeSpans: string[] = []

  while (i < text.length) {
    const ch = text[i]
    if (ch === "\\") {
      i += 2
      continue
    }
    if (ch === "`") {
      let tickCount = 0
      while (i + tickCount < text.length && text[i + tickCount] === "`") {
        tickCount += 1
      }
      const closeIdx = findMatchingBackticks(text, i, tickCount)
      if (closeIdx !== -1) {
        codeSpans.push(
          extractInlineCodeText(text.slice(i + tickCount, closeIdx))
        )
        i = closeIdx + tickCount
        continue
      }
      i += tickCount
      continue
    }
    if (ch === "<") {
      const codeTag = parseInlineHtmlCodeTag(text, i)
      if (codeTag) {
        codeSpans.push(codeTag.code)
        i = codeTag.endIdx
        continue
      }
    }
    if (ch === "[") {
      depth += 1
    } else if (ch === "]") {
      if (depth === 0) {
        return {
          label: text.slice(openBracketIdx + 1, i),
          closeBracketIdx: i,
          codeSpans,
        }
      }
      depth -= 1
    }
    i += 1
  }
  return null
}

function scanProseBlock(
  block: MarkdownProseBlock,
  refDefs: ReadonlyMap<string, string>
): InlineToken[] {
  const text = block.text
  const tokens: InlineToken[] = []
  let i = 0

  while (i < text.length) {
    const ch = text[i]
    if (ch === "\\") {
      i += 2
      continue
    }
    if (ch === "`") {
      let tickCount = 0
      while (i + tickCount < text.length && text[i + tickCount] === "`") {
        tickCount += 1
      }
      const closeIdx = findMatchingBackticks(text, i, tickCount)
      if (closeIdx !== -1) {
        tokens.push({
          kind: "bare-code",
          code: extractInlineCodeText(text.slice(i + tickCount, closeIdx)),
          line: lineAtOffset(block, i),
        })
        i = closeIdx + tickCount
        continue
      }
      i += tickCount
      continue
    }

    if (ch === "<") {
      const codeTag = parseInlineHtmlCodeTag(text, i)
      if (codeTag) {
        tokens.push({
          kind: "bare-code",
          code: codeTag.code,
          line: lineAtOffset(block, i),
        })
        i = codeTag.endIdx
        continue
      }
      if (/^<a(?=[\s>/])/i.test(text.slice(i))) {
        const openTagEnd = findHtmlTagClose(text, i)
        if (openTagEnd !== -1) {
          const openTag = text.slice(i, openTagEnd + 1)
          const hrefMatch =
            /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(
              openTag
            )
          if (hrefMatch) {
            const target = decodeBasicHtmlEntities(
              hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? ""
            )
            const restAfterOpen = text.slice(openTagEnd + 1)
            const closeAnchor = /<\/a\s*>/i.exec(restAfterOpen)
            const nextAnchor = /<a(?=[\s>/])/i.exec(restAfterOpen)
            const hasMatchingClose =
              closeAnchor !== null &&
              (nextAnchor === null || closeAnchor.index < nextAnchor.index)
            const inner = hasMatchingClose
              ? restAfterOpen.slice(0, closeAnchor.index)
              : ""
            tokens.push({
              kind: "link",
              target,
              codeSpans: extractInlineCodeSpansFromFragment(inner),
              line: lineAtOffset(block, i),
            })
            i = hasMatchingClose
              ? openTagEnd + 1 + closeAnchor.index + closeAnchor[0].length
              : openTagEnd + 1
            continue
          }
        }
      }
    }

    if (ch === "!" && text[i + 1] === "[") {
      const parsed = parseBracketLabel(text, i + 1)
      if (parsed) {
        const nextIdx = parsed.closeBracketIdx + 1
        if (text[nextIdx] === "(") {
          const dest = parseLinkDestination(text, nextIdx)
          if (dest) {
            if (dest.kind === "valid") {
              tokens.push({
                kind: "image",
                target: dest.target,
                line: lineAtOffset(block, i),
              })
            } else {
              tokens.push({
                kind: "malformed-link",
                raw: dest.raw,
                line: lineAtOffset(block, i),
              })
            }
            i = dest.closeParenIdx + 1
            continue
          }
        } else if (text[nextIdx] === "[") {
          const refClose = text.indexOf("]", nextIdx + 1)
          if (refClose !== -1) {
            const refKey = (
              text.slice(nextIdx + 1, refClose).trim() || parsed.label.trim()
            ).toLowerCase()
            const target = refDefs.get(refKey)
            if (target !== undefined) {
              tokens.push({
                kind: "image",
                target,
                line: lineAtOffset(block, i),
              })
              i = refClose + 1
              continue
            }
          }
        } else {
          const target = refDefs.get(parsed.label.trim().toLowerCase())
          if (target !== undefined) {
            tokens.push({
              kind: "image",
              target,
              line: lineAtOffset(block, i),
            })
            i = parsed.closeBracketIdx + 1
            continue
          }
        }
      }
      i += 2
      continue
    }

    if (ch === "[") {
      const parsed = parseBracketLabel(text, i)
      if (parsed) {
        const nextIdx = parsed.closeBracketIdx + 1
        if (text[nextIdx] === "(") {
          const dest = parseLinkDestination(text, nextIdx)
          if (dest) {
            if (dest.kind === "valid") {
              tokens.push({
                kind: "link",
                target: dest.target,
                codeSpans: parsed.codeSpans,
                line: lineAtOffset(block, i),
              })
            } else {
              tokens.push({
                kind: "malformed-link",
                raw: dest.raw,
                line: lineAtOffset(block, i),
              })
            }
            i = dest.closeParenIdx + 1
            continue
          }
        } else if (text[nextIdx] === "[") {
          const refClose = text.indexOf("]", nextIdx + 1)
          if (refClose !== -1) {
            const refKey = (
              text.slice(nextIdx + 1, refClose).trim() || parsed.label.trim()
            ).toLowerCase()
            const target = refDefs.get(refKey)
            if (target !== undefined) {
              tokens.push({
                kind: "link",
                target,
                codeSpans: parsed.codeSpans,
                line: lineAtOffset(block, i),
              })
              i = refClose + 1
              continue
            }
          }
        } else {
          const target = refDefs.get(parsed.label.trim().toLowerCase())
          if (target !== undefined) {
            tokens.push({
              kind: "link",
              target,
              codeSpans: parsed.codeSpans,
              line: lineAtOffset(block, i),
            })
            i = parsed.closeBracketIdx + 1
            continue
          }
        }
      }
    }

    i += 1
  }

  return tokens
}

function isAstRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function getAstPropKeyName(prop: Record<string, unknown>): string | null {
  const key = prop.key
  if (!isAstRecord(key)) return null
  if (key.type === "Identifier" && typeof key.name === "string") {
    return key.name
  }
  if (key.type === "StringLiteral" && typeof key.value === "string") {
    return key.value
  }
  return null
}

function getAstStringLiteral(node: unknown): string | null {
  if (
    isAstRecord(node) &&
    node.type === "StringLiteral" &&
    typeof node.value === "string"
  ) {
    return node.value
  }
  return null
}

function walkBabelAst(
  node: unknown,
  visit: (node: Record<string, unknown>) => void
): void {
  if (Array.isArray(node)) {
    for (const item of node) walkBabelAst(item, visit)
    return
  }
  if (!isAstRecord(node)) return
  if (typeof node.type === "string") {
    visit(node)
  }
  for (const [key, val] of Object.entries(node)) {
    if (
      key === "loc" ||
      key === "start" ||
      key === "end" ||
      key === "extra" ||
      key === "leadingComments" ||
      key === "trailingComments" ||
      key === "innerComments"
    ) {
      continue
    }
    if (Array.isArray(val) || isAstRecord(val)) {
      walkBabelAst(val, visit)
    }
  }
}

export function extractCliSpec(rootDir: string = ROOT): CliSpec {
  const pkgPath = join(rootDir, "packages/core/package.json")
  const parsedPkg = corePackageJsonSchema.parse(
    JSON.parse(readFileSync(pkgPath, "utf8"))
  )
  const binNames = Object.keys(parsedPkg.bin ?? {})
  const binName = binNames[0] ?? "themattic"

  const cliPath = join(rootDir, "packages/core/src/cli.mjs")
  const cliSource = readFileSync(cliPath, "utf8")
  const ast = getBabelParser().parse(cliSource, { sourceType: "module" })

  const options: CliOptionSpec[] = []
  const subcommands = new Set<string>()
  let foundParseArgsOptions = false

  walkBabelAst(ast, (node) => {
    if (node.type === "CallExpression") {
      const callee = node.callee
      const isParseArgs =
        isAstRecord(callee) &&
        ((callee.type === "Identifier" && callee.name === "parseArgs") ||
          (callee.type === "MemberExpression" &&
            isAstRecord(callee.property) &&
            callee.property.type === "Identifier" &&
            callee.property.name === "parseArgs"))

      if (isParseArgs && Array.isArray(node.arguments)) {
        const firstArg = node.arguments[0]
        if (
          isAstRecord(firstArg) &&
          firstArg.type === "ObjectExpression" &&
          Array.isArray(firstArg.properties)
        ) {
          for (const prop of firstArg.properties) {
            if (
              !isAstRecord(prop) ||
              prop.type !== "ObjectProperty" ||
              getAstPropKeyName(prop) !== "options"
            ) {
              continue
            }
            const optObj = prop.value
            if (
              isAstRecord(optObj) &&
              optObj.type === "ObjectExpression" &&
              Array.isArray(optObj.properties)
            ) {
              foundParseArgsOptions = true
              for (const optProp of optObj.properties) {
                if (
                  !isAstRecord(optProp) ||
                  optProp.type !== "ObjectProperty"
                ) {
                  continue
                }
                const optName = getAstPropKeyName(optProp)
                if (!optName) continue
                let optType: "string" | "boolean" = "boolean"
                let short: string | undefined
                if (
                  isAstRecord(optProp.value) &&
                  optProp.value.type === "ObjectExpression" &&
                  Array.isArray(optProp.value.properties)
                ) {
                  for (const cfgProp of optProp.value.properties) {
                    if (
                      !isAstRecord(cfgProp) ||
                      cfgProp.type !== "ObjectProperty"
                    ) {
                      continue
                    }
                    const cfgKey = getAstPropKeyName(cfgProp)
                    if (cfgKey === "type") {
                      const val = getAstStringLiteral(cfgProp.value)
                      if (val === "string" || val === "boolean") optType = val
                    } else if (cfgKey === "short") {
                      const val = getAstStringLiteral(cfgProp.value)
                      if (val) short = val
                    }
                  }
                }
                options.push({
                  name: optName,
                  flag: `--${optName}`,
                  type: optType,
                  ...(short ? { short } : {}),
                })
              }
            }
          }
        }
      }
    }

    if (
      node.type === "BinaryExpression" &&
      (node.operator === "!==" || node.operator === "===")
    ) {
      const checkPair = (member: unknown, literal: unknown) => {
        if (
          isAstRecord(member) &&
          member.type === "MemberExpression" &&
          isAstRecord(member.object) &&
          member.object.type === "Identifier" &&
          member.object.name === "positionals" &&
          isAstRecord(member.property) &&
          member.property.type === "NumericLiteral" &&
          member.property.value === 0
        ) {
          const cmd = getAstStringLiteral(literal)
          if (cmd) subcommands.add(cmd)
        }
      }
      checkPair(node.left, node.right)
      checkPair(node.right, node.left)
    }
  })

  if (!foundParseArgsOptions) {
    throw new Error(
      `Could not extract parseArgs({ options }) from ${relPosix(rootDir, cliPath)}`
    )
  }
  if (subcommands.size === 0) {
    throw new Error(
      `Could not extract CLI subcommands from ${relPosix(rootDir, cliPath)}`
    )
  }

  const longFlags = new Set(options.map((o) => o.flag))
  const shortFlags = new Set(
    options.flatMap((o) => (o.short ? [`-${o.short}`] : []))
  )
  const stringFlags = new Set(
    options.filter((o) => o.type === "string").map((o) => o.flag)
  )
  const stringShortFlags = new Set(
    options
      .filter((o) => o.type === "string" && o.short)
      .map((o) => `-${o.short}`)
  )

  return {
    binName,
    subcommands: [...subcommands].sort(),
    options,
    longFlags,
    shortFlags,
    stringFlags,
    stringShortFlags,
  }
}

function readCoreExports(rootDir: string): CoreExportsInfo {
  const pkgPath = join(rootDir, "packages/core/package.json")
  const parsed = corePackageJsonSchema.parse(
    JSON.parse(readFileSync(pkgPath, "utf8"))
  )

  const themesDir = join(rootDir, "packages/core/themes")
  const themeFiles = existsSync(themesDir)
    ? readdirSync(themesDir)
        .filter((f) => f.endsWith(".css"))
        .sort()
    : []

  const entrySymbols: string[] = []
  const jsSpecifiers = new Set<string>()
  const cssSpecifiers = new Set<string>()
  let hasRootCssExport = false

  for (const [key, target] of Object.entries(parsed.exports)) {
    const symbol =
      key === "." ? "@themattic/core" : `@themattic/core/${key.slice(2)}`
    entrySymbols.push(symbol)

    if (key === ".") {
      jsSpecifiers.add("@themattic/core")
      const isCss =
        (typeof target === "string" && target.endsWith(".css")) ||
        (typeof target === "object" &&
          (typeof target.style === "string" ||
            (typeof target.default === "string" &&
              target.default.endsWith(".css"))))
      if (isCss) {
        cssSpecifiers.add("@themattic/core")
        hasRootCssExport = true
      }
      continue
    }

    if (key === "./themes/*.css") {
      for (const file of themeFiles) {
        const spec = `@themattic/core/themes/${file}`
        jsSpecifiers.add(spec)
        cssSpecifiers.add(spec)
      }
      continue
    }

    if (!key.includes("*")) {
      jsSpecifiers.add(symbol)
      if (symbol.endsWith(".css")) {
        cssSpecifiers.add(symbol)
      }
    }
  }

  return {
    entrySymbols,
    themeFiles,
    jsSpecifiers,
    cssSpecifiers,
    hasRootCssExport,
  }
}

function readCoreTokenCatalog(rootDir: string): CoreTokenCatalog {
  const coreCssPath = join(rootDir, "packages/core/core.css")
  const rulesJsonPath = join(rootDir, "packages/core/rules.json")
  const themesDir = join(rootDir, "packages/core/themes")
  const stockDir = join(rootDir, "packages/core/stock")

  const coreCss = existsSync(coreCssPath)
    ? readFileSync(coreCssPath, "utf8")
    : ""
  const rulesJson = existsSync(rulesJsonPath)
    ? readFileSync(rulesJsonPath, "utf8")
    : ""
  const presetHasZoneTokens = new Map<string, boolean>()
  const themeTexts: string[] = []
  if (existsSync(themesDir)) {
    for (const file of readdirSync(themesDir)
      .filter((f) => f.endsWith(".css"))
      .sort()) {
      const text = readFileSync(join(themesDir, file), "utf8")
      themeTexts.push(text)
      presetHasZoneTokens.set(file, /--tm-zone-[a-z0-9-]+\s*:/.test(text))
    }
  }
  const stockTexts = existsSync(stockDir)
    ? readdirSync(stockDir)
        .filter((f) => f.endsWith(".tsx"))
        .sort()
        .map((f) => readFileSync(join(stockDir, f), "utf8"))
    : []

  const coreAndRules = `${coreCss}\n${rulesJson}`
  const allGenerated = [coreCss, rulesJson, ...themeTexts].join("\n")

  const liveTmTokens = new Set<string>(
    allGenerated.match(/--tm-[a-z0-9-]+/g) ?? []
  )
  const liveDataTmHooks = new Set<string>(
    coreAndRules.match(/data-tm-[a-z0-9-]+/g) ?? []
  )

  const liveCardTokens = new Set<string>([
    ...([allGenerated, ...stockTexts].join("\n").match(/--card-[a-z0-9-]+/g) ??
      []),
    "--card-foreground",
  ])

  const stockDeclared = new Set<string>()
  for (const stockText of stockTexts) {
    for (const match of stockText.matchAll(DECLARATION_RE)) {
      if (match[1]) stockDeclared.add(match[1])
    }
  }
  for (const key of STANDARD_NON_TM_KEYS) {
    stockDeclared.add(`--${key}`)
  }

  const tailwindNamespaces = getTailwindNamespaces()
  const declaredInGenerated = new Set<string>()
  for (const match of allGenerated.matchAll(DECLARATION_RE)) {
    if (match[1]) declaredInGenerated.add(match[1])
  }

  const coreOwnedUnprefixed = [...declaredInGenerated]
    .filter(
      (name) =>
        !name.startsWith("--tm-") &&
        !name.startsWith("--_tm-") &&
        !name.startsWith("--tw-") &&
        !stockDeclared.has(name) &&
        !tailwindNamespaces.has(name.slice(2).split("-")[0])
    )
    .sort()

  const multiSegmentPrefixes = new Set<string>()
  const singleSegmentTokens = new Set<string>()

  for (const token of liveTmTokens) {
    if (token.startsWith("--tm-zone-")) continue
    const rest = token.slice("--tm-".length)
    const dashIdx = rest.indexOf("-")
    if (dashIdx === -1) {
      singleSegmentTokens.add(token)
    } else {
      const prefix = rest.slice(0, dashIdx)
      multiSegmentPrefixes.add(prefix)
    }
  }

  const perZoneTokenSet = new Set(
    [...zones, "custom"].flatMap((zone) =>
      zoneRoleNames.map((role) => `--tm-zone-${zone}-${role}`)
    )
  )
  const directZoneTokens = [...liveTmTokens]
    .filter(
      (token) => token.startsWith("--tm-zone-") && !perZoneTokenSet.has(token)
    )
    .sort()

  return {
    liveTmTokens,
    liveDataTmHooks,
    liveCardTokens,
    coreOwnedUnprefixed,
    multiSegmentPrefixes,
    singleSegmentTokens,
    directZoneTokens,
    presetHasZoneTokens,
  }
}

let cachedFontCatalogSpecifiers: ReadonlySet<string> | null = null

function getFontCatalogSpecifiers(): ReadonlySet<string> {
  if (cachedFontCatalogSpecifiers) return cachedFontCatalogSpecifiers
  const specifiers = new Set<string>()
  for (const entry of fontCatalog) {
    specifiers.add(entry.pkg)
    for (const imp of entry.imports) {
      const trimmed = imp.trim()
      const m = /^@import\s+(.+?);?\s*$/i.exec(trimmed)
      const spec = extractCssImportSpecifier(m ? m[1] : trimmed)
      if (spec) specifiers.add(spec)
    }
  }
  cachedFontCatalogSpecifiers = specifiers
  return specifiers
}

function isFontsourceSpecifier(spec: string): boolean {
  return (
    spec === "@fontsource" ||
    spec === "@fontsource-variable" ||
    spec.startsWith("@fontsource/") ||
    spec.startsWith("@fontsource-variable/")
  )
}

function isValidFontsourceSpecifier(
  spec: string,
  rootDir: string,
  catalogSpecifiers: ReadonlySet<string>
): boolean {
  if (catalogSpecifiers.has(spec)) return true
  const parts = spec.split("/")
  if (parts.length < 2 || parts.some((p) => !p || p === "." || p === "..")) {
    return false
  }
  const nodeModulesDir = join(rootDir, "node_modules")
  if (!existsSync(nodeModulesDir)) return false
  if (parts.length === 2) {
    return existsSync(join(nodeModulesDir, parts[0], parts[1], "package.json"))
  }
  const target = resolve(nodeModulesDir, ...parts)
  const rel = relPosix(nodeModulesDir, target)
  if (rel === ".." || rel.startsWith("../")) return false
  return existsSync(target)
}

function createDocsContext(rootDir: string): DocsContext {
  const docCache = new Map<string, MarkdownDocument | null>()
  const dirEntriesCache = new Map<string, ReadonlySet<string> | null>()
  let publishedFiles: readonly string[] | null = null
  let allLinkCheckedFiles: readonly string[] | null = null
  let referenceFiles: readonly string[] | null = null
  let coreExports: CoreExportsInfo | null = null
  let coreTokenCatalog: CoreTokenCatalog | null = null
  let cliSpec: CliSpec | null = null
  let urlInventory: UrlInventory | null = null

  const getDirEntries = (absDir: string): ReadonlySet<string> | null => {
    const cached = dirEntriesCache.get(absDir)
    if (cached !== undefined) return cached
    if (!existsSync(absDir)) {
      dirEntriesCache.set(absDir, null)
      return null
    }
    try {
      const set = new Set(readdirSync(absDir))
      dirEntriesCache.set(absDir, set)
      return set
    } catch {
      dirEntriesCache.set(absDir, null)
      return null
    }
  }

  const ctx: DocsContext = {
    rootDir,
    getDoc(relFile: string): MarkdownDocument | null {
      const cached = docCache.get(relFile)
      if (cached !== undefined) return cached
      const absPath = join(rootDir, relFile)
      if (!existsSync(absPath)) {
        docCache.set(relFile, null)
        return null
      }
      const parsed = parseMarkdownDocument(
        relFile,
        readFileSync(absPath, "utf8")
      )
      docCache.set(relFile, parsed)
      return parsed
    },
    getPublishedFiles(): readonly string[] {
      publishedFiles ??= listPublishedDocFiles(rootDir)
      return publishedFiles
    },
    getAllLinkCheckedFiles(): readonly string[] {
      allLinkCheckedFiles ??= listAllLinkCheckedMarkdownFiles(rootDir)
      return allLinkCheckedFiles
    },
    getReferenceFiles(): readonly string[] {
      referenceFiles ??= walkFiles(join(rootDir, "docs/reference"))
        .filter((f) => f.endsWith(".md"))
        .map((absPath) => relPosix(rootDir, absPath))
        .sort()
      return referenceFiles
    },
    getCoreExports(): CoreExportsInfo {
      coreExports ??= readCoreExports(rootDir)
      return coreExports
    },
    getCoreTokenCatalog(): CoreTokenCatalog {
      coreTokenCatalog ??= readCoreTokenCatalog(rootDir)
      return coreTokenCatalog
    },
    getCliSpec(): CliSpec {
      cliSpec ??= extractCliSpec(rootDir)
      return cliSpec
    },
    getUrlInventory(): UrlInventory {
      if (urlInventory) return urlInventory
      const pages: Record<string, string[]> = {}
      for (const relFile of ctx.getPublishedFiles()) {
        const doc = ctx.getDoc(relFile)
        if (doc) {
          pages[relFile] = doc.headings.map((h) => h.anchor)
        }
      }
      urlInventory = { pages }
      return urlInventory
    },
    getValidFontSpecifiers(): ReadonlySet<string> {
      return getFontCatalogSpecifiers()
    },
    checkPathCase(resolvedRel: string): "ok" | "missing" | "case-mismatch" {
      if (resolvedRel === "" || resolvedRel === ".") return "ok"
      const absTarget = join(rootDir, resolvedRel)
      if (!existsSync(absTarget)) return "missing"
      const segments = resolvedRel.split("/").filter(Boolean)
      let curDir = rootDir
      for (const seg of segments) {
        const entries = getDirEntries(curDir)
        if (!entries || !entries.has(seg)) return "case-mismatch"
        curDir = join(curDir, seg)
      }
      return "ok"
    },
  }

  return ctx
}

function extractLiveViteEnvVars(rootDir: string): string[] {
  const files: string[] = []
  const viteConfig = join(rootDir, "vite.config.ts")
  if (existsSync(viteConfig)) files.push(viteConfig)
  for (const dir of ["src", "worker"]) {
    for (const absPath of walkFiles(join(rootDir, dir))) {
      if (/\.(?:ts|tsx)$/.test(absPath) && !absPath.endsWith(".d.ts")) {
        files.push(absPath)
      }
    }
  }

  const found = new Set<string>()
  const viteVarRe = /^VITE_[A-Z0-9_]+$/

  for (const file of files) {
    const sf = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true
    )
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node) && viteVarRe.test(node.text)) {
        found.add(node.text)
      } else if (
        (ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)) &&
        viteVarRe.test(node.text)
      ) {
        found.add(node.text)
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }

  return [...found].sort()
}

interface ShellWord {
  readonly text: string
  readonly lineOffset: number
}

function tokenizeShellCommands(script: string): ShellWord[][] {
  const commands: ShellWord[][] = []
  let current: ShellWord[] = []
  let word = ""
  let wordLine = 0
  let inWord = false
  let quote: "'" | '"' | null = null
  let lineOffset = 0

  const flushWord = () => {
    if (inWord) {
      current.push({ text: word, lineOffset: wordLine })
      word = ""
      inWord = false
    }
  }
  const flushCommand = () => {
    flushWord()
    if (current.length > 0) {
      commands.push(current)
      current = []
    }
  }

  for (let i = 0; i < script.length; i++) {
    const ch = script[i]
    const next = script[i + 1]

    if (quote === "'") {
      if (ch === "'") {
        quote = null
      } else {
        if (!inWord) {
          inWord = true
          wordLine = lineOffset
        }
        if (ch === "\n") lineOffset += 1
        word += ch
      }
      continue
    }

    if (quote === '"') {
      if (ch === "\\" && next === "\n") {
        lineOffset += 1
        i += 1
        continue
      }
      if (ch === "\\" && next !== undefined) {
        if (!inWord) {
          inWord = true
          wordLine = lineOffset
        }
        word += next
        i += 1
        continue
      }
      if (ch === '"') {
        quote = null
      } else {
        if (!inWord) {
          inWord = true
          wordLine = lineOffset
        }
        if (ch === "\n") lineOffset += 1
        word += ch
      }
      continue
    }

    if (ch === "\\" && next === "\n") {
      lineOffset += 1
      i += 1
      continue
    }

    if (ch === "\\" && next !== undefined) {
      if (!inWord) {
        inWord = true
        wordLine = lineOffset
      }
      word += next
      i += 1
      continue
    }

    if (ch === "#" && !inWord) {
      while (i < script.length && script[i] !== "\n") i += 1
      if (i < script.length && script[i] === "\n") {
        flushCommand()
        lineOffset += 1
      }
      continue
    }

    if (ch === "'" || ch === '"') {
      if (!inWord) {
        inWord = true
        wordLine = lineOffset
      }
      quote = ch
      continue
    }

    if (ch === "\n") {
      flushCommand()
      lineOffset += 1
      continue
    }

    if (ch === ";" || ch === "|") {
      if (ch === "|" && next === "|") i += 1
      flushCommand()
      continue
    }

    if (ch === "&" && next === "&") {
      i += 1
      flushCommand()
      continue
    }

    if (ch === " " || ch === "\t" || ch === "\r") {
      flushWord()
      continue
    }

    if (!inWord) {
      inWord = true
      wordLine = lineOffset
    }
    word += ch
  }

  flushCommand()
  return commands
}

const RUNNER_TOKENS = new Set([
  "npx",
  "pnpx",
  "pnpm",
  "exec",
  "dlx",
  "yarn",
  "bunx",
  "npm",
  "command",
  "env",
  "-y",
  "--yes",
  "-s",
  "--silent",
  "--",
])

const RUNNER_VALUE_FLAGS = new Set(["--filter", "-F", "--package", "-p", "-C"])

function findCliInvocationIndex(
  words: readonly ShellWord[],
  binName: string
): number {
  let i = 0
  while (i < words.length) {
    const text = words[i].text
    if (text === binName) return i
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(text)) {
      i += 1
      continue
    }
    if (RUNNER_VALUE_FLAGS.has(text)) {
      i += 2
      continue
    }
    const eqIdx = text.indexOf("=")
    if (eqIdx !== -1 && RUNNER_VALUE_FLAGS.has(text.slice(0, eqIdx))) {
      i += 1
      continue
    }
    if (RUNNER_TOKENS.has(text)) {
      i += 1
      continue
    }
    return -1
  }
  return -1
}

function validateShellBlock(
  block: MarkdownCodeBlock,
  cliSpec: CliSpec,
  violations: DocViolation[]
): void {
  const shortToLong = new Map<string, string>()
  for (const opt of cliSpec.options) {
    if (opt.short) {
      shortToLong.set(`-${opt.short}`, opt.flag)
    }
  }
  const validSubcommands = new Set(cliSpec.subcommands)

  const commands = tokenizeShellCommands(block.content)
  for (const words of commands) {
    const binIdx = findCliInvocationIndex(words, cliSpec.binName)
    if (binIdx === -1) continue

    const binLine = block.contentStartLine + words[binIdx].lineOffset
    let expectOptionFlag: {
      readonly flag: string
      readonly line: number
    } | null = null
    let afterDoubleDash = false
    const activeFlags = new Set<string>()
    const positionals: { readonly text: string; readonly line: number }[] = []

    for (let i = binIdx + 1; i < words.length; i++) {
      const token = words[i]
      const text = token.text
      const line = block.contentStartLine + token.lineOffset

      if (/^(?:\d?>|>>|<|\d?>&\d)$/.test(text)) {
        if (expectOptionFlag !== null) {
          violations.push({
            check: "examples",
            file: block.file,
            line: expectOptionFlag.line,
            message: `CLI option "${expectOptionFlag.flag}" is missing its required value before redirection "${text}".`,
          })
          expectOptionFlag = null
        }
        if (!text.includes("&")) i += 1
        continue
      }

      if (afterDoubleDash) {
        positionals.push({ text, line })
        continue
      }

      if (expectOptionFlag !== null) {
        if (text === "--" || (text.startsWith("-") && text.length >= 2)) {
          violations.push({
            check: "examples",
            file: block.file,
            line: expectOptionFlag.line,
            message: `CLI option "${expectOptionFlag.flag}" requires a value before "${text}".`,
          })
          expectOptionFlag = null
        } else {
          expectOptionFlag = null
          continue
        }
      }

      if (text === "--") {
        afterDoubleDash = true
        continue
      }

      if (text.startsWith("--")) {
        const eqIdx = text.indexOf("=")
        const flagName = eqIdx === -1 ? text : text.slice(0, eqIdx)
        if (!cliSpec.longFlags.has(flagName)) {
          violations.push({
            check: "examples",
            file: block.file,
            line,
            message: `Unknown CLI flag "${flagName}" in "${cliSpec.binName}" command.`,
          })
        } else if (cliSpec.stringFlags.has(flagName)) {
          activeFlags.add(flagName)
          if (eqIdx === -1) {
            expectOptionFlag = { flag: flagName, line }
          } else if (text.slice(eqIdx + 1).length === 0) {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `CLI option "${flagName}" requires a non-empty value.`,
            })
          }
        } else {
          activeFlags.add(flagName)
          if (eqIdx !== -1) {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Boolean CLI flag "${flagName}" does not accept a value ("${text}").`,
            })
          }
        }
        continue
      }

      if (text.startsWith("-") && text.length >= 2) {
        for (let j = 1; j < text.length; j++) {
          const ch = text[j]
          const shortFlag = `-${ch}`
          if (!cliSpec.shortFlags.has(shortFlag)) {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Unknown CLI flag "${shortFlag}" in "${cliSpec.binName}" command.`,
            })
            continue
          }
          const canonical = shortToLong.get(shortFlag) ?? shortFlag
          activeFlags.add(canonical)
          if (cliSpec.stringShortFlags.has(shortFlag)) {
            if (j === text.length - 1) {
              expectOptionFlag = { flag: shortFlag, line }
            }
            break
          }
          if (text[j + 1] === "=") {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Boolean CLI flag "${shortFlag}" does not accept a value ("${text}").`,
            })
            break
          }
        }
        continue
      }

      positionals.push({ text, line })
    }

    if (expectOptionFlag !== null) {
      violations.push({
        check: "examples",
        file: block.file,
        line: expectOptionFlag.line,
        message: `CLI option "${expectOptionFlag.flag}" is missing its required value.`,
      })
    }

    if (
      activeFlags.has("--check") &&
      (activeFlags.has("--replace") || activeFlags.has("--prune"))
    ) {
      const conflicts = [
        ...(activeFlags.has("--replace") ? ["--replace"] : []),
        ...(activeFlags.has("--prune") ? ["--prune"] : []),
      ]
      violations.push({
        check: "examples",
        file: block.file,
        line: binLine,
        message: `CLI flag "--check" cannot be combined with ${conflicts.join(" or ")} in "${cliSpec.binName}" command.`,
      })
    }

    const skipsSubcommand =
      activeFlags.has("--help") || activeFlags.has("--version")
    if (!skipsSubcommand) {
      if (positionals.length === 0) {
        violations.push({
          check: "examples",
          file: block.file,
          line: binLine,
          message: `Missing subcommand for "${cliSpec.binName}" (expected one of: ${cliSpec.subcommands.join(", ")}, or --help / --version).`,
        })
      } else {
        if (!validSubcommands.has(positionals[0].text)) {
          violations.push({
            check: "examples",
            file: block.file,
            line: positionals[0].line,
            message: `Unknown "${cliSpec.binName}" subcommand "${positionals[0].text}" (expected one of: ${cliSpec.subcommands.join(", ")}).`,
          })
        }
        if (positionals.length > 1) {
          violations.push({
            check: "examples",
            file: block.file,
            line: positionals[1].line,
            message: `Unexpected extra positional argument "${positionals[1].text}" in "${cliSpec.binName} ${positionals[0].text}" command.`,
          })
        }
      }
    }
  }
}

function extractCssImportSpecifier(params: string): string | null {
  const trimmed = params.trim()
  if (!trimmed) return null
  const strMatch = /^(?:"([^"]+)"|'([^']+)')(?:\s|$)/.exec(trimmed)
  if (strMatch) return strMatch[1] ?? strMatch[2] ?? null
  const urlMatch =
    /^url\(\s*(?:"([^"]+)"|'([^']+)'|([^"'\s)]+))\s*\)(?:\s|$)/i.exec(trimmed)
  if (urlMatch) return urlMatch[1] ?? urlMatch[2] ?? urlMatch[3] ?? null
  return null
}

interface CssSyntaxErrorShape {
  readonly name: string
  readonly line?: number
  readonly reason?: string
  readonly message: string
}

function isCssSyntaxError(err: unknown): err is CssSyntaxErrorShape {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    err.name === "CssSyntaxError" &&
    "message" in err &&
    typeof err.message === "string"
  )
}

function validateCssTokenRef(
  token: string,
  catalog: CoreTokenCatalog,
  block: MarkdownCodeBlock,
  line: number,
  violations: DocViolation[]
): void {
  if (token.startsWith("--_tm-")) {
    violations.push({
      check: "examples",
      file: block.file,
      line,
      message: `Private Core CSS custom property "${token}" must not appear in documented CSS examples.`,
    })
    return
  }
  if (token.startsWith("--tm-")) {
    if (!catalog.liveTmTokens.has(token) && !isZoneToken(token.slice(2))) {
      violations.push({
        check: "examples",
        file: block.file,
        line,
        message: `Unknown CSS custom property "${token}" (not defined in Core CSS, rules.json, themes/*.css, or Surface zone tokens).`,
      })
    }
  } else if (token.startsWith("--card-")) {
    if (!catalog.liveCardTokens.has(token)) {
      violations.push({
        check: "examples",
        file: block.file,
        line,
        message: `Unknown card custom property "${token}".`,
      })
    }
  }
}

function validateCssBlock(
  block: MarkdownCodeBlock,
  ctx: DocsContext,
  violations: DocViolation[]
): void {
  const exportsInfo = ctx.getCoreExports()
  const catalog = ctx.getCoreTokenCatalog()
  const validFontSpecifiers = ctx.getValidFontSpecifiers()
  const lines = block.content.split("\n")
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("...")) {
      violations.push({
        check: "examples",
        file: block.file,
        line: block.contentStartLine + i,
        message: `Literal "..." placeholder is forbidden inside checked css blocks; write valid concrete CSS or mark as text/not-code.`,
      })
    }
  }

  let root: postcss.Root
  try {
    root = postcss.parse(block.content, {
      from: `${block.file}:${block.contentStartLine}`,
    })
  } catch (err) {
    if (isCssSyntaxError(err)) {
      const line = block.contentStartLine + (err.line ?? 1) - 1
      violations.push({
        check: "examples",
        file: block.file,
        line,
        message: `CSS syntax error: ${err.reason ?? err.message}`,
      })
    } else {
      violations.push({
        check: "examples",
        file: block.file,
        line: block.contentStartLine,
        message: `CSS parse error: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
    return
  }

  root.walkAtRules((atRule: AtRule) => {
    const line = block.contentStartLine + (atRule.source?.start?.line ?? 1) - 1
    const ruleName = atRule.name.toLowerCase()
    if (ruleName === "import") {
      const specifier = extractCssImportSpecifier(atRule.params)
      if (!specifier) {
        violations.push({
          check: "examples",
          file: block.file,
          line,
          message: `Empty or unparseable CSS @import rule: "@import ${atRule.params}".`,
        })
      } else if (
        specifier === "@themattic/core" ||
        specifier.startsWith("@themattic/core/")
      ) {
        if (!exportsInfo.cssSpecifiers.has(specifier)) {
          violations.push({
            check: "examples",
            file: block.file,
            line,
            message: `Invalid CSS @import specifier "${specifier}" (not exported as a CSS asset by packages/core/package.json or packages/core/themes/*.css).`,
          })
        }
      } else if (isFontsourceSpecifier(specifier)) {
        if (
          !isValidFontsourceSpecifier(
            specifier,
            ctx.rootDir,
            validFontSpecifiers
          )
        ) {
          violations.push({
            check: "examples",
            file: block.file,
            line,
            message: `Invalid @fontsource CSS @import specifier "${specifier}" (not in src/fontCatalog.ts or installed node_modules).`,
          })
        }
      }
    } else if (ruleName === "property") {
      const propName = atRule.params.trim().split(/\s+/)[0] ?? ""
      if (propName.startsWith("--")) {
        validateCssTokenRef(propName, catalog, block, line, violations)
      }
    }

    for (const match of atRule.params.matchAll(
      /(?:var|style)\(\s*(--[a-z0-9_-]+)/gi
    )) {
      if (match[1]) {
        validateCssTokenRef(match[1], catalog, block, line, violations)
      }
    }
  })

  root.walkDecls((decl: Declaration) => {
    const line = block.contentStartLine + (decl.source?.start?.line ?? 1) - 1
    if (decl.prop.startsWith("--")) {
      validateCssTokenRef(decl.prop, catalog, block, line, violations)
    }
    for (const match of decl.value.matchAll(
      /(?:var|style)\(\s*(--[a-z0-9_-]+)/gi
    )) {
      if (match[1]) {
        validateCssTokenRef(match[1], catalog, block, line, violations)
      }
    }
  })
}

function validateJsonBlock(
  block: MarkdownCodeBlock,
  violations: DocViolation[]
): void {
  try {
    JSON.parse(block.content)
  } catch (err) {
    violations.push({
      check: "examples",
      file: block.file,
      line: block.contentStartLine,
      message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    })
  }
}

function stripFoldMarkersPreservingLines(source: string): string {
  return source
    .split("\n")
    .map((line) => (FOLD_MARKER_RE.test(line) ? "" : line))
    .join("\n")
}

function validateTypeScriptBlocks(
  ctx: DocsContext,
  blocks: readonly MarkdownCodeBlock[],
  violations: DocViolation[]
): void {
  if (blocks.length === 0) return

  const rootDir = ctx.rootDir
  const exportsInfo = ctx.getCoreExports()
  const validFontSpecifiers = ctx.getValidFontSpecifiers()
  const virtualFiles = new Map<string, string>()
  const blockByVirtualPath = new Map<string, MarkdownCodeBlock>()

  for (let idx = 0; idx < blocks.length; idx++) {
    const block = blocks[idx]
    const ext = block.language === "tsx" ? "tsx" : "ts"
    const virtualPath = toPosix(
      join(rootDir, "__doc_examples__", `example-${idx}.${ext}`)
    )
    virtualFiles.set(
      virtualPath,
      stripFoldMarkersPreservingLines(block.content)
    )
    blockByVirtualPath.set(virtualPath, block)
  }

  const extraRoots: string[] = []
  if (exportsInfo.hasRootCssExport) {
    const coreAmbientPath = toPosix(
      join(rootDir, "__doc_examples__", "themattic-core-ambient.d.ts")
    )
    virtualFiles.set(coreAmbientPath, 'declare module "@themattic/core" {}\n')
    extraRoots.push(coreAmbientPath)
  }

  const viteEnvPath = toPosix(join(rootDir, "src/vite-env.d.ts"))
  if (existsSync(viteEnvPath)) {
    extraRoots.push(viteEnvPath)
  }

  const tsTypes: string[] = []
  if (existsSync(join(rootDir, "node_modules/vite/client.d.ts"))) {
    tsTypes.push("vite/client")
  }
  if (existsSync(join(rootDir, "node_modules/@types/node/index.d.ts"))) {
    tsTypes.push("node")
  }

  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    resolveJsonModule: true,
    allowArbitraryExtensions: true,
    allowImportingTsExtensions: true,
    moduleDetection: ts.ModuleDetectionKind.Force,
    ...(tsTypes.length > 0 ? { types: tsTypes } : {}),
    paths: {
      "@/*": [toPosix(join(rootDir, "src/*"))],
    },
  }

  const baseHost = ts.createCompilerHost(compilerOptions, true)
  const canonicalVirtualKey = (fileName: string): string =>
    baseHost.getCanonicalFileName(toPosix(fileName))
  const canonicalVirtualFiles = new Map<string, string>()
  for (const [key, value] of virtualFiles.entries()) {
    canonicalVirtualFiles.set(canonicalVirtualKey(key), value)
  }

  const host: ts.CompilerHost = {
    ...baseHost,
    getCurrentDirectory: () => toPosix(rootDir),
    fileExists: (fileName) =>
      canonicalVirtualFiles.has(canonicalVirtualKey(fileName)) ||
      baseHost.fileExists(fileName),
    readFile: (fileName) =>
      canonicalVirtualFiles.get(canonicalVirtualKey(fileName)) ??
      baseHost.readFile(fileName),
    getSourceFile: (
      fileName,
      languageVersionOrOptions,
      onError,
      shouldCreateNewSourceFile
    ) => {
      const content = canonicalVirtualFiles.get(canonicalVirtualKey(fileName))
      if (content !== undefined) {
        return ts.createSourceFile(
          fileName,
          content,
          languageVersionOrOptions,
          true
        )
      }
      return baseHost.getSourceFile(
        fileName,
        languageVersionOrOptions,
        onError,
        shouldCreateNewSourceFile
      )
    },
  }

  const program = ts.createProgram(
    [...blockByVirtualPath.keys(), ...extraRoots],
    compilerOptions,
    host
  )

  const programLevelDiagnostics = [
    ...program.getOptionsDiagnostics(),
    ...program.getGlobalDiagnostics(),
  ]
  for (const diag of programLevelDiagnostics) {
    const text = ts.flattenDiagnosticMessageText(diag.messageText, " ")
    violations.push({
      check: "examples",
      file: diag.file ? relPosix(rootDir, diag.file.fileName) : "docs",
      message: `TS${diag.code}: ${text}`,
    })
  }

  const hasNodeModules = existsSync(join(rootDir, "node_modules"))
  const rootRequire = hasNodeModules
    ? createRequire(join(rootDir, "package.json"))
    : null

  for (const [virtualPath, block] of blockByVirtualPath.entries()) {
    const sf = program.getSourceFile(virtualPath)
    if (!sf) {
      violations.push({
        check: "examples",
        file: block.file,
        line: block.fenceLine,
        message: `Failed to load TypeScript source file for virtual example "${virtualPath}".`,
      })
      continue
    }

    const diagnostics = [
      ...program.getSyntacticDiagnostics(sf),
      ...program.getSemanticDiagnostics(sf),
    ]
    for (const diag of diagnostics) {
      let line = block.contentStartLine
      if (diag.file && diag.start !== undefined) {
        const pos = diag.file.getLineAndCharacterOfPosition(diag.start)
        line = block.contentStartLine + pos.line
      }
      const text = ts.flattenDiagnosticMessageText(diag.messageText, " ")
      violations.push({
        check: "examples",
        file: block.file,
        line,
        message: `TS${diag.code}: ${text}`,
      })
    }

    const checkModuleSpecifier = (specNode: ts.StringLiteralLike) => {
      const spec = specNode.text
      const line =
        block.contentStartLine +
        sf.getLineAndCharacterOfPosition(specNode.getStart(sf)).line

      if (spec === "@themattic/core" || spec.startsWith("@themattic/core/")) {
        if (!exportsInfo.jsSpecifiers.has(spec)) {
          violations.push({
            check: "examples",
            file: block.file,
            line,
            message: `Invalid @themattic/core import specifier "${spec}" (not exported by packages/core/package.json or packages/core/themes/*.css).`,
          })
        }
        return
      }

      if (isFontsourceSpecifier(spec)) {
        if (!isValidFontsourceSpecifier(spec, rootDir, validFontSpecifiers)) {
          violations.push({
            check: "examples",
            file: block.file,
            line,
            message: `Invalid @fontsource import specifier "${spec}" (not in src/fontCatalog.ts or installed node_modules).`,
          })
        }
        return
      }

      if (spec.endsWith(".css")) {
        if (spec.startsWith("@/")) {
          const target = resolve(rootDir, "src", spec.slice(2))
          const rel = relPosix(join(rootDir, "src"), target)
          if (rel === ".." || rel.startsWith("../") || !existsSync(target)) {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Unresolved CSS import specifier "${spec}" (file does not exist under src/).`,
            })
          }
          return
        }
        if (spec.startsWith("./") || spec.startsWith("../")) {
          const fromRoot = resolve(rootDir, spec)
          const fromSrc = resolve(rootDir, "src", spec)
          const relRoot = relPosix(rootDir, fromRoot)
          const relSrc = relPosix(rootDir, fromSrc)
          const validFromRoot =
            relRoot !== ".." &&
            !relRoot.startsWith("../") &&
            existsSync(fromRoot)
          const validFromSrc =
            relSrc !== ".." && !relSrc.startsWith("../") && existsSync(fromSrc)
          if (!validFromRoot && !validFromSrc) {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Unresolved relative CSS import specifier "${spec}" (file does not exist on disk).`,
            })
          }
          return
        }
        if (rootRequire) {
          try {
            rootRequire.resolve(spec)
          } catch {
            violations.push({
              check: "examples",
              file: block.file,
              line,
              message: `Unresolved CSS package import specifier "${spec}".`,
            })
          }
        }
      }
    }

    const visitImports = (node: ts.Node): void => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      ) {
        checkModuleSpecifier(node.moduleSpecifier)
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments.length >= 1 &&
        ts.isStringLiteralLike(node.arguments[0])
      ) {
        checkModuleSpecifier(node.arguments[0])
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteralLike(node.argument.literal)
      ) {
        checkModuleSpecifier(node.argument.literal)
      } else if (
        ts.isExternalModuleReference(node) &&
        ts.isStringLiteralLike(node.expression)
      ) {
        checkModuleSpecifier(node.expression)
      }
      ts.forEachChild(node, visitImports)
    }
    visitImports(sf)
  }
}

function checkDocExamplesWithContext(ctx: DocsContext): CheckResult {
  const violations: DocViolation[] = []
  const publishedFiles = ctx.getPublishedFiles()
  const cliSpec = ctx.getCliSpec()
  const tsBlocks: MarkdownCodeBlock[] = []

  for (const relFile of publishedFiles) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue

    for (const block of doc.codeBlocks) {
      if (block.unclosed) {
        violations.push({
          check: "examples",
          file: block.file,
          line: block.fenceLine,
          message: "Unclosed fenced code block.",
        })
        continue
      }

      if (!block.language) {
        violations.push({
          check: "examples",
          file: block.file,
          line: block.fenceLine,
          message:
            "Fenced code block is missing a language info string (use tsx, ts, css, json, bash, sh, text, console, or not-code).",
        })
        continue
      }

      const isExplicitNotCode =
        block.language === "not-code" || block.metaTokens.includes("not-code")
      if (isExplicitNotCode) continue

      if (SHELL_LANGUAGES.has(block.language)) {
        validateShellBlock(block, cliSpec, violations)
        continue
      }

      if (NON_CODE_LANGUAGES.has(block.language)) {
        continue
      }

      if (!CHECKED_CODE_LANGUAGES.has(block.language)) {
        violations.push({
          check: "examples",
          file: block.file,
          line: block.fenceLine,
          message: `Unsupported code block language "${block.info}"; use tsx, ts, css, json, bash, sh, text, console, or mark with "not-code".`,
        })
        continue
      }

      if (block.language === "tsx" || block.language === "ts") {
        tsBlocks.push(block)
      } else if (block.language === "css") {
        validateCssBlock(block, ctx, violations)
      } else if (block.language === "json") {
        validateJsonBlock(block, violations)
      }
    }
  }

  validateTypeScriptBlocks(ctx, tsBlocks, violations)

  return { ok: violations.length === 0, violations }
}

export function checkDocExamples(rootDir: string = ROOT): CheckResult {
  return checkDocExamplesWithContext(createDocsContext(rootDir))
}

function resolveDocLinkTarget(
  rootDir: string,
  sourceRelFile: string,
  rawTarget: string
): {
  readonly external: boolean
  readonly rawPath: string
  readonly anchor: string | null
  readonly resolvedAbs: string | null
  readonly resolvedRel: string | null
  readonly canonicalRef: string | null
  readonly escapesRoot: boolean
} {
  const trimmed = rawTarget.trim()
  if (EXTERNAL_SCHEME_RE.test(trimmed)) {
    return {
      external: true,
      rawPath: trimmed,
      anchor: null,
      resolvedAbs: null,
      resolvedRel: null,
      canonicalRef: null,
      escapesRoot: false,
    }
  }

  const hashIdx = trimmed.indexOf("#")
  const beforeHash = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx)
  const rawAnchor = hashIdx === -1 ? null : trimmed.slice(hashIdx + 1)

  const queryIdx = beforeHash.indexOf("?")
  const rawPathPart =
    queryIdx === -1 ? beforeHash : beforeHash.slice(0, queryIdx)

  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(rawPathPart)
  } catch {
    decodedPath = rawPathPart
  }

  let decodedAnchor = rawAnchor
  if (rawAnchor !== null) {
    try {
      decodedAnchor = decodeURIComponent(rawAnchor)
    } catch {
      decodedAnchor = rawAnchor
    }
  }

  const sourceAbs = join(rootDir, sourceRelFile)
  const resolvedAbs =
    decodedPath === ""
      ? sourceAbs
      : decodedPath.startsWith("/")
        ? resolve(rootDir, decodedPath.slice(1))
        : resolve(dirname(sourceAbs), decodedPath)

  const resolvedRel = relPosix(rootDir, resolvedAbs)
  const escapesRoot = resolvedRel === ".." || resolvedRel.startsWith("../")
  const canonicalRef =
    decodedAnchor !== null ? `${resolvedRel}#${decodedAnchor}` : resolvedRel

  return {
    external: false,
    rawPath: decodedPath,
    anchor: decodedAnchor,
    resolvedAbs,
    resolvedRel,
    canonicalRef,
    escapesRoot,
  }
}

function sectionHasLearnLink(
  rootDir: string,
  doc: MarkdownDocument,
  section: MarkdownH2Section
): boolean {
  for (const block of section.proseBlocks) {
    if (block.isHeading) continue
    for (const token of scanProseBlock(block, doc.refDefs)) {
      if (token.kind !== "link") continue
      const resolved = resolveDocLinkTarget(rootDir, doc.file, token.target)
      if (
        !resolved.external &&
        resolved.resolvedRel?.startsWith("docs/learn/") &&
        resolved.anchor !== null &&
        resolved.anchor !== ""
      ) {
        return true
      }
    }
  }
  return false
}

function sectionProseText(section: MarkdownH2Section): string {
  return section.proseBlocks
    .filter((b) => !b.isHeading)
    .map((b) => b.text)
    .join("\n")
}

function stripInlineCodeFromText(text: string): string {
  let out = ""
  let i = 0
  while (i < text.length) {
    if (text[i] === "\\") {
      out += text.slice(i, i + 2)
      i += 2
      continue
    }
    if (text[i] === "`") {
      let tickCount = 0
      while (i + tickCount < text.length && text[i + tickCount] === "`") {
        tickCount += 1
      }
      const closeIdx = findMatchingBackticks(text, i, tickCount)
      if (closeIdx !== -1) {
        out += " "
        i = closeIdx + tickCount
        continue
      }
      out += text.slice(i, i + tickCount)
      i += tickCount
      continue
    }
    if (text[i] === "<") {
      const codeTag = parseInlineHtmlCodeTag(text, i)
      if (codeTag) {
        out += " "
        i = codeTag.endIdx
        continue
      }
    }
    out += text[i]
    i += 1
  }
  return out
}

function collectSectionProseCodeValues(
  doc: MarkdownDocument,
  section: MarkdownH2Section
): ReadonlySet<string> {
  const values = new Set<string>()
  const addValue = (raw: string): void => {
    values.add(raw)
    if (
      raw.length >= 2 &&
      ((raw.startsWith('"') && raw.endsWith('"')) ||
        (raw.startsWith("'") && raw.endsWith("'")))
    ) {
      values.add(raw.slice(1, -1))
    }
  }
  for (const block of section.proseBlocks) {
    if (block.isHeading) continue
    for (const token of scanProseBlock(block, doc.refDefs)) {
      if (token.kind === "bare-code") {
        addValue(token.code)
      } else if (token.kind === "link") {
        for (const span of token.codeSpans) {
          addValue(span)
        }
      }
    }
  }
  return values
}

function sectionDocumentsValue(
  proseCodeValues: ReadonlySet<string>,
  proseWithoutCode: string,
  value: string
): boolean {
  if (proseCodeValues.has(value)) return true
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`(?<![=\\w-])(?:"${escaped}"|'${escaped}')(?![\\w-])`).test(
    proseWithoutCode
  )
}

function extractExactBacktickSymbol(headingRaw: string): string | null {
  const match = EXACT_BACKTICK_SYMBOL_RE.exec(headingRaw.trim())
  return match ? match[1] : null
}

function isTokenFamilySectionHeading(headingRaw: string): boolean {
  return /^`--tm-\*`\s+component token families$/i.test(headingRaw.trim())
}

function checkTwoWayEntrySet(
  relFile: string,
  doc: MarkdownDocument,
  expectedEntries: readonly string[],
  violations: DocViolation[]
): Map<string, MarkdownH2Section> {
  const expectedSet = new Set(expectedEntries)
  const foundMap = new Map<string, MarkdownH2Section>()

  for (const section of doc.h2Sections) {
    const symbol = extractExactBacktickSymbol(section.heading.raw)
    if (!symbol) {
      violations.push({
        check: "coverage",
        file: relFile,
        line: section.heading.line,
        message: `Reference entry heading "${section.heading.raw}" must be backtick-wrapped exact symbol (e.g. \`## \`<symbol>\`\`).`,
      })
      continue
    }
    if (foundMap.has(symbol)) {
      violations.push({
        check: "coverage",
        file: relFile,
        line: section.heading.line,
        message: `Duplicate Reference entry "${symbol}".`,
      })
      continue
    }
    foundMap.set(symbol, section)
    if (!expectedSet.has(symbol)) {
      violations.push({
        check: "coverage",
        file: relFile,
        line: section.heading.line,
        message: `Stale or unknown Reference entry "${symbol}" does not exist in live source.`,
      })
    }
  }

  for (const expected of expectedEntries) {
    if (!foundMap.has(expected)) {
      violations.push({
        check: "coverage",
        file: relFile,
        message: `Missing Reference entry for "${expected}".`,
      })
    }
  }

  return foundMap
}

function checkReferenceCoverageWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const exportsInfo = ctx.getCoreExports()
  const cliSpec = ctx.getCliSpec()
  const tokenCatalog = ctx.getCoreTokenCatalog()
  const liveViteVars = extractLiveViteEnvVars(rootDir)

  const requiredRefSet = new Set<string>(REQUIRED_REFERENCE_FILES)
  for (const relFile of ctx.getReferenceFiles()) {
    if (!requiredRefSet.has(relFile)) {
      violations.push({
        check: "coverage",
        file: relFile,
        message: `Unexpected extra Reference file "${relFile}" (expected only: ${REQUIRED_REFERENCE_FILES.join(", ")}).`,
      })
    }
  }

  const docsByRel = new Map<string, MarkdownDocument>()
  for (const relFile of REQUIRED_REFERENCE_FILES) {
    const doc = ctx.getDoc(relFile)
    if (!doc) {
      violations.push({
        check: "coverage",
        file: relFile,
        message: `Missing required Reference file "${relFile}".`,
      })
      continue
    }
    docsByRel.set(relFile, doc)
  }

  // 1. package-exports.md
  const exportsDoc = docsByRel.get("docs/reference/package-exports.md")
  if (exportsDoc) {
    checkTwoWayEntrySet(
      exportsDoc.file,
      exportsDoc,
      exportsInfo.entrySymbols,
      violations
    )
  }

  // 2. presets.md + deriveFontInstallHints + Surface scope cross-check
  const presetsDoc = docsByRel.get("docs/reference/presets.md")
  if (presetsDoc) {
    const expectedPresets = exportsInfo.themeFiles.map(
      (f) => `@themattic/core/themes/${f}`
    )
    const presetSections = checkTwoWayEntrySet(
      presetsDoc.file,
      presetsDoc,
      expectedPresets,
      violations
    )

    const themesJsonPath = join(rootDir, "src/generated/themes.json")
    if (!existsSync(themesJsonPath)) {
      violations.push({
        check: "coverage",
        file: presetsDoc.file,
        message: `Missing "src/generated/themes.json"; cannot verify Preset font requirements.`,
      })
    } else {
      let themesCatalog: z.infer<typeof themeCatalogSchema> | null = null
      try {
        themesCatalog = themeCatalogSchema.parse(
          JSON.parse(readFileSync(themesJsonPath, "utf8"))
        )
      } catch (err) {
        violations.push({
          check: "coverage",
          file: "src/generated/themes.json",
          message: `Invalid src/generated/themes.json: ${err instanceof Error ? err.message : String(err)}`,
        })
      }

      if (themesCatalog) {
        const themeByFile = new Map<
          string,
          { readonly name: string; readonly light: Record<string, string> }
        >()
        for (const [name, theme] of Object.entries(themesCatalog)) {
          themeByFile.set(normalizeThemeFileName(name), {
            name,
            light: theme.light,
          })
        }

        for (const file of exportsInfo.themeFiles) {
          const symbol = `@themattic/core/themes/${file}`
          const section = presetSections.get(symbol)
          const themeEntry = themeByFile.get(file)
          if (!themeEntry) {
            violations.push({
              check: "coverage",
              file: presetsDoc.file,
              line: section?.heading.line,
              message: `Preset "${file}" exists in packages/core/themes/ but is missing from src/generated/themes.json.`,
            })
            continue
          }
          if (!section) continue

          const prose = sectionProseText(section)
          const hints = deriveFontInstallHints(themeEntry.light)
          const expectedPkgs = new Set(hints.packages.map((p) => p.pkg))
          const expectedWeightImports = new Set<string>()
          for (const pkgHint of hints.packages) {
            for (const imp of pkgHint.imports) {
              const m = /^@import\s+(.+?);?\s*$/i.exec(imp.trim())
              const spec = extractCssImportSpecifier(m ? m[1] : imp)
              if (spec && spec !== pkgHint.pkg) {
                expectedWeightImports.add(spec)
              }
            }
          }

          const mentionedPkgs = new Set(
            prose.match(/@fontsource(?:-variable)?\/[a-z0-9-]+/g) ?? []
          )
          const mentionedWeightImports = new Set(
            prose.match(
              /@fontsource(?:-variable)?\/[a-z0-9-]+\/[a-z0-9.-]+\.css/g
            ) ?? []
          )

          for (const pkg of expectedPkgs) {
            if (!mentionedPkgs.has(pkg)) {
              violations.push({
                check: "coverage",
                file: presetsDoc.file,
                line: section.heading.line,
                message: `Preset entry "${symbol}" is missing required font package "${pkg}" (from deriveFontInstallHints for ${themeEntry.name}).`,
              })
            }
          }

          for (const pkg of mentionedPkgs) {
            if (!expectedPkgs.has(pkg)) {
              violations.push({
                check: "coverage",
                file: presetsDoc.file,
                line: section.heading.line,
                message: `Preset entry "${symbol}" mentions unexpected font package "${pkg}" (${hints.systemOnly ? `${themeEntry.name} uses system fonts only` : `not required by ${themeEntry.name}`}).`,
              })
            }
          }

          for (const weightImport of expectedWeightImports) {
            if (!mentionedWeightImports.has(weightImport)) {
              violations.push({
                check: "coverage",
                file: presetsDoc.file,
                line: section.heading.line,
                message: `Preset entry "${symbol}" is missing required static font weight import "${weightImport}" (from deriveFontInstallHints for ${themeEntry.name}).`,
              })
            }
          }

          for (const weightImport of mentionedWeightImports) {
            if (!expectedWeightImports.has(weightImport)) {
              violations.push({
                check: "coverage",
                file: presetsDoc.file,
                line: section.heading.line,
                message: `Preset entry "${symbol}" mentions unexpected static font weight import "${weightImport}" (not required by ${themeEntry.name}).`,
              })
            }
          }

          for (const unlisted of hints.unlistedFamilies) {
            if (!prose.toLowerCase().includes(unlisted.toLowerCase())) {
              violations.push({
                check: "coverage",
                file: presetsDoc.file,
                line: section.heading.line,
                message: `Preset entry "${symbol}" is missing unlisted font family note "${unlisted}" (from deriveFontInstallHints for ${themeEntry.name}).`,
              })
            }
          }

          const hasZones = tokenCatalog.presetHasZoneTokens.get(file) ?? false
          const claimsDeclaresZones = /\bdeclares\s+contextual\b/i.test(prose)
          const claimsNoZones = /\bdoes\s+not\s+declare\s+contextual\b/i.test(
            prose
          )
          if (hasZones && (!claimsDeclaresZones || claimsNoZones)) {
            violations.push({
              check: "coverage",
              file: presetsDoc.file,
              line: section.heading.line,
              message: `Preset entry "${symbol}" must document that it declares contextual --tm-zone-* tokens (matching packages/core/themes/${file}).`,
            })
          } else if (!hasZones && (!claimsNoZones || claimsDeclaresZones)) {
            violations.push({
              check: "coverage",
              file: presetsDoc.file,
              line: section.heading.line,
              message: `Preset entry "${symbol}" must document that it does not declare contextual --tm-zone-* tokens (matching packages/core/themes/${file}).`,
            })
          }
        }
      }
    }
  }

  // 3. cli.md
  const cliDoc = docsByRel.get("docs/reference/cli.md")
  if (cliDoc) {
    const expectedCliEntries = [
      ...cliSpec.subcommands.map((cmd) => `${cliSpec.binName} ${cmd}`),
      ...cliSpec.options.map((opt) => opt.flag),
    ]
    const cliSections = checkTwoWayEntrySet(
      cliDoc.file,
      cliDoc,
      expectedCliEntries,
      violations
    )
    for (const opt of cliSpec.options) {
      if (!opt.short) continue
      const section = cliSections.get(opt.flag)
      if (!section) continue
      const codeValues = collectSectionProseCodeValues(cliDoc, section)
      const proseNoCode = stripInlineCodeFromText(sectionProseText(section))
      if (!sectionDocumentsValue(codeValues, proseNoCode, `-${opt.short}`)) {
        violations.push({
          check: "coverage",
          file: cliDoc.file,
          line: section.heading.line,
          message: `CLI entry "${opt.flag}" must document short flag "-${opt.short}".`,
        })
      }
    }
  }

  // 4. html-hooks.md
  const hooksDoc = docsByRel.get("docs/reference/html-hooks.md")
  if (hooksDoc) {
    const expectedHooks = [...tokenCatalog.liveDataTmHooks].sort()
    const hookSections = checkTwoWayEntrySet(
      hooksDoc.file,
      hooksDoc,
      expectedHooks,
      violations
    )
    const surfaceSection = hookSections.get("data-tm-surface")
    if (surfaceSection) {
      const codeValues = collectSectionProseCodeValues(hooksDoc, surfaceSection)
      const proseNoCode = stripInlineCodeFromText(
        sectionProseText(surfaceSection)
      )
      for (const surface of [...zones, "custom"]) {
        if (!sectionDocumentsValue(codeValues, proseNoCode, surface)) {
          violations.push({
            check: "coverage",
            file: hooksDoc.file,
            line: surfaceSection.heading.line,
            message: `Reference entry "data-tm-surface" is missing Surface value "${surface}" in prose.`,
          })
        }
      }
    }
    const segmentedSection = hookSections.get("data-tm-segmented")
    if (segmentedSection) {
      const codeValues = collectSectionProseCodeValues(
        hooksDoc,
        segmentedSection
      )
      const proseNoCode = stripInlineCodeFromText(
        sectionProseText(segmentedSection)
      )
      for (const value of ["true", "false"]) {
        if (!sectionDocumentsValue(codeValues, proseNoCode, value)) {
          violations.push({
            check: "coverage",
            file: hooksDoc.file,
            line: segmentedSection.heading.line,
            message: `Reference entry "data-tm-segmented" is missing value "${value}" in prose.`,
          })
        }
      }
    }
  }

  // 5. tokens.md
  const tokensDoc = docsByRel.get("docs/reference/tokens.md")
  if (tokensDoc) {
    const unprefixedSet = new Set(tokenCatalog.coreOwnedUnprefixed)
    const documentedUnprefixed = new Set<string>()
    const dedicatedConcreteTmTokens = new Set<string>()
    const seenSymbols = new Set<string>()
    let zoneSection: MarkdownH2Section | null = null
    let familiesSection: MarkdownH2Section | null = null

    for (const section of tokensDoc.h2Sections) {
      if (isTokenFamilySectionHeading(section.heading.raw)) {
        if (familiesSection) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: section.heading.line,
            message: `Duplicate "--tm-* component token families" entry.`,
          })
        } else {
          familiesSection = section
        }
        continue
      }

      const symbol = extractExactBacktickSymbol(section.heading.raw)
      if (!symbol) {
        violations.push({
          check: "coverage",
          file: tokensDoc.file,
          line: section.heading.line,
          message: `Token entry heading "${section.heading.raw}" must be a backtick-wrapped token name or \`--tm-*\` component token families.`,
        })
        continue
      }

      if (seenSymbols.has(symbol)) {
        violations.push({
          check: "coverage",
          file: tokensDoc.file,
          line: section.heading.line,
          message: `Duplicate token Reference entry "${symbol}".`,
        })
        continue
      }
      seenSymbols.add(symbol)

      if (symbol === "--tm-zone-*") {
        zoneSection = section
        continue
      }

      if (symbol.startsWith("--tm-")) {
        if (symbol.includes("*")) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: section.heading.line,
            message: `Unexpected wildcard token heading "${symbol}" (only "--tm-zone-*" and "\`--tm-*\` component token families" may use wildcards).`,
          })
          continue
        }
        if (
          !tokenCatalog.liveTmTokens.has(symbol) &&
          !isZoneToken(symbol.slice(2))
        ) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: section.heading.line,
            message: `Stale or unknown token entry "${symbol}" does not exist in live Core CSS, rules.json, or themes/*.css.`,
          })
        } else {
          dedicatedConcreteTmTokens.add(symbol)
        }
        continue
      }

      documentedUnprefixed.add(symbol)
      if (!unprefixedSet.has(symbol)) {
        violations.push({
          check: "coverage",
          file: tokensDoc.file,
          line: section.heading.line,
          message: `Stale or unexpected unprefixed token entry "${symbol}" (live Core unprefixed vars: ${tokenCatalog.coreOwnedUnprefixed.join(", ")}).`,
        })
      }
    }

    for (const unprefixed of tokenCatalog.coreOwnedUnprefixed) {
      if (!documentedUnprefixed.has(unprefixed)) {
        violations.push({
          check: "coverage",
          file: tokensDoc.file,
          message: `Missing Reference entry for Core unprefixed CSS variable "${unprefixed}".`,
        })
      }
    }

    if (!zoneSection) {
      violations.push({
        check: "coverage",
        file: tokensDoc.file,
        message: `Missing required Reference entry "\`--tm-zone-*\`".`,
      })
    } else {
      const codeValues = collectSectionProseCodeValues(tokensDoc, zoneSection)
      const proseNoCode = stripInlineCodeFromText(sectionProseText(zoneSection))
      for (const surface of [...zones, "custom"]) {
        if (!sectionDocumentsValue(codeValues, proseNoCode, surface)) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: zoneSection.heading.line,
            message: `Reference entry "--tm-zone-*" is missing Surface "${surface}" in prose.`,
          })
        }
      }
      for (const role of [...roles.map(roleToKebab), ...EXTRA_ZONE_ROLES]) {
        if (!sectionDocumentsValue(codeValues, proseNoCode, role)) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: zoneSection.heading.line,
            message: `Reference entry "--tm-zone-*" is missing Role "${role}" in prose.`,
          })
        }
      }
      for (const directToken of tokenCatalog.directZoneTokens) {
        if (!sectionDocumentsValue(codeValues, proseNoCode, directToken)) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: zoneSection.heading.line,
            message: `Reference entry "--tm-zone-*" is missing direct zone token "${directToken}" in prose.`,
          })
        }
      }
    }

    if (!familiesSection) {
      violations.push({
        check: "coverage",
        file: tokensDoc.file,
        message: `Missing required Reference entry "\`--tm-*\` component token families".`,
      })
    } else {
      const codeValues = collectSectionProseCodeValues(
        tokensDoc,
        familiesSection
      )
      const documentedWildcardPrefixes = new Set<string>()
      const documentedSingleTokens = new Set<string>()
      for (const code of codeValues) {
        const wildMatch = /^--tm-([a-z0-9]+)-\*$/.exec(code)
        if (wildMatch) {
          documentedWildcardPrefixes.add(wildMatch[1])
          continue
        }
        if (/^--tm-[a-z0-9]+$/.test(code)) {
          documentedSingleTokens.add(code)
        }
      }

      for (const prefix of [...tokenCatalog.multiSegmentPrefixes].sort()) {
        const hasUncoveredLiveToken = [...tokenCatalog.liveTmTokens].some(
          (tok) =>
            tok.startsWith(`--tm-${prefix}-`) &&
            !dedicatedConcreteTmTokens.has(tok)
        )
        if (hasUncoveredLiveToken && !documentedWildcardPrefixes.has(prefix)) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: familiesSection.heading.line,
            message: `Missing live Core token family "--tm-${prefix}-*" in "\`--tm-*\` component token families".`,
          })
        }
      }

      for (const singleToken of [...tokenCatalog.singleSegmentTokens].sort()) {
        const covered =
          dedicatedConcreteTmTokens.has(singleToken) ||
          documentedSingleTokens.has(singleToken)
        if (!covered) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: familiesSection.heading.line,
            message: `Missing live Core token "${singleToken}" in docs/reference/tokens.md.`,
          })
        }
      }

      for (const singleToken of [...documentedSingleTokens].sort()) {
        if (!tokenCatalog.singleSegmentTokens.has(singleToken)) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: familiesSection.heading.line,
            message: `Stale or nonexistent single-segment token "${singleToken}" documented in "\`--tm-*\` component token families".`,
          })
        }
      }

      for (const documentedPrefix of [...documentedWildcardPrefixes].sort()) {
        if (
          documentedPrefix !== "zone" &&
          !tokenCatalog.multiSegmentPrefixes.has(documentedPrefix)
        ) {
          violations.push({
            check: "coverage",
            file: tokensDoc.file,
            line: familiesSection.heading.line,
            message: `Stale or nonexistent token family "--tm-${documentedPrefix}-*" documented in "\`--tm-*\` component token families".`,
          })
        }
      }
    }
  }

  // 6. environment.md
  const envDoc = docsByRel.get("docs/reference/environment.md")
  if (envDoc) {
    checkTwoWayEntrySet(envDoc.file, envDoc, liveViteVars, violations)
  }

  // Every ## Reference entry across all 6 files needs a valid checked signature code block AND a Learn heading link
  for (const doc of docsByRel.values()) {
    for (const section of doc.h2Sections) {
      const hasValidSignatureBlock = section.codeBlocks.some(
        (b) =>
          !b.unclosed &&
          b.language !== "not-code" &&
          !b.metaTokens.includes("not-code") &&
          (CHECKED_CODE_LANGUAGES.has(b.language) ||
            SHELL_LANGUAGES.has(b.language))
      )
      if (!hasValidSignatureBlock) {
        violations.push({
          check: "coverage",
          file: doc.file,
          line: section.heading.line,
          message: `Reference entry "${section.heading.raw}" must include a valid fenced signature code block (tsx, ts, css, json, bash, or sh).`,
        })
      }
      if (!sectionHasLearnLink(rootDir, doc, section)) {
        violations.push({
          check: "coverage",
          file: doc.file,
          line: section.heading.line,
          message: `Reference entry "${section.heading.raw}" must contain at least one link to a docs/learn/ heading.`,
        })
      }
    }
  }

  return { ok: violations.length === 0, violations }
}

export function checkReferenceCoverage(rootDir: string = ROOT): CheckResult {
  return checkReferenceCoverageWithContext(createDocsContext(rootDir))
}

function buildReferenceSymbolMap(
  ctx: DocsContext,
  violations: DocViolation[]
): Map<string, string> {
  const symbolToTarget = new Map<string, string>()

  for (const relFile of ctx.getReferenceFiles()) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue
    for (const section of doc.h2Sections) {
      const symbol = extractExactBacktickSymbol(section.heading.raw)
      if (!symbol) continue
      const target = `${relFile}#${section.heading.anchor}`
      const existing = symbolToTarget.get(symbol)
      if (existing !== undefined) {
        violations.push({
          check: "cross-links",
          file: relFile,
          line: section.heading.line,
          message: `Duplicate Reference symbol \`${symbol}\` (already defined at "${existing}").`,
        })
        continue
      }
      symbolToTarget.set(symbol, target)
    }
  }

  return symbolToTarget
}

function parseLearnPageNumber(relFile: string): number | null {
  if (!relFile.startsWith("docs/learn/")) return null
  const match = LEARN_FILE_NUM_RE.exec(basename(relFile))
  return match ? Number(match[1]) : null
}

function checkCrossLinksWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const referenceSymbols = buildReferenceSymbolMap(ctx, violations)

  const proseDirs = ["docs/quick-starts", "docs/learn", "docs/guides"] as const
  for (const subdir of proseDirs) {
    const mdFiles = ctx
      .getPublishedFiles()
      .filter((relFile) => relFile.startsWith(`${subdir}/`))

    for (const relFile of mdFiles) {
      const doc = ctx.getDoc(relFile)
      if (!doc) continue
      const currentLearnNum = parseLearnPageNumber(relFile)
      const headingLineByAnchor = new Map<string, number>(
        doc.headings.map((h) => [h.anchor, h.line])
      )
      const lastH2 = doc.h2Sections[doc.h2Sections.length - 1]?.heading ?? null
      const finalUnlockH2 =
        lastH2 && FINAL_UNLOCK_HEADING_RE.test(lastH2.raw.trim())
          ? lastH2
          : null

      let hasLearnLink = false

      for (const proseBlock of doc.proseBlocks) {
        if (proseBlock.isHeading) continue
        const inFinalUnlock =
          finalUnlockH2 !== null && proseBlock.sectionH2 === finalUnlockH2
        const tokens = scanProseBlock(proseBlock, doc.refDefs)

        for (const token of tokens) {
          if (token.kind === "bare-code") {
            const expectedTarget = referenceSymbols.get(token.code)
            if (expectedTarget !== undefined) {
              violations.push({
                check: "cross-links",
                file: relFile,
                line: token.line,
                message: `Unlinked inline-code mention of Reference symbol \`${token.code}\`; must link to "${expectedTarget}".`,
              })
            }
            continue
          }

          if (token.kind !== "link") continue

          const resolved = resolveDocLinkTarget(rootDir, relFile, token.target)
          if (!resolved.external && resolved.resolvedRel) {
            if (resolved.resolvedRel.startsWith("docs/learn/")) {
              hasLearnLink = true
            }
            if (currentLearnNum !== null && !inFinalUnlock) {
              const targetLearnNum = parseLearnPageNumber(resolved.resolvedRel)
              if (targetLearnNum !== null && targetLearnNum > currentLearnNum) {
                violations.push({
                  check: "cross-links",
                  file: relFile,
                  line: token.line,
                  message: `Forward link to later Learn page "${resolved.resolvedRel}" is only allowed in the final "What this unlocks" / "Next" section.`,
                })
              } else if (
                resolved.resolvedRel === relFile &&
                resolved.anchor !== null
              ) {
                const targetLine = headingLineByAnchor.get(resolved.anchor)
                if (targetLine !== undefined && targetLine > token.line) {
                  violations.push({
                    check: "cross-links",
                    file: relFile,
                    line: token.line,
                    message: `Forward link to later section "#${resolved.anchor}" on the same Learn page is only allowed in the final "What this unlocks" / "Next" section.`,
                  })
                }
              }
            }
          }

          for (const code of token.codeSpans) {
            const expectedTarget = referenceSymbols.get(code)
            if (expectedTarget === undefined) continue
            const actual = resolved.external
              ? token.target
              : resolved.canonicalRef
            if (actual !== expectedTarget) {
              violations.push({
                check: "cross-links",
                file: relFile,
                line: token.line,
                message: `Reference symbol \`${code}\` links to "${actual ?? token.target}", expected "${expectedTarget}".`,
              })
            }
          }
        }
      }

      if (
        (subdir === "docs/guides" || subdir === "docs/quick-starts") &&
        !hasLearnLink
      ) {
        violations.push({
          check: "cross-links",
          file: relFile,
          message: `Page must contain at least one link to docs/learn/.`,
        })
      }
    }
  }

  // Every ## entry in docs/reference/*.md must contain at least one link to a docs/learn/ heading
  for (const relFile of ctx.getReferenceFiles()) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue
    for (const section of doc.h2Sections) {
      if (!sectionHasLearnLink(rootDir, doc, section)) {
        violations.push({
          check: "cross-links",
          file: relFile,
          line: section.heading.line,
          message: `Reference entry "${section.heading.raw}" must contain at least one link to a docs/learn/ heading.`,
        })
      }
    }
  }

  return { ok: violations.length === 0, violations }
}

export function checkCrossLinks(rootDir: string = ROOT): CheckResult {
  return checkCrossLinksWithContext(createDocsContext(rootDir))
}

function readRedirectsOptional(rootDir: string): RedirectsManifest | null {
  const redirectsPath = join(rootDir, "docs/redirects.json")
  if (!existsSync(redirectsPath)) return null
  try {
    return redirectsSchema.parse(
      JSON.parse(readFileSync(redirectsPath, "utf8"))
    )
  } catch {
    return null
  }
}

function checkInternalLinksWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const files = ctx.getAllLinkCheckedFiles()
  const redirects = readRedirectsOptional(rootDir)
  const inventory = ctx.getUrlInventory()

  const headingsByRel = new Map<string, ReadonlySet<string>>()
  const getHeadings = (relFile: string): ReadonlySet<string> => {
    const cached = headingsByRel.get(relFile)
    if (cached) return cached
    if (!relFile.endsWith(".md")) {
      const empty = new Set<string>()
      headingsByRel.set(relFile, empty)
      return empty
    }
    const doc = ctx.getDoc(relFile)
    const set = new Set(doc ? doc.headings.map((h) => h.anchor) : [])
    headingsByRel.set(relFile, set)
    return set
  }

  const isValidAnchorAlias = (targetRel: string, anchor: string): boolean => {
    if (!redirects) return false
    const key = `${targetRel}#${anchor}`
    if (!Object.hasOwn(redirects.anchors, key)) return false
    const dest = redirects.anchors[key]
    return targetExistsInInventory(dest, inventory)
  }

  for (const relFile of files) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue
    headingsByRel.set(relFile, new Set(doc.headings.map((h) => h.anchor)))

    for (const proseBlock of doc.proseBlocks) {
      for (const token of scanProseBlock(proseBlock, doc.refDefs)) {
        if (token.kind === "malformed-link") {
          violations.push({
            check: "links",
            file: relFile,
            line: token.line,
            message: `Malformed link destination "(${token.raw})" (unexpected unquoted tokens after whitespace).`,
          })
          continue
        }
        if (token.kind !== "link" && token.kind !== "image") continue

        const resolved = resolveDocLinkTarget(rootDir, relFile, token.target)
        if (resolved.external) continue

        if (resolved.rawPath === "" && resolved.anchor === null) {
          violations.push({
            check: "links",
            file: relFile,
            line: token.line,
            message: `Empty ${token.kind} destination "${token.target}".`,
          })
          continue
        }

        if (
          resolved.escapesRoot ||
          !resolved.resolvedAbs ||
          !resolved.resolvedRel
        ) {
          violations.push({
            check: "links",
            file: relFile,
            line: token.line,
            message: `${token.kind === "image" ? "Image" : "Link"} "${token.target}" escapes the repository root.`,
          })
          continue
        }

        const pathStatus = ctx.checkPathCase(resolved.resolvedRel)
        if (pathStatus === "missing") {
          violations.push({
            check: "links",
            file: relFile,
            line: token.line,
            message: `Broken relative ${token.kind} "${token.target}" (resolved "${resolved.resolvedRel}" does not exist).`,
          })
          continue
        }
        if (pathStatus === "case-mismatch") {
          violations.push({
            check: "links",
            file: relFile,
            line: token.line,
            message: `Case-mismatched relative ${token.kind} "${token.target}" (path "${resolved.resolvedRel}" does not match exact casing on disk).`,
          })
          continue
        }

        if (
          token.kind === "link" &&
          resolved.anchor !== null &&
          resolved.resolvedRel.endsWith(".md")
        ) {
          if (resolved.anchor === "") {
            violations.push({
              check: "links",
              file: relFile,
              line: token.line,
              message: `Empty anchor in link "${token.target}".`,
            })
            continue
          }
          const targetHeadings = getHeadings(resolved.resolvedRel)
          if (
            !targetHeadings.has(resolved.anchor) &&
            !isValidAnchorAlias(resolved.resolvedRel, resolved.anchor)
          ) {
            violations.push({
              check: "links",
              file: relFile,
              line: token.line,
              message: `Broken anchor "#${resolved.anchor}" in "${token.target}" (heading not found in "${resolved.resolvedRel}" and not aliased in docs/redirects.json).`,
            })
          }
        }
      }
    }
  }

  return { ok: violations.length === 0, violations }
}

export function checkInternalLinks(rootDir: string = ROOT): CheckResult {
  return checkInternalLinksWithContext(createDocsContext(rootDir))
}

export function buildUrlInventory(rootDir: string = ROOT): UrlInventory {
  return createDocsContext(rootDir).getUrlInventory()
}

export async function formatUrlInventory(
  inventory: UrlInventory
): Promise<string> {
  const sortedPages: Record<string, string[]> = {}
  for (const key of Object.keys(inventory.pages).sort()) {
    sortedPages[key] = [...inventory.pages[key]]
  }
  return prettier.format(
    JSON.stringify({ pages: sortedPages }),
    PRETTIER_JSON_OPTIONS
  )
}

export async function writeUrlInventory(
  rootDir: string = ROOT
): Promise<string> {
  const inventory = buildUrlInventory(rootDir)
  const formatted = await formatUrlInventory(inventory)
  const targetPath = join(rootDir, "docs/urls.json")
  atomicWriteFile(targetPath, formatted)
  return targetPath
}

function splitTargetPageAndAnchor(target: string): {
  readonly page: string
  readonly anchor: string | null
} {
  const hashIdx = target.indexOf("#")
  if (hashIdx === -1) return { page: target, anchor: null }
  return {
    page: target.slice(0, hashIdx),
    anchor: target.slice(hashIdx + 1),
  }
}

function targetExistsInInventory(
  target: string,
  inventory: UrlInventory
): boolean {
  const { page, anchor } = splitTargetPageAndAnchor(target)
  if (!Object.hasOwn(inventory.pages, page)) return false
  if (anchor === null) return true
  if (anchor === "") return false
  return inventory.pages[page].includes(anchor)
}

function isNormalizedDocPageKey(key: string): boolean {
  if (!key.startsWith("docs/") || !key.endsWith(".md")) return false
  if (key.includes("#") || key.includes("\\") || key.includes("//")) {
    return false
  }
  const segments = key.split("/")
  if (segments[segments.length - 1].length <= 3) return false
  return segments.every((seg) => seg !== "" && seg !== "." && seg !== "..")
}

function validateRedirectsManifest(
  redirects: RedirectsManifest,
  inventory: UrlInventory,
  violations: DocViolation[]
): void {
  const pageKeys = new Set(Object.keys(redirects.pages))
  const anchorKeys = new Set(Object.keys(redirects.anchors))

  for (const [fromPage, toTarget] of Object.entries(redirects.pages)) {
    if (!isNormalizedDocPageKey(fromPage)) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Page redirect key "${fromPage}" must be a normalized doc path ("docs/.../*.md" with no "#", "..", or leading "./").`,
      })
      continue
    }
    if (Object.hasOwn(inventory.pages, fromPage)) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Page redirect source "${fromPage}" still exists in current docs/urls.json.`,
      })
    }
    if (fromPage === toTarget) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Page redirect "${fromPage}" points to itself.`,
      })
      continue
    }
    const { page: destPage } = splitTargetPageAndAnchor(toTarget)
    if (
      pageKeys.has(toTarget) ||
      pageKeys.has(destPage) ||
      anchorKeys.has(toTarget)
    ) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Page redirect "${fromPage}" -> "${toTarget}" forms a redirect chain or cycle; point directly to the final destination.`,
      })
    }
    if (!targetExistsInInventory(toTarget, inventory)) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Page redirect "${fromPage}" -> "${toTarget}" points to a nonexistent page or anchor.`,
      })
    }
  }

  for (const [fromKey, toTarget] of Object.entries(redirects.anchors)) {
    const { page: fromPage, anchor: fromAnchor } =
      splitTargetPageAndAnchor(fromKey)
    if (
      !fromPage ||
      !fromAnchor ||
      !isNormalizedDocPageKey(fromPage) ||
      fromAnchor.includes("#")
    ) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Anchor redirect key "${fromKey}" must have the format "<docs/.../*.md>#<old-anchor>".`,
      })
      continue
    }
    if (
      Object.hasOwn(inventory.pages, fromPage) &&
      inventory.pages[fromPage].includes(fromAnchor)
    ) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Anchor redirect source "${fromKey}" still exists in current docs/urls.json.`,
      })
    }
    if (fromKey === toTarget) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Anchor redirect "${fromKey}" points to itself.`,
      })
      continue
    }
    const { page: destPage } = splitTargetPageAndAnchor(toTarget)
    if (
      anchorKeys.has(toTarget) ||
      pageKeys.has(toTarget) ||
      pageKeys.has(destPage)
    ) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Anchor redirect "${fromKey}" -> "${toTarget}" forms a redirect chain or cycle; point directly to the final destination.`,
      })
    }
    if (!targetExistsInInventory(toTarget, inventory)) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Anchor redirect "${fromKey}" -> "${toTarget}" points to a nonexistent page or anchor.`,
      })
    }
  }
}

function checkUrlsAndRedirectsWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const expected = ctx.getUrlInventory()

  const urlsPath = join(rootDir, "docs/urls.json")
  if (!existsSync(urlsPath)) {
    violations.push({
      check: "urls",
      file: "docs/urls.json",
      message: `Missing docs/urls.json; run "node scripts/check-docs.ts --write-urls".`,
    })
  } else {
    try {
      const committed = urlInventorySchema.parse(
        JSON.parse(readFileSync(urlsPath, "utf8"))
      )
      const expectedKeys = Object.keys(expected.pages)
      const committedKeys = Object.keys(committed.pages)

      for (const page of expectedKeys) {
        if (!Object.hasOwn(committed.pages, page)) {
          violations.push({
            check: "urls",
            file: "docs/urls.json",
            message: `docs/urls.json is missing published page "${page}"; run "--write-urls".`,
          })
          continue
        }
        const expAnchors = expected.pages[page]
        const curAnchors = committed.pages[page]
        if (
          expAnchors.length !== curAnchors.length ||
          expAnchors.some((a, idx) => a !== curAnchors[idx])
        ) {
          violations.push({
            check: "urls",
            file: "docs/urls.json",
            message: `docs/urls.json anchors drifted for "${page}"; run "--write-urls".`,
          })
        }
      }

      for (const page of committedKeys) {
        if (!Object.hasOwn(expected.pages, page)) {
          violations.push({
            check: "urls",
            file: "docs/urls.json",
            message: `docs/urls.json contains stale page "${page}"; run "--write-urls" and add a redirect in docs/redirects.json.`,
          })
        }
      }

      const sortedCommitted = [...committedKeys].sort()
      if (committedKeys.some((k, idx) => k !== sortedCommitted[idx])) {
        violations.push({
          check: "urls",
          file: "docs/urls.json",
          message: `docs/urls.json keys are not canonically sorted; run "--write-urls".`,
        })
      }
    } catch (err) {
      violations.push({
        check: "urls",
        file: "docs/urls.json",
        message: `Invalid docs/urls.json: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
  }

  const redirectsPath = join(rootDir, "docs/redirects.json")
  if (!existsSync(redirectsPath)) {
    violations.push({
      check: "redirects",
      file: "docs/redirects.json",
      message: `Missing docs/redirects.json (expected { "pages": {}, "anchors": {} }).`,
    })
  } else {
    try {
      const redirects = redirectsSchema.parse(
        JSON.parse(readFileSync(redirectsPath, "utf8"))
      )
      validateRedirectsManifest(redirects, expected, violations)
    } catch (err) {
      violations.push({
        check: "redirects",
        file: "docs/redirects.json",
        message: `Invalid docs/redirects.json: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
  }

  return { ok: violations.length === 0, violations }
}

export function checkUrlsAndRedirects(rootDir: string = ROOT): CheckResult {
  return checkUrlsAndRedirectsWithContext(createDocsContext(rootDir))
}

function runGit(args: string[], rootDir: string, context: string): string {
  try {
    return execFileSync("git", args, {
      cwd: rootDir,
      env: gitEnvForCwd(),
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (err) {
    const stderr =
      typeof err === "object" &&
      err !== null &&
      "stderr" in err &&
      typeof err.stderr === "string"
        ? err.stderr.trim()
        : ""
    const detail = stderr || (err instanceof Error ? err.message : String(err))
    throw new Error(`git ${args[0]} failed in ${context}: ${detail}`, {
      cause: err,
    })
  }
}

function gitBlobExistsAtRef(
  baseRef: string,
  relPath: string,
  rootDir: string
): boolean {
  const out = runGit(
    ["ls-tree", "--full-tree", baseRef, "--", relPath],
    rootDir,
    `gitBlobExistsAtRef(${baseRef}:${relPath})`
  ).trim()
  if (!out) return false
  const [meta, pathPart] = out.split("\t")
  return meta.includes(" blob ") && pathPart === relPath
}

export function checkGitRedirects(
  baseRef: string,
  rootDir: string = ROOT
): GitRedirectsResult {
  if (!baseRef.trim() || baseRef.startsWith("-")) {
    throw new Error(`Invalid git base ref: "${baseRef}"`)
  }

  try {
    runGit(
      ["rev-parse", "--verify", "--quiet", `${baseRef}^{commit}`],
      rootDir,
      `checkGitRedirects(${baseRef})`
    )
  } catch (err) {
    throw new Error(
      `Failed to resolve git base ref "${baseRef}": ${err instanceof Error ? err.message : String(err)}`,
      { cause: err }
    )
  }

  const ctx = createDocsContext(rootDir)
  const baseChecks = checkUrlsAndRedirectsWithContext(ctx)
  const violations: DocViolation[] = [...baseChecks.violations]
  const currentInventory = ctx.getUrlInventory()
  const redirects = readRedirectsOptional(rootDir) ?? {
    pages: {},
    anchors: {},
  }

  if (gitBlobExistsAtRef(baseRef, "docs/redirects.json", rootDir)) {
    const baseRedirectsRaw = runGit(
      ["show", `${baseRef}:docs/redirects.json`],
      rootDir,
      `checkGitRedirects(${baseRef}:docs/redirects.json)`
    )
    const baseRedirects = redirectsSchema.parse(JSON.parse(baseRedirectsRaw))

    for (const oldPage of Object.keys(baseRedirects.pages)) {
      if (Object.hasOwn(currentInventory.pages, oldPage)) continue
      if (!Object.hasOwn(redirects.pages, oldPage)) {
        violations.push({
          check: "redirects",
          file: "docs/redirects.json",
          message: `Removed committed page redirect "${oldPage}" (present in ${baseRef}:docs/redirects.json#pages; restore the page or keep the redirect).`,
        })
      }
    }

    for (const oldAnchorKey of Object.keys(baseRedirects.anchors)) {
      const { page: oldPage, anchor: oldAnchor } =
        splitTargetPageAndAnchor(oldAnchorKey)
      if (
        oldAnchor !== null &&
        Object.hasOwn(currentInventory.pages, oldPage) &&
        currentInventory.pages[oldPage].includes(oldAnchor)
      ) {
        continue
      }
      if (!Object.hasOwn(redirects.anchors, oldAnchorKey)) {
        violations.push({
          check: "redirects",
          file: "docs/redirects.json",
          message: `Removed committed anchor redirect "${oldAnchorKey}" (present in ${baseRef}:docs/redirects.json#anchors; restore the heading or keep the alias).`,
        })
      }
    }
  }

  if (!gitBlobExistsAtRef(baseRef, "docs/urls.json", rootDir)) {
    return {
      ok: violations.length === 0,
      violations,
      skippedReason: `Base ref "${baseRef}" does not contain docs/urls.json yet.`,
    }
  }

  const baseRaw = runGit(
    ["show", `${baseRef}:docs/urls.json`],
    rootDir,
    `checkGitRedirects(${baseRef}:docs/urls.json)`
  )
  const baseInventory = urlInventorySchema.parse(JSON.parse(baseRaw))

  for (const [oldPage, oldAnchors] of Object.entries(baseInventory.pages)) {
    if (!Object.hasOwn(currentInventory.pages, oldPage)) {
      if (!Object.hasOwn(redirects.pages, oldPage)) {
        violations.push({
          check: "redirects",
          file: "docs/redirects.json",
          message: `Removed page "${oldPage}" (present on ${baseRef}) has no redirect in docs/redirects.json#pages.`,
        })
      }
      continue
    }

    const currentAnchors = new Set(currentInventory.pages[oldPage])
    for (const oldAnchor of oldAnchors) {
      if (currentAnchors.has(oldAnchor)) continue
      const anchorKey = `${oldPage}#${oldAnchor}`
      if (!Object.hasOwn(redirects.anchors, anchorKey)) {
        violations.push({
          check: "redirects",
          file: "docs/redirects.json",
          message: `Removed anchor "${anchorKey}" (present on ${baseRef}) has no alias in docs/redirects.json#anchors.`,
        })
      }
    }
  }

  return { ok: violations.length === 0, violations }
}

function runAllDocChecksWithContext(ctx: DocsContext): CheckResult {
  const rawViolations: DocViolation[] = [
    ...checkDocExamplesWithContext(ctx).violations,
    ...checkReferenceCoverageWithContext(ctx).violations,
    ...checkCrossLinksWithContext(ctx).violations,
    ...checkInternalLinksWithContext(ctx).violations,
    ...checkUrlsAndRedirectsWithContext(ctx).violations,
  ]

  const seen = new Set<string>()
  const violations: DocViolation[] = []
  for (const v of rawViolations) {
    const key = `${v.file}:${v.line ?? ""}:${v.message}`
    if (seen.has(key)) continue
    seen.add(key)
    violations.push(v)
  }

  return { ok: violations.length === 0, violations }
}

export function runAllDocChecks(rootDir: string = ROOT): CheckResult {
  return runAllDocChecksWithContext(createDocsContext(rootDir))
}

function formatViolation(v: DocViolation): string {
  const loc = v.line !== undefined ? `${v.file}:${v.line}` : v.file
  return `${loc}: [${v.check}] ${v.message}`
}

const USAGE =
  "Usage: node scripts/check-docs.ts [--write-urls | --check-redirects [--base <ref>]]"

type CliMode = "check-all" | "write-urls" | "check-redirects"

function parseCliArgs(argv: string[]): {
  readonly mode: CliMode
  readonly baseRef: string
} {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      "write-urls": { type: "boolean", default: false },
      "check-redirects": { type: "boolean", default: false },
      base: { type: "string" },
    },
  })

  if (values["write-urls"] && values["check-redirects"]) {
    throw new Error(
      "Conflicting flags: --write-urls cannot be combined with --check-redirects."
    )
  }

  const mode: CliMode = values["write-urls"]
    ? "write-urls"
    : values["check-redirects"]
      ? "check-redirects"
      : "check-all"

  if (mode !== "check-redirects" && values.base !== undefined) {
    throw new Error("Option '--base' is only valid with --check-redirects.")
  }

  if (
    values.base !== undefined &&
    (values.base.trim() === "" || values.base.startsWith("-"))
  ) {
    throw new Error("Option '--base' requires a valid git ref argument.")
  }

  return {
    mode,
    baseRef: values.base ?? "origin/main",
  }
}

async function main(): Promise<void> {
  let cli: { readonly mode: CliMode; readonly baseRef: string }
  try {
    cli = parseCliArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    console.error(USAGE)
    process.exit(2)
  }

  try {
    if (cli.mode === "write-urls") {
      const ctx = createDocsContext(ROOT)
      const inventory = ctx.getUrlInventory()
      const formatted = await formatUrlInventory(inventory)
      const writtenPath = join(ROOT, "docs/urls.json")
      atomicWriteFile(writtenPath, formatted)
      const pageCount = Object.keys(inventory.pages).length
      const anchorCount = Object.values(inventory.pages).reduce(
        (sum, list) => sum + list.length,
        0
      )
      console.log(
        `Wrote ${relPosix(ROOT, writtenPath)} (${pageCount} pages, ${anchorCount} anchors).`
      )
      return
    }

    if (cli.mode === "check-redirects") {
      const res = checkGitRedirects(cli.baseRef, ROOT)
      if (!res.ok) {
        console.error(
          `FAIL: Docs redirect check failed against ${cli.baseRef} (${res.violations.length} issue(s)):`
        )
        for (const v of res.violations) {
          console.error(`  ${formatViolation(v)}`)
        }
        process.exit(1)
      }
      if (res.skippedReason) {
        console.log(`PASS: ${res.skippedReason}`)
      } else {
        console.log(`PASS: Docs redirects verified against ${cli.baseRef}.`)
      }
      return
    }

    const ctx = createDocsContext(ROOT)
    const res = runAllDocChecksWithContext(ctx)
    if (!res.ok) {
      console.error(
        `FAIL: Docs verification failed (${res.violations.length} issue(s)):`
      )
      for (const v of res.violations) {
        console.error(`  ${formatViolation(v)}`)
      }
      process.exit(1)
    }

    const inventory = ctx.getUrlInventory()
    const pageCount = Object.keys(inventory.pages).length
    console.log(
      `PASS: All 5 docs checks passed (${pageCount} published pages verified).`
    )
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}

if (isDirectRun(import.meta.url)) {
  await main()
}
