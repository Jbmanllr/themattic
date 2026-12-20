import { converter, type Rgb } from "culori"
import { createVarResolver, formatOklch, mapToSrgb } from "../color.ts"
import { colorPairs, foregroundOf } from "../model.ts"
import type { Mode, Tokens } from "../types.ts"
import { auditTokensMode } from "./audit.ts"
import {
  clamp,
  compositeBackdrop,
  createEditAwareSlots,
  diffAffectedPairs,
  EDIT_SLOT,
  hoverOverrideSpecs,
  isActiveToken,
  parseMappedColor,
  parsePaintedColor,
  passesContrastNumeric,
  quantizeRgb,
  resolveTokenColor,
  rgbToHex,
  scaleAlpha,
  uiBorderPairs,
  type ResolvedSlot,
} from "./resolve.ts"
import type {
  ContrastUnsolvedItem,
  TokensContrastAudit,
  TokensContrastColorChange,
  TokensContrastPairResult,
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
    h: backToOk.c < 1e-5 ? 0 : (backToOk.h ?? baseHue ?? 0),
    alpha: clampedAlpha,
  })
}

function targetEditableTokenForPair(pair: TokensContrastPairResult): string {
  if (pair.id.startsWith("tokens:tm-")) return pair.bgToken
  if (pair.id === "tokens:destructive-tint") return "destructive"
  if (pair.id === "tokens:destructive-alert") return "destructive"
  return pair.fgToken
}

type CandidateCheck = (candidate: Rgb, margin: number) => boolean

function buildTokensAffectedChecks(
  tokens: Tokens,
  mode: Mode,
  editToken: string,
  beforeAudit: TokensContrastAudit,
  requiredPassIds: ReadonlySet<string>
): CandidateCheck[] | null {
  const slot = createEditAwareSlots(tokens, editToken)
  const beforeStatus = new Map(beforeAudit.pairs.map((p) => [p.id, p.status]))
  const checks: CandidateCheck[] = []

  const pageSlot = slot("background")
  const sidebarSlot = slot("sidebar")
  const staticBgPage =
    pageSlot !== EDIT_SLOT && pageSlot !== undefined
      ? quantizeRgb(pageSlot)
      : undefined
  const staticBgSidebar =
    sidebarSlot !== EDIT_SLOT && pageSlot !== EDIT_SLOT
      ? compositeBackdrop([sidebarSlot, pageSlot])
      : undefined

  const resolveBgPage = (cand: Rgb): Rgb | undefined =>
    pageSlot === EDIT_SLOT ? cand : pageSlot
  const resolveBgSidebar = (cand: Rgb): Rgb | undefined =>
    sidebarSlot === EDIT_SLOT || pageSlot === EDIT_SLOT
      ? compositeBackdrop([
          sidebarSlot === EDIT_SLOT ? cand : sidebarSlot,
          resolveBgPage(cand),
        ])
      : staticBgSidebar

  const addSimplePair = (
    id: string,
    fgSlot: ResolvedSlot,
    bgLayers: readonly ResolvedSlot[],
    target: number,
    fgAlphaScale = 1,
    topBgAlphaScale = 1
  ): boolean => {
    if (!requiredPassIds.has(id)) return true
    const touchesEdit =
      fgSlot === EDIT_SLOT || bgLayers.some((layer) => layer === EDIT_SLOT)
    if (!touchesEdit) {
      return beforeStatus.get(id) === "pass"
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
      return passesContrastNumeric(fgRgb, bgRgb, target, margin)
    })
    return true
  }

  // 1. 11 standard shadcn foreground/background pairs @ 4.5:1
  for (const surfaceKey of colorPairs) {
    const fgKey = foregroundOf(surfaceKey)
    const id = `tokens:${fgKey}`
    if (!requiredPassIds.has(id)) continue
    const fgSlot = slot(fgKey)
    if (surfaceKey === "background") {
      if (!addSimplePair(id, fgSlot, [pageSlot], 4.5)) return null
    } else if (
      surfaceKey === "sidebar-primary" ||
      surfaceKey === "sidebar-accent"
    ) {
      const surfSlot = slot(surfaceKey)
      const touchesEdit =
        fgSlot === EDIT_SLOT ||
        surfSlot === EDIT_SLOT ||
        sidebarSlot === EDIT_SLOT ||
        pageSlot === EDIT_SLOT
      if (!touchesEdit) {
        if (beforeStatus.get(id) !== "pass") return null
      } else {
        const bgStatic =
          surfSlot !== EDIT_SLOT &&
          sidebarSlot !== EDIT_SLOT &&
          pageSlot !== EDIT_SLOT
            ? compositeBackdrop([surfSlot, staticBgSidebar])
            : undefined
        checks.push((cand, margin) => {
          const fgRgb = fgSlot === EDIT_SLOT ? cand : fgSlot
          const bgRgb =
            bgStatic !== undefined
              ? bgStatic
              : compositeBackdrop([
                  surfSlot === EDIT_SLOT ? cand : surfSlot,
                  resolveBgSidebar(cand),
                ])
          return passesContrastNumeric(fgRgb, bgRgb, 4.5, margin)
        })
      }
    } else {
      if (!addSimplePair(id, fgSlot, [slot(surfaceKey), pageSlot], 4.5))
        return null
    }
  }

  // 2. Two Base Nova destructive pairs @ 4.5:1
  const destructiveSlot = slot("destructive")
  const tintAlpha = mode === "dark" ? 0.2 : 0.1
  if (
    !addSimplePair(
      "tokens:destructive-tint",
      destructiveSlot,
      [destructiveSlot, pageSlot],
      4.5,
      1,
      tintAlpha
    )
  ) {
    return null
  }
  if (
    !addSimplePair(
      "tokens:destructive-alert",
      destructiveSlot,
      [slot("card"), pageSlot],
      4.5,
      0.9,
      1
    )
  ) {
    return null
  }

  // 3. Active hover-override pairs @ 4.5:1
  for (const spec of hoverOverrideSpecs) {
    if (!isActiveToken(tokens, spec.bgToken)) continue
    const id = `tokens:${spec.bgToken}`
    if (!requiredPassIds.has(id)) continue
    const fgToken =
      spec.fgCandidates.find((k) => isActiveToken(tokens, k)) ??
      spec.fgCandidates[spec.fgCandidates.length - 1]
    if (!addSimplePair(id, slot(fgToken), [slot(spec.bgToken), pageSlot], 4.5))
      return null
  }

  // 4. Five UI border/focus pairs @ 3:1
  for (const spec of uiBorderPairs) {
    if (!requiredPassIds.has(spec.id)) continue
    const bgLayers: ResolvedSlot[] = spec.backdrop
      ? [slot(spec.bgToken), pageSlot]
      : [pageSlot]
    if (
      !spec.backdrop &&
      pageSlot !== EDIT_SLOT &&
      slot(spec.fgToken) === EDIT_SLOT
    ) {
      checks.push((cand, margin) =>
        passesContrastNumeric(cand, staticBgPage, 3, margin)
      )
    } else if (!addSimplePair(spec.id, slot(spec.fgToken), bgLayers, 3)) {
      return null
    }
  }

  return checks
}

function searchOklchLightness(
  tokens: Tokens,
  mode: Mode,
  editToken: string,
  beforeAudit: TokensContrastAudit,
  requiredPassIds: ReadonlySet<string>,
  allowOpaqueFallback: boolean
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
    mode,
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
    allowOpaqueFallback && originalAlpha < 1 - 1e-6
      ? [originalAlpha, 1]
      : [originalAlpha]

  // Generous 0.15 margin avoids skipping a 1/255 quantization boundary before
  // formatting and verifying the exact rounded OKLCH string.
  const fastCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0.15))
  const exactCheck = (rgb: Rgb) => affectedChecks.every((fn) => fn(rgb, 0))

  for (const alpha of alphas) {
    // 400 steps of 0.0025 covers [0, 1] outward from startL for minimum |ΔL|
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
    // Check neutral black/white endpoints as last resort at same alpha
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
  pairId: string,
  beforeAudit: TokensContrastAudit,
  includeAfterAudit: boolean
): TokensFixPreview {
  const targetPair = beforeAudit.pairs.find((p) => p.id === pairId)
  if (!targetPair) {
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

  const editToken = targetEditableTokenForPair(targetPair)
  const previouslyPassing = new Set(
    beforeAudit.pairs.filter((p) => p.status === "pass").map((p) => p.id)
  )

  const requiredPrimary = new Set(previouslyPassing)
  requiredPrimary.add(pairId)

  const fixedCss = searchOklchLightness(
    tokens,
    mode,
    editToken,
    beforeAudit,
    requiredPrimary,
    true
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
      mode,
      "destructive",
      beforeAudit,
      requiredDestructive,
      true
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
          mode,
          "destructive-foreground",
          midAudit,
          requiredFg,
          true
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

/**
 * Compute a minimum-delta OKLCH lightness Fix preview for one Tokens-mode pair.
 */
export function solveTokensPairFix(
  tokens: Tokens,
  mode: Mode,
  pairId: string
): TokensFixPreview {
  const beforeAudit = auditTokensMode(tokens, mode)
  return solveTokensPairFixWithAudit(tokens, mode, pairId, beforeAudit, true)
}

/**
 * Compute an atomic batch `Fix all` preview for every failing Tokens-mode pair.
 */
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

  // Order fixes so shared fills (destructive) run before destructive-foreground
  // and base foregrounds run before hover overrides.
  const priority = (pair: TokensContrastPairResult) => {
    if (pair.id === "tokens:destructive-tint") return 0
    if (pair.id === "tokens:destructive-alert") return 1
    if (pair.id.startsWith("tokens:tm-")) return 3
    return 2
  }
  const ordered = [...failing].sort((a, b) => priority(a) - priority(b))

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
