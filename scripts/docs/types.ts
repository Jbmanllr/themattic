import { z } from "zod"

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
  readonly shortToLong: ReadonlyMap<string, string>
  readonly validSubcommands: ReadonlySet<string>
}

export interface MarkdownCodeBlock {
  readonly file: string
  readonly fenceLine: number
  readonly contentStartLine: number
  readonly info: string
  readonly language: string
  readonly metaTokens: readonly string[]
  readonly content: string
  readonly unclosed: boolean
}

export interface MarkdownHeading {
  readonly level: number
  readonly raw: string
  readonly anchor: string
  readonly line: number
}

export interface MarkdownProseLine {
  readonly line: number
  readonly text: string
}

export interface MarkdownProseBlock {
  readonly lines: readonly MarkdownProseLine[]
  readonly text: string
  readonly lineOffsets: readonly number[]
  readonly isHeading: boolean
  readonly sectionH2: MarkdownHeading | null
}

export interface MarkdownH2Section {
  readonly heading: MarkdownHeading
  readonly proseBlocks: readonly MarkdownProseBlock[]
  readonly codeBlocks: readonly MarkdownCodeBlock[]
}

export type InlineToken =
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

export interface MarkdownDocument {
  readonly file: string
  readonly headings: readonly MarkdownHeading[]
  readonly codeBlocks: readonly MarkdownCodeBlock[]
  readonly proseBlocks: readonly MarkdownProseBlock[]
  readonly h2Sections: readonly MarkdownH2Section[]
  readonly refDefs: ReadonlyMap<string, string>
  getTokens(block: MarkdownProseBlock): readonly InlineToken[]
}

export interface ResolvedDocLink {
  readonly external: boolean
  readonly rawPath: string
  readonly anchor: string | null
  readonly resolvedAbs: string | null
  readonly resolvedRel: string | null
  readonly canonicalRef: string | null
  readonly escapesRoot: boolean
}

export interface CoreExportsInfo {
  readonly entrySymbols: readonly string[]
  readonly themeFiles: readonly string[]
  readonly jsSpecifiers: ReadonlySet<string>
  readonly cssSpecifiers: ReadonlySet<string>
  readonly hasRootCssExport: boolean
}

export interface CoreTokenCatalog {
  readonly liveTmTokens: ReadonlySet<string>
  readonly liveDataTmHooks: ReadonlySet<string>
  readonly liveCardTokens: ReadonlySet<string>
  readonly coreOwnedUnprefixed: readonly string[]
  readonly multiSegmentPrefixes: ReadonlySet<string>
  readonly singleSegmentTokens: ReadonlySet<string>
  readonly directZoneTokens: readonly string[]
  readonly presetHasZoneTokens: ReadonlyMap<string, boolean>
}

export interface DocsContext {
  readonly rootDir: string
  getDoc(relFile: string): MarkdownDocument | null
  getPublishedFiles(): readonly string[]
  getAllLinkCheckedFiles(): readonly string[]
  getReferenceFiles(): readonly string[]
  getCoreExports(): CoreExportsInfo
  getCoreTokenCatalog(): CoreTokenCatalog
  getCliSpec(): CliSpec
  getUrlInventory(): UrlInventory
  checkPathCase(resolvedRel: string): "ok" | "missing" | "case-mismatch"
}

export const urlInventorySchema = z.strictObject({
  pages: z.record(z.string(), z.array(z.string())),
})

export const redirectsSchema = z.strictObject({
  pages: z.record(z.string(), z.string()),
  anchors: z.record(z.string(), z.string()),
})

export const corePackageJsonSchema = z.object({
  bin: z.record(z.string(), z.string()).optional(),
  exports: z.record(
    z.string(),
    z.union([z.string(), z.record(z.string(), z.string())])
  ),
})

export type CorePackageJson = z.infer<typeof corePackageJsonSchema>

export const PUBLISHED_SUBDIRS = [
  "docs/quick-starts",
  "docs/learn",
  "docs/guides",
  "docs/reference",
] as const

export const EXTRA_LINK_CHECK_FILES = [
  "README.md",
  "packages/core/README.md",
  "AGENTS.md",
  "GLOSSARY.md",
] as const

export const REQUIRED_REFERENCE_FILES = [
  "docs/reference/package-exports.md",
  "docs/reference/cli.md",
  "docs/reference/presets.md",
  "docs/reference/html-hooks.md",
  "docs/reference/tokens.md",
  "docs/reference/environment.md",
] as const

export const CHECKED_CODE_LANGUAGES = new Set(["tsx", "ts", "css", "json"])
export const NON_CODE_LANGUAGES = new Set(["text", "console"])
export const SHELL_LANGUAGES = new Set(["bash", "sh"])
export const DECLARATION_RE = /(?<![\w-])(--[\w-]+)\s*:/g

export type ReportViolation = (
  file: string,
  message: string,
  line?: number
) => void

export function createReporter(
  check: CheckCategory,
  violations: DocViolation[]
): ReportViolation {
  return (file, message, line) => {
    violations.push({
      check,
      file,
      ...(line !== undefined ? { line } : {}),
      message,
    })
  }
}
