import { profilesSchema } from "@themattic/theme"
import profileData from "../generated/profiles.json" with { type: "json" }

type CatalogProfiles = ReturnType<typeof profilesSchema.parse>

export const catalogProfiles: Readonly<CatalogProfiles> =
  profilesSchema.parse(profileData)

type PartitionedPresetNames<TFeatured extends string = string> = {
  readonly themeNameSet: ReadonlySet<string>
  readonly featured: readonly TFeatured[]
  readonly originals: readonly string[]
}

export function partitionPresetNames<TFeatured extends string = string>(
  themeNames: readonly string[],
  defaultThemeName: string,
  featuredNames: readonly TFeatured[]
): PartitionedPresetNames<TFeatured> {
  const themeNameSet = new Set<string>(themeNames)
  const featured = featuredNames.filter((name) => themeNameSet.has(name))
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
