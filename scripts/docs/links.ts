import { basename } from "node:path"
import {
  extractExactBacktickSymbol,
  resolveDocLinkTarget,
  sectionHasLearnLink,
} from "./markdown.ts"
import {
  createReporter,
  type CheckResult,
  type DocsContext,
  type DocViolation,
  type ReportViolation,
} from "./types.ts"
import { readRedirectsOptional, targetExistsInInventory } from "./urls.ts"

const LEARN_FILE_NUM_RE = /^(\d+)-.+\.md$/
const FINAL_UNLOCK_HEADING_RE = /^(?:what\s+(?:this|it)\s+unlocks|next)\b/i
const PROSE_SUBDIRS = [
  "docs/quick-starts",
  "docs/learn",
  "docs/guides",
] as const

function buildReferenceSymbolMap(
  ctx: DocsContext,
  report: ReportViolation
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
        report(
          relFile,
          `Duplicate Reference symbol \`${symbol}\` (already defined at "${existing}").`,
          section.heading.line
        )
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

export function checkCrossLinksWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const report = createReporter("cross-links", violations)
  const referenceSymbols = buildReferenceSymbolMap(ctx, report)

  for (const subdir of PROSE_SUBDIRS) {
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

        for (const token of doc.getTokens(proseBlock)) {
          if (token.kind === "bare-code") {
            const expectedTarget = referenceSymbols.get(token.code)
            if (expectedTarget !== undefined) {
              report(
                relFile,
                `Unlinked inline-code mention of Reference symbol \`${token.code}\`; must link to "${expectedTarget}".`,
                token.line
              )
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
                report(
                  relFile,
                  `Forward link to later Learn page "${resolved.resolvedRel}" is only allowed in the final "What this unlocks" / "Next" section.`,
                  token.line
                )
              } else if (
                resolved.resolvedRel === relFile &&
                resolved.anchor !== null
              ) {
                const targetLine = headingLineByAnchor.get(resolved.anchor)
                if (targetLine !== undefined && targetLine > token.line) {
                  report(
                    relFile,
                    `Forward link to later section "#${resolved.anchor}" on the same Learn page is only allowed in the final "What this unlocks" / "Next" section.`,
                    token.line
                  )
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
              report(
                relFile,
                `Reference symbol \`${code}\` links to "${actual ?? token.target}", expected "${expectedTarget}".`,
                token.line
              )
            }
          }
        }
      }

      if (
        (subdir === "docs/guides" || subdir === "docs/quick-starts") &&
        !hasLearnLink
      ) {
        report(relFile, `Page must contain at least one link to docs/learn/.`)
      }
    }
  }

  for (const relFile of ctx.getReferenceFiles()) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue
    for (const section of doc.h2Sections) {
      if (!sectionHasLearnLink(rootDir, doc, section)) {
        report(
          relFile,
          `Reference entry "${section.heading.raw}" must contain at least one link to a docs/learn/ heading.`,
          section.heading.line
        )
      }
    }
  }

  return { ok: violations.length === 0, violations }
}

export function checkInternalLinksWithContext(ctx: DocsContext): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const report = createReporter("links", violations)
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
    return targetExistsInInventory(redirects.anchors[key], inventory)
  }

  for (const relFile of files) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue
    headingsByRel.set(relFile, new Set(doc.headings.map((h) => h.anchor)))

    for (const proseBlock of doc.proseBlocks) {
      for (const token of doc.getTokens(proseBlock)) {
        if (token.kind === "malformed-link") {
          report(
            relFile,
            `Malformed link destination "(${token.raw})" (unexpected unquoted tokens after whitespace).`,
            token.line
          )
          continue
        }
        if (token.kind !== "link" && token.kind !== "image") continue

        const resolved = resolveDocLinkTarget(rootDir, relFile, token.target)
        if (resolved.external) continue

        if (resolved.rawPath === "" && resolved.anchor === null) {
          report(
            relFile,
            `Empty ${token.kind} destination "${token.target}".`,
            token.line
          )
          continue
        }

        if (relFile === "packages/core/README.md" && resolved.rawPath !== "") {
          report(
            relFile,
            `Relative ${token.kind} "${token.target}" is not allowed in packages/core/README.md (renders on npmjs.com; use an absolute HTTPS URL or same-page #anchor).`,
            token.line
          )
          continue
        }

        if (
          resolved.escapesRoot ||
          !resolved.resolvedAbs ||
          !resolved.resolvedRel
        ) {
          report(
            relFile,
            `${token.kind === "image" ? "Image" : "Link"} "${token.target}" escapes the repository root.`,
            token.line
          )
          continue
        }

        const pathStatus = ctx.checkPathCase(resolved.resolvedRel)
        if (pathStatus === "missing") {
          report(
            relFile,
            `Broken relative ${token.kind} "${token.target}" (resolved "${resolved.resolvedRel}" does not exist).`,
            token.line
          )
          continue
        }
        if (pathStatus === "case-mismatch") {
          report(
            relFile,
            `Case-mismatched relative ${token.kind} "${token.target}" (path "${resolved.resolvedRel}" does not match exact casing on disk).`,
            token.line
          )
          continue
        }

        if (
          token.kind === "link" &&
          resolved.anchor !== null &&
          resolved.resolvedRel.endsWith(".md")
        ) {
          if (resolved.anchor === "") {
            report(
              relFile,
              `Empty anchor in link "${token.target}".`,
              token.line
            )
            continue
          }
          const targetHeadings = getHeadings(resolved.resolvedRel)
          if (
            !targetHeadings.has(resolved.anchor) &&
            !isValidAnchorAlias(resolved.resolvedRel, resolved.anchor)
          ) {
            report(
              relFile,
              `Broken anchor "#${resolved.anchor}" in "${token.target}" (heading not found in "${resolved.resolvedRel}" and not aliased in docs/redirects.json).`,
              token.line
            )
          }
        }
      }
    }
  }

  return { ok: violations.length === 0, violations }
}
