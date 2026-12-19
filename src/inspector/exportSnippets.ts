import rules from "@themattic/core/rules.json" with { type: "json" }
import type { Tokens } from "@themattic/theme"
import { deriveFontInstallHints, type FontInstallHints } from "../fontHints.ts"

export type RulesCoverageSource = {
  readonly files: Record<string, readonly unknown[]>
  readonly upstream: {
    readonly components: Record<string, unknown>
  }
}

export type CoverageEntry = {
  readonly file: string
  readonly count: number
}

export type AdapterCoverageStats = {
  readonly entries: readonly CoverageEntry[]
  readonly totalStockFiles: number
  readonly adaptedFileCount: number
  readonly passThroughCount: number
  readonly totalClassLists: number
}

export function computeAdapterCoverageStats(
  source: RulesCoverageSource = rules
): AdapterCoverageStats {
  const entries = Object.entries(source.files)
    .map(([file, list]) => ({ file, count: list.length }))
    .sort((a, b) => a.file.localeCompare(b.file))
  const totalStockFiles = Object.keys(source.upstream.components).length
  const adaptedFileCount = entries.length
  const passThroughCount = Math.max(0, totalStockFiles - adaptedFileCount)
  const totalClassLists = entries.reduce((sum, entry) => sum + entry.count, 0)
  return {
    entries,
    totalStockFiles,
    adaptedFileCount,
    passThroughCount,
    totalClassLists,
  }
}

export const adapterCoverageStats: AdapterCoverageStats =
  computeAdapterCoverageStats(rules)

export type InstallSnippetOptions = {
  readonly stockDir?: string
  readonly uiOutDir?: string
  readonly themeCssPath?: string
}

export function buildCoreInstallCommands({
  stockDir = "stock",
  uiOutDir = "src/components/ui",
}: Pick<InstallSnippetOptions, "stockDir" | "uiOutDir"> = {}): string {
  return [
    "pnpm add -D @themattic/core",
    `pnpm exec themattic sync --from ${stockDir} --out ${uiOutDir}`,
    "pnpm exec themattic sync --check",
  ].join("\n")
}

export function buildCssImportOrder({
  stockDir = "../stock",
  themeCssPath = "./theme.css",
}: Pick<InstallSnippetOptions, "stockDir" | "themeCssPath"> = {}): string {
  return [
    '@import "tailwindcss";',
    `@source not "${stockDir}";`,
    '@import "tw-animate-css";',
    '@import "shadcn/tailwind.css";',
    '@import "@themattic/core";',
    `@import "${themeCssPath}";`,
  ].join("\n")
}

export const installCommands = buildCoreInstallCommands()
export const cssImportOrder = buildCssImportOrder()

export function formatFontInstallSnippet(hints: FontInstallHints): string {
  if (hints.systemOnly) {
    return "/* Active theme uses system fonts only — no @fontsource packages needed. */"
  }
  const parts: string[] = []
  if (hints.installCommand) {
    parts.push(hints.installCommand)
  }
  if (hints.cssImports) {
    parts.push(hints.cssImports)
  }
  if (hints.unlistedFamilies.length > 0) {
    parts.push(
      `/* Load custom/commercial fonts separately: ${hints.unlistedFamilies.join(", ")} */`
    )
  }
  return parts.join("\n\n")
}

export function formatFontInstallNote(hints: FontInstallHints): string {
  if (hints.systemOnly) {
    return "This theme uses system fonts only — no external font package is required."
  }
  if (hints.unlistedFamilies.length > 0) {
    return `Commercial, custom, or unlisted font families detected (${hints.unlistedFamilies.join(", ")}): load those families from your own font host or license.`
  }
  return `@themattic/core ships zero font binaries. Install and import these @fontsource packages for the active theme (${hints.packages.map((p) => p.family).join(", ")}).`
}

export type ActiveThemeFontSetup = {
  readonly hints: FontInstallHints
  readonly note: string
  readonly snippet: string
}

export function buildActiveThemeFontSetup(
  tokens: Tokens
): ActiveThemeFontSetup {
  const hints = deriveFontInstallHints(tokens)
  return {
    hints,
    note: formatFontInstallNote(hints),
    snippet: formatFontInstallSnippet(hints),
  }
}
