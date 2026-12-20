import type { CssBrowserCheck } from "@themattic/theme"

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
