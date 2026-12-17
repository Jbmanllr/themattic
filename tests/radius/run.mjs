import { overrides, overridesCss } from "./overrides.mjs"
import { spacing, spacingCss } from "./spacing.mjs"
import { scale, scaleCss, scaleTheme } from "./scale.mjs"
import { aliases } from "./aliases.mjs"
import { custom } from "./custom.mjs"
import { families, roundtrip, bindings } from "./families.mjs"
import { base, modes } from "./base.mjs"
import { chromium, webkit } from "playwright"
import { createServer } from "vite"
import { partial, recovery, unreadable } from "./recovery.mjs"
import { shapes, mobileShapes, stockShapes, linear } from "./shapes.mjs"
import {
  colorValues,
  demoControls,
  interfaceSettings,
  workspace,
} from "./workspace.mjs"

const journeys = {
  overrides,
  overridesCss,
  spacing,
  spacingCss,
  scale,
  scaleCss,
  scaleTheme,
  partial,
  recovery,
  unreadable,
  base,
  modes,
  aliases,
  custom,
  families,
  roundtrip,
  bindings,
  shapes,
  mobileShapes,
  stockShapes,
  linear,
  colorValues,
  interfaceSettings,
  demoControls,
  workspace,
}
const browsers = { chromium, webkit }
const [scenario = "all", engine = "all"] = process.argv.slice(2)
function selected(options, key) {
  if (key === "all") return Object.entries(options)
  if (!Object.hasOwn(options, key)) throw new Error(`Unknown selection: ${key}`)
  return [[key, options[key]]]
}

const editor = await createServer({ server: { host: "127.0.0.1", port: 0 } })
try {
  await editor.listen()
  for (const [name, type] of selected(browsers, engine)) {
    const browser = await type.launch()
    try {
      for (const [label, journey] of selected(journeys, scenario)) {
        const context = await browser.newContext({
          reducedMotion: "reduce",
          viewport: { width: 1440, height: 960 },
        })
        const page = await context.newPage()
        const errors = []
        context.on("weberror", (event) => errors.push(event.error()))
        page.setDefaultTimeout(7500)
        await page.goto(editor.resolvedUrls.local[0] + "?v=1&p=cards")
        await page.getByRole("button", { name: /Theme preset/ }).waitFor()
        await journey(page)
        await context.close()
        if (errors.length) throw new AggregateError(errors, label)
        console.log(`PASS ${name} / ${label}`)
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await editor.close()
}
