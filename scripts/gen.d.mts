import type { GenKeysResult } from "./gen-keys.mjs"

export interface IoStepResult {
  readonly ok: boolean
  readonly missing: string[]
  readonly drifted: string[]
  readonly stale: string[]
  readonly written: string[]
  readonly pruned: string[]
  readonly report: string
}

export interface PrepareStepResult extends IoStepResult {
  readonly fileCount: number
}

export interface ThemesStepResult extends IoStepResult {
  readonly themeCount: number
  readonly metaWritten: number
}

export interface SyncStepResult {
  readonly exitCode: 0 | 1
  readonly adapted: number
  readonly changed: number
  readonly pending: string[]
  readonly written: string[]
  readonly orphans: string[]
  readonly pruned: string[]
  readonly warnings: ReadonlyArray<{
    readonly file: string
    readonly key: string
    readonly ruleIndex: number
    readonly deprecatedIn: string
    readonly removeIn: string
    readonly note: string
  }>
  readonly errors: ReadonlyArray<{
    readonly file: string
    readonly kind: string
    readonly detail: string
    readonly key?: string
  }>
}

export type GenStepName = "prepare" | "themes" | "keys" | "sync"

export type GenResult =
  | {
      readonly ok: true
      readonly failedStep: null
      readonly report: ""
      readonly prepare?: PrepareStepResult
      readonly themes?: ThemesStepResult
      readonly keys?: GenKeysResult
      readonly sync: SyncStepResult
    }
  | {
      readonly ok: false
      readonly failedStep: GenStepName
      readonly report: string
      readonly prepare?: PrepareStepResult
      readonly themes?: ThemesStepResult
      readonly keys?: GenKeysResult
      readonly sync?: SyncStepResult
    }

export declare function runGen(options?: {
  repoRoot?: string
  check?: boolean
  syncOnly?: boolean
}): GenResult
