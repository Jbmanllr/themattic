import clay from "./clay.mjs"
import relief from "./relief.mjs"
import studio from "./studio.mjs"
import glass from "./glass.mjs"
import liquid from "./liquid.mjs"
import directions from "./directions.mjs"
import printSport from "./print-sport.mjs"
import editorial from "./editorial.mjs"
import tactile from "./tactile.mjs"
import {
  foundation,
  profilesSchema,
  resolveTheme,
  seedPlans,
} from "@themattic/theme"
import { palettes } from "@themattic/theme/palettes"
import { linearTheme, linearCurve } from "./linear-theme.mjs"
import { dimension } from "./spacing.mjs"
import { actionTheme } from "./actions.mjs"
import { surfaceTheme } from "./surfaces.mjs"
import { fieldTheme } from "./fields.mjs"
import { parseArgs } from "node:util"
import { join, resolve } from "node:path"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync as read,
  writeFileSync as write,
} from "node:fs"

const { values: flags } = parseArgs({
  options: {
    "meta-out": { type: "string" },
    check: { type: "boolean", default: false },
  },
})

const coreRoot = resolve(import.meta.dirname, "..")
const refRoot = join(coreRoot, "reference")
const matrix = JSON.parse(
  read(join(refRoot, "chromium-theme-matrix.json"), "utf8")
)
const measures = JSON.parse(
  read(join(refRoot, "editor/src/theme/measures.json"), "utf8")
)
const neutral = palettes.Neutral
const themes = {}
const profiles = {}
for (const [name, m] of Object.entries(matrix)) {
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
    measure = measures[name] ?? measures.Nova
  const shared = {}
  const spacing = parseFloat(light.spacing) * 16
  function add(key, value, fallback) {
    if (value === fallback) return
    if (
      /^(control-height|action-padding|field-padding|select-base-padding|select-padding)/.test(
        key
      ) &&
      parseFloat(value) > 0
    ) {
      value = "calc(var(--spacing) * " + parseFloat(value) / spacing + ")"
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
  add("input-gap", "calc(var(--spacing) * 1.5)")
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
  if (name === "Rhea") shared["tm-switch-radius"] = "calc(var(--radius) * 1.8)"
  for (const [i, suffix] of ["-sm", ""].entries()) {
    const length = (px) =>
      "calc(var(--spacing) * " + parseFloat(px) / spacing + ")"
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
  fieldTheme(name, theme.light, theme.dark)
  actionTheme(name, theme.light, theme.dark)
  surfaceTheme(name, theme.light, theme.dark)
  for (const [key, value] of Object.entries(theme.light)) {
    // Converting the measured type scale to rem leaves explicit user px edits fixed.
    theme.light[key] =
      /^(tm-(action|field|select)-(size|leading)|text-)/.test(key) &&
      /^[0-9.]+px$/.test(value)
        ? parseFloat(value) / 16 + "rem"
        : dimension(key, value)
  }
  // The live samples already use the correct axis. Do not expand them twice.
  if (name === "Linear") {
    linearTheme(theme)
    profiles[name] = linearCurve
  }
  themes[name] = theme
}
// These themes supply their own palette, control metrics and interaction
// treatments. Only the neutral type scale and unclaimed defaults are shared.
const collection = {
  ...clay,
  ...relief,
  ...studio,
  ...glass,
  ...liquid,
  ...printSport,
  ...editorial,
  ...tactile,
  ...directions,
}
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
const themesDir = join(coreRoot, "themes")
const outputs = []
const expectedThemeFiles = new Set()

for (const [name, theme] of Object.entries(themes)) {
  const profile = profiles[name]
  const preset = profile
    ? resolveTheme(theme, { light: {}, dark: {} }, seedPlans(theme, profile))
    : theme
  const block = (selector, t) =>
    selector +
    " {\n" +
    Object.entries(t)
      .map(([k, val]) => "  --" + k + ": " + val + ";")
      .join("\n") +
    "\n}\n"
  const fileName =
    name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() + ".css"
  expectedThemeFiles.add(fileName)
  outputs.push([
    join(themesDir, fileName),
    block(":root", preset.light) + block(".dark", preset.dark),
  ])
}

if (flags["meta-out"]) {
  const metaDir = resolve(flags["meta-out"])
  outputs.push(
    [join(metaDir, "collection.json"), JSON.stringify(catalog, null, 2)],
    [
      join(metaDir, "profiles.json"),
      JSON.stringify(profilesSchema.parse(profiles), null, 2),
    ],
    [join(metaDir, "themes.json"), JSON.stringify(themes, null, 2)]
  )
} else {
  profilesSchema.parse(profiles)
}

if (flags.check) {
  const drifted = outputs
    .filter(
      ([file, content]) => !existsSync(file) || read(file, "utf8") !== content
    )
    .map(([file]) => file)
  if (existsSync(themesDir)) {
    for (const file of readdirSync(themesDir)) {
      if (file.endsWith(".css") && !expectedThemeFiles.has(file)) {
        drifted.push(join(themesDir, file) + " (unexpected)")
      }
    }
  }
  if (drifted.length) {
    console.error(
      "Generated theme files are out of date:\n" + drifted.join("\n")
    )
    process.exit(1)
  }
  console.log(expectedThemeFiles.size, "themes (check passed)")
} else {
  mkdirSync(themesDir, { recursive: true })
  if (flags["meta-out"])
    mkdirSync(resolve(flags["meta-out"]), { recursive: true })
  for (const [file, content] of outputs) write(file, content)
}
