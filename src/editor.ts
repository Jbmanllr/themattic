import {
  SPACING_GROUPS,
  glassScope,
  paintTargets,
  type CssBrowserCheck,
  type DraftSource,
  type SpacingGroup,
  type Theme,
  type Tokens,
} from "@themattic/theme"

export { SPACING_GROUPS, type SpacingGroup }

export const IMPORTED_THEME_LABEL = "Imported"

/** Display name of what a **Draft** starts from: its **Preset**, or the imported **Theme**. */
export function draftThemeLabel(source: DraftSource): string {
  return source.kind === "preset" ? source.name : IMPORTED_THEME_LABEL
}

export const empty = (): Theme => ({ light: {}, dark: {} })
export const suffix = (s: string) => (s === "default" ? "" : "-" + s)

export type SpacingAxis = "x" | "y"

export function spacingAxisKey(group: SpacingGroup, axis: SpacingAxis): string {
  return `tm-${group}-${axis}`
}

export const SPACING_AXIS_KEYS: readonly string[] = SPACING_GROUPS.flatMap(
  (group) => [spacingAxisKey(group, "x"), spacingAxisKey(group, "y")]
)

const GLASS_SUFFIXES = ["filter", "blur", "opacity"] as const

export function glassTokenKeys(prefix: string): readonly string[] {
  return GLASS_SUFFIXES.map((part) => prefix + part)
}

const glassOpacityKeys: ReadonlySet<string> = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass ? [glass.prefix + "opacity"] : []
  })
)

function isGlassTint(k: string): boolean {
  return (
    k.endsWith("-opacity") &&
    (glassOpacityKeys.has(k) || /^tm-(control|surface|finish)-opacity$/.test(k))
  )
}

export function hasActiveGlass(
  tokens: Tokens,
  prefixes: readonly string[]
): boolean {
  return prefixes.some((prefix) => {
    const filter = tokens[prefix + "filter"]
    const opacity = tokens[prefix + "opacity"]
    return (
      (Boolean(filter) && filter !== "none" && filter !== "initial") ||
      (Boolean(opacity) && parseFloat(opacity) < 100)
    )
  })
}

export function hasActiveMaterial(tokens: Tokens): boolean {
  return Object.entries(tokens).some(
    ([k, v]) =>
      (k.endsWith("-image") && v !== "none") ||
      (isGlassTint(k) && parseFloat(v) < 100)
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    (typeof value === "object" || typeof value === "function") && value !== null
  )
}

/**
 * Thin Studio browser capability adapter for `@themattic/theme` CSS validation
 * (`CSS.supports` and declaration-safety probing via a detached `<span>`).
 */
export const browserCssCheck: CssBrowserCheck = {
  probeDeclaration(value: string): boolean {
    const doc: unknown = Reflect.get(globalThis, "document")
    if (!isRecord(doc) || typeof doc.createElement !== "function") return true
    const el: unknown = Reflect.apply(doc.createElement, doc, ["span"])
    if (!isRecord(el) || !isRecord(el.style)) return true
    const style = el.style
    if (typeof style.getPropertyValue !== "function") return true
    style.cssText = "--probe:" + value + ";--end:1"
    return (
      Reflect.apply(style.getPropertyValue, style, ["--end"]) === "1" &&
      Boolean(Reflect.apply(style.getPropertyValue, style, ["--probe"]))
    )
  },
  supportsProperty(prop: string, value: string): boolean {
    const cssObj: unknown = Reflect.get(globalThis, "CSS")
    if (!isRecord(cssObj) || typeof cssObj.supports !== "function") return true
    return Boolean(Reflect.apply(cssObj.supports, cssObj, [prop, value]))
  },
}
