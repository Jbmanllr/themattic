import foundation from "./foundation.json" with { type: "json" }
import palettes from "./palettes.json" with { type: "json" }
import zoneDefaultsData from "./zone-defaults.json" with { type: "json" }

export type { Mode, Theme, Tokens } from "./types.ts"
export * from "./paintTargets.ts"
export * from "./finishes.ts"
export * from "./model.ts"
export * from "./profiles.ts"
export * from "./color.ts"
export * from "./chroma.ts"
export * from "./colorTheme.ts"
export * from "./project.ts"
export * from "./contrast/index.ts"

export { foundation, palettes }
export const { zoneDefaults, zoneRoles, zoneOverrides } = zoneDefaultsData
