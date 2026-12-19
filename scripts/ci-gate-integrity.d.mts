export interface OnlyAnnotationHit {
  file: string
  line: number
  text: string
}

export interface SecretScanHit {
  file: string
  rule: string
}

export interface GateDiffInfo {
  sensitiveFiles: string[]
  removedTests: string[]
  addedSkips: string[]
  hasQualityTrailer: boolean
  needsNotice: boolean
}

export interface ReportValidationResult {
  ok: boolean
  stats: {
    expected?: number
    unexpected?: number
    flaky?: number
    skipped?: number
  } | null
  errors: string[]
}

export declare function scanForOnly(rootDir?: string): OnlyAnnotationHit[]
export declare function scanDiffSecrets(
  baseRef: string,
  rootDir?: string
): SecretScanHit[]
/** Environment for a git child that must act on the repository at its `cwd`. */
export declare function gitEnvForCwd(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv

export declare function inspectGateDiff(
  baseRef: string,
  rootDir?: string,
  prBody?: string
): GateDiffInfo
export declare function verifyStructuredReports(options?: {
  jsonPath?: string
  junitPath?: string
}): ReportValidationResult
