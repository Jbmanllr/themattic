import { profilesSchema } from "@themattic/theme"
import profileData from "../generated/profiles.json" with { type: "json" }
import { collectionNames, type CollectionThemeName } from "../collectionMeta.ts"

export type CatalogProfiles = ReturnType<typeof profilesSchema.parse>
export type CatalogProfile = CatalogProfiles[string]

export const catalogProfiles: Readonly<CatalogProfiles> =
  profilesSchema.parse(profileData)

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
