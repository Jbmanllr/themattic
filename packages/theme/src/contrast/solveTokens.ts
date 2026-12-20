import { converter, type Rgb } from "culori"
import { createVarResolver, formatOklch, mapToSrgb } from "../color.ts"
import type { Mode, Tokens } from "../types.ts"
import { auditTokensMode } from "./audit.ts"
import {
  buildTokensPairSpecs,
  clamp,
  compositeBackdrop,
  createEditAwareSlots,
  diffAffectedPairs,
  EDIT_SLOT,
  parseMappedColor,
  parsePaintedColor,
  passesContrastNumeric,
  resolveTokenColor,
  rgbToHex,
  scaleAlpha,
  type TokensPairSpec,
} from "./resolve.ts"
import type {
  ContrastUnsolvedItem,
  TokensContrastAudit,
  TokensContrastColorChange,
  TokensFixPreview,
} from "./types.ts"

const toOklch = converter("oklch")

function formatMappedOklchCandidate(
  mappedRgb: Rgb,
  baseHue: number | undefined,
  alpha: number
): string {
  const clampedAlpha = clamp(alpha)
  const backToOk = toOklch({
    mode: "rgb",
    r: clamp(mappedRgb.r),
    g: clamp(mappedRgb.g),
    b: clamp(mappedRgb.b),
    alpha: clampedAlpha,
  })
  return formatOklch({
    mode: "oklch",
    l: backToOk.l,
    c: backToOk.c,
    h: backToOk.h ?? baseHue ?? 0,
    alpha: clampedAlpha,
  })
}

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
    parseLeaf: parseMappedColor,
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
  const alphas = originalAlpha < 1 - 1e-6 ? [originalAlpha, 1] : [originalAlpha]

  // Generous 0.15 margin avoids skipping a 1/255 quantization boundary before
  // formatting and verifying the exact rounded OKLCH string.
  const fastCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0.15))
  const exactCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0))

  for (const alpha of alphas) {
    for (let step = 1; step <= 400; step++) {
      const delta = step * 0.0025
      for (const candidateL of [startL - delta, startL + delta]) {
        if (candidateL < -0.0025 || candidateL > 1.0025) continue
        const mappedRgb = mapToSrgb({
          mode: "oklch",
          l: clamp(candidateL),
          c: baseC,
          h: baseH,
          alpha,
        })
        const approxRgb: Rgb = {
          mode: "rgb",
          r: clamp(mappedRgb.r),
          g: clamp(mappedRgb.g),
          b: clamp(mappedRgb.b),
          alpha,
        }
        if (!fastCheck(approxRgb)) continue
        const css = formatMappedOklchCandidate(mappedRgb, baseOk.h, alpha)
        const exactRgb = parsePaintedColor(css)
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
      const exactRgb = parsePaintedColor(css)
      if (exactRgb && exactCheck(exactRgb)) return css
    }
  }
  return undefined
}

function buildTokenChange(
  tokens: Tokens,
  token: string,
  afterCss: string
): TokensContrastColorChange {
  const beforeRgb = resolveTokenColor(tokens, token)
  const afterRgb = parsePaintedColor(afterCss)
  return {
    kind: "tokens",
    id: `token:${token}`,
    label: `--${token}`,
    token,
    beforeCss: tokens[token] ?? "",
    afterCss,
    beforeHex: beforeRgb ? rgbToHex(beforeRgb) : "#808080",
    afterHex: afterRgb ? rgbToHex(afterRgb) : "#808080",
  }
}

function solveTokensPairFixWithAudit(
  tokens: Tokens,
  mode: Mode,
  specs: readonly TokensPairSpec[],
  pairId: string,
  beforeAudit: TokensContrastAudit,
  includeAfterAudit: boolean
): TokensFixPreview {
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
      changes: [buildTokenChange(tokens, editToken, fixedCss)],
      affectedPairs: includeAfterAudit
        ? diffAffectedPairs(beforeAudit.pairs, afterPairs)
        : [],
      unsolved: [],
      edits,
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
        return {
          ok: true,
          changes: Object.entries(edits).map(([k, v]) =>
            buildTokenChange(tokens, k, v)
          ),
          affectedPairs: includeAfterAudit
            ? diffAffectedPairs(beforeAudit.pairs, afterAudit.pairs)
            : [],
          unsolved: [],
          edits,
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
): TokensFixPreview {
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
): TokensFixPreview {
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
      Object.assign(working, step.edits)
      Object.assign(edits, step.edits)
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

  return {
    ok: true,
    changes: editEntries.map(([k, v]) => buildTokenChange(tokens, k, v)),
    affectedPairs: diffAffectedPairs(beforeAudit.pairs, currentAudit.pairs),
    unsolved,
    edits,
  }
}
