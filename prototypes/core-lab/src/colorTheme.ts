import { z } from "zod";
import defaults from "../tools/zone-defaults.json" with { type: "json" };
import {
  zones,
  toneCurve,
  compile,
  seed,
  withPalette,
  custom,
  fromCss,
  type Surface,
  type Plan,
} from "./chroma.ts";
import type { Mode, Theme, Tokens } from "./editor";
import { colorKeys } from "./theme/model.ts";

const { zoneDefaults, zoneRoles } = defaults;
export type Plans = Record<Mode, Plan>;
const modes = ["light", "dark"] as const;
export const profilesSchema = z.record(
  z.string(),
  z.union([z.literal("palette"), toneCurve]),
);
type Profile = z.infer<typeof profilesSchema>[string];
export function seedPlans(theme: Theme, profile?: Profile): Plans {
  const dark = { ...theme.light, ...theme.dark };
  const make = (values: Tokens, mode: Mode) => {
    const plan = seed(
      values,
      mode,
      profile === "palette" ? undefined : profile,
    );
    return profile === "palette"
      ? withPalette(plan, values, mode === "light" ? dark : theme.light)
      : plan;
  };
  return {
    light: make(theme.light, "light"),
    dark: make(dark, "dark"),
  };
}
// Use the same projection for the inspector and the exported stylesheet.
export function directTokens(edits: Tokens) {
  const tokens: Tokens = {};
  for (const [key, role] of Object.entries(zoneRoles)) {
    if (edits[key])
      for (const zone of zones)
        tokens["tm-zone-" + zone + "-" + role] = edits[key];
  }
  for (const [key, target] of Object.entries(defaults.zoneOverrides)) {
    if (edits[key]) tokens[target] = edits[key];
  }
  return { ...tokens, ...edits };
}
export function resolveTheme(base: Theme, edits: Theme, plans: Plans | null) {
  const result: Theme = { light: { ...base.light }, dark: { ...base.dark } };
  for (const m of modes) {
    const tokens = result[m];
    if (plans) {
      for (const key of zoneDefaults) delete tokens[key];
      Object.assign(tokens, compile(plans[m], m));
    }
    Object.assign(
      tokens,
      plans || base.light["tm-zone-page-control"]
        ? directTokens(edits[m])
        : edits[m],
    );
  }
  return result;
}

// Custom backdrops in Primitives are named theme tokens. Resolve each distinct
// color once, even when the catalog contains hundreds of examples.
export function backdropRules(plan: Plan, mode: Mode, values: Tokens) {
  return colorKeys
    .map((key) => {
      const color = fromCss(values[key] || "");
      if (!color) return "";
      const props = Object.entries(custom(plan, mode, color))
        .map(([k, v]) => "--" + k + ":" + v)
        .join(";");
      return '[data-tm-backdrop="' + key + '"]{' + props + "}";
    })
    .join("\n");
}
export function flatten(theme: Theme, plans: Plans | null, zone: Surface) {
  const out: Theme = { light: {}, dark: {} };
  for (const m of modes) {
    const t = out[m];
    for (const [k, v] of Object.entries(theme[m])) {
      if (!k.startsWith("tm-") && !v.includes("var(--tm-")) t[k] = v;
    }
    if (!plans) continue;

    for (const [key, role] of Object.entries(zoneRoles)) {
      if (!key.startsWith("tm-"))
        t[key] = theme[m]["tm-zone-" + zone + "-" + role];
    }
    t.background = theme[m]["tm-zone-" + zone + "-surface"];
  }
  return out;
}
