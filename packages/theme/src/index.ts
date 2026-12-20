import foundation from "./foundation.json" with { type: "json" }
import zoneDefaultsData from "./zone-defaults.json" with { type: "json" }

export {
  modes,
  NO_SHADOW,
  otherMode,
  type Color,
  type Mode,
  type Theme,
  type Tokens,
} from "./types.ts"
export { defaultPalette } from "./defaultPalette.ts"
export {
  glassScope,
  paintTargetByKey,
  paintTargets,
  requirePaintTarget,
  resolvePaint,
  swatch,
  type PaintTarget,
} from "./paintTargets.ts"
export {
  arc,
  bars,
  dots,
  finishValues,
  frost,
  glass,
  gradientBars,
} from "./finishes.ts"
export {
  colorKeys,
  colorPairs,
  foregroundOf,
  presetToken,
  sizes,
  titleOf,
  type ControlSize,
} from "./model.ts"
export {
  EXPORT_COLOR_FORMATS,
  formatExportColor,
  formatOklch,
  formatPaintedHex,
  isOutOfSrgbGamut,
  parseCssColor,
  resolveVarExpr,
  sameColor,
  toExportedSrgb,
  toPaintedSrgb,
  toPaintedSrgbWithGamut,
  type ColorInput,
  type ExportColorFormat,
} from "./color.ts"
export {
  compile,
  compute,
  cssVal,
  difference,
  fromCss,
  getRule,
  labels,
  matrix,
  origins,
  parent,
  planSchema,
  roleToKebab,
  roles,
  setRule,
  sources,
  surfaces,
  zones,
  type Origin,
  type Plan,
  type Role,
  type Row,
  type Rule,
  type Surface,
} from "./chroma.ts"
export {
  backdropRules,
  flatten,
  profilesSchema,
  resolveTheme,
  seedPlans,
  shouldStripZoneDefault,
  type Plans,
} from "./colorTheme.ts"
export {
  DEFAULT_RECIPE_ID,
  consumerTheme,
  countDraftEdits,
  isSafeCssValue,
  isValidTokenKey,
  parseProjectFile,
  parseStoredDraft,
  serializeConsumerThemeCss,
  serializeProjectFile,
  serializeStoredDraft,
  serializeThemeCss,
  studioOnlyTokens,
  themeCatalogSchema,
  themeSchema,
  truncateRecoveryPayload,
  type Draft,
  type DraftRecipe,
  type DraftSource,
} from "./project.ts"
export {
  auditGeneratedMode,
  auditSurfaceRow,
  auditTokensMode,
  solveGeneratedFixAll,
  solveGeneratedPairFix,
  solveTokensFixAll,
  solveTokensPairFix,
  summarizeDtcg,
  type ContrastAffectedPair,
  type ContrastColorChange,
  type ContrastPairResult,
  type ContrastUnsolvedItem,
  type GeneratedContrastAudit,
  type TokensContrastAudit,
} from "./contrast/index.ts"

export { foundation }
export const { zoneRoles } = zoneDefaultsData
