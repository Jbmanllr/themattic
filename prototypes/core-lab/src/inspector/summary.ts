import { off, layers } from "../shadows";
import { parseLayers } from "../gradients";
import { glassScope, type PaintTarget } from "../paintTargets";
import { paintTargetByKey, resolvePaint } from "../MaterialPaint";
import { needsMode, type Mode, type Theme, type Tokens } from "../editor";
import type { ComponentFamily } from "./types";

export const componentFamilyTokens: Record<ComponentFamily, readonly string[]> =
  {
    buttons: [
      "tm-button-height",
      "tm-button-height-xs",
      "tm-button-height-sm",
      "tm-button-height-lg",
      "tm-button-radius",
      "tm-button-radius-xs",
      "tm-button-radius-sm",
      "tm-button-radius-lg",
      "tm-button-padding",
      "tm-button-padding-xs",
      "tm-button-padding-sm",
      "tm-button-padding-lg",
      "tm-button-size",
      "tm-button-primary-shadow",
      "tm-button-secondary-shadow",
      "tm-button-outline-shadow",
      "tm-button-destructive-shadow",
      "tm-pressed-shadow",
      "tm-primary-image",
      "tm-button-primary-hover-image",
      "tm-button-primary-pressed-image",
      "tm-secondary-image",
      "tm-button-secondary-image",
      "tm-button-secondary-hover-image",
      "tm-button-secondary-pressed-image",
      "tm-button-outline-image",
      "tm-button-outline-hover-image",
      "tm-button-outline-pressed-image",
      "tm-button-secondary-filter",
      "tm-button-secondary-blur",
      "tm-button-secondary-opacity",
      "tm-button-outline-filter",
      "tm-button-outline-blur",
      "tm-button-outline-opacity",
    ],
    inputs: [
      "tm-input-height",
      "tm-input-radius",
      "tm-input-padding",
      "tm-input-gap",
      "tm-select-height",
      "tm-select-height-sm",
      "tm-select-radius",
      "tm-select-radius-sm",
      "tm-select-padding",
      "tm-select-padding-sm",
      "tm-select-padding-end",
      "tm-select-padding-end-sm",
      "tm-field-shadow",
      "tm-select-shadow",
      "tm-field-image",
      "tm-input-image",
      "tm-textarea-image",
      "tm-input-group-image",
      "tm-select-image",
      "tm-native-select-image",
      "tm-input-filter",
      "tm-input-blur",
      "tm-input-opacity",
      "tm-textarea-filter",
      "tm-textarea-blur",
      "tm-textarea-opacity",
      "tm-input-group-filter",
      "tm-input-group-blur",
      "tm-input-group-opacity",
      "tm-select-filter",
      "tm-select-blur",
      "tm-select-opacity",
      "tm-native-select-filter",
      "tm-native-select-blur",
      "tm-native-select-opacity",
    ],
    cards: [
      "tm-card-fill",
      "tm-card-radius",
      "tm-card-space",
      "tm-card-space-sm",
      "tm-card-width",
      "tm-card-border",
      "tm-card-shadow",
      "tm-card-image",
      "tm-card-filter",
      "tm-card-blur",
      "tm-card-opacity",
      "tm-finish-frame",
      "tm-card-frame",
      "tm-frame-shape",
      "tm-frame-radius",
      "tm-finish-cut",
      "tm-finish-inset",
      "tm-finish-width",
      "tm-frame-style",
      "tm-frame-color",
      "tm-frame-opacity",
      "tm-frame-image",
      "tm-card-rule",
      "tm-finish-color",
      "tm-title-rule-height",
      "tm-title-rule-image",
      "tm-action-image",
      "tm-action-height",
      "tm-action-mask-image",
    ],
    menus: [
      "tm-menu-radius",
      "tm-dialog-radius",
      "tm-menu-shadow",
      "tm-dialog-shadow",
      "tm-menu-image",
      "tm-dialog-image",
      "tm-menu-filter",
      "tm-menu-blur",
      "tm-menu-opacity",
      "tm-dialog-filter",
      "tm-dialog-blur",
      "tm-dialog-opacity",
      "tm-dialog-frame",
      "tm-dialog-rule",
      "tm-finish-color",
    ],
    segmented: [
      "tm-segment-fill",
      "tm-segment-padding",
      "tm-segment-gap",
      "tm-segment-cut",
      "tm-glint-color",
      "tm-segment-active-fill",
      "tm-segment-active-foreground",
      "tm-segment-button-active-fill",
      "tm-segment-button-active-foreground",
      "tm-segment-toggle-active-fill",
      "tm-segment-toggle-active-foreground",
      "tm-segment-tab-active-fill",
      "tm-segment-tab-active-foreground",
      "tm-segment-shadow",
      "tm-segment-rest-shadow",
      "tm-tab-shadow",
      "tm-selected-image",
      "tm-selected-button-image",
      "tm-selected-toggle-image",
      "tm-selected-tab-image",
      "tm-finish-filter",
      "tm-finish-blur",
      "tm-finish-opacity",
    ],
    switches: [
      "tm-switch-on-fill",
      "tm-switch-off-fill",
      "tm-thumb-fill",
      "tm-switch-shadow",
      "tm-thumb-shadow",
      "tm-slider-shadow",
      "tm-switch-image",
      "tm-thumb-image",
      "tm-switch-thumb-image",
      "tm-slider-thumb-image",
      "tm-range-image",
      "tm-progress-image",
      "tm-slider-range-image",
    ],
  };

export function activeEditedKeys(edits: Theme, mode: Mode): Set<string> {
  if (mode === "light") return new Set(Object.keys(edits.light));
  return new Set([
    ...Object.keys(edits.light).filter((k) => !needsMode(k)),
    ...Object.keys(edits.dark),
  ]);
}

export function familyOverrideMap(
  edits: Theme,
  mode: Mode,
): Record<ComponentFamily, boolean> {
  const active = activeEditedKeys(edits, mode);
  return {
    buttons: componentFamilyTokens.buttons.some((k) => active.has(k)),
    inputs: componentFamilyTokens.inputs.some((k) => active.has(k)),
    cards: componentFamilyTokens.cards.some((k) => active.has(k)),
    menus: componentFamilyTokens.menus.some((k) => active.has(k)),
    segmented: componentFamilyTokens.segmented.some((k) => active.has(k)),
    switches: componentFamilyTokens.switches.some((k) => active.has(k)),
  };
}

export function shadowSummary(
  tokens: Tokens,
  keys: readonly string[],
): { label: string; active: boolean } {
  let maxLayers = 0;
  let hasCustom = false;
  let hasNone = false;
  let anyExplicit = false;
  for (const key of keys) {
    const val = tokens[key];
    if (!val || val === "initial") continue;
    anyExplicit = true;
    if (val === off || val === "none") {
      hasNone = true;
      continue;
    }
    const parsed = layers(val);
    if (parsed && parsed.length > 0) {
      maxLayers = Math.max(maxLayers, parsed.length);
    } else if (!parsed) {
      hasCustom = true;
    }
  }
  if (maxLayers > 0) {
    return {
      label: maxLayers === 1 ? "1 layer" : `${maxLayers} layers`,
      active: true,
    };
  }
  if (hasCustom) return { label: "Custom", active: true };
  if (hasNone && anyExplicit) return { label: "Off", active: false };
  return { label: "Auto", active: false };
}

export function paintSummary(
  tokens: Tokens,
  targetKeys: readonly string[],
  glassPrefixes: readonly string[] = [],
): { label: string; active: boolean } {
  const hasGlass = glassPrefixes.some((prefix) => {
    const filter = tokens[prefix + "filter"];
    const opacity = tokens[prefix + "opacity"];
    return (
      (filter && filter !== "none" && filter !== "initial") ||
      (opacity && parseFloat(opacity) < 100)
    );
  });

  let maxLayers = 0;
  let anyPaint = false;
  for (const key of targetKeys) {
    const target: PaintTarget | undefined = paintTargetByKey.get(key);
    if (!target) continue;
    const own = tokens[key];
    const resolved = own ? own : resolvePaint(target, tokens).value;
    if (resolved && resolved !== "none" && resolved !== "initial") {
      anyPaint = true;
      const count = parseLayers(resolved).length;
      if (count > maxLayers) maxLayers = count;
    }
  }

  if (hasGlass && anyPaint) return { label: "Glass + Paint", active: true };
  if (hasGlass) return { label: "Glass", active: true };
  if (maxLayers > 0) {
    return {
      label: maxLayers === 1 ? "1 layer" : `${maxLayers} layers`,
      active: true,
    };
  }
  if (anyPaint) return { label: "Custom", active: true };
  return { label: "Auto", active: false };
}

export function glassPrefixesForTargets(targetKeys: readonly string[]) {
  const prefixes: string[] = [];
  for (const key of targetKeys) {
    const target = paintTargetByKey.get(key);
    if (!target) continue;
    const scope = glassScope(target);
    if (scope) prefixes.push(scope.prefix);
  }
  return prefixes;
}

export function ornamentsSummary(
  tokens: Tokens,
  kind: "card" | "dialog",
): { label: string; active: boolean } {
  const frameVal = tokens[`tm-${kind}-frame`] ?? tokens["tm-finish-frame"];
  const frameOn = frameVal === "block";
  const edgeVal = tokens[`tm-${kind}-rule`];
  const edgeOn = Boolean(edgeVal && edgeVal !== "0px" && edgeVal !== "none");
  if (kind === "card") {
    const titleOn = Boolean(
      tokens["tm-title-rule-height"] &&
        parseFloat(tokens["tm-title-rule-height"]) > 0,
    );
    const artOn = Boolean(
      tokens["tm-action-image"] && tokens["tm-action-image"] !== "none",
    );
    const activeParts = [
      frameOn ? "Frame" : "",
      edgeOn ? "Edge" : "",
      titleOn ? "Rule" : "",
      artOn ? "Art" : "",
    ].filter(Boolean);
    if (activeParts.length === 0) return { label: "Off", active: false };
    if (activeParts.length === 1) return { label: activeParts[0], active: true };
    return { label: `${activeParts.length} active`, active: true };
  }
  const activeParts = [frameOn ? "Frame" : "", edgeOn ? "Edge" : ""].filter(
    Boolean,
  );
  if (activeParts.length === 0) return { label: "Off", active: false };
  return { label: activeParts.join(" · "), active: true };
}
