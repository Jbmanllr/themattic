import { readFileSync } from "node:fs"
import { expect, test } from "../helpers/fixtures.ts"
import { pick } from "../helpers/pickers.ts"
import {
  expectColorWithinRgb,
  importFileViaDialog,
  openComponent,
  previewFrame,
  sectionTrigger,
  settleFrames,
} from "../helpers/studio.ts"

const COLOR_FN_RE = /(?:rgba?|hsla?|oklch|lch|oklab|lab|color)\([^)]*\)/g

function expectShadowsEquivalent(
  actual: string,
  expected: string,
  label: string
) {
  const actualColors = actual.match(COLOR_FN_RE) ?? []
  const expectedColors = expected.match(COLOR_FN_RE) ?? []
  expect(
    actual.replace(COLOR_FN_RE, "<color>"),
    `${label} shadow geometry`
  ).toBe(expected.replace(COLOR_FN_RE, "<color>"))
  expect(actualColors.length, `${label} color count`).toBe(
    expectedColors.length
  )
  for (let i = 0; i < actualColors.length; i++) {
    expectColorWithinRgb(
      actualColors[i]!,
      expectedColors[i]!,
      `${label} layer ${i + 1} color`
    )
  }
}

test.use({
  viewport: { width: 1250, height: 820 },
})

test("Shadow editor layers, reordering, limits, modes, CSS export/reimport, ring preservation, and mobile layout", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true })
  const click = (name: string) => button(name).click()
  const openSection = async (title: string) => {
    const trigger = sectionTrigger(page, title)
    await expect(async () => {
      if ((await trigger.getAttribute("aria-expanded")) !== "true") {
        await trigger.click()
      }
      await expect(trigger).toHaveAttribute("aria-expanded", "true")
    }).toPass()
  }
  const openComponentShadow = async (family: string, title = "Shadows") => {
    await openComponent(page, family)
    await openSection(title)
  }
  const stack = page.locator(".shadow-editor")
  const count = async (n: number) =>
    expect(await page.locator(".shadow-row").count()).toBe(n)
  const entry = (label: string) => page.getByLabel(label, { exact: true })
  const field = async (label: string, s: string) => {
    await entry(label).fill(s)
    await entry(label).press("Enter")
    await settleFrames(page)
  }
  const openRawCss = async () => {
    const trigger = page.getByRole("button", { name: /^Advanced · Raw CSS/ })
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const surface = previewFrame(page).locator("[data-slot=card]").first()
  const shadow = () => surface.evaluate((el) => getComputedStyle(el).boxShadow)

  await page.goto("/")
  await openComponentShadow("Cards", "Shadow")
  await stack.waitFor()
  await count(1)
  const original = await shadow()

  await click("Add shadow layer")
  await count(2)
  await field("Layer X", "-3.5")
  await field("Layer Y", "7")
  await field("Layer Blur", "14")
  await field("Layer Spread", "-1")
  await entry("Shadow color").fill("#cc2288")
  await field("Layer opacity", "42.5")
  await click("Move layer up")
  await page.waitForFunction(() =>
    document.querySelector(".shadow-row")?.textContent?.includes("-3.5")
  )
  const current = await shadow()
  expect(current).toContain("-3.5px 7px 14px -1px")
  expect(current.indexOf("-3.5px")).toBeLessThan(
    current.indexOf("0px 0.5px 1px 1px")
  )

  await click("light")
  await count(2)
  expect(await shadow()).not.toContain("-3.5px")
  await click("dark")
  expect(await shadow()).toBe(current)

  await openComponentShadow("Menus & Dialogs")
  await count(3)
  await pick(page, "Shadow target", "Dialog")
  await count(5)
  expect(await button("Add shadow layer").isDisabled()).toBe(true)
  await click("Remove layer")
  await count(4)
  await click("Auto")
  await count(0)
  await click("None")
  await click("Layers")
  await count(4)

  await click("Foundations")
  await openSection("Materials & Elevation")
  await pick(page, "Shadow target", "Shared controls")
  await count(1)
  await click("None")
  await count(0)

  await click("Export")
  const dlPromise = page.waitForEvent("download")
  await page.locator('a[download="theme.css"]').click()
  const content = readFileSync((await (await dlPromise).path())!)
  expect(content.toString()).toMatch(
    /--tm-card-shadow: -3.5px 7px 14px -1px rgb\(204 34 136 \/ 42.5%\)/
  )
  expect(content.toString()).toContain("--tm-control-shadow: 0 0 #0000;")
  await click("Close")
  await page.getByRole("dialog").waitFor({ state: "hidden" })

  await openComponentShadow("Cards", "Shadow")
  await page.locator('[title="Reset --tm-card-shadow"]').click()
  expect(await shadow()).toBe(original)

  await importFileViaDialog(page, {
    name: "theme.css",
    mimeType: "text/css",
    content,
  })
  await page.waitForFunction(() =>
    document.querySelector(".themePick span")?.textContent?.includes("Imported")
  )
  await count(2)
  expectShadowsEquivalent(await shadow(), current, "reimported card shadow")

  await click("Move layer down")
  await click("Remove layer")
  await click("Remove layer")
  await count(0)
  expect(await button("None").getAttribute("aria-pressed")).toBe("true")
  expect(await shadow(), "ring must survive").toContain("0px 0px 0px 0.5px")

  await pick(page, "Theme", "Nova")
  await expect(button("Auto")).toHaveAttribute("aria-pressed", "true")
  await click("Layers")
  await count(1)

  await page.setViewportSize({ width: 390, height: 740 })
  expect(
    await page.locator(".scroll").evaluate((e) => e.scrollWidth - e.clientWidth)
  ).toBe(0)

  await page.goto("/?panel=surfaces")
  await stack.waitFor()
  expect(
    await sectionTrigger(page, "Shadow").getAttribute("aria-expanded")
  ).toBe("true")

  await openComponentShadow("Inputs & Selects")
  await pick(page, "Shadow target", "Fields")
  await click("Layers")
  await field("Layer Blur", "22")
  expect(await entry("Layer Blur").inputValue()).toBe("22")

  await openComponentShadow("Buttons")
  await pick(page, "Shadow target", "Primary button")
  await click("Layers")
  await field("Layer Blur", "13")
  await openRawCss()
  await entry("Shadow CSS").fill("inset 0 0 3px #f07")
  await entry("Shadow CSS").blur()
  await count(0)
  expect(await entry("Shadow CSS").inputValue()).toBe("inset 0 0 3px #f07")

  await openComponentShadow("Inputs & Selects")
  await pick(page, "Shadow target", "Fields")
  expect(await entry("Layer Blur").inputValue()).toBe("22")
  await openComponentShadow("Buttons")
  await pick(page, "Shadow target", "Primary button")
  await openRawCss()
  expect(await entry("Shadow CSS").inputValue()).toBe("inset 0 0 3px #f07")

  // Rejected raw CSS stays in the field with an inline error; a valid commit clears it.
  const rawCss = entry("Shadow CSS")
  const rawCssError = stack.getByRole("alert")
  await rawCss.fill("not a shadow")
  await rawCss.blur()
  await expect(rawCss).toHaveAttribute("aria-invalid", "true")
  await expect(rawCss).toHaveValue("not a shadow")
  await expect(rawCssError).toBeVisible()
  await expect(rawCss).toHaveAccessibleDescription(/^Invalid CSS\./)
  // Typing withdraws the error; a second rejected value raises it again.
  await rawCss.fill("still not a shadow")
  await expect(rawCssError).toHaveCount(0)
  await rawCss.blur()
  await expect(rawCssError).toBeVisible()
  await expect(rawCss).toHaveAttribute("aria-invalid", "true")
  await rawCss.fill("0 0 2px #07f")
  await rawCss.blur()
  await expect(rawCssError).toHaveCount(0)
  await expect(rawCss).not.toHaveAttribute("aria-invalid", "true")
  await expect(rawCss).toHaveValue("0 0 2px #07f")
})
