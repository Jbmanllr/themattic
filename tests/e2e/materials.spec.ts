import { expect, test, type Locator } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  importFileViaDialog,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1470, height: 1040 },
  reducedMotion: "reduce",
})

test("Material presets, nine paint targets, glass tint/blur, mode isolation, CSS import, and media fallbacks", async ({
  page,
  browserName,
}) => {
  test.setTimeout(120_000)
  const collector = attachErrorListeners(page)
  const f = page.frameLocator("iframe")
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()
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
  const openPaint = async (target: string) => {
    if (target === "Page canvas") {
      await openFoundations("Materials & Elevation")
      await pick(page, "Paint target", "Page canvas")
    } else if (target === "Panels & menus") {
      await openFoundations("Materials & Elevation")
      await pick(page, "Paint target", "Shared panels")
    } else if (
      target === "Primary buttons" ||
      target === "Secondary & outline"
    ) {
      await openComponent("Buttons", "Material & Glass")
      await pick(page, "Paint target", target)
    } else if (target === "Fields & selects") {
      await openComponent("Inputs & Selects", "Material & Glass")
    } else if (target === "Selected choices") {
      await openComponent("Segmented", "Material & Glass")
    } else {
      await openComponent("Switches & Sliders", "Materials")
      await pick(page, "Paint target", target)
    }
  }
  const openRawCss = async () => {
    const trigger = page.locator(".material-paint .raw-css-trigger")
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
  const loc = (selector: string): Locator => f.locator(selector).first()
  const style = (sel: string, key: keyof CSSStyleDeclaration) =>
    loc(sel).evaluate((el, k) => String(getComputedStyle(el)[k]), key)
  const enter = async (k: string, v: string) => {
    const el = page.locator("#tm-" + k)
    await el.fill(v)
    await el.press("Enter")
    await settleFrames(page)
  }
  const image = (sel: string) => style(sel, "backgroundImage")
  const card = ".tm-card"
  const primary = "[data-test=primary]"
  const field = "#workspace"
  const track = ".tm-switch"

  await page.goto("/")
  await loc(field).waitFor()

  for (const name of ["Clay", "Relief", "Studio", "Glass", "Liquid"]) {
    await pick(page, "Theme", name)
    for (const mode of ["light", "dark"] as const) {
      await click(mode)
      await f
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      for (const el of [
        card,
        primary,
        ".tm-outline",
        "[data-slot=switch-thumb]",
        "[aria-pressed=true]",
      ]) {
        await expect
          .poll(() => image(el), { message: `${name} ${mode} ${el}` })
          .toMatch(/gradient\(/)
      }
      const isGlass = ["Glass", "Liquid"].includes(name)
      const filter = await style(card, "backdropFilter")
      if (isGlass) expect(filter).toMatch(/blur\(22px\)/)
      else expect(filter).toBe("none")

      const idle = await style(primary, "boxShadow")
      const box = (await loc(primary).boundingBox())!
      await loc(primary).hover()
      await page.mouse.down()
      const pressed = await style(primary, "boxShadow")
      expect(pressed, `${name} ${mode} physical press`).not.toBe(idle)
      expect(pressed).toMatch(/inset/)
      const now = (await loc(primary).boundingBox())!
      expect([now.width, now.height]).toEqual([box.width, box.height])
      await page.mouse.move(1, 1)
      await page.mouse.up()
      expect(await style(primary, "boxShadow")).toBe(idle)
    }
  }

  await click("light")
  await f.locator("html:not(.dark)").waitFor()
  const original = await image(card)
  for (const [target, selector] of [
    ["Page canvas", "body"],
    ["Panels & menus", card],
    ["Primary buttons", primary],
    ["Secondary & outline", ".tm-outline"],
    ["Fields & selects", field],
    ["Selected choices", "[aria-pressed=true]"],
    ["Switch track", track],
    ["Switch & slider thumb", "[data-slot=switch-thumb]"],
  ] as const) {
    await openPaint(target)
    const outline = target === "Secondary & outline"
    const preset = await image(selector)
    if (outline) {
      await pick(page, "Apply to", "Outline")
      await click("Inherit")
      expect(await image(selector)).not.toBe(preset)
      await pick(page, "Apply to", "Entire family")
    }
    const before = await image(selector)
    await pick(page, "Lighting", "Off")
    expect(await image(selector), target).toBe("none")
    await pick(page, "Lighting", "Dome")
    expect(await image(selector)).toMatch(/155deg/)
    await page.locator(".material-paint .revert").click()
    expect(await image(selector)).toBe(before)
    if (outline) {
      await pick(page, "Apply to", "Outline")
      await click("Reset --tm-button-outline-image")
      expect(await image(selector)).toBe(preset)
    }
  }

  await openPaint("Progress & slider")
  await pick(page, "Lighting", "Gloss")
  await click("Primitives")
  await loc("[data-slot=slider-range]").waitFor({ state: "attached" })
  expect(await image("[data-slot=slider-range]")).toMatch(/47%/)
  const progress = "[data-slot=progress-indicator]"
  const independent = await image(progress)
  expect(independent).not.toBe(await image("[data-slot=slider-range]"))
  await pick(page, "Apply to", "Progress")
  await click("Inherit")
  expect(await image(progress)).toMatch(/47%/)
  await click("Reset --tm-progress-image")
  expect(await image(progress)).toBe(independent)

  await click("Overview")
  await loc(field).waitFor()
  await openComponent("Switches & Sliders", "Colors")
  await enter("switch-on-fill", "#ff00ff")
  if ((await loc(track).getAttribute("aria-checked")) !== "true") {
    await loc(track).click()
  }
  expect(await style(track, "backgroundColor")).toBe("rgb(255, 0, 255)")

  await openPaint("Panels & menus")
  await openRawCss()
  await enter("surface-image", "linear-gradient(47deg, red, blue)")
  expect(await image(card)).toMatch(/47deg/)
  await enter("surface-blur", "6")
  await enter("control-blur", "3")
  await enter("surface-opacity", "41")
  await enter("control-opacity", "52%")
  expect(await style(card, "backgroundColor")).toMatch(/0\.41/)
  expect(await style(field, "backgroundColor")).toMatch(/0\.52/)
  expect(await style(card, "backdropFilter")).toMatch(/6px/)
  expect(await style(field, "backdropFilter")).toMatch(/3px/)

  await click("dark")
  await f.locator("html.dark").waitFor()
  expect(await image(card)).not.toMatch(/47deg/)
  expect(await style(card, "backdropFilter")).toMatch(/22px/)
  await click("light")
  await f.locator("html:not(.dark)").waitFor()
  expect(await image(card)).toMatch(/47deg/)
  await click("Reset --tm-surface-image")
  expect(await image(card)).toBe(original)

  await click("Export")
  const css = await page.getByRole("dialog").locator("pre").innerText()
  expect(css).toMatch(/--tm-surface-blur: 6px/)
  await click("Close")
  await page.getByRole("dialog").waitFor({ state: "hidden" })

  await pick(page, "Theme", "Nova")
  await importFileViaDialog(page, {
    name: "liquid.css",
    mimeType: "text/css",
    content: css,
  })
  await page.reload()
  await loc(field).waitFor()
  expect(await style(card, "backdropFilter")).toMatch(/6px/)
  expect(await image(card)).toMatch(/gradient/)

  if (browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    })
    expect(await style(card, "backdropFilter")).toBe("none")
    expect(await style(field, "backdropFilter")).toBe("none")
    expect(await image("body")).toBe("none")
    await page.emulateMedia({ forcedColors: "active" })
    expect(await image(primary)).toBe("none")
    expect(await image(card)).toBe("none")
  }

  collector.assertNoErrors()
})
