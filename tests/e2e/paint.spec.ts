import { expect, test, type Locator } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  importFileViaDialog,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
})

test("Material paint inheritance, gradient editor, multi-target copy, pointer states, CSS import, and compact layouts", async ({
  page,
}) => {
  test.setTimeout(120_000)
  const collector = attachErrorListeners(page)

  const role = (
    name: string,
    r: "button" | "textbox" | "checkbox" | "searchbox" | "slider" = "button"
  ) => page.getByRole(r, { name, exact: true })
  const click = (name: string) => role(name).click()
  const type = async (el: Locator, text: string) => {
    await el.fill(text)
    await el.press("Enter")
    await settleFrames(page)
  }
  const value = (label: string, text: string) =>
    type(role(label, "textbox"), text)
  const set = (name: string, text: string) =>
    type(page.locator("#tm-" + name), text)
  const section = (title: string) =>
    page.locator("aside .fold").filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    })
  const openSection = async (title: string) => {
    const trigger = section(title)
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const openFoundations = async (title: string) => {
    await click("Foundations")
    await openSection(title)
  }
  const openComponent = async (family: string, title?: string) => {
    await click("Components")
    await page.locator(".component-pill").filter({ hasText: family }).click()
    if (title) await openSection(title)
  }
  const openDisclosure = async (name: string) => {
    const trigger = page.getByRole("button", { name: new RegExp("^" + name) })
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const closeDisclosure = async (name: string) => {
    const trigger = page.getByRole("button", { name: new RegExp("^" + name) })
    if (
      (await trigger.count()) &&
      (await trigger.getAttribute("aria-expanded")) === "true"
    ) {
      await trigger.click()
    }
  }
  const openRawCss = async () => {
    const trigger = page.locator(".material-paint .raw-css-trigger").first()
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const scope = (name: string) => pick(page, "Apply to", name)
  const light = (name: string) => pick(page, "Lighting", name)
  const token = async () => {
    await openRawCss()
    return page.locator(".material-paint textarea").first().inputValue()
  }
  const loc = (sel: string) => page.frameLocator("iframe").locator(sel).first()
  const style = (sel: string, prop: keyof CSSStyleDeclaration) =>
    loc(sel).evaluate((el, p) => String(getComputedStyle(el)[p]), prop)
  const image = (sel = ".tm-card") => style(sel, "backgroundImage")
  const filter = (sel = ".tm-card") => style(sel, "backdropFilter")
  const primary = "[data-test=primary]"

  await page.goto("/?panel=materials")
  await loc("#workspace").waitFor()
  expect(
    await section("Materials & Elevation").getAttribute("aria-expanded")
  ).toBe("true")

  const copy = () => click("Copy to…")
  const destination = (name: string) => role(name, "checkbox")
  const dialog = page.getByRole("dialog")
  const checkToolbar = async () => {
    for (const sel of [
      '[id^="paint-target-"]',
      '[id^="paint-scope-"]',
      '[id^="paint-state-"]',
    ]) {
      const field = page.locator(sel)
      if (await field.count()) {
        await field.scrollIntoViewIfNeeded()
        expect(await field.isVisible(), sel + " should stay accessible").toBe(
          true
        )
      }
    }
  }

  await openComponent("Cards", "Frames & Ornaments")
  await openDisclosure("Title gradient")
  expect(await role("Copy to…").isDisabled()).toBe(true)
  const stack =
    "linear-gradient(174deg, var(--primary), transparent 52.8%), radial-gradient(red, blue)"
  await openRawCss()
  await set("title-rule-image", stack)
  await checkToolbar()
  const oldCard = await image()
  const oldButton = await image(primary)

  await copy()
  expect(await destination("Title rule").count()).toBe(0)
  await destination("Card").click()
  await click("Cancel")
  await dialog.waitFor({ state: "hidden" })

  await copy()
  expect(await role("Copy gradient").isDisabled()).toBe(true)
  const search = role("Filter targets", "searchbox")
  await search.fill("Card")
  await destination("Card").click()
  await search.fill("Primary buttons")
  await destination("Primary buttons").click()
  await destination("Primary buttons · Hover").click()
  await click("Copy to 3 targets")
  await dialog.waitFor({ state: "hidden" })
  expect(await image()).toMatch(/174deg.*radial-gradient/)
  expect(await image(primary)).toMatch(/174deg.*radial-gradient/)
  await click("Undo")
  expect(await image()).toBe(oldCard)
  expect(await image(primary)).toBe(oldButton)
  await click("Redo")
  await light("Dome")
  await closeDisclosure("Title gradient")

  await openComponent("Buttons", "Material & Glass")
  await pick(page, "Paint target", "Primary buttons")
  await pick(page, "State", "Hover")
  expect(await token()).toBe(stack)
  await click("light")
  expect(await token()).not.toBe(stack)
  await click("dark")
  await openComponent("Cards", "Material & Glass")
  expect(await token()).toBe(stack)
  await openFoundations("Materials & Elevation")
  await pick(page, "Paint target", "Shared panels")
  await light("Well")
  await openComponent("Menus & Dialogs", "Material & Glass")
  await pick(page, "Paint target", "Dialog")
  expect(await page.locator(".paint-source").textContent()).toMatch(
    /Follows Panels/
  )
  expect(await token()).toBe("")
  await copy()
  await destination("Inset frame").click()
  await click("Copy to 1 target")
  await dialog.waitFor({ state: "hidden" })
  await openComponent("Cards", "Frames & Ornaments")
  await pick(page, "Inset frame", "On")
  await openDisclosure("Frame gradient")
  expect(await token()).toMatch(/170deg/)
  await closeDisclosure("Frame gradient")

  await pick(page, "Theme", "Liquid")
  await click("light")
  const assertFixedShell = async () => {
    const size = await page.evaluate(() => [
      scrollY,
      document.documentElement.scrollHeight - innerHeight,
    ])
    expect(size, "Only the inspector should scroll").toEqual([0, 0])
  }
  await openComponent("Buttons", "Material & Glass")
  await pick(page, "Paint target", "Primary buttons")
  await assertFixedShell()
  await openFoundations("Materials & Elevation")
  await pick(page, "Paint target", "Shared panels")
  expect(await image()).toMatch(/146deg/)
  await openComponent("Cards", "Material & Glass")
  expect(await token()).toBe("")
  expect(await page.locator(".paint-source").textContent()).toMatch(
    /Follows Panels/
  )
  await light("Dome")
  expect(await image()).toMatch(/155deg/)
  await pick(page, "Card glass", "Frosted")
  await set("card-blur", "5")
  await set("card-opacity", "31")
  expect(await filter()).toMatch(/5px/)
  expect(await style(".tm-card", "backgroundColor")).toMatch(/0\.31/)
  expect(await filter("#workspace")).toMatch(/9px/)

  await openFoundations("Materials & Elevation")
  await pick(page, "Paint target", "Shared panels")
  await light("Well")
  expect(await image()).toMatch(/155deg/)

  // Liquid has its own dialog lens. Reset its two independent overrides
  // to demonstrate that both the surface image and blur still cascade.
  await loc(primary).click()
  await loc(".tm-dialog").waitFor()
  const lens = await image(".tm-dialog")
  expect(lens).toMatch(/radial-gradient/)
  expect(lens).not.toMatch(/170deg/)
  expect(await filter(".tm-dialog")).toMatch(/28px/)
  await page.keyboard.press("Escape")
  await loc(".tm-dialog").waitFor({ state: "hidden" })

  await openComponent("Menus & Dialogs", "Material & Glass")
  await pick(page, "Paint target", "Dialog")
  await click("Inherit")
  await pick(page, "Dialog glass", "Inherit")
  await loc(primary).click()
  await loc(".tm-dialog").waitFor()
  expect(await image(".tm-dialog")).toMatch(/170deg/)
  expect(await filter(".tm-dialog")).toMatch(/22px/)
  await page.keyboard.press("Escape")
  await loc(".tm-dialog").waitFor({ state: "hidden" })

  await click("Reset --tm-dialog-image")
  await click("Reset --tm-dialog-filter")
  await loc(primary).click()
  await loc(".tm-dialog").waitFor()
  expect(await image(".tm-dialog")).toBe(lens)
  expect(await filter(".tm-dialog")).toMatch(/28px/)
  await page.keyboard.press("Escape")
  await loc(".tm-dialog").waitFor({ state: "hidden" })

  await openComponent("Cards", "Material & Glass")
  await click("Inherit")
  expect(await image()).toMatch(/170deg/)
  await light("Off")
  expect(await image()).toBe("none")
  await click("Reset --tm-card-image")
  expect(await image()).toMatch(/170deg/)
  await click("dark")
  expect(await image()).toMatch(/146deg/)
  expect(await filter()).toMatch(/22px/)
  await click("light")
  expect(await filter()).toMatch(/5px/)

  await click("Add gradient")
  await click("Add stop")
  const before = await token()
  await role("Stop 2", "slider").press("ArrowRight")
  expect(await token()).not.toBe(before)
  await value("Stop position", "56")
  await value("Stop color", "#c4205f")
  await value("Stop opacity", "43")
  expect(await token()).toMatch(/196 32 95 .*43%\) 56%/)
  await value("Gradient angle", "113")
  await click("Duplicate gradient")
  await pick(page, "Gradient type", "Radial")
  await value("Gradient center X", "34")
  await value("Gradient size", "65% 80%")
  expect(await token()).toMatch(/65% 80% at 34%/)
  await click("Move gradient up")
  expect(await token()).toMatch(/^radial-gradient/)
  await click("Move gradient down")
  expect(await token()).toMatch(/^linear-gradient\(113deg/)
  await pick(page, "Gradient type", "Conic")
  await role("Repeating gradient", "checkbox").click()
  expect(await image()).toMatch(/repeating-conic-gradient/)
  await click("Remove gradient")
  expect(await token()).not.toMatch(/conic/)

  await openRawCss()
  await set(
    "card-image",
    "linear-gradient(in oklab, red, blue), linear-gradient(83deg, red, blue)"
  )
  await page.locator('[aria-label="Select gradient 2"]').click()
  await value("Gradient angle", "97")
  expect(await token()).toMatch(
    /^linear-gradient\(in oklab, red, blue\), linear-gradient\(97deg/
  )

  await openComponent("Buttons", "Material & Glass")
  await pick(page, "Paint target", "Secondary & outline")
  await scope("Outline")
  await pick(page, "State", "Hover")
  await light("Dome")
  expect(await token()).toMatch(/155deg/)
  await pick(page, "State", "Pressed")
  await light("Well")
  const outline = ".tm-outline:not([aria-pressed])"
  const btn = loc(outline)
  const rest = await image(outline)
  await btn.hover()
  expect(await image(outline)).toMatch(/155deg/)
  await page.mouse.down()
  expect(await image(outline)).toMatch(/170deg/)
  await page.mouse.move(0, 0)
  await page.mouse.up()
  expect(await image(outline)).toBe(rest)

  await click("Export")
  const css = await page.getByRole("dialog").locator("pre").innerText()
  await click("Close")
  await dialog.waitFor({ state: "hidden" })
  expect(css).toMatch(/--tm-card-image: .*97deg/)
  expect(css).toMatch(/--tm-button-outline-hover-image: .*155deg/)

  await pick(page, "Theme", "Relief")
  await openComponent("Segmented", "Material & Glass")
  expect(await token()).toBe("var(--tm-primary-image)")
  await click("Add gradient")
  expect(await token()).toMatch(/^linear-gradient/)
  await click("Reset --tm-selected-image")
  expect(await token()).toBe("var(--tm-primary-image)")

  await pick(page, "Theme", "Prisme")
  await openComponent("Cards", "Frames & Ornaments")
  await openDisclosure("Header art layers")
  const arc = await token()
  expect(arc).toMatch(/var\(--chart-3\)/)
  await value("Gradient center X", "garbage")
  expect(await token()).toBe(arc)
  await value("Gradient center X", "92%")
  expect(await token()).toMatch(/at 92% -18%/)
  expect(
    await loc("[data-slot=card-action]").evaluate(
      (el) => getComputedStyle(el, "::before").backgroundImage
    )
  ).toMatch(/at 92%/)
  await page
    .locator(".material-paint")
    .getByRole("button", { name: "Reset --tm-action-image", exact: true })
    .click()
  expect(await token()).toBe(arc)
  await closeDisclosure("Header art layers")

  await pick(page, "Theme", "Nova")
  await openFoundations("Materials & Elevation")
  await pick(page, "Paint target", "All materials")
  await light("Well")
  expect(await image()).toMatch(/170deg/)
  expect(await image(primary)).toMatch(/170deg/)
  await pick(page, "Paint target", "Shared panels")
  await light("Dome")
  expect(await image()).toMatch(/155deg/)
  expect(await image(primary)).toMatch(/170deg/)
  await click("Inherit")
  expect(await image()).toMatch(/170deg/)

  await importFileViaDialog(page, {
    name: "test.css",
    mimeType: "text/css",
    content: css,
  })
  await page.reload()
  await loc("#workspace").waitFor()
  expect(await image()).toMatch(/97deg/)
  expect(await filter()).toMatch(/5px/)

  await openComponent("Cards", "Material & Glass")
  await page.setViewportSize({ width: 390, height: 830 })
  await settleFrames(page)
  if (await page.locator(".shell.closed").isVisible()) {
    await click("Toggle inspector")
  }
  await click("Add gradient")
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    await assertFixedShell()
    const overflow = await page
      .locator(".scroll")
      .evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow, `horizontal overflow ${width}px`).toBeLessThan(2)
  }

  await openComponent("Buttons", "Material & Glass")
  await pick(page, "Paint target", "Secondary & outline")
  await scope("Outline")
  await pick(page, "State", "Pressed")
  await light("Dome")
  await checkToolbar()
  await copy()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  )
  await destination("Card").click()
  await click("Copy to 1 target")
  await dialog.waitFor({ state: "hidden" })
  await openComponent("Cards", "Material & Glass")
  expect(await token()).toMatch(/155deg/)

  collector.assertNoErrors()
})
