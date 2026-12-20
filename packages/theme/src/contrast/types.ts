import type { Role, Surface, SurfacePlan } from "../chroma.ts"
import type { Mode, Tokens } from "../types.ts"

export type ContrastColorMode = "tokens" | "generated"
export type ContrastStatus = "pass" | "fail" | "unknown"
export type ContrastCategory = "text" | "ui"

export type TokensContrastTarget = {
  readonly colorMode: "tokens"
  readonly mode: Mode
  readonly resolvedTokens: Tokens
  readonly edits?: Tokens
  readonly material?: boolean
}

export type GeneratedContrastTarget = {
  readonly colorMode: "generated"
  readonly mode: Mode
  readonly plan: SurfacePlan
  readonly edits?: Tokens
  readonly resolvedTokens?: Tokens
  readonly material?: boolean
}

export type ContrastTarget = TokensContrastTarget | GeneratedContrastTarget

export type ContrastFixScope =
  | { readonly kind: "pair"; readonly pairId: string }
  | { readonly kind: "all"; readonly zone?: Surface }

export type TokensContrastPatch = {
  readonly colorMode: "tokens"
  readonly mode: Mode
  readonly edits: Tokens
}

export type GeneratedContrastPatch = {
  readonly colorMode: "generated"
  readonly mode: Mode
  readonly plan: SurfacePlan
}

export type ContrastPatch = TokensContrastPatch | GeneratedContrastPatch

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
  colorMode: "tokens"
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
  colorMode: "generated"
  mode: Mode
  surfaces: Record<Surface, SurfaceContrastSummary>
  allPairs: GeneratedContrastPairResult[]
  totalPassed: number
  totalFailed: number
  totalUnknown: number
}

export type ContrastAudit = TokensContrastAudit | GeneratedContrastAudit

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

export type ContrastFixFailure = {
  readonly ok: false
  readonly reason: string
  readonly unsolved: ContrastUnsolvedItem[]
}

export type TokensContrastFixSuccess = {
  readonly ok: true
  readonly colorMode: "tokens"
  readonly patch: TokensContrastPatch
  readonly changes: TokensContrastColorChange[]
  readonly affectedPairs: ContrastAffectedPair[]
  readonly unsolved: ContrastUnsolvedItem[]
  readonly focusRole?: undefined
}

export type GeneratedContrastFixSuccess = {
  readonly ok: true
  readonly colorMode: "generated"
  readonly patch: GeneratedContrastPatch
  readonly changes: GeneratedContrastColorChange[]
  readonly affectedPairs: ContrastAffectedPair[]
  readonly unsolved: ContrastUnsolvedItem[]
  readonly focusRole?: Role
}

export type ContrastFixSuccess =
  TokensContrastFixSuccess | GeneratedContrastFixSuccess

export type TokensContrastFixResult =
  TokensContrastFixSuccess | ContrastFixFailure

export type GeneratedContrastFixResult =
  GeneratedContrastFixSuccess | ContrastFixFailure

export type ContrastFixResult = ContrastFixSuccess | ContrastFixFailure

export type DtcgSummary = {
  data: string
  tokenCount: number
  gamutMappedCount: number
  belowTarget: number
  unknownCount: number
}
