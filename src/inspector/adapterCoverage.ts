import rules from "@themattic/core/rules.json" with { type: "json" }

type SiteRule = {
  readonly key: string
  readonly match?: readonly string[]
  readonly remove: readonly string[]
  readonly replace: Readonly<Record<string, readonly string[] | undefined>>
  readonly add: readonly string[]
}

type CoverageEntry = {
  readonly file: string
  readonly count: number
}

type AdapterCoverageStats = {
  readonly entries: readonly CoverageEntry[]
  readonly totalStockFiles: number
  readonly adaptedFileCount: number
  readonly passThroughCount: number
  readonly totalClassLists: number
}

export const stockRuleLists: Readonly<Record<string, readonly SiteRule[]>> =
  rules.files

export const stockUpstream = rules.upstream

const coverageEntries: readonly CoverageEntry[] = Object.entries(rules.files)
  .map(([file, list]) => ({ file, count: list.length }))
  .sort((a, b) => a.file.localeCompare(b.file))

const totalStockFiles = Object.keys(rules.upstream.components).length
const adaptedFileCount = coverageEntries.length

export const adapterCoverageStats: AdapterCoverageStats = {
  entries: coverageEntries,
  totalStockFiles,
  adaptedFileCount,
  passThroughCount: Math.max(0, totalStockFiles - adaptedFileCount),
  totalClassLists: coverageEntries.reduce((sum, entry) => sum + entry.count, 0),
}
