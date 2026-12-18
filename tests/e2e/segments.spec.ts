import { expect, test, type Locator } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleNode } from "../helpers/studio.ts"
import themesData from "../../src/generated/themes.json" with { type: "json" }

const themes = themesData as Record<string, unknown>

test.use({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
})

test("Segmented ButtonGroup, ToggleGroup, and Tabs parity, keyboard navigation, scopes, and 23-preset responsiveness", async ({
  page,
}) => {
  test.setTimeout(150_000)
  const collector = attachErrorListeners(page)
  const f = page.frameLocator("iframe")
  const demo = f.getByRole("region", { name: "Segmented controls" })
  const groups = demo.locator("[data-tm-segmented]")
  const control = (i: number, n: number) =>
    groups.nth(i).getByText(n + "d", { exact: true })
  const style = (loc: Locator, key: keyof CSSStyleDeclaration) =>
    loc.evaluate((el, k) => String(getComputedStyle(el)[k]), key)
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()
  const settle = () => settleNode(demo)

  const field = async (key: string, color: string) => {
    const input = page.locator("#tm-" + key)
    await input.fill(color)
    await input.press("Enter")
    await settle()
  }

  await page.goto("/motifs")
  await demo.waitFor()
  await pick(page, "Theme", "Prisme")
  expect(await groups.count()).toBe(3)

  const modeSwitch = f.getByRole("switch", { name: "Shared finish" })
  const panels = demo.getByRole("tabpanel")
  for (let i = 0; i < 3; i++) {
    await control(i, 14).click()
    await settle()
    expect(
      await control(i, 14).getAttribute(
        i === 2 ? "aria-selected" : "aria-pressed"
      )
    ).toBe("true")
    expect(await demo.getByText("2,318", { exact: true }).count()).toBe(i + 1)
  }
  expect(await panels.count()).toBe(1)
  expect(await panels.innerText()).toMatch(/2,318/)
  await control(2, 14).press("ArrowRight")
  await control(2, 30).press("Enter")
  await settle()
  expect(await panels.innerText()).toMatch(/5,107/)
  await control(1, 14).press("ArrowLeft")
  await control(1, 7).press("Space")
  await settle()
  expect(await control(1, 7).getAttribute("aria-pressed")).toBe("true")

  await modeSwitch.click()
  await settle()
  for (let i = 0; i < 3; i++) {
    expect(await style(groups.nth(i), "backdropFilter")).toBe("none")
  }
  expect(await panels.innerText()).toMatch(/5,107/)
  await modeSwitch.click()
  for (let i = 0; i < 3; i++) await control(i, 7).click()
  await page.mouse.move(0, 0)

  for (const name of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", name)
    for (const mode of ["light", "dark"] as const) {
      await click(mode)
      await f
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      await settle()
      const result = await groups.evaluateAll((items) =>
        items.map((group) => {
          const el = group as HTMLElement
          const g = getComputedStyle(el)
          const active = getComputedStyle(
            el.querySelector("[aria-pressed=true],[aria-selected=true]")!
          )
          return [
            el.offsetWidth,
            el.offsetHeight,
            g.borderRadius,
            g.backdropFilter,
            g.paddingTop,
            g.columnGap,
            g.backgroundColor,
            g.boxShadow,
            active.backgroundColor,
            active.color,
            active.height,
          ]
        })
      )
      expect(result[1], `${name} ${mode} ToggleGroup`).toEqual(result[0])
      expect(result[2], `${name} ${mode} Tabs`).toEqual(result[0])
      const hovers: string[] = []
      for (let i = 0; i < 3; i++) {
        await control(i, 7).hover()
        await settle()
        hovers.push(await style(control(i, 7), "backgroundColor"))
      }
      expect(
        new Set(hovers).size,
        `${name} selected hovers ${hovers.join("; ")}`
      ).toBe(1)
      await page.mouse.move(0, 0)
      if (name === "Prisme") {
        expect(await style(groups.first(), "backdropFilter")).toMatch(
          /blur\(13px\)/
        )
      }
    }
  }

  await pick(page, "Theme", "Prisme")
  await click("light")
  await f.locator("html:not(.dark)").waitFor()
  await field("segment-active-fill", "#713c51")
  const fills = () =>
    Promise.all([0, 1, 2].map((i) => style(control(i, 7), "backgroundColor")))
  expect(await fills()).toEqual(Array(3).fill("rgb(113, 60, 81)"))
  await pick(page, "Selection scope", "Tabs")
  await field("segment-tab-active-fill", "#1b4b32")
  expect(await fills()).toEqual([
    "rgb(113, 60, 81)",
    "rgb(113, 60, 81)",
    "rgb(27, 75, 50)",
  ])
  await click("dark")
  await f.locator("html.dark").waitFor()
  await settle()
  expect(
    (await fills()).every(
      (c) => !["rgb(27, 75, 50)", "rgb(113, 60, 81)"].includes(c)
    )
  ).toBe(true)
  await click("light")
  await f.locator("html:not(.dark)").waitFor()
  await click("Reset --tm-segment-tab-active-fill")
  await settle()
  expect(await fills()).toEqual(Array(3).fill("rgb(113, 60, 81)"))
  await pick(page, "Selection scope", "All three")
  await click("Reset --tm-segment-active-fill")

  for (const name of Object.keys(themes)) {
    await pick(page, "Theme", name)
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 940 })
      await settle()
      expect(
        await demo.evaluate((el) =>
          [el, ...el.querySelectorAll("[data-slot=card]")].every(
            (n) => n.scrollWidth <= n.clientWidth + 1
          )
        ),
        `${name} ${width}`
      ).toBe(true)
    }
  }

  collector.assertNoErrors()
})
