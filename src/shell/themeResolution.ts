import { profilesSchema } from "@themattic/theme"
import profileData from "../generated/profiles.json" with { type: "json" }
import {
  collectionNames,
  type CollectionThemeName,
} from "../collection/collectionMeta.ts"

type CatalogProfiles = ReturnType<typeof profilesSchema.parse>

export const catalogProfiles: Readonly<CatalogProfiles> =
  profilesSchema.parse(profileData)

type PartitionedPresetNames = {
  readonly themeNameSet: ReadonlySet<string>
  readonly featured: readonly CollectionThemeName[]
  readonly originals: readonly string[]
}

export function partitionPresetNames(
  themeNames: readonly string[],
  defaultThemeName: string
): PartitionedPresetNames {
  const themeNameSet = new Set<string>(themeNames)
  const featured = collectionNames.filter((name) => themeNameSet.has(name))
  const featuredSet = new Set<string>(featured)
  const originals = themeNames
    .filter((name) => !featuredSet.has(name))
    .sort((a, b) =>
      a === defaultThemeName
        ? -1
        : b === defaultThemeName
          ? 1
          : a.localeCompare(b)
    )
  return { themeNameSet, featured, originals }
}
