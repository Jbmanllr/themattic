import {
  DEFAULT_RECIPE_ID,
  modes,
  otherMode,
  profilesSchema,
  resolveTheme,
  samePlan,
  seedPlans,
  shouldStripZoneDefault,
  type DraftRecipe,
  type Mode,
  type SurfacePlans,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { needsMode } from "../editor.ts"
import profileData from "../generated/profiles.json" with { type: "json" }
import { collectionNames, type CollectionThemeName } from "../collectionMeta.ts"

export type CatalogProfiles = ReturnType<typeof profilesSchema.parse>
export type CatalogProfile = CatalogProfiles[string]

export const catalogProfiles: Readonly<CatalogProfiles> =
  profilesSchema.parse(profileData)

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

function applyRadiusAndPalette({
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
    for (const m of modes) {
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
  readonly seeds: SurfacePlans
  readonly plans: SurfacePlans
  readonly contextual: boolean
  readonly enabled: boolean
  readonly theme: Theme
  readonly actual: Tokens
  readonly otherMode: Mode
}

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
  const plans: SurfacePlans = {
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
    otherMode: otherMode(mode),
  }
}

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
  seeds: SurfacePlans
}): Record<string, DraftRecipe> | undefined {
  const recipeId = palette || DEFAULT_RECIPE_ID
  const prevRecipe = prevRecipes?.[recipeId]
  const prevEnabled = prevRecipe?.enabled ?? contextual
  const nextRecipes: Record<string, DraftRecipe> = { ...prevRecipes }
  const next: DraftRecipe = { enabled: prevEnabled, ...prevRecipe, ...changes }

  for (const m of modes) {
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
