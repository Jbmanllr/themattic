import { z } from "zod"
import { planSchema } from "./chroma.ts"
import type { Mode, Theme, Tokens } from "./types.ts"

export const PROJECT_FORMAT = "themattic.project"
export const DRAFT_SCHEMA_VERSION = 1
export const PROJECT_SCHEMA_VERSION = 1

const MAX_RECOVERY_PAYLOAD_BYTES = 256 * 1024

const modes = ["light", "dark"] as const satisfies readonly Mode[]

const tokensSchema = z.record(z.string(), z.string())

export const themeSchema = z.strictObject({
  light: tokensSchema,
  dark: tokensSchema,
})

/** **Preset** and **Palette** catalogs keyed by display name. */
export const themeCatalogSchema = z.record(z.string(), themeSchema)

const draftRecipeSchema = z.strictObject({
  enabled: z.boolean(),
  light: planSchema.optional(),
  dark: planSchema.optional(),
})
export type DraftRecipe = z.infer<typeof draftRecipeSchema>

const draftLinksSchema = z.strictObject({
  spacing: z.boolean().optional(),
  padding: z.boolean().optional(),
  gap: z.boolean().optional(),
})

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
  recipes: z.record(z.string(), draftRecipeSchema).optional(),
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

const FORBIDDEN_TOKEN_KEYS = new Set(["__proto__", "constructor", "prototype"])

/**
 * Valid public CSS custom-property name (stripped of leading `--`).
 * Rejects Core-internal `_tm-*` (contains `_`), Studio-only `studio-*` keys,
 * and Object prototype keys (`__proto__`, `constructor`, `prototype`).
 */
export function isValidTokenKey(key: string): boolean {
  return (
    !FORBIDDEN_TOKEN_KEYS.has(key) &&
    /^[a-z0-9-]+$/.test(key) &&
    !key.startsWith("studio-") &&
    !key.startsWith("_tm-")
  )
}

/**
 * Pure-JS safe CSS declaration value check (zero DOM globals).
 * Rejects declaration breaks, blocks, at-rules, comments, `url()`,
 * `image-set()`, `src()`, `expression()`, `!important`, escapes, control
 * characters, and unbalanced quotes/brackets/parentheses that could leak into
 * following declarations.
 */
export function isSafeCssValue(raw: string): boolean {
  const value = raw.trim()
  if (!value) return false
  if (
    /[;{}@<>!\\]|(?:url|image-set|src|expression)\s*\(|javascript\s*:|\/\*|\*\//i.test(
      value
    )
  ) {
    return false
  }
  const stack: ("(" | "[")[] = []
  let quote: '"' | "'" | null = null
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if ((code <= 0x1f && code !== 0x09) || code === 0x7f) return false
    const ch = value[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === "(" || ch === "[") {
      stack.push(ch)
    } else if (ch === ")") {
      if (stack.pop() !== "(") return false
    } else if (ch === "]") {
      if (stack.pop() !== "[") return false
    }
  }
  return quote === null && stack.length === 0
}

export type TokenValidator = (key: string, value: string) => string | undefined

export type DraftValidationOptions = {
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
  validateToken?: TokenValidator
}

function defaultValidateToken(key: string, value: string): string | undefined {
  if (!isValidTokenKey(key) || !isSafeCssValue(value)) return undefined
  return value.trim()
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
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
      hasRecipeProto: boolean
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
  let hasRecipeProto = false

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

  if (rawDraft.recipes !== undefined) {
    if (!isPlainRecord(rawDraft.recipes)) return { kind: "schema-invalid" }
    const recipeProto = getOwnProtoEntry(rawDraft.recipes)
    if (recipeProto.present) {
      if (
        !draftRecipeSchema.safeParse(recipeProto.value).success ||
        hasAnyOwnProtoKey(recipeProto.value)
      ) {
        return { kind: "schema-invalid" }
      }
      hasRecipeProto = true
    }
    for (const key of Object.keys(rawDraft.recipes)) {
      if (key === "__proto__") continue
      if (hasAnyOwnProtoKey(rawDraft.recipes[key])) {
        return { kind: "schema-invalid" }
      }
    }
  }

  return { kind: "checked", tokenProtoCount, hasRecipeProto }
}

export type ParseProjectResult =
  { ok: true; draft: Draft } | { ok: false; error: string }

export function parseProjectFile(
  text: string,
  options: DraftValidationOptions
): ParseProjectResult {
  const { knownPalettes } = options
  const validate = options.validateToken ?? defaultValidateToken

  let rawJson: unknown
  try {
    rawJson = JSON.parse(text)
  } catch {
    return { ok: false, error: "Invalid JSON syntax in project file." }
  }

  const parsed = projectFileSchema.safeParse(rawJson)
  if (!parsed.success) {
    return {
      ok: false,
      error:
        "Invalid Themattic project format, schema, or unsupported version.",
    }
  }

  const protoReport = inspectRawDraftProtoKeys(rawJson)
  if (protoReport.kind === "schema-invalid") {
    return {
      ok: false,
      error:
        "Invalid Themattic project format, schema, or unsupported version.",
    }
  }
  if (protoReport.hasRecipeProto) {
    return {
      ok: false,
      error: "Unknown color recipe palette “__proto__”.",
    }
  }
  if (protoReport.tokenProtoCount > 0) {
    return {
      ok: false,
      error: "Invalid or unsafe CSS declaration for --__proto__.",
    }
  }

  const { draft } = parsed.data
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

  if (draft.recipes) {
    for (const key of Object.keys(draft.recipes)) {
      if (key !== "default" && !knownPalettes.has(key)) {
        return {
          ok: false,
          error: `Unknown color recipe palette “${key}”.`,
        }
      }
    }
  }

  const normalizedEdits: Theme = { light: {}, dark: {} }
  const themePairs: [from: Theme, to: Theme][] = [
    [draft.edits, normalizedEdits],
  ]
  let normalizedSource = source
  if (source.kind === "imported") {
    const theme: Theme = { light: {}, dark: {} }
    themePairs.push([source.theme, theme])
    normalizedSource = { kind: "imported", theme }
  }

  for (const [sourceTheme, targetTheme] of themePairs) {
    for (const m of modes) {
      for (const [k, v] of Object.entries(sourceTheme[m])) {
        if (!isValidTokenKey(k) || !isSafeCssValue(v)) {
          return {
            ok: false,
            error: `Invalid or unsafe CSS declaration for --${k}.`,
          }
        }
        const checked = validate(k, v)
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
  const { knownPalettes } = options
  const validate = options.validateToken ?? defaultValidateToken

  let rawJson: unknown
  try {
    rawJson = JSON.parse(raw)
  } catch {
    return { kind: "corrupt", reason: "Malformed JSON in saved draft." }
  }

  const parsed = storedDraftEnvelopeSchema.safeParse(rawJson)
  if (!parsed.success) {
    return {
      kind: "corrupt",
      reason: "Incompatible or corrupt saved draft version.",
    }
  }

  const protoReport = inspectRawDraftProtoKeys(rawJson)
  if (protoReport.kind === "schema-invalid") {
    return {
      kind: "corrupt",
      reason: "Incompatible or corrupt saved draft version.",
    }
  }

  const { draft } = parsed.data
  const { source } = draft
  if (source.kind === "preset" && !options.knownThemes.has(source.name)) {
    return {
      kind: "corrupt",
      reason: `Saved draft references unknown theme “${source.name}”.`,
    }
  }

  let resetUnknownPalette = protoReport.hasRecipeProto
  let nextPalette = draft.palette
  if (nextPalette && !knownPalettes.has(nextPalette)) {
    nextPalette = ""
    resetUnknownPalette = true
  }

  let nextRecipes = draft.recipes
  if (nextRecipes) {
    const filtered: Record<string, DraftRecipe> = {}
    for (const [key, recipe] of Object.entries(nextRecipes)) {
      if (key === "default" || knownPalettes.has(key)) {
        filtered[key] = recipe
      } else {
        resetUnknownPalette = true
      }
    }
    nextRecipes = Object.keys(filtered).length > 0 ? filtered : undefined
  }

  const prunedTokens: string[] = Array.from(
    { length: protoReport.tokenProtoCount },
    () => "__proto__"
  )
  const sanitizedEdits: Theme = { light: {}, dark: {} }
  const themePairs: [from: Theme, to: Theme][] = [[draft.edits, sanitizedEdits]]
  let sanitizedSource = source
  if (source.kind === "imported") {
    const theme: Theme = { light: {}, dark: {} }
    themePairs.push([source.theme, theme])
    sanitizedSource = { kind: "imported", theme }
  }

  for (const [sourceTheme, targetTheme] of themePairs) {
    for (const m of modes) {
      for (const [k, v] of Object.entries(sourceTheme[m])) {
        const checked =
          isValidTokenKey(k) && isSafeCssValue(v) ? validate(k, v) : undefined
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
    ...draft,
    source: sanitizedSource,
    palette: nextPalette,
    edits: sanitizedEdits,
    ...(nextRecipes ? { recipes: nextRecipes } : {}),
  }
  if (!nextRecipes) delete nextDraft.recipes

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
  const recipeCount = draft.recipes ? Object.keys(draft.recipes).length : 0
  return editTokens + Number(Boolean(draft.palette)) + recipeCount
}
