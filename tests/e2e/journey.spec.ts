import { readFileSync } from "node:fs"
import { expect, test, type Locator } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  importFileViaDialog,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1370, height: 940 },
})

test("Core Studio editing journey: tokens, focus, hover, overrides, export/reimport, reload, mobile, and consumer @smoke", async ({
  page,
}) => {
  const collector = attachErrorListeners(page)
  const f = page.frameLocator("iframe")
  const el = (selector: string) => f.locator(selector).first()
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()

  const openFoundations = async (title: string) => {
    await click("Foundations")
    const trigger = page.locator("aside .fold").filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    })
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }

  const openComponent = async (family: string) => {
    await click("Components")
    await page.locator(".component-pill").filter({ hasText: family }).click()
  }

  const style = (loc: Locator, key: keyof CSSStyleDeclaration) =>
    loc.evaluate((node, prop) => String(getComputedStyle(node)[prop]), key)

  const check = async (
    sel: string,
    key: keyof CSSStyleDeclaration,
    want: string
  ) => {
    await expect
      .poll(() => style(el(sel), key), {
        message: `${sel} ${String(key)} should be ${want}`,
      })
      .toBe(want)
  }

  const edit = async (k: string, v: string) => {
    const input = page.locator("#" + k)
    await input.fill(v)
    await input.press("Enter")
    await settleFrames(page)
  }

  await page.goto("/")
  const b = "[data-test=primary]"
  const input = "#workspace"
  const sel = "[data-slot=select-trigger]"
  const group = "[data-slot=input-group]"

  await el(b).waitFor()
  await openFoundations("Scale & Radius")
  await edit("tm-control-height", "43")
  for (const s of [b, input, sel, group]) await check(s, "height", "43px")
  await check("[data-slot=input-group-control]", "height", "41px")

  await openComponent("Buttons")
  await edit("tm-button-height", "36")
  await check(b, "height", "36px")
  await check(input, "height", "43px")
  await edit("tm-button-radius", "6")
  await check(b, "borderRadius", "6px")
  await check(
    "[data-slot=button-group] button:first-child",
    "borderTopLeftRadius",
    "6px"
  )
  await check(
    "[data-slot=button-group] button:last-child",
    "borderTopRightRadius",
    "6px"
  )

  await openComponent("Cards")
  await edit("tm-card-space", "22")
  await edit("tm-card-radius", "24")
  await check("[data-slot=card]", "rowGap", "22px")
  await check("[data-slot=card-header]", "borderTopLeftRadius", "24px")

  await openComponent("Menus & Dialogs")
  await edit("tm-dialog-radius", "17")
  await el(b).click()
  await check("[data-slot=dialog-content]", "borderRadius", "17px")
  await page.keyboard.press("Escape")
  await el("[data-slot=dialog-content]").waitFor({ state: "hidden" })

  await openFoundations("Focus")
  await edit("tm-focus-width", "5")
  await el(input).focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  await check(input, "outlineWidth", "5px")
  expect(await style(el(input), "outlineStyle")).toBe("solid")
  expect(await style(el(input), "outlineOffset")).toBe("-1px")

  await el(b).focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  await check(b, "outlineWidth", "5px")
  expect(await style(el(b), "outlineOffset")).toBe("2px")
  const shadow = await style(el(b), "boxShadow")
  expect(shadow).toContain("0.5px 1px 1px")

  await openFoundations("Colors")
  const overrides = page.getByRole("button", {
    name: /Advanced · Direct overrides/,
  })
  if ((await overrides.getAttribute("aria-expanded")) !== "true") {
    await overrides.click()
  }
  await edit("tm-button-primary-hover", "#ff0099")
  await el(b).hover()
  await check(b, "backgroundColor", "rgb(255, 0, 153)")

  await click("light")
  await el(b).hover()
  await expect
    .poll(async () =>
      (await style(el(b), "backgroundColor")).replace(/[0-9.]+/g, (n) =>
        String(+Number(n).toFixed(3))
      )
    )
    .toBe("lch(47 50.26 286.91)")

  await click("dark")
  await pick(page, "Examples", "Local overrides")
  await check('[data-case="0"]', "height", "36px")
  await check('[data-case="1"]', "height", "28px")
  await check('[data-case="1"]', "borderRadius", "8px")
  await el('[data-case="2"]').hover()
  await check('[data-case="2"]', "backgroundColor", "rgb(255, 0, 153)")
  await el('[data-case="3"]').hover()
  expect(await style(el('[data-case="3"]'), "backgroundColor")).not.toBe(
    "rgb(255, 0, 153)"
  )

  await click("Export")
  const css = await page.getByRole("dialog").locator("pre").innerText()
  expect(css).toContain("--tm-button-height: 36px")
  expect(css).not.toContain("themattic-style")
  const dlPromise = page.waitForEvent("download")
  await page.locator('a[download="theme.css"]').click()
  const dl = await dlPromise
  const content = readFileSync((await dl.path())!)
  expect(content.toString()).toBe(css)
  await click("Close")
  await page.getByRole("dialog").waitFor({ state: "hidden" })

  await pick(page, "Theme", "Sera")
  await check('[data-case="0"]', "height", "40px")

  await importFileViaDialog(page, {
    name: "my.css",
    mimeType: "text/css",
    content,
  })
  await check('[data-case="0"]', "height", "36px")
  await page.reload()
  await check('[data-case="0"]', "height", "36px")

  await click("Primitives")
  await el('[aria-label="Edit sm button"]').click()
  await edit("tm-button-height-sm", "37")
  await check('[aria-label="Edit sm button"]', "height", "37px")
  await el('[aria-label="Preview on Primary"]').click()
  const backdrop = el(".primitive-examples")
  const prev = await style(backdrop, "backgroundColor")
  await el('[aria-label="Swap page colors"]').click()
  await expect.poll(() => style(backdrop, "backgroundColor")).not.toBe(prev)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await el(".primitive-row").waitFor()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )
  expect(
    await el(".demo-surface").evaluate((e) => e.scrollWidth - e.clientWidth)
  ).toBe(0)

  await page.goto("/consumer.html?dark")
  await page.locator(b).waitFor()
  expect(await style(page.locator(b), "height")).toBe("28px")
  expect(await page.locator("iframe").count()).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )

  collector.assertNoErrors()
})
