import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { compile } from "tailwindcss"
import { expect, test } from "@playwright/test"

// Compile a standalone Tailwind consumer. Exercise classes that are absent
// from the demo screens, without adding test-only classes to the preview.
const require = createRequire(import.meta.url)
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8")

function attachErrorListeners(page) {
  const errors = []
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`)
  })
  page.on("console", (msg) => {
    const text = msg.text()
    if (msg.type() === "error") {
      errors.push(`console.error: ${text}`)
    } else if (msg.type() === "warning" && /Base UI/i.test(text)) {
      errors.push(`console.warn(Base UI): ${text}`)
    }
  })
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${response.url()}`)
    }
  })
  return errors
}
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
