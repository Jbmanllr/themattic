import type { Rgb } from "culori/fn"
import {
  clamp,
  createVarResolver,
  formatOklch,
  formatPaintedHex,
  OPAQUE_ALPHA,
  toExportedSrgb,
  toOklch,
  toPaintedSrgb,
  type VarResolver,
} from "../color.ts"
import type { Mode, Tokens } from "../types.ts"
import { auditTokensMode } from "./audit.ts"
import { compositeBackdrop, passesContrastNumeric } from "./evaluate.ts"
import {
  buildTokensPairSpecs,
  createEditAwareSlots,
  createResolver,
  diffAffectedPairs,
  EDIT_SLOT,
  scaleAlpha,
  type TokensPairSpec,
} from "./resolve.ts"
import type {
  ContrastUnsolvedItem,
  TokensContrastAudit,
  TokensContrastColorChange,
  TokensContrastFixResult,
} from "./types.ts"

type CandidateCheck = (candidate: Rgb, margin: number) => boolean

function buildTokensAffectedChecks(
  tokens: Tokens,
  specs: readonly TokensPairSpec[],
  editToken: string,
  beforeAudit: TokensContrastAudit,
  requiredPassIds: ReadonlySet<string>
): CandidateCheck[] | null {
  const slot = createEditAwareSlots(tokens, editToken)
  const beforeStatus = new Map(beforeAudit.pairs.map((p) => [p.id, p.status]))
  const checks: CandidateCheck[] = []

  for (const spec of specs) {
    if (!requiredPassIds.has(spec.id)) continue
    const fgSlot = slot(spec.fgToken)
    const bgLayers = spec.bgStack.map(slot)
    const fgAlphaScale = spec.fgAlphaScale ?? 1
    const topBgAlphaScale = spec.topBgAlphaScale ?? 1
    const touchesEdit =
      fgSlot === EDIT_SLOT || bgLayers.some((layer) => layer === EDIT_SLOT)
    if (!touchesEdit) {
      if (beforeStatus.get(spec.id) !== "pass") return null
      continue
    }

    const bgStatic = !bgLayers.some((l) => l === EDIT_SLOT)
      ? compositeBackdrop(
          bgLayers.map((l, idx) => {
            if (l === EDIT_SLOT || l === undefined) return undefined
            return idx === 0 && topBgAlphaScale !== 1
              ? scaleAlpha(l, topBgAlphaScale)
              : l
          })
        )
      : undefined
    const fgStatic =
      fgSlot !== EDIT_SLOT && fgSlot !== undefined
        ? fgAlphaScale !== 1
          ? scaleAlpha(fgSlot, fgAlphaScale)
          : fgSlot
        : undefined

    checks.push((cand, margin) => {
      const fgRgb =
        fgSlot === EDIT_SLOT
          ? fgAlphaScale !== 1
            ? scaleAlpha(cand, fgAlphaScale)
            : cand
          : fgStatic
      const bgRgb =
        bgStatic !== undefined
          ? bgStatic
          : compositeBackdrop(
              bgLayers.map((l, idx) => {
                const resolved = l === EDIT_SLOT ? cand : l
                if (!resolved) return undefined
                return idx === 0 && topBgAlphaScale !== 1
                  ? scaleAlpha(resolved, topBgAlphaScale)
                  : resolved
              })
            )
      return passesContrastNumeric(fgRgb, bgRgb, spec.target, margin)
    })
  }

  return checks
}

function searchOklchLightness(
  tokens: Tokens,
  specs: readonly TokensPairSpec[],
  editToken: string,
  beforeAudit: TokensContrastAudit,
  requiredPassIds: ReadonlySet<string>
): string | undefined {
  // A Fix writes a color inside sRGB, so its search starts from the token as
  // an export would write it (gamut-mapped), not as the browser clips it.
  const resolved = createVarResolver(tokens, {
    parseLeaf: (expr) => toExportedSrgb(expr)?.rgb,
  }).key(editToken)
  if (!resolved) return undefined
  const baseOk = toOklch(resolved)
  if (!baseOk || !Number.isFinite(baseOk.l)) return undefined

  const affectedChecks = buildTokensAffectedChecks(
    tokens,
    specs,
    editToken,
    beforeAudit,
    requiredPassIds
  )
  if (!affectedChecks) return undefined

  const startL = clamp(baseOk.l)
  const baseC = Math.max(0, baseOk.c)
  const baseH = baseOk.h ?? 0
  const originalAlpha = clamp(resolved.alpha ?? 1)
  const alphas =
    originalAlpha < OPAQUE_ALPHA ? [originalAlpha, 1] : [originalAlpha]

  // Generous 0.15 margin avoids skipping a 1/255 quantization boundary before
  // formatting and verifying the exact rounded OKLCH string.
  const fastCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0.15))
  const exactCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0))

  for (const alpha of alphas) {
    const startStep = alpha === originalAlpha ? 1 : 0
    for (let step = startStep; step <= 400; step++) {
      const delta = step * 0.0025
      for (const candidateL of step === 0
        ? [startL]
        : [startL - delta, startL + delta]) {
        if (candidateL < -0.0025 || candidateL > 1.0025) continue
        const exported = toExportedSrgb({
          mode: "oklch",
          l: clamp(candidateL),
          c: baseC,
          h: baseH,
          alpha,
        })
        if (!exported) continue
        if (!fastCheck(exported.rgb)) continue
        const css = formatOklch(exported.rgb)
        if (!css) continue
        const exactRgb = toPaintedSrgb(css)
        if (exactRgb && exactCheck(exactRgb)) return css
      }
    }
    for (const extremeL of [0, 1]) {
      const css = formatOklch({
        mode: "oklch",
        l: extremeL,
        c: 0,
        h: 0,
        alpha,
      })
      if (!css) continue
      const exactRgb = toPaintedSrgb(css)
      if (exactRgb && exactCheck(exactRgb)) return css
    }
  }
  return undefined
}

function buildTokenChange(
  tokens: Tokens,
  beforeResolver: VarResolver<Rgb>,
  token: string,
  afterCss: string
): TokensContrastColorChange {
  const beforeRgb = beforeResolver.key(token)
  const afterRgb = toPaintedSrgb(afterCss)
  return {
    kind: "tokens",
    id: `token:${token}`,
    label: `--${token}`,
    token,
    beforeCss: tokens[token] ?? "",
    afterCss,
    beforeHex: formatPaintedHex(beforeRgb),
    afterHex: formatPaintedHex(afterRgb),
  }
}

function solveTokensPairFixWithAudit(
  tokens: Tokens,
  mode: Mode,
  specs: readonly TokensPairSpec[],
  pairId: string,
  beforeAudit: TokensContrastAudit,
  includeAfterAudit: boolean
): TokensContrastFixResult {
  const targetPair = beforeAudit.pairs.find((p) => p.id === pairId)
  const targetSpec = specs.find((s) => s.id === pairId)
  if (!targetPair || !targetSpec) {
    return {
      ok: false,
      reason: "Selected contrast pair is not present in the active theme.",
      unsolved: [],
    }
  }
  if (targetPair.status === "pass") {
    return {
      ok: false,
      reason: "This pair already meets its WCAG contrast target.",
      unsolved: [],
    }
  }
  if (targetPair.status === "unknown") {
    return {
      ok: false,
      reason:
        targetPair.note ??
        "Color resolves to an expression or translucent backdrop that cannot be measured automatically.",
      unsolved: [
        {
          pairId: targetPair.id,
          label: targetPair.label,
          reason:
            targetPair.note ?? "Unresolvable color or translucent backdrop.",
        },
      ],
    }
  }

  const editToken = targetSpec.editToken
  const previouslyPassing = new Set(
    beforeAudit.pairs.filter((p) => p.status === "pass").map((p) => p.id)
  )

  const requiredPrimary = new Set(previouslyPassing)
  requiredPrimary.add(pairId)

  const fixedCss = searchOklchLightness(
    tokens,
    specs,
    editToken,
    beforeAudit,
    requiredPrimary
  )

  if (fixedCss) {
    const edits: Tokens = { [editToken]: fixedCss }
    const afterPairs = includeAfterAudit
      ? auditTokensMode({ ...tokens, ...edits }, mode).pairs
      : []
    return {
      ok: true,
      colorMode: "tokens",
      patch: { colorMode: "tokens", mode, edits },
      changes: [
        buildTokenChange(tokens, createResolver(tokens), editToken, fixedCss),
      ],
      affectedPairs: includeAfterAudit
        ? diffAffectedPairs(beforeAudit.pairs, afterPairs)
        : [],
      unsolved: [],
    }
  }

  // Fallback for destructive tint/alert: adjusting destructive may require
  // co-adjusting destructive-foreground to keep solid destructive buttons passing.
  if (editToken === "destructive") {
    const requiredDestructive = new Set(previouslyPassing)
    requiredDestructive.delete("tokens:destructive-foreground")
    requiredDestructive.add(pairId)

    const destructiveCss = searchOklchLightness(
      tokens,
      specs,
      "destructive",
      beforeAudit,
      requiredDestructive
    )
    if (destructiveCss) {
      const midTokens = { ...tokens, destructive: destructiveCss }
      const midAudit = auditTokensMode(midTokens, mode)
      const fgPair = midAudit.pairs.find(
        (p) => p.id === "tokens:destructive-foreground"
      )
      const edits: Tokens = { destructive: destructiveCss }
      if (fgPair && fgPair.status === "fail") {
        const requiredFg = new Set(previouslyPassing)
        requiredFg.add(pairId)
        requiredFg.add("tokens:destructive-foreground")
        const fgFix = searchOklchLightness(
          midTokens,
          buildTokensPairSpecs(midTokens, mode),
          "destructive-foreground",
          midAudit,
          requiredFg
        )
        if (fgFix) edits["destructive-foreground"] = fgFix
      }
      const afterAudit =
        edits["destructive-foreground"] !== undefined
          ? auditTokensMode({ ...tokens, ...edits }, mode)
          : midAudit
      const stillGood = afterAudit.pairs.find((p) => p.id === pairId)
      const noRegression = afterAudit.pairs.every(
        (p) => !previouslyPassing.has(p.id) || p.status === "pass"
      )
      if (stillGood?.status === "pass" && noRegression) {
        const beforeResolver = createResolver(tokens)
        return {
          ok: true,
          colorMode: "tokens",
          patch: { colorMode: "tokens", mode, edits },
          changes: Object.entries(edits).map(([k, v]) =>
            buildTokenChange(tokens, beforeResolver, k, v)
          ),
          affectedPairs: includeAfterAudit
            ? diffAffectedPairs(beforeAudit.pairs, afterAudit.pairs)
            : [],
          unsolved: [],
        }
      }
    }
  }

  const reason = `No lightness adjustment for --${editToken} satisfies ${targetPair.target}:1 without regressing another passing pair. Adjust its paired background instead.`
  return {
    ok: false,
    reason,
    unsolved: [{ pairId: targetPair.id, label: targetPair.label, reason }],
  }
}

export function solveTokensPairFix(
  tokens: Tokens,
  mode: Mode,
  pairId: string
): TokensContrastFixResult {
  const beforeAudit = auditTokensMode(tokens, mode)
  return solveTokensPairFixWithAudit(
    tokens,
    mode,
    buildTokensPairSpecs(tokens, mode),
    pairId,
    beforeAudit,
    true
  )
}

export function solveTokensFixAll(
  tokens: Tokens,
  mode: Mode
): TokensContrastFixResult {
  const beforeAudit = auditTokensMode(tokens, mode)
  const failing = beforeAudit.pairs.filter((p) => p.status === "fail")
  if (failing.length === 0) {
    return {
      ok: false,
      reason: "No failing contrast pairs to fix.",
      unsolved: [],
    }
  }

  const initialSpecs = buildTokensPairSpecs(tokens, mode)
  const priorityById = new Map(initialSpecs.map((s) => [s.id, s.priority]))
  // Order fixes so shared fills (destructive) run before destructive-foreground
  // and base foregrounds run before hover overrides.
  const ordered = [...failing].sort(
    (a, b) => (priorityById.get(a.id) ?? 2) - (priorityById.get(b.id) ?? 2)
  )

  const working: Tokens = { ...tokens }
  const edits: Tokens = {}
  const unsolved: ContrastUnsolvedItem[] = []
  let currentAudit = beforeAudit

  for (const pair of ordered) {
    const live = currentAudit.pairs.find((p) => p.id === pair.id)
    if (!live || live.status === "pass") continue
    const step = solveTokensPairFixWithAudit(
      working,
      mode,
      buildTokensPairSpecs(working, mode),
      pair.id,
      currentAudit,
      false
    )
    if (step.ok) {
      Object.assign(working, step.patch.edits)
      Object.assign(edits, step.patch.edits)
      currentAudit = auditTokensMode(working, mode)
    } else {
      unsolved.push({
        pairId: pair.id,
        label: pair.label,
        reason: step.reason,
      })
    }
  }

  const editEntries = Object.entries(edits)
  if (editEntries.length === 0) {
    return {
      ok: false,
      reason:
        unsolved[0]?.reason ??
        "Could not automatically solve any failing contrast pairs.",
      unsolved,
    }
  }

  const beforeResolver = createResolver(tokens)
  return {
    ok: true,
    colorMode: "tokens",
    patch: { colorMode: "tokens", mode, edits },
    changes: editEntries.map(([k, v]) =>
      buildTokenChange(tokens, beforeResolver, k, v)
    ),
    affectedPairs: diffAffectedPairs(beforeAudit.pairs, currentAudit.pairs),
    unsolved,
  }
}
