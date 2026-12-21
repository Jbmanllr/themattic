import collectionMeta from "../generated/collection.json" with { type: "json" }

export type CollectionThemeName = keyof typeof collectionMeta

export const collectionNames: readonly CollectionThemeName[] = Object.keys(
  collectionMeta
).filter((name): name is CollectionThemeName =>
  Object.hasOwn(collectionMeta, name)
)
