import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { cn } from "cn"
import { compile } from "tailwindcss"
import { expect, test } from "@playwright/test"
import { sites } from "../src/sites.mjs"
import { applyFileRules } from "../src/tokens.mjs"
import { attachErrorListeners } from "./helpers.mjs"

// Compile a standalone Tailwind consumer. Exercise classes that are absent
// from the demo screens, without adding test-only classes to the preview.
const require = createRequire(import.meta.url)
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8")

const cases = [
  ["p-2.5", "padding", "5px 15px"],
  ["p-3 px-2 pb-1", "padding", "6px 12px 2px"],
  ["py-2 ps-2 pe-1", "padding", "4px 6px 4px 12px"],
  ["p-[13px]", "padding", "13px"],
  ["gap-2", "gap", "6px 10px"],
  ["gap-2 gap-x-3 gap-y-1", "gap", "3px 15px"],
  ["gap-[11px]", "gap", "11px"],
  ["m-2", "margin", "16px 14px"],
  ["-m-2", "margin", "-16px -14px"],
  ["mx-3 -mt-2 mb-0.5", "margin", "-16px 21px 4px"],
  ["-ms-1 me-2", "margin", "0px 14px 0px -7px"],
  ["m-[13px]", "margin", "13px"],
  ["space-x-2", "marginRight", "10px", true],
  ["space-x-2 space-x-reverse", "marginLeft", "10px", true],
  ["space-y-2", "marginBottom", "6px", true],
  ["-space-y-2 space-y-reverse", "marginTop", "-6px", true],
  ["-space-x-0.5", "marginRight", "-2.5px", true],
  ["space-y-[11px]", "marginBottom", "11px", true],
  ["h-11", "height", "44px"],
  ["h-[44px]", "height", "44px"],
  ["p-2 md:px-4", "padding", "4px 24px"],
]

test("Core Tailwind spacing and height utility cascade @smoke", async ({
  page,
}) => {
  const errors = attachErrorListeners(page)
  const { build } = await compile(
    [
      readFileSync(require.resolve("tailwindcss/theme.css"), "utf8"),
      read("../core.css"),
      "@tailwind utilities;",
    ].join("\n")
  )
  const css = build(cases.flatMap(([name]) => name.split(" ")))

  await page.setContent("<!DOCTYPE html><body></body>")
  await page.addStyleTag({ content: css })

  const mismatches = await page.evaluate((entries) => {
    const root = document.documentElement
    root.style.cssText =
      "--spacing:4px;--tm-spacing-x:7px;--tm-spacing-y:8px;--tm-padding-x:6px;--tm-padding-y:2px;--tm-gap-x:5px;--tm-gap-y:3px;--tm-control-scale:1.2"
    return entries
      .map(([name, property, expected, child]) => {
        const el = document.createElement("div")
        el.className = name
        el.append(document.createElement("div"), document.createElement("div"))
        document.body.append(el)
        const target = child ? el.firstElementChild : el
        const actual = getComputedStyle(target)[property]
        return { name, property, expected, actual }
      })
      .filter((v) => v.expected !== v.actual)
  }, cases)

  expect(mismatches).toEqual([])
  expect(errors, `Unexpected runtime errors:\n${errors.join("\n")}`).toEqual([])
})

test("Core ContextMenuSubContent submenu shadow fallback cascade @smoke", async ({
  page,
}) => {
  const errors = attachErrorListeners(page)
  const stockSrc = read("../stock/context-menu.tsx")
  const rulesDoc = JSON.parse(read("../rules.json"))
  const applied = applyFileRules(
    "context-menu.tsx",
    stockSrc,
    rulesDoc.files["context-menu.tsx"]
  )
  expect(applied.errors).toEqual([])

  const syncedSites = sites("context-menu.tsx", applied.text)
  const contentSite = syncedSites.find(
    (site) => site.key === "ContextMenuContent/cn"
  )
  const subSite = syncedSites.find(
    (site) => site.key === "ContextMenuSubContent/className"
  )
  expect(contentSite).toBeTruthy()
  expect(subSite).toBeTruthy()

  const mergedClasses = cn(contentSite.value, subSite.value)
  const mergedTokens = mergedClasses.split(/\s+/).filter(Boolean)
  expect(mergedTokens.filter((token) => token === "tm-menu")).toHaveLength(1)
  expect(mergedTokens).not.toContain("shadow-lg")

  const { build } = await compile(
    [
      readFileSync(require.resolve("tailwindcss/theme.css"), "utf8"),
      read("../core.css"),
      "@tailwind utilities;",
    ].join("\n")
  )
  const css = build(mergedTokens)

  await page.setContent("<!DOCTYPE html><body></body>")
  await page.addStyleTag({ content: css })

  const shadows = await page.evaluate((className) => {
    const root = document.documentElement
    root.style.setProperty("--border", "rgb(200, 200, 200)")
    root.style.setProperty(
      "--tm-submenu-shadow",
      "0px 11px 22px 1px rgb(1, 2, 3)"
    )
    root.style.setProperty("--tm-menu-shadow", "0px 7px 14px 1px rgb(4, 5, 6)")
    root.style.setProperty(
      "--tm-surface-shadow",
      "0px 3px 6px 1px rgb(7, 8, 9)"
    )
    root.style.setProperty("--shadow-lg", "0px 15px 30px 1px rgb(10, 11, 12)")

    const el = document.createElement("div")
    el.setAttribute("data-slot", "context-menu-sub-content")
    el.className = className
    el.style.transition = "none"
    document.body.append(el)

    const submenu = getComputedStyle(el).boxShadow
    root.style.removeProperty("--tm-submenu-shadow")
    const menu = getComputedStyle(el).boxShadow
    root.style.removeProperty("--tm-menu-shadow")
    const surface = getComputedStyle(el).boxShadow
    root.style.removeProperty("--tm-surface-shadow")
    const stockLg = getComputedStyle(el).boxShadow

    return { submenu, menu, surface, stockLg }
  }, mergedClasses)

  expect(shadows.submenu).toContain("rgb(1, 2, 3)")
  expect(shadows.submenu).toContain("0px 11px 22px 1px")
  expect(shadows.menu).not.toContain("rgb(1, 2, 3)")
  expect(shadows.menu).toContain("rgb(4, 5, 6)")
  expect(shadows.menu).toContain("0px 7px 14px 1px")
  expect(shadows.surface).not.toContain("rgb(4, 5, 6)")
  expect(shadows.surface).toContain("rgb(7, 8, 9)")
  expect(shadows.surface).toContain("0px 3px 6px 1px")
  expect(shadows.stockLg).not.toContain("rgb(7, 8, 9)")
  expect(shadows.stockLg).toContain("rgb(10, 11, 12)")
  expect(shadows.stockLg).toContain("0px 15px 30px 1px")
  expect(errors, `Unexpected runtime errors:\n${errors.join("\n")}`).toEqual([])
})
