import type { Rgb } from "culori/fn"
import {
  clamp,
  createVarResolver,
  toPaintedSrgb,
  type VarResolver,
} from "../color.ts"
import { colorPairs, foregroundOf, titleOf } from "../model.ts"
import { compile, type SurfacePlan } from "../surfacePlan.ts"
import { roles, zoneKey, type Role, type Surface } from "../surfaceSpec.ts"
import type { Mode, Tokens } from "../types.ts"
import type { ZoneDirectState } from "./evaluate.ts"
import type {
  ContrastAffectedPair,
  ContrastCategory,
  ContrastPairResult,
} from "./types.ts"

export function scaleAlpha(color: Rgb, factor: number): Rgb {
  return {
    ...color,
    alpha: clamp((color.alpha ?? 1) * factor),
  }
}

export function createResolver(tokens: Tokens): VarResolver<Rgb> {
  return createVarResolver<Rgb>(tokens, {
    parseLeaf: toPaintedSrgb,
  })
}

export const EDIT_SLOT = Symbol("editToken")

export function createEditAwareSlots(tokens: Tokens, editToken: string) {
  const resolver = createVarResolver<Rgb | typeof EDIT_SLOT>(tokens, {
    parseLeaf: toPaintedSrgb,
    override: (key) =>
      key === editToken ? { hit: true, value: EDIT_SLOT } : undefined,
  })
  return (k: string): Rgb | typeof EDIT_SLOT | undefined => resolver.key(k)
}

function isActiveToken(tokens: Tokens, key: string): boolean {
  const v = tokens[key]?.trim()
  return Boolean(v && v.toLowerCase() !== "initial")
}

export function diffAffectedPairs(
  before: readonly ContrastPairResult[],
  after: readonly ContrastPairResult[]
): ContrastAffectedPair[] {
  const beforeMap = new Map(before.map((p) => [p.id, p]))
  const affected: ContrastAffectedPair[] = []
  for (const next of after) {
    const prev = beforeMap.get(next.id)
    if (!prev) continue
    const scoreChanged =
      prev.score === null || next.score === null
        ? prev.score !== next.score
        : Math.abs(prev.score - next.score) >= 0.005
    if (prev.status !== next.status || scoreChanged) {
      affected.push({
        pairId: next.id,
        label: next.label,
        zone: next.kind === "generated" ? next.zone : undefined,
        target: next.target,
        beforeScore: prev.score,
        afterScore: next.score,
        beforeStatus: prev.status,
        afterStatus: next.status,
      })
    }
  }
  return affected
}

type HoverSpec = {
  bgToken: string
  label: string
  fgCandidates: readonly string[]
}

const hoverOverrideSpecs: readonly HoverSpec[] = [
  {
    bgToken: "tm-action-primary-hover",
    label: "Primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-button-primary-hover",
    label: "Button primary hover",
    fgCandidates: ["tm-button-foreground", "primary-foreground"],
  },
  {
    bgToken: "tm-action-secondary-hover",
    label: "Secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-button-secondary-hover",
    label: "Button secondary hover",
    fgCandidates: ["tm-button-secondary-foreground", "secondary-foreground"],
  },
  {
    bgToken: "tm-action-neutral-hover",
    label: "Neutral hover",
    fgCandidates: ["tm-action-neutral-hover-foreground", "foreground"],
  },
  {
    bgToken: "tm-button-outline-hover",
    label: "Outline hover",
    fgCandidates: [
      "tm-button-outline-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-button-ghost-hover",
    label: "Ghost hover",
    fgCandidates: [
      "tm-button-ghost-hover-foreground",
      "tm-action-neutral-hover-foreground",
      "foreground",
    ],
  },
  {
    bgToken: "tm-action-destructive-hover",
    label: "Destructive hover",
    fgCandidates: ["destructive"],
  },
  {
    bgToken: "tm-button-destructive-hover",
    label: "Button destructive hover",
    fgCandidates: ["destructive"],
  },
]

const uiBorderPairs: readonly {
  id: string
  fgToken: string
  bgToken: string
  backdrop?: string
  label: string
}[] = [
  {
    id: "tokens:border",
    fgToken: "border",
    bgToken: "background",
    label: "Border on background",
  },
  {
    id: "tokens:input",
    fgToken: "input",
    bgToken: "background",
    label: "Input on background",
  },
  {
    id: "tokens:ring",
    fgToken: "ring",
    bgToken: "background",
    label: "Ring on background",
  },
  {
    id: "tokens:sidebar-border",
    fgToken: "sidebar-border",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar border on sidebar",
  },
  {
    id: "tokens:sidebar-ring",
    fgToken: "sidebar-ring",
    bgToken: "sidebar",
    backdrop: "background",
    label: "Sidebar ring on sidebar",
  },
]

export type TokensPairSpec = {
  id: string
  label: string
  category: ContrastCategory
  target: number
  fgToken: string
  bgToken: string
  editToken: string
  priority: number
  bgStack: readonly string[]
  fgAlphaScale?: number
  topBgAlphaScale?: number
}

export function buildTokensPairSpecs(
  tokens: Tokens,
  mode: Mode
): TokensPairSpec[] {
  const specs: TokensPairSpec[] = []

  for (const surfaceKey of colorPairs) {
    const fgKey = foregroundOf(surfaceKey)
    const bgStack =
      surfaceKey === "background"
        ? ["background"]
        : surfaceKey === "sidebar-primary" || surfaceKey === "sidebar-accent"
          ? [surfaceKey, "sidebar", "background"]
          : [surfaceKey, "background"]
    specs.push({
      id: `tokens:${fgKey}`,
      label: `${titleOf(fgKey)} on ${titleOf(surfaceKey).toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken: fgKey,
      bgToken: surfaceKey,
      editToken: fgKey,
      priority: 2,
      bgStack,
    })
  }

  const tintAlpha = mode === "dark" ? 0.2 : 0.1
  specs.push({
    id: "tokens:destructive-tint",
    label:
      mode === "dark"
        ? "Destructive on 20% destructive tint"
        : "Destructive on 10% destructive tint",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "destructive",
    editToken: "destructive",
    priority: 0,
    bgStack: ["destructive", "background"],
    topBgAlphaScale: tintAlpha,
  })
  specs.push({
    id: "tokens:destructive-alert",
    label: "Destructive (90%) on card",
    category: "text",
    target: 4.5,
    fgToken: "destructive",
    bgToken: "card",
    editToken: "destructive",
    priority: 1,
    bgStack: ["card", "background"],
    fgAlphaScale: 0.9,
  })

  for (const spec of hoverOverrideSpecs) {
    if (!isActiveToken(tokens, spec.bgToken)) continue
    const fgToken =
      spec.fgCandidates.find((k) => isActiveToken(tokens, k)) ??
      spec.fgCandidates[spec.fgCandidates.length - 1]
    specs.push({
      id: `tokens:${spec.bgToken}`,
      label: `${titleOf(fgToken)} on ${spec.label.toLowerCase()}`,
      category: "text",
      target: 4.5,
      fgToken,
      bgToken: spec.bgToken,
      editToken: spec.bgToken,
      priority: 3,
      bgStack: [spec.bgToken, "background"],
    })
  }

  for (const spec of uiBorderPairs) {
    specs.push({
      id: spec.id,
      label: spec.label,
      category: "ui",
      target: 3,
      fgToken: spec.fgToken,
      bgToken: spec.bgToken,
      editToken: spec.fgToken,
      priority: 2,
      bgStack: spec.backdrop ? [spec.bgToken, spec.backdrop] : ["background"],
    })
  }

  return specs
}

const directRolePriorities: Partial<Record<Role, readonly string[]>> = {
  primary: ["tm-button-primary"],
  onPrimary: ["tm-button-foreground"],
  actionHover: ["tm-button-primary-hover", "tm-action-primary-hover"],
  control: ["tm-button-secondary-fill", "tm-action-secondary-fill"],
  hover: ["tm-button-secondary-hover", "tm-action-secondary-hover"],
  ink: ["tm-button-secondary-foreground"],
  field: ["tm-field-fill"],
  fieldEdge: ["tm-field-border"],
  fieldHover: ["tm-field-hover-border"],
}

export function findDirectOverrideKey(
  zone: Surface,
  role: Role,
  direct: Tokens
): string | undefined {
  for (const key of directRolePriorities[role] ?? []) {
    if (isActiveToken(direct, key)) return key
  }
  const zk = zoneKey(zone, role)
  return isActiveToken(direct, zk) ? zk : undefined
}

export function resolveZoneDirectState(
  zone: Surface,
  direct: Tokens,
  resolve: VarResolver<Rgb>
): ZoneDirectState {
  const locked = new Set<Role>()
  const unresolved = new Set<Role>()
  const overrideRgb: Partial<Record<Role, Rgb | undefined>> = {}

  for (const role of roles) {
    const overrideKey = findDirectOverrideKey(zone, role, direct)
    if (overrideKey) {
      locked.add(role)
      const parsed = resolve.expr(direct[overrideKey])
      if (parsed) {
        overrideRgb[role] = parsed
      } else {
        overrideRgb[role] = undefined
        unresolved.add(role)
      }
    }
  }

  return { locked, unresolved, overrideRgb }
}

export function directHasVarRef(direct: Tokens): boolean {
  for (const value of Object.values(direct)) {
    if (value && /\bvar\s*\(/i.test(value)) return true
  }
  return false
}

export function mergeGeneratedTokens(
  plan: SurfacePlan,
  mode: Mode,
  direct: Tokens,
  resolvedModeTokens?: Tokens,
  includeCompiled = true
): Tokens {
  if (!includeCompiled) {
    return {
      ...(resolvedModeTokens ?? {}),
      ...direct,
    }
  }
  return {
    ...(resolvedModeTokens ?? {}),
    ...compile(plan, mode),
    ...direct,
  }
}

export function createGeneratedResolver(
  plan: SurfacePlan,
  mode: Mode,
  direct: Tokens,
  resolvedModeTokens?: Tokens,
  needsCompile = directHasVarRef(direct)
): VarResolver<Rgb> {
  return createResolver(
    mergeGeneratedTokens(plan, mode, direct, resolvedModeTokens, needsCompile)
  )
}
