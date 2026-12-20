import { z } from "zod"
import { planSchema } from "./chroma.ts"
import {
  isPlainRecord,
  isSafeCssValue,
  isValidTokenKey,
  themeSchema,
  validateTokenValue,
  type CssBrowserCheck,
} from "./tokenRules.ts"
import { modes, type Theme, type Tokens } from "./types.ts"

const PROJECT_FORMAT = "themattic.project"
const DRAFT_SCHEMA_VERSION = 1
const PROJECT_SCHEMA_VERSION = 1
export const DEFAULT_SURFACE_PLAN_KEY = "default"
export const SPACING_GROUPS = ["spacing", "padding", "gap"] as const
export type SpacingGroup = (typeof SPACING_GROUPS)[number]

const MAX_RECOVERY_PAYLOAD_BYTES = 256 * 1024

/** **Preset** and **Palette** catalogs keyed by display name. */
export const themeCatalogSchema = z.record(z.string(), themeSchema)

const draftSurfacePlansSchema = z.strictObject({
  enabled: z.boolean(),
  light: planSchema.optional(),
  dark: planSchema.optional(),
})
export type DraftSurfacePlans = z.infer<typeof draftSurfacePlansSchema>

const draftLinksSchema = z.strictObject({
  spacing: z.boolean().optional(),
  padding: z.boolean().optional(),
  gap: z.boolean().optional(),
})
export type DraftLinks = z.infer<typeof draftLinksSchema>

/** What a **Draft** starts from: a named **Preset** or an imported **Theme**. */
const draftSourceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("preset"), name: z.string() }),
  z.strictObject({ kind: z.literal("imported"), theme: themeSchema }),
])
export type DraftSource = z.infer<typeof draftSourceSchema>

const draftSchema = z.strictObject({
  source: draftSourceSchema,
  palette: z.string(),
  mode: z.enum(modes),
  edits: themeSchema,
  surfacePlans: z.record(z.string(), draftSurfacePlansSchema).optional(),
  links: draftLinksSchema.optional(),
})
export type Draft = z.infer<typeof draftSchema>

const storedDraftEnvelopeSchema = z.strictObject({
  version: z.literal(DRAFT_SCHEMA_VERSION),
  draft: draftSchema,
})
type StoredDraftEnvelope = z.infer<typeof storedDraftEnvelopeSchema>

const projectFileSchema = z.strictObject({
  format: z.literal(PROJECT_FORMAT),
  version: z.literal(PROJECT_SCHEMA_VERSION),
  draft: draftSchema,
})
type ProjectFile = z.infer<typeof projectFileSchema>

export type DraftValidationOptions = {
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
  browserCheck?: CssBrowserCheck
}

function hasAnyToken(theme: Theme): boolean {
  return (
    Object.keys(theme.light).length > 0 || Object.keys(theme.dark).length > 0
  )
}

/**
 * `--tm-*` tokens that only **Studio**'s own stylesheets read (the chart,
 * figure, and region motifs of its overview pages). A **Theme** and its
 * **Project** keep them; the theme sheet a consumer application imports
 * omits them.
 */
export const studioOnlyTokens: readonly string[] = [
  "tm-axis-border",
  "tm-axis-width",
  "tm-chart-alt-fill",
  "tm-chart-alt-opacity",
  "tm-chart-image",
  "tm-chart-radius",
  "tm-figure-color",
  "tm-figure-size",
  "tm-region-gap",
]

const studioOnlyTokenSet: ReadonlySet<string> = new Set(studioOnlyTokens)

/** Every valid token of a **Theme**, as **Studio** applies it to its own pages. */
export function serializeThemeCss(theme: Theme): string {
  const block = (selector: string, vars: Tokens) =>
    selector +
    " {\n" +
    Object.entries(vars)
      .filter(([k, v]) => isValidTokenKey(k) && isSafeCssValue(v))
      .map(([k, v]) => "  --" + k + ": " + v + ";")
      .join("\n") +
    "\n}\n"
  return block(":root", theme.light) + block(".dark", theme.dark)
}

/** A **Theme** without its `studioOnlyTokens`: what a consumer theme sheet holds. */
export function consumerTheme(theme: Theme): Theme {
  const consumed = (tokens: Tokens): Tokens =>
    Object.fromEntries(
      Object.entries(tokens).filter(([key]) => !studioOnlyTokenSet.has(key))
    )
  return { light: consumed(theme.light), dark: consumed(theme.dark) }
}

/**
 * The theme sheet a consumer application imports: **Core**'s packaged
 * **Preset** sheets and **Studio**'s `theme.css` export. Omits
 * `studioOnlyTokens`, which nothing in **Core** reads.
 */
export function serializeConsumerThemeCss(theme: Theme): string {
  return serializeThemeCss(consumerTheme(theme))
}

export function serializeStoredDraft(draft: Draft): string {
  const payload: StoredDraftEnvelope = {
    version: DRAFT_SCHEMA_VERSION,
    draft,
  }
  return JSON.stringify(payload)
}

export function serializeProjectFile(draft: Draft): string {
  const payload: ProjectFile = {
    format: PROJECT_FORMAT,
    version: PROJECT_SCHEMA_VERSION,
    draft,
  }
  return JSON.stringify(payload, null, 2)
}

function getOwnProtoEntry(
  value: unknown
): { present: true; value: unknown } | { present: false } {
  if (!isPlainRecord(value) || !Object.hasOwn(value, "__proto__")) {
    return { present: false }
  }
  return {
    present: true,
    value: Object.getOwnPropertyDescriptor(value, "__proto__")?.value,
  }
}

function hasAnyOwnProtoKey(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some(hasAnyOwnProtoKey)
  }
  if (!isPlainRecord(value)) return false
  if (Object.hasOwn(value, "__proto__")) return true
  for (const key of Object.keys(value)) {
    if (hasAnyOwnProtoKey(value[key])) return true
  }
  return false
}

type RawDraftProtoReport =
  | { kind: "schema-invalid" }
  | {
      kind: "checked"
      tokenProtoCount: number
      hasSurfacePlansProto: boolean
    }

// Zod 4's z.record / z.partialRecord silently skip own "__proto__" keys rather
// than passing them through to post-parse validation. Inspect the raw JSON
// object so "__proto__" is handled consistently with constructor/prototype.
function inspectRawDraftProtoKeys(rawJson: unknown): RawDraftProtoReport {
  if (!isPlainRecord(rawJson) || !isPlainRecord(rawJson.draft)) {
    return { kind: "schema-invalid" }
  }
  const rawDraft = rawJson.draft
  let tokenProtoCount = 0
  let hasSurfacePlansProto = false

  const rawTokenMaps: unknown[] = []
  if (isPlainRecord(rawDraft.edits)) {
    rawTokenMaps.push(rawDraft.edits.light, rawDraft.edits.dark)
  }
  if (
    isPlainRecord(rawDraft.source) &&
    rawDraft.source.kind === "imported" &&
    isPlainRecord(rawDraft.source.theme)
  ) {
    rawTokenMaps.push(rawDraft.source.theme.light, rawDraft.source.theme.dark)
  }
  for (const map of rawTokenMaps) {
    const entry = getOwnProtoEntry(map)
    if (entry.present) {
      if (typeof entry.value !== "string") return { kind: "schema-invalid" }
      tokenProtoCount++
    }
  }

  if (rawDraft.surfacePlans !== undefined) {
    if (!isPlainRecord(rawDraft.surfacePlans)) return { kind: "schema-invalid" }
    const surfacePlansProto = getOwnProtoEntry(rawDraft.surfacePlans)
    if (surfacePlansProto.present) {
      if (
        !draftSurfacePlansSchema.safeParse(surfacePlansProto.value).success ||
        hasAnyOwnProtoKey(surfacePlansProto.value)
      ) {
        return { kind: "schema-invalid" }
      }
      hasSurfacePlansProto = true
    }
    for (const key of Object.keys(rawDraft.surfacePlans)) {
      if (key === "__proto__") continue
      if (hasAnyOwnProtoKey(rawDraft.surfacePlans[key])) {
        return { kind: "schema-invalid" }
      }
    }
  }

  return { kind: "checked", tokenProtoCount, hasSurfacePlansProto }
}

function parseDraftEnvelope(
  text: string,
  schema: typeof projectFileSchema | typeof storedDraftEnvelopeSchema,
  errors: { json: string; schema: string }
):
  | {
      ok: true
      draft: Draft
      protoReport: Extract<RawDraftProtoReport, { kind: "checked" }>
    }
  | { ok: false; error: string } {
  let rawJson: unknown
  try {
    rawJson = JSON.parse(text)
  } catch {
    return { ok: false, error: errors.json }
  }
  const parsed = schema.safeParse(rawJson)
  if (!parsed.success) return { ok: false, error: errors.schema }
  const protoReport = inspectRawDraftProtoKeys(rawJson)
  if (protoReport.kind === "schema-invalid") {
    return { ok: false, error: errors.schema }
  }
  return { ok: true, draft: parsed.data.draft, protoReport }
}

function createDraftThemePairs(draft: Draft): {
  edits: Theme
  source: DraftSource
  pairs: [from: Theme, to: Theme][]
} {
  const edits: Theme = { light: {}, dark: {} }
  const pairs: [from: Theme, to: Theme][] = [[draft.edits, edits]]
  if (draft.source.kind === "imported") {
    const theme: Theme = { light: {}, dark: {} }
    pairs.push([draft.source.theme, theme])
    return { edits, source: { kind: "imported", theme }, pairs }
  }
  return { edits, source: draft.source, pairs }
}

export type ParseProjectResult =
  { ok: true; draft: Draft } | { ok: false; error: string }

export function parseProjectFile(
  text: string,
  options: DraftValidationOptions
): ParseProjectResult {
  const { knownPalettes, browserCheck } = options

  const envelope = parseDraftEnvelope(text, projectFileSchema, {
    json: "Invalid JSON syntax in project file.",
    schema: "Invalid Themattic project format, schema, or unsupported version.",
  })
  if (!envelope.ok) return envelope

  const { draft, protoReport } = envelope
  if (protoReport.hasSurfacePlansProto) {
    return {
      ok: false,
      error: "Unknown Surface plan palette “__proto__”.",
    }
  }
  if (protoReport.tokenProtoCount > 0) {
    return {
      ok: false,
      error: "Invalid or unsafe CSS declaration for --__proto__.",
    }
  }

  const { source } = draft
  if (source.kind === "imported") {
    if (!hasAnyToken(source.theme)) {
      return {
        ok: false,
        error: "Imported project theme contains no CSS tokens.",
      }
    }
  } else if (!options.knownThemes.has(source.name)) {
    return {
      ok: false,
      error: `Unknown preset theme “${source.name}”.`,
    }
  }

  if (draft.palette && !knownPalettes.has(draft.palette)) {
    return {
      ok: false,
      error: `Unknown palette “${draft.palette}”.`,
    }
  }

  if (draft.surfacePlans) {
    for (const key of Object.keys(draft.surfacePlans)) {
      if (key !== DEFAULT_SURFACE_PLAN_KEY && !knownPalettes.has(key)) {
        return {
          ok: false,
          error: `Unknown Surface plan palette “${key}”.`,
        }
      }
    }
  }

  const {
    edits: normalizedEdits,
    source: normalizedSource,
    pairs: themePairs,
  } = createDraftThemePairs(draft)

  for (const [sourceTheme, targetTheme] of themePairs) {
    for (const m of modes) {
      for (const [k, v] of Object.entries(sourceTheme[m])) {
        if (!isValidTokenKey(k) || !isSafeCssValue(v)) {
          return {
            ok: false,
            error: `Invalid or unsafe CSS declaration for --${k}.`,
          }
        }
        const checked = validateTokenValue(k, v, { browserCheck })
        if (checked === undefined) {
          return {
            ok: false,
            error: `Invalid CSS value for --${k}.`,
          }
        }
        targetTheme[m][k] = checked
      }
    }
  }

  return {
    ok: true,
    draft: {
      ...draft,
      source: normalizedSource,
      edits: normalizedEdits,
    },
  }
}

export type ParseStoredDraftResult =
  | { kind: "ok"; draft: Draft }
  | {
      kind: "sanitized"
      draft: Draft
      prunedTokens: string[]
      resetUnknownPalette: boolean
    }
  | { kind: "corrupt"; reason: string }

export function parseStoredDraft(
  raw: string,
  options: DraftValidationOptions
): ParseStoredDraftResult {
  const { knownPalettes, browserCheck } = options

  const envelope = parseDraftEnvelope(raw, storedDraftEnvelopeSchema, {
    json: "Malformed JSON in saved draft.",
    schema: "Incompatible or corrupt saved draft version.",
  })
  if (!envelope.ok) return { kind: "corrupt", reason: envelope.error }

  const { draft, protoReport } = envelope
  const { source } = draft
  if (source.kind === "preset" && !options.knownThemes.has(source.name)) {
    return {
      kind: "corrupt",
      reason: `Saved draft references unknown theme “${source.name}”.`,
    }
  }

  let resetUnknownPalette = protoReport.hasSurfacePlansProto
  let nextPalette = draft.palette
  if (nextPalette && !knownPalettes.has(nextPalette)) {
    nextPalette = ""
    resetUnknownPalette = true
  }

  let nextSurfacePlans = draft.surfacePlans
  if (nextSurfacePlans) {
    const filtered: Record<string, DraftSurfacePlans> = {}
    for (const [key, surfacePlan] of Object.entries(nextSurfacePlans)) {
      if (key === DEFAULT_SURFACE_PLAN_KEY || knownPalettes.has(key)) {
        filtered[key] = surfacePlan
      } else {
        resetUnknownPalette = true
      }
    }
    nextSurfacePlans = Object.keys(filtered).length > 0 ? filtered : undefined
  }

  const prunedTokens: string[] = Array.from(
    { length: protoReport.tokenProtoCount },
    () => "__proto__"
  )
  const {
    edits: sanitizedEdits,
    source: sanitizedSource,
    pairs: themePairs,
  } = createDraftThemePairs(draft)

  for (const [sourceTheme, targetTheme] of themePairs) {
    for (const m of modes) {
      for (const [k, v] of Object.entries(sourceTheme[m])) {
        const checked = validateTokenValue(k, v, { browserCheck })
        if (checked !== undefined) {
          targetTheme[m][k] = checked
        } else {
          prunedTokens.push(k)
        }
      }
    }
  }

  if (
    sanitizedSource.kind === "imported" &&
    !hasAnyToken(sanitizedSource.theme)
  ) {
    return {
      kind: "corrupt",
      reason: "Saved imported theme has no valid CSS declarations remaining.",
    }
  }

  const nextDraft: Draft = {
    source: sanitizedSource,
    palette: nextPalette,
    mode: draft.mode,
    edits: sanitizedEdits,
    ...(draft.links ? { links: draft.links } : {}),
    ...(nextSurfacePlans ? { surfacePlans: nextSurfacePlans } : {}),
  }

  if (prunedTokens.length > 0 || resetUnknownPalette) {
    return {
      kind: "sanitized",
      draft: nextDraft,
      prunedTokens,
      resetUnknownPalette,
    }
  }

  return { kind: "ok", draft: nextDraft }
}

export function truncateRecoveryPayload(raw: string): string {
  // Fast path: every UTF-16 code unit encodes to at most 3 UTF-8 bytes
  // (a valid surrogate pair uses 2 code units for 4 bytes = 2 bytes/unit).
  if (raw.length * 3 <= MAX_RECOVERY_PAYLOAD_BYTES) return raw

  let bytes = 0
  let i = 0
  while (i < raw.length) {
    const code = raw.charCodeAt(i)
    let unitCount = 1
    let charBytes: number
    if (code <= 0x7f) {
      charBytes = 1
    } else if (code <= 0x7ff) {
      charBytes = 2
    } else if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < raw.length &&
      raw.charCodeAt(i + 1) >= 0xdc00 &&
      raw.charCodeAt(i + 1) <= 0xdfff
    ) {
      unitCount = 2
      charBytes = 4
    } else {
      charBytes = 3
    }
    if (bytes + charBytes > MAX_RECOVERY_PAYLOAD_BYTES) {
      return raw.slice(0, i)
    }
    bytes += charBytes
    i += unitCount
  }
  return raw
}

export function countDraftEdits(draft: Draft): number {
  const editTokens =
    Object.keys(draft.edits.light).length + Object.keys(draft.edits.dark).length
  const surfacePlanCount = draft.surfacePlans
    ? Object.keys(draft.surfacePlans).length
    : 0
  return editTokens + Number(Boolean(draft.palette)) + surfacePlanCount
}
