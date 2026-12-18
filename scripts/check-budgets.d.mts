export interface BudgetLimits {
  readonly maxInitialJsGzipBytes: number
  readonly maxEntryCssGzipBytes: number
  readonly maxFontsBytes: number
  readonly maxScreensTotalBytes: number
  readonly maxScreenFileBytes: number
}

export interface EntryBudgetSummary {
  entry: string
  jsFiles: string[]
  jsGzipBytes: number
  cssFiles: string[]
  cssGzipBytes: number
}

export interface FileSizeRecord {
  file: string
  size: number
}

export interface BudgetReport {
  ok: boolean
  budgets: BudgetLimits
  entries: EntryBudgetSummary[]
  initialJsGzipBytes: number
  initialJsFiles: string[]
  fonts: {
    count: number
    totalBytes: number
    files: FileSizeRecord[]
  }
  screens: {
    count: number
    totalBytes: number
    largest: FileSizeRecord | null
  }
  failures: string[]
}

export declare const DEFAULT_BUDGETS: Readonly<BudgetLimits>

export declare function evaluateBudgets(options?: {
  outputDir?: string
  screensDir?: string
  budgets?: Partial<BudgetLimits>
}): BudgetReport

export declare function formatBudgetReport(report: BudgetReport): string
