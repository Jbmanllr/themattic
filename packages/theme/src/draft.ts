import {
  resolveTheme,
  seedPlans,
  type SurfacePlans,
  type ThemeProfile,
} from "./colorTheme.ts"
import { dots } from "./finishes.ts"
import type { SurfacePlan } from "./surfacePlan.ts"
import { samePlan } from "./surfacePlanEdit.ts"
import {
  SPACING_GROUPS,
  isAxis,
  isColorToken,
  isLiteralCssColor,
  isTokenModeOwned,
  validateTokenValue,
  type CssBrowserCheck,
  type SpacingGroup,
} from "./tokenRules.ts"
import {
  modes,
  otherMode,
  type Mode,
  type Theme,
  type Tokens,
} from "./types.ts"

export const DEFAULT_SURFACE_PLAN_KEY = "default"

export type DraftSurfacePlans = {
  enabled: boolean
  light?: SurfacePlan
  dark?: SurfacePlan
}

export type DraftLinks = {
  spacing?: boolean
  padding?: boolean
  gap?: boolean
}

/** What a **Draft** starts from: a named **Preset** or an imported **Theme**. */
export type DraftSource =
  { kind: "preset"; name: string } | { kind: "imported"; theme: Theme }

export type Draft = {
  source: DraftSource
  palette: string
  mode: Mode
  edits: Theme
  surfacePlans?: Record<string, DraftSurfacePlans>
  links?: DraftLinks
}

export function countDraftEdits(draft: Draft): number {
  const editTokens =
    Object.keys(draft.edits.light).length + Object.keys(draft.edits.dark).length
  const surfacePlanCount = draft.surfacePlans
    ? Object.keys(draft.surfacePlans).length
    : 0
  return editTokens + Number(Boolean(draft.palette)) + surfacePlanCount
}

const PALETTE_STRIP_LAYERS = [
  "tm-layer-content",
  "tm-layer-base-shadow",
  "tm-layer-base-border",
] as const

export function createPresetDraft(name: string, mode: Mode = "dark"): Draft {
  return {
    source: { kind: "preset", name },
    palette: "",
    mode,
    edits: { light: {}, dark: {} },
  }
}

function sameTokens(a: Readonly<Tokens>, b: Readonly<Tokens>): boolean {
  if (a === b) return true
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.hasOwn(b, key) || a[key] !== b[key]) return false
  }
  return true
}

function sameTheme(a: Theme, b: Theme): boolean {
  if (a === b) return true
  return sameTokens(a.light, b.light) && sameTokens(a.dark, b.dark)
}

function sameDraftSource(a: DraftSource, b: DraftSource): boolean {
  if (a === b) return true
  if (a.kind !== b.kind) return false
  if (a.kind === "preset" && b.kind === "preset") {
    return a.name === b.name
  }
  if (a.kind === "imported" && b.kind === "imported") {
    return sameTheme(a.theme, b.theme)
  }
  return false
}

function sameDraftLinks(a: Draft["links"], b: Draft["links"]): boolean {
  if (a === b) return true
  for (const group of SPACING_GROUPS) {
    const linkedA = a?.[group] ?? true
    const linkedB = b?.[group] ?? true
    if (linkedA !== linkedB) return false
  }
  return true
}

function sameOptionalPlan(
  a: SurfacePlan | undefined,
  b: SurfacePlan | undefined
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return samePlan(a, b)
}

function sameDraftSurfacePlansEntry(
  a: DraftSurfacePlans,
  b: DraftSurfacePlans
): boolean {
  if (a === b) return true
  return (
    a.enabled === b.enabled &&
    sameOptionalPlan(a.light, b.light) &&
    sameOptionalPlan(a.dark, b.dark)
  )
}

function sameDraftSurfacePlansMap(
  a: Draft["surfacePlans"],
  b: Draft["surfacePlans"]
): boolean {
  if (a === b) return true
  const entriesA = a ? Object.entries(a) : []
  const keysB = b ? Object.keys(b) : []
  if (entriesA.length !== keysB.length) return false
  if (!b) return entriesA.length === 0
  for (const [key, entryA] of entriesA) {
    if (!Object.hasOwn(b, key)) return false
    const entryB = b[key]
    if (!entryB || !sameDraftSurfacePlansEntry(entryA, entryB)) return false
  }
  return true
}

/**
 * Structural equality for two **Drafts**, independent of object key order,
 * treating absent/empty/all-`true` `links` as identical, absent/empty
 * `surfacePlans` maps as identical, and delegating per-mode **Surface plan**
 * checks to `samePlan` (ignoring derived `curve` metadata).
 */
export function sameDraft(a: Draft, b: Draft): boolean {
  if (a === b) return true
  return (
    a.mode === b.mode &&
    a.palette === b.palette &&
    sameDraftSource(a.source, b.source) &&
    sameTheme(a.edits, b.edits) &&
    sameDraftLinks(a.links, b.links) &&
    sameDraftSurfacePlansMap(a.surfacePlans, b.surfacePlans)
  )
}

export function tokenTargetMode(
  key: string,
  mode: Mode,
  sourceDark: Readonly<Tokens>,
  editsDark: Readonly<Tokens>
): Mode {
  return isTokenModeOwned(key, sourceDark, editsDark) ? mode : "light"
}

export function activeEditedKeys(
  edits: Theme,
  mode: Mode,
  darkOwned?: Readonly<Tokens>
): Set<string> {
  if (mode === "light") return new Set(Object.keys(edits.light))
  return new Set([
    ...Object.keys(edits.light).filter((k) => !isTokenModeOwned(k, darkOwned)),
    ...Object.keys(edits.dark),
  ])
}

export function isTokenResettable({
  key,
  edits,
  mode,
  sourceDark,
  actual,
}: {
  readonly key: string
  readonly edits: Theme
  readonly mode: Mode
  readonly sourceDark: Readonly<Tokens>
  readonly actual: Readonly<Tokens>
}): boolean {
  if (isAxis(key)) return Boolean(actual[key])
  const target = tokenTargetMode(key, mode, sourceDark, edits.dark)
  return Object.hasOwn(edits[target], key)
}

export function mergeImportedEdits({
  prevEdits,
  incoming,
  sourceDark,
}: {
  readonly prevEdits: Theme
  readonly incoming: Theme
  readonly sourceDark: Readonly<Tokens>
}): Theme {
  const light = { ...prevEdits.light, ...incoming.light }
  const dark = { ...prevEdits.dark }
  for (const [key, value] of Object.entries(incoming.dark)) {
    if (
      !isTokenModeOwned(key, sourceDark) &&
      Object.hasOwn(incoming.light, key) &&
      incoming.light[key] === value
    ) {
      delete dark[key]
    } else {
      dark[key] = value
    }
  }
  return { light, dark }
}

export function normalizeTokenChanges(
  changes: Readonly<Tokens>,
  currentActual: Readonly<Tokens>
): Tokens {
  if (
    !Object.hasOwn(changes, "tm-page-image") ||
    Object.hasOwn(changes, "tm-page-period")
  ) {
    return { ...changes }
  }
  const pageImage = changes["tm-page-image"]
  if (pageImage === "" || pageImage === "none") {
    return { ...changes, "tm-page-period": "" }
  }
  if (pageImage === dots && !currentActual["tm-page-period"]) {
    return { ...changes, "tm-page-period": "4px" }
  }
  return { ...changes }
}

export type ApplyTokenEditsResult =
  | { readonly ok: true; readonly draft: Draft }
  | { readonly ok: false; readonly key: string; readonly error: string }

export function applyTokenEdits({
  draft,
  changes,
  source,
  base,
  actual,
  fromField = true,
  browserCheck,
}: {
  readonly draft: Draft
  readonly changes: Readonly<Tokens>
  readonly source: Theme
  readonly base: Theme
  readonly actual: Readonly<Tokens>
  readonly fromField?: boolean
  readonly browserCheck?: CssBrowserCheck
}): ApplyTokenEditsResult {
  const normalized = normalizeTokenChanges(changes, actual)
  const staged: Theme = { light: {}, dark: {} }
  for (const [key, value] of Object.entries(normalized)) {
    const checked = value
      ? validateTokenValue(key, value, { fromField, browserCheck })
      : ""
    if (checked === undefined) {
      return {
        ok: false,
        key,
        error: `Invalid CSS value for --${key}`,
      }
    }
    const target = tokenTargetMode(
      key,
      draft.mode,
      source.dark,
      draft.edits.dark
    )
    staged[target][key] =
      !checked && isAxis(key) && (base.light[key] || base.dark[key])
        ? "initial"
        : checked
  }
  const nextEdits: Theme = {
    light: { ...draft.edits.light },
    dark: { ...draft.edits.dark },
  }
  for (const m of modes) {
    for (const [key, value] of Object.entries(staged[m])) {
      if (value) nextEdits[m][key] = value
      else delete nextEdits[m][key]
    }
  }
  return { ok: true, draft: { ...draft, edits: nextEdits } }
}

export function diffSurfacePlans({
  prevSurfacePlans,
  palette,
  changes,
  contextual,
  seeds,
}: {
  readonly prevSurfacePlans: Record<string, DraftSurfacePlans> | undefined
  readonly palette: string
  readonly changes: Partial<DraftSurfacePlans>
  readonly contextual: boolean
  readonly seeds: SurfacePlans
}): Record<string, DraftSurfacePlans> | undefined {
  const planKey = palette || DEFAULT_SURFACE_PLAN_KEY
  const prevEntry =
    prevSurfacePlans && Object.hasOwn(prevSurfacePlans, planKey)
      ? prevSurfacePlans[planKey]
      : undefined
  const prevEnabled = prevEntry?.enabled ?? contextual
  const nextMap: Record<string, DraftSurfacePlans> = { ...prevSurfacePlans }
  const next: DraftSurfacePlans = {
    enabled: prevEnabled,
    ...prevEntry,
    ...changes,
  }

  for (const m of modes) {
    const changed = next[m]
    if (!changed) continue
    const values: SurfacePlan = { ...changed }
    delete values.curve
    if (samePlan(values, seeds[m])) {
      delete next[m]
    } else {
      next[m] = values
    }
  }

  if (next.enabled === contextual && !next.dark && !next.light) {
    delete nextMap[planKey]
  } else {
    nextMap[planKey] = next
  }

  return Object.keys(nextMap).length > 0 ? nextMap : undefined
}

export function applySurfacePlanChange(
  draft: Draft,
  changes: Partial<DraftSurfacePlans>,
  context: Pick<ResolvedDraft, "contextual" | "seeds">
): Draft {
  const surfacePlans = diffSurfacePlans({
    prevSurfacePlans: draft.surfacePlans,
    palette: draft.palette,
    changes,
    contextual: context.contextual,
    seeds: context.seeds,
  })
  if (surfacePlans) {
    return { ...draft, surfacePlans }
  }
  const nextDraft: Draft = { ...draft }
  delete nextDraft.surfacePlans
  return nextDraft
}

export function applySetMode(draft: Draft, mode: Mode): Draft {
  return draft.mode === mode ? draft : { ...draft, mode }
}

export function applySetPalette(draft: Draft, palette: string): Draft {
  return draft.palette === palette ? draft : { ...draft, palette }
}

export function applySetLink(
  draft: Draft,
  group: SpacingGroup,
  linked: boolean
): Draft {
  const nextLinks: DraftLinks = {}
  for (const g of SPACING_GROUPS) {
    const value = g === group ? linked : (draft.links?.[g] ?? true)
    if (!value) nextLinks[g] = false
  }
  if (Object.keys(nextLinks).length > 0) {
    return { ...draft, links: nextLinks }
  }
  const nextDraft: Draft = { ...draft }
  delete nextDraft.links
  return nextDraft
}

export function applyResetDraft(draft: Draft): Draft {
  return {
    source: draft.source,
    palette: "",
    mode: draft.mode,
    edits: { light: {}, dark: {} },
  }
}

export function applySwitchPreset(draft: Draft, presetName: string): Draft {
  if (draft.source.kind === "preset" && draft.source.name === presetName) {
    return draft
  }
  return createPresetDraft(presetName, draft.mode)
}

export type ImportCssMergeInput = {
  readonly merge: true
  readonly theme: Theme
  readonly sourceDark: Readonly<Tokens>
}

export type ImportCssReplaceInput = {
  readonly merge: false
  readonly importedBase: Theme
  readonly lightCount: number
  readonly darkCount: number
}

export type ImportCssInput = ImportCssMergeInput | ImportCssReplaceInput

export function applyImportCss(draft: Draft, input: ImportCssInput): Draft {
  if (input.merge) {
    return {
      ...draft,
      edits: mergeImportedEdits({
        prevEdits: draft.edits,
        incoming: input.theme,
        sourceDark: input.sourceDark,
      }),
    }
  }
  const mode: Mode =
    input.lightCount > 0 && input.darkCount === 0
      ? "light"
      : input.darkCount > 0 && input.lightCount === 0
        ? "dark"
        : draft.mode
  return {
    source: { kind: "imported", theme: input.importedBase },
    palette: "",
    mode,
    edits: { light: {}, dark: {} },
  }
}

function applyRadiusAndPalette({
  source,
  imported,
  radiusEdit,
  paletteColors,
}: {
  readonly source: Theme
  readonly imported: boolean
  readonly radiusEdit: string | undefined
  readonly paletteColors: Theme | undefined
}): Theme {
  const next: Theme = { light: { ...source.light }, dark: { ...source.dark } }
  if (!imported && radiusEdit) {
    for (const [key, value] of Object.entries(next.light)) {
      if (
        key.endsWith("-radius") &&
        key !== "tm-frame-radius" &&
        !value.includes("var(")
      ) {
        next.light[key] = "var(--radius)"
      }
    }
    next.light["tm-slider-radius"] ??= "var(--radius)"
  }
  if (paletteColors) {
    for (const m of modes) {
      for (const key of Object.keys(next[m])) {
        if (key.startsWith("tm-zone-")) {
          delete next[m][key]
        } else if (
          key.startsWith("tm-") &&
          isColorToken(key) &&
          isLiteralCssColor(next[m][key])
        ) {
          delete next[m][key]
        }
      }
      for (const key of PALETTE_STRIP_LAYERS) {
        delete next[m][key]
      }
      Object.assign(next[m], paletteColors[m])
    }
  }
  return next
}

export type ResolveDraftOptions = {
  readonly draft: Draft
  readonly source: Theme
  readonly paletteColors?: Theme
  readonly profile?: ThemeProfile
}

export type ResolvedDraft = {
  readonly draft: Draft
  readonly base: Theme
  readonly seeds: SurfacePlans
  readonly plans: SurfacePlans
  readonly contextual: boolean
  readonly enabled: boolean
  readonly surfacePlanEdited: boolean
  readonly theme: Theme
  readonly actual: Tokens
  readonly mode: Mode
  readonly otherMode: Mode
}

export function resolveDraft({
  draft,
  source,
  paletteColors,
  profile,
}: ResolveDraftOptions): ResolvedDraft {
  const imported = draft.source.kind === "imported"
  const effectiveProfile =
    draft.palette || paletteColors || imported ? undefined : profile
  const base = applyRadiusAndPalette({
    source,
    imported,
    radiusEdit: draft.edits.light.radius,
    paletteColors,
  })
  const planKey = draft.palette || DEFAULT_SURFACE_PLAN_KEY
  const draftSurfacePlan =
    draft.surfacePlans && Object.hasOwn(draft.surfacePlans, planKey)
      ? draft.surfacePlans[planKey]
      : undefined
  const seeds = seedPlans(base, effectiveProfile)
  const plans: SurfacePlans = {
    light: { ...seeds.light, ...draftSurfacePlan?.light },
    dark: { ...seeds.dark, ...draftSurfacePlan?.dark },
  }
  const contextual = Boolean(effectiveProfile)
  const enabled = draftSurfacePlan?.enabled ?? contextual
  const surfacePlanEdited = Boolean(
    draftSurfacePlan &&
    (draftSurfacePlan.enabled !== contextual ||
      draftSurfacePlan.light ||
      draftSurfacePlan.dark)
  )
  const theme = resolveTheme(base, draft.edits, enabled ? plans : null)
  const mode = draft.mode
  const actual: Tokens = Object.fromEntries(
    Object.entries(
      mode === "light" ? theme.light : { ...theme.light, ...theme.dark }
    ).filter(([, value]) => value !== "initial")
  )
  return {
    draft,
    base,
    seeds,
    plans,
    contextual,
    enabled,
    surfacePlanEdited,
    theme,
    actual,
    mode,
    otherMode: otherMode(mode),
  }
}

/**
 * Resolve a pristine **Preset** through the exact same pipeline as
 * `resolveDraft`, shared identically by **Core** codegen and **Studio**.
 */
export function resolvePreset(source: Theme, profile?: ThemeProfile): Theme {
  return resolveDraft({
    draft: createPresetDraft(""),
    source,
    profile,
  }).theme
}
