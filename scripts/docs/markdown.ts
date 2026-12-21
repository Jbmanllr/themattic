import { existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { escapesDir, relPosix, walkFiles } from "../lib.ts"
import {
  EXTRA_LINK_CHECK_FILES,
  PUBLISHED_SUBDIRS,
  type InlineToken,
  type MarkdownCodeBlock,
  type MarkdownDocument,
  type MarkdownH2Section,
  type MarkdownHeading,
  type MarkdownProseBlock,
  type MarkdownProseLine,
  type ResolvedDocLink,
} from "./types.ts"

const EXTERNAL_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i
const EXACT_BACKTICK_SYMBOL_RE = /^`([^`]+)`$/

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

export function listPublishedDocFiles(rootDir: string): string[] {
  const files: string[] = []
  if (existsSync(join(rootDir, "docs/README.md"))) {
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

export function listAllLinkCheckedMarkdownFiles(rootDir: string): string[] {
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
  maxQuotes: number = Infinity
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

type InlineCodeMatch =
  | { readonly matched: true; readonly code: string; readonly endIdx: number }
  | { readonly matched: false; readonly endIdx: number }

function matchBacktickSpan(text: string, openIdx: number): InlineCodeMatch {
  let tickCount = 0
  while (
    openIdx + tickCount < text.length &&
    text[openIdx + tickCount] === "`"
  ) {
    tickCount += 1
  }
  const closeIdx = findMatchingBackticks(text, openIdx, tickCount)
  if (closeIdx === -1) {
    return { matched: false, endIdx: openIdx + tickCount }
  }
  return {
    matched: true,
    code: extractInlineCodeText(text.slice(openIdx + tickCount, closeIdx)),
    endIdx: closeIdx + tickCount,
  }
}

function decodeBasicHtmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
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

function matchInlineCode(text: string, idx: number): InlineCodeMatch | null {
  const ch = text[idx]
  if (ch === "`") {
    return matchBacktickSpan(text, idx)
  }
  if (ch === "<") {
    const codeTag = parseInlineHtmlCodeTag(text, idx)
    if (codeTag) {
      return { matched: true, code: codeTag.code, endIdx: codeTag.endIdx }
    }
  }
  return null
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
      const span = matchBacktickSpan(raw, i)
      out += raw.slice(i, span.endIdx)
      i = span.endIdx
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

function extractInlineCodeSpansFromFragment(fragment: string): string[] {
  const spans: string[] = []
  let i = 0
  while (i < fragment.length) {
    if (fragment[i] === "\\") {
      i += 2
      continue
    }
    const inlineCode = matchInlineCode(fragment, i)
    if (inlineCode) {
      if (inlineCode.matched) spans.push(inlineCode.code)
      i = inlineCode.endIdx
      continue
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
    const inlineCode = matchInlineCode(text, i)
    if (inlineCode) {
      if (inlineCode.matched) codeSpans.push(inlineCode.code)
      i = inlineCode.endIdx
      continue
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

function parseBracketRef(
  text: string,
  openBracketIdx: number,
  isImage: boolean,
  line: number,
  refDefs: ReadonlyMap<string, string>
): { readonly token: InlineToken; readonly endIdx: number } | null {
  const parsed = parseBracketLabel(text, openBracketIdx)
  if (!parsed) return null

  const makeToken = (target: string): InlineToken =>
    isImage
      ? { kind: "image", target, line }
      : { kind: "link", target, codeSpans: parsed.codeSpans, line }

  const nextIdx = parsed.closeBracketIdx + 1
  if (text[nextIdx] === "(") {
    const dest = parseLinkDestination(text, nextIdx)
    if (!dest) return null
    const token: InlineToken =
      dest.kind === "valid"
        ? makeToken(dest.target)
        : { kind: "malformed-link", raw: dest.raw, line }
    return { token, endIdx: dest.closeParenIdx + 1 }
  }
  if (text[nextIdx] === "[") {
    const refClose = text.indexOf("]", nextIdx + 1)
    if (refClose === -1) return null
    const refKey = (
      text.slice(nextIdx + 1, refClose).trim() || parsed.label.trim()
    ).toLowerCase()
    const target = refDefs.get(refKey)
    if (target === undefined) return null
    return { token: makeToken(target), endIdx: refClose + 1 }
  }
  const target = refDefs.get(parsed.label.trim().toLowerCase())
  if (target === undefined) return null
  return { token: makeToken(target), endIdx: parsed.closeBracketIdx + 1 }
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

    const inlineCode = matchInlineCode(text, i)
    if (inlineCode) {
      if (inlineCode.matched) {
        tokens.push({
          kind: "bare-code",
          code: inlineCode.code,
          line: lineAtOffset(block, i),
        })
      }
      i = inlineCode.endIdx
      continue
    }

    if (ch === "<" && /^<a(?=[\s>/])/i.test(text.slice(i))) {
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

    if ((ch === "!" && text[i + 1] === "[") || ch === "[") {
      const isImage = ch === "!"
      const match = parseBracketRef(
        text,
        isImage ? i + 1 : i,
        isImage,
        lineAtOffset(block, i),
        refDefs
      )
      if (match) {
        tokens.push(match.token)
        i = match.endIdx
        continue
      }
      i += isImage ? 2 : 1
      continue
    }

    i += 1
  }

  return tokens
}

export function parseMarkdownDocument(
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

  const pushCodeBlock = (unclosed: boolean): void => {
    const tokens = fenceInfo.trim().split(/\s+/).filter(Boolean)
    codeBlocks.push({
      file: relFile,
      fenceLine,
      contentStartLine: fenceLine + 1,
      info: fenceInfo.trim(),
      language: (tokens[0] ?? "").toLowerCase(),
      metaTokens: tokens.slice(1).map((t) => t.toLowerCase()),
      content: fenceBody.join("\n"),
      unclosed,
    })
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
        pushCodeBlock(false)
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
      text: stripLeadingQuotes(line).rest,
    })
  }

  flushParagraph()
  if (inFence) pushCodeBlock(true)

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

  const tokenCache = new Map<MarkdownProseBlock, readonly InlineToken[]>()

  return {
    file: relFile,
    headings,
    codeBlocks,
    proseBlocks,
    h2Sections,
    refDefs,
    getTokens(block: MarkdownProseBlock): readonly InlineToken[] {
      let cached = tokenCache.get(block)
      if (!cached) {
        cached = scanProseBlock(block, refDefs)
        tokenCache.set(block, cached)
      }
      return cached
    },
  }
}

function tryDecodeUriComponent(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export function resolveDocLinkTarget(
  rootDir: string,
  sourceRelFile: string,
  rawTarget: string
): ResolvedDocLink {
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

  const decodedPath = tryDecodeUriComponent(rawPathPart)
  const decodedAnchor =
    rawAnchor !== null ? tryDecodeUriComponent(rawAnchor) : null

  const sourceAbs = join(rootDir, sourceRelFile)
  const resolvedAbs =
    decodedPath === ""
      ? sourceAbs
      : decodedPath.startsWith("/")
        ? resolve(rootDir, decodedPath.slice(1))
        : resolve(dirname(sourceAbs), decodedPath)

  const resolvedRel = relPosix(rootDir, resolvedAbs)
  const canonicalRef =
    decodedAnchor !== null ? `${resolvedRel}#${decodedAnchor}` : resolvedRel

  return {
    external: false,
    rawPath: decodedPath,
    anchor: decodedAnchor,
    resolvedAbs,
    resolvedRel,
    canonicalRef,
    escapesRoot: escapesDir(resolvedRel),
  }
}

export function sectionHasLearnLink(
  rootDir: string,
  doc: MarkdownDocument,
  section: MarkdownH2Section
): boolean {
  for (const block of section.proseBlocks) {
    if (block.isHeading) continue
    for (const token of doc.getTokens(block)) {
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

export function sectionProseText(section: MarkdownH2Section): string {
  return section.proseBlocks
    .filter((b) => !b.isHeading)
    .map((b) => b.text)
    .join("\n")
}

export function stripInlineCodeFromText(text: string): string {
  let out = ""
  let i = 0
  while (i < text.length) {
    if (text[i] === "\\") {
      out += text.slice(i, i + 2)
      i += 2
      continue
    }
    const inlineCode = matchInlineCode(text, i)
    if (inlineCode) {
      out += inlineCode.matched ? " " : text.slice(i, inlineCode.endIdx)
      i = inlineCode.endIdx
      continue
    }
    out += text[i]
    i += 1
  }
  return out
}

export function collectSectionProseCodeValues(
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
    for (const token of doc.getTokens(block)) {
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

export function sectionDocumentsValue(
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

export function extractExactBacktickSymbol(headingRaw: string): string | null {
  const match = EXACT_BACKTICK_SYMBOL_RE.exec(headingRaw.trim())
  return match ? match[1] : null
}
