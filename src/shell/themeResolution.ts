import {
  profilesSchema,
  resolveTheme,
  seedPlans,
  shouldStripZoneDefault,
  type DraftRecipe,
  type DraftSource,
  type Mode,
  type Plan,
  type Plans,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { needsMode } from "../editor.ts"
import collectionMeta from "../generated/collection.json" with { type: "json" }
import profileData from "../generated/profiles.json" with { type: "json" }

export const MODES = ["light", "dark"] as const

export const IMPORTED_THEME_LABEL = "Imported"

/** Display name of what a **Draft** starts from: its **Preset**, or the imported **Theme**. */
export function draftThemeLabel(source: DraftSource): string {
  return source.kind === "preset" ? source.name : IMPORTED_THEME_LABEL
}

export type CollectionThemeName = keyof typeof collectionMeta

export type CatalogProfiles = ReturnType<typeof profilesSchema.parse>
export type CatalogProfile = CatalogProfiles[string]

export const catalogProfiles: Readonly<CatalogProfiles> =
  profilesSchema.parse(profileData)

const collectionNames: readonly CollectionThemeName[] = Object.keys(
  collectionMeta
).filter((name): name is CollectionThemeName =>
  Object.hasOwn(collectionMeta, name)
)

const LITERAL_COLOR_RE = /^(#|lch\(|oklch\(|rgb[ab]?\(|hsl)/i
const PALETTE_STRIP_TOKEN_RE =
  /^tm-.*-(hover|border|fill|primary|foreground|edge|base|focus|color)$/
const PALETTE_STRIP_LAYERS = [
  "tm-layer-content",
  "tm-layer-base-shadow",
  "tm-layer-base-border",
] as const

export type PartitionedPresetNames = {
  readonly themeNameSet: ReadonlySet<string>
  readonly featured: readonly CollectionThemeName[]
  readonly originals: readonly string[]
}

/**
 * Partitions preset names into curated gallery Covers (`featured`, preserving
 * `collection.json` order) and remaining presets (`originals`, Linear first).
 */
export function partitionPresetNames(
  themeNames: readonly string[]
): PartitionedPresetNames {
  const themeNameSet = new Set<string>(themeNames)
  const featured = collectionNames.filter((name) => themeNameSet.has(name))
  const featuredSet = new Set<string>(featured)
  const originals = themeNames
    .filter((name) => !featuredSet.has(name))
    .sort((a, b) =>
      a === "Linear" ? -1 : b === "Linear" ? 1 : a.localeCompare(b)
    )
  return { themeNameSet, featured, originals }
}

/**
 * Derives the working base Theme from a Preset or imported Theme by applying
 * preset radius linking (when `--radius` is edited on a Preset, never on an
 * imported Theme) and layering an optional Palette while stripping conflicting
 * literal color tokens.
 */
export function applyRadiusAndPalette({
  source,
  imported,
  radiusEdit,
  paletteColors,
}: {
  source: Theme
  imported: boolean
  radiusEdit: string | undefined
  paletteColors: Theme | undefined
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
    for (const m of MODES) {
      for (const key of Object.keys(next[m])) {
        if (key.startsWith("tm-zone-")) delete next[m][key]
        if (
          PALETTE_STRIP_TOKEN_RE.test(key) &&
          LITERAL_COLOR_RE.test(next[m][key])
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

export type ResolvedStudioTheme = {
  readonly base: Theme
  readonly seeds: Plans
  readonly plans: Plans
  readonly contextual: boolean
  readonly enabled: boolean
  readonly theme: Theme
  readonly actual: Tokens
  readonly otherMode: Mode
}

/**
 * Full pure Studio theme resolution pipeline: radius/palette layering,
 * contextual Surface plan seeding + recipe overlay, dark-mode isolation for
 * mode-specific light edits, and flattened active-mode token map.
 */
export function resolveStudioTheme({
  source,
  imported,
  edits,
  paletteColors,
  profile,
  recipe,
  mode,
}: {
  source: Theme
  imported: boolean
  edits: Theme
  paletteColors: Theme | undefined
  profile: CatalogProfile | undefined
  recipe: DraftRecipe | undefined
  mode: Mode
}): ResolvedStudioTheme {
  const base = applyRadiusAndPalette({
    source,
    imported,
    radiusEdit: edits.light.radius,
    paletteColors,
  })
  const seeds = seedPlans(base, profile)
  const plans: Plans = {
    light: { ...seeds.light, ...recipe?.light },
    dark: { ...seeds.dark, ...recipe?.dark },
  }
  const contextual = Boolean(profile)
  const enabled = recipe?.enabled ?? contextual

  const resolved = resolveTheme(base, edits, enabled ? plans : null)
  for (const k of Object.keys(edits.light)) {
    if (needsMode(k) && !Object.hasOwn(resolved.dark, k)) {
      resolved.dark[k] =
        enabled && shouldStripZoneDefault(k, base.light)
          ? "initial"
          : base.light[k] || "initial"
    }
  }

  const actual: Tokens = Object.fromEntries(
    Object.entries(
      mode === "light"
        ? resolved.light
        : { ...resolved.light, ...resolved.dark }
    ).filter(([, value]) => value !== "initial")
  )

  return {
    base,
    seeds,
    plans,
    contextual,
    enabled,
    theme: resolved,
    actual,
    otherMode: mode === "light" ? "dark" : "light",
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a === "number" && typeof b === "number") {
    return Number.isNaN(a) && Number.isNaN(b)
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameValue(item, b[i]))
    )
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined)
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined)
  if (keysA.length !== keysB.length) return false
  return keysA.every((k) => Object.hasOwn(b, k) && sameValue(a[k], b[k]))
}

/**
 * Structural equality for two **Surface** color plans, independent of plain
 * object key order and ignoring derived `curve` metadata.
 */
export function samePlan(a: Plan, b: Plan): boolean {
  const { curve: _a, ...restA } = a
  const { curve: _b, ...restB } = b
  return sameValue(restA, restB)
}

/**
 * Determines which mode map receives writes and resets for a token edit:
 * mode-specific tokens, tokens owned by `source.dark`, and tokens already
 * carrying a `.dark` override (`edits.dark`) target the active `mode`; all
 * other shared geometry/typography tokens live in `"light"`.
 */
export function tokenTargetMode(
  key: string,
  mode: Mode,
  sourceDark: Readonly<Tokens>,
  editsDark: Readonly<Tokens>
): Mode {
  return needsMode(key) ||
    Object.hasOwn(sourceDark, key) ||
    Object.hasOwn(editsDark, key)
    ? mode
    : "light"
}

/**
 * Merges incoming CSS tokens into existing Draft `edits`, folding redundant
 * identical `.dark` values for shared non-mode tokens into `light` while
 * keeping distinct or `.dark`-only overrides editable per mode.
 */
export function mergeImportedEdits({
  prevEdits,
  incoming,
  sourceDark,
}: {
  prevEdits: Theme
  incoming: Theme
  sourceDark: Readonly<Tokens>
}): Theme {
  const light = { ...prevEdits.light, ...incoming.light }
  const dark = { ...prevEdits.dark }
  for (const [key, value] of Object.entries(incoming.dark)) {
    if (
      !needsMode(key) &&
      !Object.hasOwn(sourceDark, key) &&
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

/**
 * Merges a partial recipe update into the Draft's `recipes` map, pruning any
 * mode plan identical to its baseline seed (ignoring derived `curve`) and
 * dropping the recipe entry altogether when it matches default `contextual`.
 */
export function diffRecipe({
  prevRecipes,
  palette,
  changes,
  contextual,
  seeds,
}: {
  prevRecipes: Record<string, DraftRecipe> | undefined
  palette: string
  changes: Partial<DraftRecipe>
  contextual: boolean
  seeds: Plans
}): Record<string, DraftRecipe> | undefined {
  const recipeId = palette || "default"
  const prevRecipe = prevRecipes?.[recipeId]
  const prevEnabled = prevRecipe?.enabled ?? contextual
  const nextRecipes: Record<string, DraftRecipe> = { ...prevRecipes }
  const next: DraftRecipe = { enabled: prevEnabled, ...prevRecipe, ...changes }

  for (const m of MODES) {
    const changed = next[m]
    if (!changed) continue
    const { curve: _curve, ...values } = changed
    if (samePlan(values, seeds[m])) {
      delete next[m]
    } else {
      next[m] = values
    }
  }

  if (next.enabled === contextual && !next.dark && !next.light) {
    delete nextRecipes[recipeId]
  } else {
    nextRecipes[recipeId] = next
  }

  return Object.keys(nextRecipes).length ? nextRecipes : undefined
}
