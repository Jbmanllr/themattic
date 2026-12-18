import { expect, test } from "@playwright/test"
import { options, pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleFrames } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1470, height: 1040 },
  reducedMotion: "reduce",
})

test("Slider pointer coalescing, linked spacing axes, em/rem units, font lists, and direct contrast overrides", async ({
  page,
}) => {
  test.setTimeout(90_000)
  const collector = attachErrorListeners(page)
  const f = page.frameLocator("iframe")
  const target = (label: string) =>
    page.getByRole("button", { name: label, exact: true })
  const click = (name: string) => target(name).click()
  const enter = async (k: string, v: string) => {
    const el = page.locator("#" + k)
    await el.fill(v)
    await el.press("Enter")
    await settleFrames(page)
  }
  const section = (title: string) =>
    page.locator("aside .fold").filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    })
  const panel = async (name: string) => {
    await click("Foundations")
    const trigger = section(name)
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const key = (k: string, btn: string) =>
    page
      .locator("#tm-" + k)
      .locator("..")
      .getByRole("slider")
      .press(btn)
  const rect = (label: string) =>
    f
      .locator('[aria-label="' + label + '"]')
      .first()
      .evaluate((el) => el.getBoundingClientRect().height)
  const reset = () => page.locator('[title="Reset edits"]').click()

  await page.goto("/primitives")
  await f.locator(".primitive-row").first().waitFor()
  await pick(page, "Theme", "Nova")
  await panel("Scale & Radius")

  for (const token of ["tm-control-height", "tm-action-padding"]) {
    const line = page.locator("#" + token).locator("..")
    await line.scrollIntoViewIfNeeded()
    const rail = line.locator("[data-slot=slider-track]")
    const value = async () =>
      Number(await line.getByRole("slider").inputValue())
    const start = await value()
    const bounds = (await rail.boundingBox())!
    const knob = (await line.locator("[data-slot=slider-thumb]").boundingBox())!
    const x = knob.x + knob.width / 2
    const y = knob.y + knob.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    let last = start
    for (const offset of [4, 8, 14, 24]) {
      await page.mouse.move(x + offset, y)
      // Cross the 650ms keyboard coalescing threshold while pointer stays down.
      if (offset === 8) await page.waitForTimeout(750)
      const pos = (await rail.boundingBox())!
      expect(pos.x, token).toBe(bounds.x)
      expect(pos.width, token).toBe(bounds.width)
      expect(await value()).toBeGreaterThanOrEqual(last)
      last = await value()
    }
    await page.mouse.up()
    expect(last).toBeGreaterThan(start)
    await click("Undo")
    expect(await value()).toBe(start)
    await click("Redo")
    expect(await value()).toBe(last)
    await click("Undo")
    expect(await value()).toBe(start)
  }

  await key("control-scale", "Home")
  await expect.poll(() => rect("Role sm")).toBe(14)
  await expect.poll(() => rect("Role default")).toBe(16)
  await reset()
  await panel("Scale & Radius")
  await page.getByRole("button", { name: /Spacing overrides/ }).click()
  await click("Link spacing axes")
  await key("spacing-x", "End")
  await click("Link spacing axes")
  await key("spacing-x", "Home")
  expect(await page.locator("#tm-spacing-x").inputValue()).toBe("0.4rem")
  expect(await page.locator("#tm-spacing-y").inputValue()).toBe("0.15rem")
  expect(await rect("Your name")).toBeGreaterThan(19)
  await enter("tm-spacing-x", "0.16rem")
  expect(await page.locator("#tm-spacing-y").inputValue()).toBe("0.15rem")
  await key("spacing-y", "End")
  expect(await page.locator("#tm-spacing-x").inputValue()).toBe("0.5rem")

  await reset()
  await click("Link padding axes")
  await key("padding-y", "End")
  await expect.poll(() => rect("Role sm")).toBe(28)
  await expect.poll(() => rect("Role default")).toBe(32)
  await click("Components")
  await click("Inputs & Selects")
  await click("Select")
  await enter("tm-select-height", "30px")
  await expect.poll(() => rect("Role default")).toBe(30)

  await reset()
  await click("Buttons")
  await enter("tm-button-height", "2em")
  await expect.poll(() => rect("Edit default button")).toBe(28)
  expect(
    await page
      .locator("#tm-button-height")
      .locator("..")
      .getByRole("slider")
      .count()
  ).toBe(0)
  await enter("tm-button-height", "2rem")
  await key("button-height", "ArrowRight")
  await expect.poll(() => rect("Edit default button")).toBe(32.5)

  await pick(page, "Theme", "Linear")
  await panel("Typography")
  for (const menu of ["Font sans", "Heading font", "Font serif", "Font mono"]) {
    const names = await options(page, menu)
    expect(names).toHaveLength(new Set(names).size)
  }

  await page
    .locator("nav")
    .getByRole("button", { name: "Colors", exact: true })
    .click()
  await page.getByRole("button", { name: /^Contrast checks/ }).click()
  await page
    .getByRole("button", { name: /Advanced · Direct overrides/ })
    .click()
  for (const k of [
    "primary",
    "primary-foreground",
    "tm-button-primary-hover",
  ]) {
    await enter(k, "#000000")
  }
  const rows = page
    .locator(".cc-pair")
    .filter({ hasText: /Primary foreground on primary/i })
  expect(await rows.count()).toBe(2)
  for (const row of await rows.all()) {
    expect((await row.locator("code.cc-score").innerText()).trim()).toBe(
      "1.00:1"
    )
    expect(await row.locator(".cc-action button").count()).toBe(0)
  }

  await reset()
  const fix = page.getByRole("button", {
    name: /^Fix Primary foreground on primary hover$/i,
  })
  await fix.click()
  await click("Apply fix")
  expect(await fix.count()).toBe(0)

  collector.assertNoErrors()
})
