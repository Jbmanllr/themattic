export interface GenKeysResult {
  readonly ok: boolean
  readonly missing: string[]
  readonly drifted: string[]
  readonly stale: string[]
  readonly written: string[]
  readonly pruned: string[]
  readonly report: string
  readonly keyCount: number
}

export declare function runGenKeys(options?: {
  repoRoot?: string
  check?: boolean
}): GenKeysResult
