import {
  foundation,
  isSafeCssValue,
  isValidTokenKey,
  profilesSchema,
  resolveTheme,
  seedPlans,
  serializeConsumerThemeCss,
  themeSchema,
} from "@themattic/theme"
import { palettes } from "@themattic/theme/palettes"
import { existsSync, readFileSync as read } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isPlainObject } from "../src/tokens.mjs"
import clay from "./clay.mjs"
import { spacedStep, x2 } from "./css-helpers.mjs"
import directions from "./directions.mjs"
import editorial from "./editorial.mjs"
import glass from "./glass.mjs"
import { isDirectRun, writeOrCheckOutputs } from "./io.mjs"
import liquid from "./liquid.mjs"
import { applyMeasuredPasses } from "./measured/index.mjs"
import printSport from "./print-sport.mjs"
import relief from "./relief.mjs"
import studio from "./studio.mjs"
import tactile from "./tactile.mjs"

const defaultCoreRoot = resolve(import.meta.dirname, "..")
const MATRIX_TUPLE_LENGTH = 14
const SAFE_THEME_STEM_RE = /^[a-z0-9][a-z0-9-]*$/

/**
 * Normalize a preset display name (e.g. `Écrin`) into its lowercase ASCII `.css`
 * filename, failing closed on empty, traversal, whitespace, or non-ASCII stems.
 *
 * @param {string} name
 */
export function themeFileName(name) {
  const stem = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  if (!SAFE_THEME_STEM_RE.test(stem)) {
    throw new Error(
      `Invalid theme name "${name}": normalized filename stem "${stem}" must match ${SAFE_THEME_STEM_RE}`
    )
  }
  return stem + ".css"
}

/**
 * @param {unknown} value
 * @returns {value is string[]}
 */
function isMeasuredTuple(value) {
  return (
    Array.isArray(value) &&
    value.length === MATRIX_TUPLE_LENGTH &&
    value.every((cell) => typeof cell === "string")
  )
}

/**
 * Assert that a `chromium-theme-matrix.json` entry satisfies the expected
 * tuple counts and 14-column string shapes before positional indexing.
 *
 * @param {string} name
 * @param {unknown} entry
 */
export function validateMatrixEntry(name, entry) {
  if (!isPlainObject(entry)) {
    throw new Error(
      `Invalid chromium-theme-matrix.json entry "${name}": expected an object`
    )
  }
  const record = /** @type {Record<string, unknown>} */ (entry)
  if (!isMeasuredTuple(record.input)) {
    throw new Error(
      `Invalid chromium-theme-matrix.json entry "${name}.input": expected a ${MATRIX_TUPLE_LENGTH}-string tuple`
    )
  }
  /** @type {Array<[string, number]>} */
  const groups = [
    ["button", 4],
    ["select", 2],
    ["toggle", 2],
    ["card", 2],
    ["switch", 2],
    ["thumb", 2],
  ]
  for (const [group, minCount] of groups) {
    const rows = record[group]
    if (!Array.isArray(rows) || rows.length < minCount) {
      throw new Error(
        `Invalid chromium-theme-matrix.json entry "${name}.${group}": expected at least ${minCount} measured tuples`
      )
    }
    for (let i = 0; i < minCount; i++) {
      if (!isMeasuredTuple(rows[i])) {
        throw new Error(
          `Invalid chromium-theme-matrix.json entry "${name}.${group}[${i}]": expected a ${MATRIX_TUPLE_LENGTH}-string tuple`
        )
      }
    }
  }
}

/**
 * Validate a single theme object's schema, token keys, and CSS values.
 *
 * @param {string} name
 * @param {string} stage
 * @param {unknown} theme
 */
function assertValidTheme(name, stage, theme) {
  // Check raw own keys BEFORE Zod parsing because z.record silently strips own
  // "__proto__" keys instead of rejecting them.
  if (isPlainObject(theme)) {
    const raw = /** @type {Record<string, unknown>} */ (theme)
    for (const mode of /** @type {const} */ (["light", "dark"])) {
      const vars = raw[mode]
      if (isPlainObject(vars)) {
        for (const key of Object.keys(vars)) {
          if (!isValidTokenKey(key)) {
            throw new Error(
              `Invalid token key "--${key}" in ${stage} theme "${name}" (${mode})`
            )
          }
        }
      }
    }
  }
  const parsed = themeSchema.parse(theme)
  for (const mode of /** @type {const} */ (["light", "dark"])) {
    for (const [key, value] of Object.entries(parsed[mode])) {
      if (!isValidTokenKey(key)) {
        throw new Error(
          `Invalid token key "--${key}" in ${stage} theme "${name}" (${mode})`
        )
      }
      if (!isSafeCssValue(value)) {
        throw new Error(
          `Unsafe CSS value for "--${key}" in ${stage} theme "${name}" (${mode}): ${JSON.stringify(value)}`
        )
      }
    }
  }
  return parsed
}

/**
 * Validate every emitted theme against `@themattic/theme`'s `themeSchema`,
 * `isValidTokenKey`, `isSafeCssValue`, and `profilesSchema`, assert zero
 * NFD-filename collisions, and serialize each resolved theme via
 * `serializeConsumerThemeCss` (published sheets omit Studio-only tokens).
 *
 * @param {Record<string, { light: Record<string, string>, dark: Record<string, string> }>} themes
 * @param {Record<string, unknown>} profiles
 * @returns {{ cssFiles: Array<[string, string]>, validatedProfiles: Record<string, unknown> }}
 */
export function validateEmittedThemes(themes, profiles) {
  const validatedProfiles = profilesSchema.parse(profiles)
  /** @type {Map<string, string>} */
  const seenFiles = new Map()
  /** @type {Array<[string, string]>} */
  const cssFiles = []

  for (const [name, theme] of Object.entries(themes)) {
    const fileName = themeFileName(name)
    const previous = seenFiles.get(fileName)
    if (previous !== undefined) {
      throw new Error(
        `Theme filename collision: "${name}" and "${previous}" both normalize to "${fileName}"`
      )
    }
    seenFiles.set(fileName, name)

    const validRaw = assertValidTheme(name, "raw", theme)
    const profile = Object.hasOwn(validatedProfiles, name)
      ? validatedProfiles[name]
      : undefined
    const preset = profile
      ? resolveTheme(
          validRaw,
          { light: {}, dark: {} },
          seedPlans(validRaw, profile)
        )
      : validRaw
    const validPreset = assertValidTheme(name, "resolved", preset)
    cssFiles.push([fileName, serializeConsumerThemeCss(validPreset)])
  }

  return { cssFiles, validatedProfiles }
}

/**
 * @typedef {object} PresetDefinition
 * @property {string} style
 * @property {string} intent
 * @property {Record<string, string>} light
 * @property {Record<string, string>} dark
 */

/** @type {Array<Record<string, PresetDefinition>>} */
const COLLECTION_MODULES = [
  clay,
  relief,
  studio,
  glass,
  liquid,
  printSport,
  editorial,
  tactile,
  directions,
]

/**
 * Generate (or `--check`) `packages/core/themes/*.css` and optional Studio
 * metadata manifests (`collection.json`, `profiles.json`, `themes.json`).
 *
 * @param {object} [options]
 * @param {string} [options.coreRoot]
 * @param {string} [options.metaOut]
 * @param {boolean} [options.check]
 * @param {Array<Record<string, PresetDefinition>>} [options.collectionModules]
 */
export function runThemes({
  coreRoot = defaultCoreRoot,
  metaOut,
  check = false,
  collectionModules = COLLECTION_MODULES,
} = {}) {
  const refRoot = existsSync(join(coreRoot, "reference"))
    ? join(coreRoot, "reference")
    : join(defaultCoreRoot, "reference")
  const matrix = JSON.parse(
    read(join(refRoot, "chromium-theme-matrix.json"), "utf8")
  )
  const measures = JSON.parse(
    read(join(refRoot, "editor/src/theme/measures.json"), "utf8")
  )
  if (!isPlainObject(matrix)) {
    throw new Error("Invalid chromium-theme-matrix.json: expected an object")
  }

  const neutral = palettes.Neutral
  /** @type {Record<string, { light: Record<string, string>, dark: Record<string, string> }>} */
  const themes = {}
  /** @type {Record<string, unknown>} */
  const profiles = {}

  for (const [name, m] of Object.entries(matrix)) {
    validateMatrixEntry(name, m)
    const src = read(
      join(refRoot, "tokens-css/tokens", name.toLowerCase() + ".css"),
      "utf8"
    )
    const [light, dark] = src
      .split(".dark {")
      .map((block) =>
        Object.fromEntries(
          [...block.matchAll(/^ {2}--([\w-]+): (.*?);$/gm)].map(([, k, v]) => [
            k,
            v,
          ])
        )
      )
    const a = m.button[2],
      f = m.input,
      sel = m.select[1],
      measure = Object.hasOwn(measures, name) ? measures[name] : measures.Nova
    /** @type {Record<string, string>} */
    const shared = {}
    const spacing = parseFloat(light.spacing) * 16
    if (!Number.isFinite(spacing) || spacing <= 0) {
      throw new Error(
        `Invalid base spacing in reference token sheet for "${name}": ${JSON.stringify(light.spacing)}`
      )
    }

    /**
     * @param {string} key
     * @param {string} value
     * @param {string} [fallback]
     */
    function add(key, value, fallback) {
      if (value === fallback) return
      if (
        /^(control-height|action-padding|field-padding|select-base-padding|select-padding)/.test(
          key
        ) &&
        parseFloat(value) > 0
      ) {
        value = spacedStep(parseFloat(value) / spacing)
      }
      shared["tm-" + key] = value
    }

    add("action-size", a[3])
    add("action-leading", a[5])
    add("action-weight", a[4])
    add("action-case", a[6], "none")
    add("action-tracking", a[7], "normal")
    add("action-padding", a[1])
    add("control-radius", a[2])
    add("field-padding", f[1])
    add("input-gap", spacedStep(1.5))
    add("field-size", f[3])
    add("field-leading", f[5])
    add("input-weight", f[4], "400")
    add("input-tracking", f[7], "normal")
    add("select-leading", sel[5], f[5])
    add("select-weight", sel[4], "400")
    add("input-radius", f[2], a[2])
    add("select-base-radius", sel[2], a[2])
    add("select-size", sel[3], f[3])
    add("select-base-padding", sel[1], f[1])
    add("toggle-radius", m.toggle[1][2], a[2])
    add("tab-radius", light["radius-tab"], "initial")
    add("card-radius", m.card[1][2])
    add("card-steps", String(parseFloat(m.card[1][10]) / spacing))
    add("card-steps-sm", String(parseFloat(m.card[0][10]) / spacing))
    add("focus-width", measure.focus + "px")
    add("focus-opacity", measure.alpha + "%")
    for (const [i, suffix] of ["-xs", "-sm", "", "-lg"].entries()) {
      const b = m.button[i]
      add("control-height" + suffix, b[0])
      if (!suffix) continue
      add("action-padding" + suffix, b[1], a[1])
      add("button-radius" + suffix, b[2], a[2])
      add("action-size" + suffix, b[3], a[3])
      add("action-leading" + suffix, b[5], a[5])
    }
    add("select-base-radius-sm", m.select[0][2], sel[2])
    add(
      "switch-radius",
      m.switch[1][2].includes("e+") ? "9999px" : m.switch[1][2]
    )
    // Stock uses explicit px for some tracks. Do not feed the browser's
    // rounded 18.3906px measurement back into a second layout pass.
    const scaledTrack = ["Rhea", "Luma", "Sera"].includes(name)
    if (name === "Rhea") shared["tm-switch-radius"] = x2
    for (const [i, suffix] of ["-sm", ""].entries()) {
      /** @param {string} px */
      const length = (px) => spacedStep(parseFloat(px) / spacing)
      const width = m.switch[i][11],
        height = m.switch[i][0]
      add("switch-width" + suffix, scaledTrack ? length(width) : width)
      add(
        "switch-height" + suffix,
        scaledTrack
          ? length(height)
          : suffix
            ? "14px"
            : name === "Mira"
              ? "16.6px"
              : "18.4px"
      )
      add("thumb" + suffix, scaledTrack ? length(m.thumb[i][0]) : m.thumb[i][0])
    }

    /** @param {Record<string, string>} t */
    function mode(t) {
      const palette = Object.fromEntries(
        Object.entries(t).filter(
          ([k]) =>
            /^(background|foreground|card|popover|primary|secondary|accent|muted|destructive|input|border|ring|chart|sidebar|font-(sans|serif|mono)|text-|spacing|radius$)/.test(
              k
            ) && !k.includes("hover")
        )
      )
      for (const [k, val] of Object.entries(t)) {
        if (val === "initial") continue
        if (/^surface-(card|dialog|menu)-(width|shadow|border|fill)$/.test(k))
          palette["tm-" + k.slice(8)] = val
        if (k === "surface-control-shadow") palette["tm-control-shadow"] = val
        if (k === "surface-control-border") palette["tm-field-border"] = val
        if (k === "surface-control-fill") palette["tm-field-fill"] = val
        if (k === "lab-button-primary-hover")
          palette["tm-action-primary-hover"] = val
        if (k === "lab-sidebar-link-hover") palette["tm-sidebar-hover"] = val
        if (/^type-(title|description|label|tab)-size$/.test(k))
          palette["tm-" + k.slice(5)] = val
      }
      return palette
    }

    const l = mode(light),
      d = mode(dark)
    const delta = Object.fromEntries(
      Object.entries(d).filter(([k, val]) => l[k] !== val)
    )
    const theme = { light: { ...l, ...shared }, dark: delta }
    const curve = applyMeasuredPasses(name, theme)
    if (curve) profiles[name] = curve
    themes[name] = theme
  }

  // These themes supply their own palette, control metrics and interaction
  // treatments. Only the neutral type scale and unclaimed defaults are shared.
  /** @type {Record<string, PresetDefinition>} */
  const collection = Object.create(null)
  for (const group of collectionModules) {
    for (const [name, definition] of Object.entries(group)) {
      if (
        name === "__proto__" ||
        name === "constructor" ||
        name === "prototype"
      ) {
        throw new Error(`Disallowed theme name "${name}"`)
      }
      if (Object.hasOwn(collection, name) || Object.hasOwn(themes, name)) {
        throw new Error(`Duplicate theme name "${name}"`)
      }
      collection[name] = definition
    }
  }

  /** @type {Record<string, { style: string, intent: string }>} */
  const catalog = {}
  for (const [name, { style, intent, light, dark }] of Object.entries(
    collection
  )) {
    themes[name] = {
      light: {
        ...neutral.light,
        ...foundation,
        "tm-action-font": "var(--font-sans)",
        ...light,
      },
      dark: { ...dark },
    }
    catalog[name] = { style, intent }
    profiles[name] = "palette"
  }

  const { cssFiles, validatedProfiles } = validateEmittedThemes(
    themes,
    profiles
  )

  const themesDir = join(coreRoot, "themes")
  /** @type {Array<[string, string]>} */
  const outputs = cssFiles.map(([fileName, css]) => [
    join(themesDir, fileName),
    css,
  ])

  if (metaOut) {
    const metaDir = resolve(metaOut)
    outputs.push(
      [join(metaDir, "collection.json"), JSON.stringify(catalog, null, 2)],
      [
        join(metaDir, "profiles.json"),
        JSON.stringify(validatedProfiles, null, 2),
      ],
      [join(metaDir, "themes.json"), JSON.stringify(themes, null, 2)]
    )
  }

  const io = writeOrCheckOutputs(outputs, {
    check,
    pruneDir: themesDir,
    pruneExt: ".css",
    label: "Generated theme files",
  })

  return {
    ...io,
    themeCount: cssFiles.length,
  }
}

function main() {
  const { values: flags } = parseArgs({
    options: {
      "meta-out": { type: "string" },
      check: { type: "boolean", default: false },
    },
  })
  const result = runThemes({
    metaOut: flags["meta-out"],
    check: flags.check,
  })
  if (!result.ok) {
    console.error(result.report)
    process.exitCode = 1
    return
  }
  if (flags.check) {
    console.log(result.themeCount, "themes (check passed)")
  }
}

if (isDirectRun(import.meta.url)) {
  main()
}
