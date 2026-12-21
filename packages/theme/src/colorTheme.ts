import { z } from "zod"
import { colorKeys } from "./model.ts"
import { rejectOwnProto } from "./protoGuard.ts"
import {
  compile,
  custom,
  fromCss,
  seed,
  toneCurve,
  withPalette,
  type SurfacePlan,
} from "./surfacePlan.ts"
import {
  DIRECT_ZONE_TOKENS,
  surfaceBorderZones,
  zoneDefaults,
  zoneOverrides,
  zoneRoles,
  zones,
} from "./surfaceSpec.ts"
import {
  isLiteralCssColor,
  isSafeCssValue,
  isTokenModeOwned,
  isValidTokenKey,
} from "./tokenRules.ts"
import { modes, type Mode, type Theme, type Tokens } from "./types.ts"

const zoneDefaultSet = new Set<string>(zoneDefaults)
export type SurfacePlans = Record<Mode, SurfacePlan>

function shouldStripZoneDefault(key: string, tokens: Tokens): boolean {
  if (!zoneDefaultSet.has(key)) return false
  const value = tokens[key]
  if (!value) return false
  if (
    value.includes("transparent") ||
    value.includes("initial") ||
    value.includes("color-mix(")
  ) {
    return false
  }
  if (
    key === "tm-field-disabled-fill" &&
    value === "var(--tm-field-fill)" &&
    Object.hasOwn(tokens, "tm-field-fill") &&
    !shouldStripZoneDefault("tm-field-fill", tokens)
  ) {
    return false
  }
  return true
}

export const profilesSchema = rejectOwnProto(
  z.record(z.string(), z.union([z.literal("palette"), toneCurve]))
)
export type ThemeProfile = z.infer<typeof profilesSchema>[string]

export function seedPlans(theme: Theme, profile?: ThemeProfile): SurfacePlans {
  const dark = { ...theme.light, ...theme.dark }
  const make = (values: Tokens, mode: Mode) => {
    const plan = seed(values, mode, profile === "palette" ? undefined : profile)
    return profile === "palette"
      ? withPalette(plan, values, mode === "light" ? dark : theme.light)
      : plan
  }
  return {
    light: make(theme.light, "light"),
    dark: make(dark, "dark"),
  }
}

// Use the same projection for the inspector and the exported stylesheet.
export function directTokens(edits: Tokens): Tokens {
  const tokens: Tokens = {}
  for (const [key, role] of Object.entries(zoneRoles)) {
    if (edits[key])
      for (const zone of zones)
        tokens["tm-zone-" + zone + "-" + role] = edits[key]
  }
  for (const [key, target] of Object.entries(zoneOverrides)) {
    if (edits[key]) tokens[target] = edits[key]
  }
  return { ...tokens, ...edits }
}

const neutralHoverTargets = [
  "tm-button-outline-hover",
  "tm-button-ghost-hover",
  "tm-sidebar-hover",
  "tm-tab-hover",
  "tm-select-hover",
  "tm-toggle-hover",
] as const

const tokenOverrideTargets: Record<
  string,
  readonly { key: string; mode?: Mode; any?: boolean }[]
> = {
  primary: [{ key: "tm-action-primary-hover" }, { key: "tm-switch-on-fill" }],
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
}

function isLiteralColorOverride(value: string | undefined): boolean {
  return value !== undefined && isLiteralCssColor(value)
}

function clearPresetToken(result: Theme, base: Theme, mode: Mode, key: string) {
  if (mode === "light") {
    if (
      Object.hasOwn(result.light, key) &&
      !Object.hasOwn(result.dark, key) &&
      base.light[key] !== undefined
    ) {
      result.dark[key] = base.light[key]
    }
    delete result.light[key]
  } else if (Object.hasOwn(result.light, key)) {
    result.dark[key] = "initial"
  } else {
    delete result.dark[key]
  }
}

export function resolveTheme(
  base: Theme,
  edits: Theme,
  plans: SurfacePlans | null
): Theme {
  const result: Theme = { light: { ...base.light }, dark: { ...base.dark } }
  const synthesizedLight = new Set<string>()
  for (const m of modes) {
    const tokens = result[m]
    const modeBase = m === "dark" ? { ...base.light, ...base.dark } : base.light
    if (plans) {
      const overrides = plans[m].overrides
      for (const key of zoneDefaults) {
        if (shouldStripZoneDefault(key, modeBase)) delete tokens[key]
      }
      Object.assign(tokens, compile(plans[m], m))

      const allBorder = Boolean(
        overrides["all/border"] ||
        (edits[m].border && edits[m].border !== "initial")
      )
      if (
        modeBase["tm-surface-border"] !== undefined &&
        !edits[m]["tm-surface-border"]
      ) {
        if (allBorder) {
          clearPresetToken(result, base, m, "tm-surface-border")
        } else {
          for (const z of surfaceBorderZones) {
            const key = "tm-" + z + "-border"
            if (overrides[z + "/border"] && !edits[m][key]) {
              tokens[key] = "var(--tm-zone-" + z + "-border)"
              if (m === "light") synthesizedLight.add(key)
            }
          }
        }
      }

      if (!edits[m]["tm-outline-edge"]) {
        if (modeBase["tm-outline-edge"] === "var(--border)") {
          clearPresetToken(result, base, m, "tm-outline-edge")
        } else if (modeBase["tm-outline-edge"] === "var(--input)") {
          clearPresetToken(result, base, m, "tm-outline-edge")
          const allField = Boolean(
            overrides["all/fieldEdge"] ||
            (edits[m].input && edits[m].input !== "initial")
          )
          for (const z of zones) {
            const zoneBorder = Boolean(overrides[z + "/border"])
            const zoneField = Boolean(overrides[z + "/fieldEdge"])
            const useFieldEdge =
              zoneField || (!zoneBorder && (!allBorder || allField))
            if (useFieldEdge) {
              const key = "tm-zone-" + z + "-outline-edge"
              tokens[key] = "var(--tm-zone-" + z + "-field-edge)"
              if (m === "light") synthesizedLight.add(key)
            }
          }
        }
      }

      if (
        isLiteralColorOverride(modeBase["tm-switch-on-fill"]) &&
        !edits[m]["tm-switch-on-fill"] &&
        (overrides["all/primary"] ||
          (edits[m].primary && edits[m].primary !== "initial"))
      ) {
        clearPresetToken(result, base, m, "tm-switch-on-fill")
      }
    } else {
      for (const [source, targets] of Object.entries(tokenOverrideTargets)) {
        const edited = edits[m][source]
        if (!edited || edited === "initial") continue
        for (const { key, mode, any } of targets) {
          if (mode && mode !== m) continue
          const matches = any
            ? modeBase[key] !== undefined
            : isLiteralColorOverride(modeBase[key])
          if (!edits[m][key] && matches) {
            clearPresetToken(result, base, m, key)
          }
        }
      }
    }
    const neutralHover = edits[m]["tm-action-neutral-hover"]
    if (neutralHover && neutralHover !== "initial") {
      for (const key of neutralHoverTargets) {
        if (!edits[m][key] && modeBase[key] !== undefined) {
          clearPresetToken(result, base, m, key)
        }
      }
    }
    Object.assign(
      tokens,
      plans || base.light["tm-zone-page-control"]
        ? directTokens(edits[m])
        : edits[m]
    )
  }
  for (const key of DIRECT_ZONE_TOKENS) {
    if (Object.hasOwn(result.light, key) && !Object.hasOwn(result.dark, key)) {
      result.dark[key] = base.light[key] || "initial"
    }
  }
  for (const key of synthesizedLight) {
    if (Object.hasOwn(result.light, key) && !Object.hasOwn(result.dark, key)) {
      result.dark[key] = "initial"
    }
  }
  for (const key of Object.keys(edits.light)) {
    if (isTokenModeOwned(key, base.dark) && !Object.hasOwn(result.dark, key)) {
      const lightBase = Object.hasOwn(base.light, key)
        ? base.light[key]
        : undefined
      result.dark[key] =
        plans && shouldStripZoneDefault(key, base.light)
          ? "initial"
          : lightBase || "initial"
    }
  }
  return result
}

/** Every valid token of a **Theme**, as **Studio** applies it to its own pages. */
export function serializeThemeCss(theme: Theme): string {
  const block = (selector: string, vars: Tokens) =>
    selector +
    " {\n" +
    Object.entries(vars)
      .filter(([k, v]) => isValidTokenKey(k) && isSafeCssValue(v))
      .map(([k, v]) => "  --" + k + ": " + v + ";")
      .join("\n") +
    "\n}\n"
  return block(":root", theme.light) + block(".dark", theme.dark)
}

// Custom backdrops in Primitives are named theme tokens. Resolve each distinct
// color once, even when the catalog contains hundreds of examples.
export function backdropRules(
  plan: SurfacePlan,
  mode: Mode,
  values: Tokens
): string {
  return colorKeys
    .map((key) => {
      const color = fromCss(values[key] || "")
      if (!color) return ""
      const props = Object.entries(custom(plan, mode, color))
        .map(([k, v]) => "--" + k + ":" + v)
        .join(";")
      return '[data-tm-backdrop="' + key + '"]{' + props + "}"
    })
    .join("\n")
}
