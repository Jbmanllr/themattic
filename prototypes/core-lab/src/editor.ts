import { glassScope, paintTargets } from "./paintTargets";
import { off } from "./shadows";
import data from "./themes.json";
import foundation from "./foundation.json";
import palettes from "./palettes.json";
import { formatHex, parse } from "culori";

export type Tokens = Record<string, string>;
export type Mode = "light" | "dark";
export type Theme = Record<Mode, Tokens>;
export const themes: Record<string, Theme> = Object.keys(data).length
  ? data
  : {
      Untitled: {
        light: { ...palettes.Neutral.light, ...foundation },
        dark: palettes.Neutral.dark,
      },
    };
export const empty = (): Theme => ({ light: {}, dark: {} });
export const suffix = (s: string) => (s === "default" ? "" : "-" + s);
export function css(t: Theme) {
  const block = (selector: string, vars: Tokens) =>
    selector +
    " {\n" +
    Object.entries(vars)
      .map(([k, v]) => "  --" + k + ": " + v + ";")
      .join("\n") +
    "\n}\n";
  return block(":root", t.light) + block(".dark", t.dark);
}
export function hex(value: string) {
  const color = parse(value);
  return color ? formatHex(color) : "#808080";
}
export function safe(value: string) {
  if (!value.trim() || /[;{}@<>!]|url\s*\(|\/\*|\\/i.test(value)) return false;
  // CSS.supports closes an unfinished function at EOF. A following declaration
  // must still parse separately when this token is inserted in the sheet.
  if (!/['"()[\]]/.test(value)) return true;
  const probe = document.createElement("span").style;
  probe.cssText = "--probe:" + value + ";--end:1";
  return (
    probe.getPropertyValue("--end") === "1" &&
    !!probe.getPropertyValue("--probe")
  );
}

export function isAxis(k: string) {
  return /^tm-(spacing|padding|gap)-[xy]$/.test(k);
}

const paints = new Set(
  paintTargets.flatMap((t) => {
    const glass = glassScope(t);
    return glass
      ? [
          t.key,
          glass.prefix + "filter",
          glass.prefix + "blur",
          glass.prefix + "opacity",
        ]
      : [t.key];
  }),
);
export function isGlassTint(k: string) {
  return (
    k.endsWith("-opacity") &&
    (paints.has(k) || /^tm-(control|surface|finish)-opacity$/.test(k))
  );
}
export function needsMode(k: string) {
  return (
    isColorToken(k) ||
    paints.has(k) ||
    /^tm-(?:frame-|finish-|(?:card|dialog)-(?:frame|rule)$|title-rule-|action-height$|page-period$)/.test(
      k,
    ) ||
    /-shadow$|^tm-(surface|control)-(opacity|filter|blur)$/.test(k)
  );
}
export function isColorToken(k: string) {
  return /^(tm-zone-|background|foreground|primary|secondary|accent|muted|card|popover|destructive|input|border|ring|chart|sidebar)|-(hover|border|fill|foreground|primary|color)$|^tm-outline-(base|edge|focus)$/.test(
    k,
  );
}

function property(k: string) {
  if (k.endsWith("-image")) return "background-image";
  if (k.endsWith("-filter")) return "backdrop-filter";
  if (k === "tm-card-rule" || k === "tm-dialog-rule") return "border-width";
  if (
    /^tm-([a-z-]+-blur|finish-cut|segment-cut|segment-seam|page-period)$/.test(
      k,
    )
  )
    return "padding-left";
  if (/^tm-.*-shadow$/.test(k)) return "box-shadow";
  if (k === "tm-field-invalid-border" || k === "tm-field-focus-edge")
    return "border-color";
  if (isColorToken(k)) return "color";
  if (/-opacity$|^tm-outline-(tint|active)$/.test(k)) return "opacity";
  if (/^tm-(dialog|popover|menu|tabs|tabs-vertical)-padding$/.test(k))
    return "padding";
  if (k.endsWith("-focus-offset")) return "outline-offset";
  if (k === "tm-button-press") return "translate";
  if (k === "tm-badge-height") return "height";
  if (k === "tm-link-decoration") return "text-decoration-line";
  if (k === "tm-button-clip") return "background-clip";
  if (/^font-(sans|serif|mono)$|^tm-(heading|action)-font$/.test(k))
    return "font-family";
  if (k === "tm-duration") return "transition-duration";
  if (k === "tm-control-easing") return "transition-timing-function";
  if (/-weight$/.test(k)) return "font-weight";
  if (/^tracking-normal$|-tracking$/.test(k)) return "letter-spacing";
  if (/-case$/.test(k)) return "text-transform";
  if (/--line-height$|-leading(?:-(?:xs|sm|lg))?$/.test(k))
    return "line-height";
  if (/^text-|-size(?:-(?:xs|sm|lg))?$/.test(k)) return "font-size";
  if (
    /^(radius|spacing)$|-(?:height|radius|padding(?:-end|-y)?|space|gap|width|thumb|inset|edge|svg|ring)(?:-(?:xs|sm|lg))?$/.test(
      k,
    )
  )
    return "padding-left";
}

// Validation is shared by the inspector, CSS import and persisted drafts.
export function tokenValue(k: string, raw: string, fromField = false) {
  if (!/^[a-z0-9-]+$/.test(k) || !safe(raw)) return;
  const prop = property(k);
  let v = raw.trim();
  if (
    /^tm-(?:finish|card|dialog)-frame$/.test(k) &&
    !/^(?:block|none|initial)$/.test(v)
  )
    return;
  if (k === "tm-frame-shape" && !/^(auto|square|rounded|cut|initial)$/.test(v))
    return;
  if (
    k === "tm-frame-style" &&
    !/^(solid|dashed|dotted|double|initial)$/.test(v)
  )
    return;
  if (k === "tm-scale" || k === "tm-control-scale") {
    const global = k === "tm-scale";
    if (global && fromField && !v.endsWith("%")) v += "%";
    if (!/^\d*\.?\d+%?$/.test(v) || global !== v.endsWith("%")) return;
    const percent = parseFloat(v) * (global ? 1 : 100);
    if (percent < (global ? 80 : 50) || percent > (global ? 125 : 150)) return;
    return v;
  }
  if (isAxis(k)) {
    if (v === "initial") return v;
    if (fromField && /^\d*\.?\d+$/.test(v)) v += "px";
    return /^\d*\.?\d+(px|rem)$/.test(v) && Number.isFinite(parseFloat(v))
      ? v
      : undefined;
  }
  if (/^tm-card-steps(-sm)?$/.test(k))
    return /^\d*\.?\d+$/.test(v) ? v : undefined;
  if (/^initial$/i.test(v)) {
    // These are the last value in a var() chain. A CSS-wide reset
    // would invalidate the whole property instead of restoring the preset.
    if (
      /^(radius|spacing|tm-control-(height(-xs|-sm|-lg)?|radius)|tm-(field|action)-padding|tm-focus-(opacity|width)|tm-(switch-(width|height)|thumb)(-sm)?)$/.test(
        k,
      )
    )
      return;
    return "initial";
  }
  if (prop === "box-shadow" && /^none$/i.test(v)) return off;
  if (fromField && /^\d*\.?\d+$/.test(v)) {
    if (prop === "opacity") v += "%";
    else if (
      prop === "padding" ||
      prop === "padding-left" ||
      prop === "height" ||
      prop === "font-size" ||
      prop === "letter-spacing"
    )
      v += "px";
  }
  if (prop === "opacity" && !/^(?:\d*\.)?\d+%$/.test(v)) return;
  if (prop === "opacity" && parseFloat(v) > 100) return;
  if (prop && !CSS.supports(prop, v)) return;
  return v;
}
export function fromCss(text: string) {
  const theme = empty();
  const sheet = new CSSStyleSheet();
  if (
    text.includes("@") ||
    text.includes("/*") ||
    !/^(?:\s*(?::root|\.dark)\s*\{[^{}]*\})+\s*$/.test(text)
  )
    throw Error("Use plain :root and .dark token blocks.");
  sheet.replaceSync(text);
  for (const rule of sheet.cssRules) {
    if (
      !(rule instanceof CSSStyleRule) ||
      ![":root", ".dark"].includes(rule.selectorText)
    )
      throw Error("Only :root and .dark are supported.");
    const values = theme[rule.selectorText === ":root" ? "light" : "dark"];
    for (const name of Array.from(rule.style)) {
      const value = tokenValue(
        name.slice(2),
        rule.style.getPropertyValue(name),
      );
      if (
        !name.startsWith("--") ||
        !value ||
        rule.style.getPropertyPriority(name)
      )
        throw Error("Unsupported declaration " + name);
      values[name.slice(2)] = value;
    }
  }
  if (!theme.light.primary || !theme.light.background || !theme.dark.background)
    throw Error("Load a complete Themattic CSS export with both modes.");
  return theme;
}
