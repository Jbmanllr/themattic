import type { Tokens } from "../types.ts"
import { auditGeneratedMode, auditTokensMode } from "./audit.ts"
import {
  solveGeneratedFixAll,
  solveGeneratedPairFix,
} from "./solveGenerated.ts"
import { solveTokensFixAll, solveTokensPairFix } from "./solveTokens.ts"
import type {
  ContrastAudit,
  ContrastFixResult,
  ContrastFixScope,
  ContrastTarget,
  GeneratedContrastAudit,
  GeneratedContrastFixResult,
  GeneratedContrastTarget,
  TokensContrastAudit,
  TokensContrastFixResult,
  TokensContrastTarget,
} from "./types.ts"

export type {
  ContrastAffectedPair,
  ContrastAudit,
  ContrastCategory,
  ContrastColorChange,
  ContrastColorMode,
  ContrastFixFailure,
  ContrastFixResult,
  ContrastFixScope,
  ContrastFixSuccess,
  ContrastJumpTarget,
  ContrastPairResult,
  ContrastPatch,
  ContrastStatus,
  ContrastTarget,
  ContrastUnsolvedItem,
  GeneratedContrastAudit,
  GeneratedContrastColorChange,
  GeneratedContrastFixResult,
  GeneratedContrastFixSuccess,
  GeneratedContrastPairResult,
  GeneratedContrastPatch,
  GeneratedContrastTarget,
  SurfaceContrastSummary,
  TokensContrastAudit,
  TokensContrastColorChange,
  TokensContrastFixResult,
  TokensContrastFixSuccess,
  TokensContrastPairResult,
  TokensContrastPatch,
  TokensContrastTarget,
} from "./types.ts"

const EMPTY_TOKENS: Tokens = {}

export function auditContrast(target: TokensContrastTarget): TokensContrastAudit
export function auditContrast(
  target: GeneratedContrastTarget
): GeneratedContrastAudit
export function auditContrast(target: ContrastTarget): ContrastAudit
export function auditContrast(target: ContrastTarget): ContrastAudit {
  switch (target.colorMode) {
    case "tokens":
      return auditTokensMode(target.resolvedTokens, target.mode)
    case "generated":
      return auditGeneratedMode(
        target.plan,
        target.mode,
        target.edits ?? EMPTY_TOKENS,
        target.resolvedTokens
      )
    default: {
      const _exhaustive: never = target
      return _exhaustive
    }
  }
}

export function solveContrastFix(
  target: TokensContrastTarget,
  scope: ContrastFixScope
): TokensContrastFixResult
export function solveContrastFix(
  target: GeneratedContrastTarget,
  scope: ContrastFixScope
): GeneratedContrastFixResult
export function solveContrastFix(
  target: ContrastTarget,
  scope: ContrastFixScope
): ContrastFixResult
export function solveContrastFix(
  target: ContrastTarget,
  scope: ContrastFixScope
): ContrastFixResult {
  switch (target.colorMode) {
    case "tokens":
      switch (scope.kind) {
        case "pair":
          return solveTokensPairFix(
            target.resolvedTokens,
            target.mode,
            scope.pairId
          )
        case "all":
          return solveTokensFixAll(target.resolvedTokens, target.mode)
        default: {
          const _exhaustive: never = scope
          return _exhaustive
        }
      }
    case "generated": {
      const edits = target.edits ?? EMPTY_TOKENS
      switch (scope.kind) {
        case "pair":
          return solveGeneratedPairFix(
            target.plan,
            target.mode,
            edits,
            scope.pairId,
            target.resolvedTokens
          )
        case "all":
          return solveGeneratedFixAll(
            target.plan,
            target.mode,
            edits,
            scope.zone,
            target.resolvedTokens
          )
        default: {
          const _exhaustive: never = scope
          return _exhaustive
        }
      }
    }
    default: {
      const _exhaustive: never = target
      return _exhaustive
    }
  }
}
