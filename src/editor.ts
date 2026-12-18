import {
  glassScope,
  isSafeCssValue,
  isValidTokenKey,
  paintTargets,
  type Mode,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import { off } from "./shadows.ts"
import { formatHex, parse } from "culori"

export type { Mode, Theme, Tokens }
export const empty = (): Theme => ({ light: {}, dark: {} })
export const suffix = (s: string) => (s === "default" ? "" : "-" + s)

export function css(t: Theme) {
  const block = (selector: string, vars: Tokens) =>
    selector +
    " {\n" +
    Object.entries(vars)
      .filter(([k]) => isValidTokenKey(k))
      .map(([k, v]) => "  --" + k + ": " + v + ";")
      .join("\n") +
    "\n}\n"
  return block(":root", t.light) + block(".dark", t.dark)
}

export function hex(value: string) {
  const color = parse(value)
  return color ? formatHex(color) : "#808080"
}

type BrowserDomLike = {
  document?: {
    createElement?: (tag: string) => {
      style: {
        cssText: string
        getPropertyValue: (name: string) => string
      }
    }
  }
  CSS?: {
    supports?: (property: string, value: string) => boolean
  }
}

function browserGlobals(): BrowserDomLike {
  return globalThis as BrowserDomLike
}

export function safe(value: string) {
  if (!isSafeCssValue(value)) return false
  if (!/['"()[\]]/.test(value)) return true
  const createElement = browserGlobals().document?.createElement
  if (typeof createElement !== "function") return true
  const probe = createElement.call(browserGlobals().document, "span").style
  probe.cssText = "--probe:" + value + ";--end:1"
  return (
    probe.getPropertyValue("--end") === "1" &&
    !!probe.getPropertyValue("--probe")
  )
}

export function isAxis(k: string) {
  return /^tm-(spacing|padding|gap)-[xy]$/.test(k)
}

const paints = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t)
    return glass
      ? [
          t.key,
          glass.prefix + "filter",
          glass.prefix + "blur",
          glass.prefix + "opacity",
        ]
      : [t.key]
  })
)

export function isGlassTint(k: string) {
  return (
    k.endsWith("-opacity") &&
    (paints.has(k) || /^tm-(control|surface|finish)-opacity$/.test(k))
  )
}

export function needsMode(k: string) {
  return (
    isColorToken(k) ||
    paints.has(k) ||
    /^tm-(?:frame-|finish-|(?:card|dialog)-(?:frame|rule)$|title-rule-|action-height$|page-period$)/.test(
      k
    ) ||
    /^(?:shadow(?:-2xs|-xs|-sm|-md|-lg|-xl|-2xl|-color|-opacity|-blur|-spread|-x|-y|-offset-x|-offset-y)?)$|-shadow$|^tm-(surface|control)-(opacity|filter|blur)$/.test(
      k
    )
  )
}

export function activeEditedKeys(edits: Theme, mode: Mode): Set<string> {
  if (mode === "light") return new Set(Object.keys(edits.light))
  return new Set([
    ...Object.keys(edits.light).filter((k) => !needsMode(k)),
    ...Object.keys(edits.dark),
  ])
}

export function isColorToken(k: string) {
  return /^(tm-zone-|background|foreground|primary|secondary|accent|muted|card|popover|destructive|input|border|ring|chart|sidebar)|-(hover|border|fill|foreground|primary|color)$|^tm-outline-(base|edge|focus)$/.test(
    k
  )
}

function property(k: string) {
  if (k.endsWith("-image")) return "background-image"
  if (k.endsWith("-filter")) return "backdrop-filter"
  if (k === "tm-card-rule" || k === "tm-dialog-rule") return "border-width"
  if (
    /^tm-([a-z-]+-blur|finish-cut|segment-cut|segment-seam|page-period)$/.test(
      k
    )
  )
    return "padding-left"
  if (/^shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?$|^tm-.*-shadow$/.test(k))
    return "box-shadow"
  if (k === "shadow-opacity") return "unitless-opacity"
  if (/^shadow-(?:x|y|blur|spread|offset-x|offset-y)$/.test(k))
    return "padding-left"
  if (k === "tm-field-invalid-border" || k === "tm-field-focus-edge")
    return "border-color"
  if (isColorToken(k)) return "color"
  if (/-opacity$|^tm-outline-(tint|active)$/.test(k)) return "opacity"
  if (/^tm-(dialog|popover|menu|tabs|tabs-vertical)-padding$/.test(k))
    return "padding"
  if (k.endsWith("-focus-offset")) return "outline-offset"
  if (k === "tm-button-press") return "translate"
  if (k === "tm-badge-height") return "height"
  if (k === "tm-link-decoration") return "text-decoration-line"
  if (k === "tm-button-clip") return "background-clip"
  if (/^font-(sans|serif|mono)$|^tm-(heading|action)-font$/.test(k))
    return "font-family"
  if (k === "tm-duration") return "transition-duration"
  if (k === "tm-control-easing") return "transition-timing-function"
  if (/-weight$/.test(k)) return "font-weight"
  if (
    /^tracking-(?:tighter|tight|normal|wide|wider|widest)$|-tracking$/.test(k)
  )
    return "letter-spacing"
  if (/-case$/.test(k)) return "text-transform"
  if (/--line-height$|-leading(?:-(?:xs|sm|lg))?$/.test(k)) return "line-height"
  if (/^text-|-size(?:-(?:xs|sm|lg))?$/.test(k)) return "font-size"
  if (
    /^(?:radius(?:-(?:xs|sm|md|lg|xl|2xl|3xl|4xl))?|spacing)$|-(?:height|radius|padding(?:-end|-y)?|space|gap|width|thumb|inset|edge|svg|ring)(?:-(?:xs|sm|lg))?$/.test(
      k
    )
  )
    return "padding-left"
}

// culori.parse accepts bare hex strings without a leading `#` (e.g. "500", "deadbeef"),
// which are never valid CSS color literals.
const bareHexPattern = /^[0-9a-f]{3,8}$/i

function isCssColorExpression(v: string): boolean {
  const lower = v.toLowerCase()
  if (
    lower === "transparent" ||
    lower === "currentcolor" ||
    lower === "initial" ||
    lower === "inherit"
  ) {
    return true
  }
  if (/(?:var|color-mix|light-dark)\s*\(/i.test(v)) return true
  if (bareHexPattern.test(v)) return false
  return parse(v) !== undefined
}

// Validation is shared by the inspector, CSS import and persisted drafts.
export function tokenValue(k: string, raw: string, fromField = false) {
  if (!isValidTokenKey(k) || !safe(raw)) return
  const prop = property(k)
  let v = raw.trim()
  if (
    /^tm-(?:finish|card|dialog)-frame$/.test(k) &&
    !/^(?:block|none|initial)$/.test(v)
  )
    return
  if (k === "tm-frame-shape" && !/^(auto|square|rounded|cut|initial)$/.test(v))
    return
  if (
    k === "tm-frame-style" &&
    !/^(solid|dashed|dotted|double|initial)$/.test(v)
  )
    return
  if (k === "tm-scale" || k === "tm-control-scale") {
    const global = k === "tm-scale"
    if (global && fromField && !v.endsWith("%")) v += "%"
    if (!/^\d*\.?\d+%?$/.test(v) || global !== v.endsWith("%")) return
    const percent = parseFloat(v) * (global ? 1 : 100)
    if (percent < (global ? 80 : 50) || percent > (global ? 125 : 150)) return
    return v
  }
  if (isAxis(k)) {
    if (v === "initial") return v
    if (fromField && /^\d*\.?\d+$/.test(v)) v += "px"
    return /^\d*\.?\d+(px|rem)$/.test(v) && Number.isFinite(parseFloat(v))
      ? v
      : undefined
  }
  if (/^tm-card-steps(-sm)?$/.test(k))
    return /^\d*\.?\d+$/.test(v) ? v : undefined
  if (/^initial$/i.test(v)) {
    // These are the last value in a var() chain. A CSS-wide reset
    // would invalidate the whole property instead of restoring the preset.
    if (
      /^(radius|spacing|tm-control-(height(-xs|-sm|-lg)?|radius)|tm-(field|action)-padding|tm-focus-(opacity|width)|tm-(switch-(width|height)|thumb)(-sm)?)$/.test(
        k
      )
    )
      return
    return "initial"
  }
  if (prop === "box-shadow" && /^none$/i.test(v)) return off
  if (prop === "unitless-opacity") {
    if (/^(?:\d*\.)?\d+%$/.test(v)) {
      return parseFloat(v) <= 100 ? v : undefined
    }
    if (/^(?:\d*\.)?\d+$/.test(v)) {
      const num = parseFloat(v)
      return num >= 0 && num <= 1 ? v : undefined
    }
    return
  }
  if (fromField && /^\d*\.?\d+$/.test(v)) {
    if (prop === "opacity") v += "%"
    else if (
      prop === "padding" ||
      prop === "padding-left" ||
      prop === "height" ||
      prop === "font-size" ||
      prop === "letter-spacing"
    )
      v += "px"
  }
  if (prop === "opacity" && !/^(?:\d*\.)?\d+%$/.test(v)) return
  if (prop === "opacity" && parseFloat(v) > 100) return
  if ((prop === "color" || prop === "border-color") && !isCssColorExpression(v))
    return
  const cssSupports = browserGlobals().CSS?.supports
  if (prop && typeof cssSupports === "function") {
    if (!cssSupports.call(browserGlobals().CSS, prop, v)) return
  }
  return v
}
