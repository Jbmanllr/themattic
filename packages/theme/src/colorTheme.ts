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
  checks,
  roles,
  zoneKey,
  type Role,
  type Row,
  type Surface,
  type Plan,
} from "./chroma.ts";
import type { Mode, Theme, Tokens } from "./editor";
import { colorKeys } from "./theme/model.ts";

const { zoneDefaults, zoneRoles } = defaults;
const zoneDefaultSet = new Set<string>(zoneDefaults);
export type Plans = Record<Mode, Plan>;

export function shouldStripZoneDefault(key: string, tokens: Tokens): boolean {
  if (!zoneDefaultSet.has(key)) return false;
  const value = tokens[key];
  if (!value) return false;
  if (
    value.includes("transparent") ||
    value.includes("initial") ||
    value.includes("color-mix(")
  ) {
    return false;
  }
  if (
    key === "tm-field-disabled-fill" &&
    value === "var(--tm-field-fill)" &&
    Object.hasOwn(tokens, "tm-field-fill") &&
    !shouldStripZoneDefault("tm-field-fill", tokens)
  ) {
    return false;
  }
  return true;
}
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

// Direct CSS wins over generated roles. Preserve unresolved expressions as
// unknown so an unmeasurable override can never receive a passing result.
export function auditRow(row: Row, zone: Surface, edits: Tokens) {
  const direct = directTokens(edits);
  const priorities: Partial<Record<Role, string[]>> = {
    primary: ["tm-button-primary"],
    onPrimary: ["tm-button-foreground"],
    actionHover: ["tm-button-primary-hover", "tm-action-primary-hover"],
    control: ["tm-button-secondary-fill", "tm-action-secondary-fill"],
    hover: ["tm-button-secondary-hover", "tm-action-secondary-hover"],
    ink: ["tm-button-secondary-foreground"],
    field: ["tm-field-fill"],
    fieldEdge: ["tm-field-border"],
    fieldHover: ["tm-field-hover-border"],
  };
  const effective = { ...row };
  const locked = new Set<Role>(),
    unresolved = new Set<Role>();
  for (const role of roles) {
    const key = [...(priorities[role] ?? []), zoneKey(zone, role)].find(
      (k) => direct[k] && direct[k] !== "initial",
    );
    if (!key) continue;
    locked.add(role);
    const value = fromCss(direct[key]);
    if (value) effective[role] = value;
    else unresolved.add(role);
  }
  const tests = checks(effective).map((test) => ({
    ...test,
    unknown:
      test.unknown ||
      unresolved.has(test.fg) ||
      unresolved.has(test.bg) ||
      unresolved.has("surface"),
    pinned:
      locked.has(test.fg) ||
      locked.has(test.bg) ||
      (locked.has("surface") &&
        (test.bg === "surface" || effective[test.bg][3] < 1)),
  }));
  return { tests, locked, effective };
}
const neutralHoverTargets = [
  "tm-button-outline-hover",
  "tm-button-ghost-hover",
  "tm-sidebar-hover",
  "tm-tab-hover",
  "tm-select-hover",
  "tm-toggle-hover",
] as const;

const tokenOverrideTargets: Record<
  string,
  readonly { key: string; mode?: Mode; any?: boolean }[]
> = {
  primary: [
    { key: "tm-action-primary-hover" },
    { key: "tm-switch-on-fill" },
  ],
  secondary: [{ key: "tm-action-secondary-hover" }],
  destructive: [{ key: "tm-action-destructive-hover" }],
  input: [
    { key: "tm-field-border" },
    { key: "tm-select-border" },
    { key: "tm-checkbox-border" },
    { key: "tm-switch-off-fill" },
    { key: "tm-outline-edge", mode: "dark" },
  ],
  border: [
    { key: "tm-surface-border", any: true },
    { key: "tm-card-border" },
    { key: "tm-menu-border" },
    { key: "tm-dialog-border" },
    { key: "tm-outline-edge", mode: "light" },
  ],
  popover: [{ key: "tm-menu-fill" }, { key: "tm-dialog-fill" }],
};

const isolatedDirectOverrides = [
  "tm-zone-accent-foreground",
  "tm-zone-sidebar-accent-foreground",
] as const;

const flattenedZoneTargets: Record<string, string> = {
  card: "tm-zone-card-surface",
  "card-foreground": "tm-zone-card-text",
  popover: "tm-zone-menu-surface",
  "popover-foreground": "tm-zone-menu-text",
  sidebar: "tm-zone-sidebar-surface",
  "sidebar-foreground": "tm-zone-sidebar-text",
  "sidebar-primary": "tm-zone-sidebar-primary",
  "sidebar-primary-foreground": "tm-zone-sidebar-on-primary",
  "sidebar-accent": "tm-zone-sidebar-active",
  "sidebar-accent-foreground": "tm-zone-sidebar-text",
  "sidebar-border": "tm-zone-sidebar-border",
  "sidebar-ring": "tm-zone-sidebar-ring",
};

function isLiteralOverride(value: string | undefined): boolean {
  return (
    !!value &&
    !value.includes("transparent") &&
    !value.includes("initial") &&
    !value.includes("color-mix(") &&
    !value.includes("var(")
  );
}

function clearPresetToken(
  result: Theme,
  base: Theme,
  mode: Mode,
  key: string,
) {
  if (mode === "light") {
    if (
      Object.hasOwn(result.light, key) &&
      !Object.hasOwn(result.dark, key) &&
      base.light[key] !== undefined
    ) {
      result.dark[key] = base.light[key];
    }
    delete result.light[key];
  } else if (Object.hasOwn(result.light, key)) {
    result.dark[key] = "initial";
  } else {
    delete result.dark[key];
  }
}

function pickFlatToken(value: string | undefined): string | undefined {
  return value && value !== "initial" && !value.includes("var(--tm-")
    ? value
    : undefined;
}

const surfaceBorderZones = ["card", "dialog", "menu"] as const;

export function resolveTheme(base: Theme, edits: Theme, plans: Plans | null) {
  const result: Theme = { light: { ...base.light }, dark: { ...base.dark } };
  const synthesizedLight = new Set<string>();
  for (const m of modes) {
    const tokens = result[m];
    const modeBase =
      m === "dark" ? { ...base.light, ...base.dark } : base.light;
    if (plans) {
      const overrides = plans[m].overrides;
      for (const key of zoneDefaults) {
        if (shouldStripZoneDefault(key, modeBase)) delete tokens[key];
      }
      Object.assign(tokens, compile(plans[m], m));

      const allBorder = Boolean(
        overrides["all/border"] ||
          (edits[m].border && edits[m].border !== "initial"),
      );
      if (
        modeBase["tm-surface-border"] !== undefined &&
        !edits[m]["tm-surface-border"]
      ) {
        if (allBorder) {
          clearPresetToken(result, base, m, "tm-surface-border");
        } else {
          for (const z of surfaceBorderZones) {
            const key = "tm-" + z + "-border";
            if (overrides[z + "/border"] && !edits[m][key]) {
              tokens[key] = "var(--tm-zone-" + z + "-border)";
              if (m === "light") synthesizedLight.add(key);
            }
          }
        }
      }

      if (!edits[m]["tm-outline-edge"]) {
        if (modeBase["tm-outline-edge"] === "var(--border)") {
          clearPresetToken(result, base, m, "tm-outline-edge");
        } else if (modeBase["tm-outline-edge"] === "var(--input)") {
          clearPresetToken(result, base, m, "tm-outline-edge");
          const allField = Boolean(
            overrides["all/fieldEdge"] ||
              (edits[m].input && edits[m].input !== "initial"),
          );
          for (const z of zones) {
            const zoneBorder = Boolean(overrides[z + "/border"]);
            const zoneField = Boolean(overrides[z + "/fieldEdge"]);
            const useFieldEdge =
              zoneField || (!zoneBorder && (!allBorder || allField));
            if (useFieldEdge) {
              const key = "tm-zone-" + z + "-outline-edge";
              tokens[key] = "var(--tm-zone-" + z + "-field-edge)";
              if (m === "light") synthesizedLight.add(key);
            }
          }
        }
      }

      if (
        isLiteralOverride(modeBase["tm-switch-on-fill"]) &&
        !edits[m]["tm-switch-on-fill"] &&
        (overrides["all/primary"] ||
          (edits[m].primary && edits[m].primary !== "initial"))
      ) {
        clearPresetToken(result, base, m, "tm-switch-on-fill");
      }
    } else {
      for (const [source, targets] of Object.entries(tokenOverrideTargets)) {
        const edited = edits[m][source];
        if (!edited || edited === "initial") continue;
        for (const { key, mode, any } of targets) {
          if (mode && mode !== m) continue;
          const matches = any
            ? modeBase[key] !== undefined
            : isLiteralOverride(modeBase[key]);
          if (!edits[m][key] && matches) {
            clearPresetToken(result, base, m, key);
          }
        }
      }
    }
    const neutralHover = edits[m]["tm-action-neutral-hover"];
    if (neutralHover && neutralHover !== "initial") {
      for (const key of neutralHoverTargets) {
        if (!edits[m][key] && modeBase[key] !== undefined) {
          clearPresetToken(result, base, m, key);
        }
      }
    }
    Object.assign(
      tokens,
      plans || base.light["tm-zone-page-control"]
        ? directTokens(edits[m])
        : edits[m],
    );
  }
  for (const key of isolatedDirectOverrides) {
    if (Object.hasOwn(result.light, key) && !Object.hasOwn(result.dark, key)) {
      result.dark[key] = base.light[key] || "initial";
    }
  }
  for (const key of synthesizedLight) {
    if (Object.hasOwn(result.light, key) && !Object.hasOwn(result.dark, key)) {
      result.dark[key] = "initial";
    }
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
      if (!key.startsWith("tm-")) {
        const value = pickFlatToken(theme[m]["tm-zone-" + zone + "-" + role]);
        if (value) t[key] = value;
      }
    }
    const surface = pickFlatToken(theme[m]["tm-zone-" + zone + "-surface"]);
    if (surface) t.background = surface;
    const accentFg =
      pickFlatToken(theme[m]["tm-zone-accent-foreground"]) ??
      pickFlatToken(theme[m]["tm-zone-" + zone + "-text"]);
    if (accentFg) t["accent-foreground"] = accentFg;
    for (const [key, source] of Object.entries(flattenedZoneTargets)) {
      const value =
        key === "sidebar-accent-foreground"
          ? (pickFlatToken(theme[m]["tm-zone-sidebar-accent-foreground"]) ??
            pickFlatToken(theme[m][source]))
          : pickFlatToken(theme[m][source]);
      if (value) t[key] = value;
    }
  }
  return out;
}
