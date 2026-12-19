import type { Plan, Role, Surface } from "../chroma.ts"
import type { Mode, Tokens } from "../types.ts"

export type ContrastStatus = "pass" | "fail" | "unknown"
export type ContrastCategory = "text" | "ui"

export type ContrastJumpTarget =
  | { kind: "token"; token: string }
  | { kind: "surface"; zone: Surface; role: Role }

type ContrastPairBase = {
  id: string
  label: string
  category: ContrastCategory
  target: number
  score: number | null
  status: ContrastStatus
  fgHex: string | null
  bgHex: string | null
  note?: string
}

export type TokensContrastPairResult = ContrastPairBase & {
  kind: "tokens"
  fgToken: string
  bgToken: string
  jump: Extract<ContrastJumpTarget, { kind: "token" }>
  pinned?: false
}

export type GeneratedContrastPairResult = ContrastPairBase & {
  kind: "generated"
  zone: Surface
  fgRole: Role
  bgRole: Role
  jump: Extract<ContrastJumpTarget, { kind: "surface" }>
  pinned: boolean
}

export type ContrastPairResult =
  TokensContrastPairResult | GeneratedContrastPairResult

export type TokensContrastAudit = {
  mode: Mode
  pairs: TokensContrastPairResult[]
  passed: number
  failed: number
  unknown: number
}

export type SurfaceContrastSummary = {
  zone: Surface
  pairs: GeneratedContrastPairResult[]
  passed: number
  failed: number
  unknown: number
}

export type GeneratedContrastAudit = {
  mode: Mode
  surfaces: Record<Surface, SurfaceContrastSummary>
  allPairs: GeneratedContrastPairResult[]
  totalPassed: number
  totalFailed: number
  totalUnknown: number
}

type ContrastColorChangeBase = {
  id: string
  label: string
  beforeCss: string
  afterCss: string
  beforeHex: string
  afterHex: string
}

export type TokensContrastColorChange = ContrastColorChangeBase & {
  kind: "tokens"
  token: string
}

export type GeneratedContrastColorChange = ContrastColorChangeBase & {
  kind: "generated"
  zone: Surface
  role: Role
}

export type ContrastColorChange =
  TokensContrastColorChange | GeneratedContrastColorChange

export type ContrastAffectedPair = {
  pairId: string
  label: string
  zone?: Surface
  target: number
  beforeScore: number | null
  afterScore: number | null
  beforeStatus: ContrastStatus
  afterStatus: ContrastStatus
}

export type ContrastUnsolvedItem = {
  pairId: string
  label: string
  reason: string
}

export type TokensFixPreview =
  | {
      ok: true
      changes: TokensContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      edits: Tokens
    }
  | {
      ok: false
      reason: string
      unsolved: ContrastUnsolvedItem[]
    }

export type GeneratedFixPreview =
  | {
      ok: true
      changes: GeneratedContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      nextPlan: Plan
    }
  | {
      ok: false
      reason: string
      unsolved: ContrastUnsolvedItem[]
    }

export type DtcgSummary = {
  data: string
  tokenCount: number
  gamutMappedCount: number
  belowTarget: number
  unknownCount: number
}
