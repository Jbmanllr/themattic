import {
  dots,
  glassScope,
  needsMode,
  paintTargets,
  type CssBrowserCheck,
  type DraftSource,
  type Mode,
  type Theme,
  type Tokens,
} from "@themattic/theme"

export const IMPORTED_THEME_LABEL = "Imported"

/** Display name of what a **Draft** starts from: its **Preset**, or the imported **Theme**. */
export function draftThemeLabel(source: DraftSource): string {
  return source.kind === "preset" ? source.name : IMPORTED_THEME_LABEL
}

export const empty = (): Theme => ({ light: {}, dark: {} })
export const suffix = (s: string) => (s === "default" ? "" : "-" + s)

export const SPACING_GROUPS = ["spacing", "padding", "gap"] as const
export type SpacingGroup = (typeof SPACING_GROUPS)[number]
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

export function activeEditedKeys(
  edits: Theme,
  mode: Mode,
  darkOwned?: Readonly<Tokens>
): Set<string> {
  if (mode === "light") return new Set(Object.keys(edits.light))
  return new Set([
    ...Object.keys(edits.light).filter(
      (k) => !needsMode(k) && !(darkOwned && Object.hasOwn(darkOwned, k))
    ),
    ...Object.keys(edits.dark),
  ])
}

export function normalizeTokenChanges(
  changes: Record<string, string>,
  currentActual: Readonly<Tokens>
): Record<string, string> {
  if (
    !Object.hasOwn(changes, "tm-page-image") ||
    Object.hasOwn(changes, "tm-page-period")
  ) {
    return changes
  }
  const pageImage = changes["tm-page-image"]
  if (pageImage === "" || pageImage === "none") {
    return { ...changes, "tm-page-period": "" }
  }
  if (pageImage === dots && !currentActual["tm-page-period"]) {
    return { ...changes, "tm-page-period": "4px" }
  }
  return changes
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
