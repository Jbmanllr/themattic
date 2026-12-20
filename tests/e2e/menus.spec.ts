import { colorKeys } from "@themattic/theme"
import type { FrameLocator, Page } from "@playwright/test"
import { expect, test } from "../helpers/fixtures.ts"
import { pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  openSection,
  previewFrame,
} from "../helpers/studio.ts"

const click = (ctx: Page | FrameLocator, name: string) =>
  ctx.getByRole("button", { name, exact: true }).click()
const combo = (ctx: Page | FrameLocator, name: string) =>
  ctx.getByRole("combobox", { name, exact: true })

test("Nested select menus, keyboard navigation, backdrop pickers, typography, and Stock classes across viewports", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000)

  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      baseURL,
    })
    const page = await context.newPage()
    const collector = attachErrorListeners(page)

    try {
      await page.goto("/primitives")
      await page.evaluate(() => document.fonts.ready)
      for (const name of ["Theme", "Examples"]) {
        const field = combo(page, name)
        await field.waitFor()
        const measure = () =>
          field.evaluate((el) => {
            const r = el.getBoundingClientRect()
            const scroller = el.closest(".nav-pages")
            return {
              x: Math.round((r.x + (scroller?.scrollLeft ?? 0)) * 100) / 100,
              y: Math.round(r.y * 100) / 100,
              width: Math.round(r.width * 100) / 100,
              height: Math.round(r.height * 100) / 100,
            }
          })
        const bounds = await measure()
        for (
          let i = 0;
          i < 32 &&
          !(await field.evaluate((el) => el.matches(":focus-visible")));
          i++
        ) {
          await page.keyboard.press("Tab")
        }
        expect(
          await field.evaluate(
            (el) =>
              el.matches(":focus-visible") &&
              getComputedStyle(el).boxShadow.includes("0px 0px 0px 2px")
          ),
          `${name} needs a visible keyboard ring at ${width}px`
        ).toBe(true)
        expect(await measure()).toEqual(bounds)
      }

      const frame = previewFrame(page)
      if (width === 320) await click(page, "light")
      expect(await page.locator("select").count()).toBe(0)

      await click(frame, "Background for All primitives")
      const text = combo(frame, "Text token")
      await text.click()
      const tokenList = frame.getByRole("listbox")
      await tokenList.waitFor()
      expect(await tokenList.getByRole("option").count()).toBe(colorKeys.length)
      await page.keyboard.press("Escape")
      await tokenList.waitFor({ state: "hidden" })
      expect(await text.isVisible()).toBe(true)

      await pick(frame, "Text token", "chart-5")
      await pick(frame, "Background token", "primary")
      expect(
        await frame
          .locator(".primitive-examples")
          .first()
          .evaluate((el) => {
            const node = el as HTMLElement
            return [node.style.color, node.style.backgroundColor]
          })
      ).toEqual(["var(--chart-5)", "var(--primary)"])
      await click(frame, "Close backdrop picker")

      await combo(page, "Theme").click()
      await page
        .locator('[role="option"][aria-selected="true"]:focus')
        .waitFor()
      await page.keyboard.press("ArrowDown")
      await page
        .locator('[role="option"]:focus')
        .filter({ hasText: "Luma" })
        .waitFor()
      await page.keyboard.press("Enter")
      await page.getByRole("listbox").waitFor({ state: "hidden" })
      expect(await combo(page, "Theme").innerText()).toBe("Luma")

      if (width <= 820) await click(page, "Toggle inspector")
      await openSection(page, "Typography")
      await pick(page, "Font sans", "JetBrains Mono Variable")
      expect(await combo(page, "Font sans").innerText()).toBe(
        "JetBrains Mono Variable"
      )
      await expect
        .poll(() =>
          frame
            .locator("body")
            .evaluate((el) => getComputedStyle(el).fontFamily)
        )
        .toContain("JetBrains Mono")
      await openSection(page, "Colors")
      await pick(page, "Palette", "Bubblegum")
      expect(await combo(page, "Palette").innerText()).toBe("Bubblegum")
      await pick(page, "Palette", "From theme")
      expect(await combo(page, "Palette").innerText()).toBe("From theme")
      if (width <= 820) await click(page, "Close inspector")

      await click(page, "Export")
      await page
        .getByRole("tab", { name: "Stock classes", exact: true })
        .click()
      await pick(page, "Source component", "input-group.tsx")
      const initialChanges = await page.locator(".changes").innerText()
      await combo(page, "Class list").click()
      const list = page.getByRole("listbox")
      const item = list.getByRole("option", {
        name: "inputGroupAddonVariants/align/inline-start",
        exact: true,
      })
      await item.scrollIntoViewIfNeeded()
      expect(
        await list.evaluate((el) => el.clientWidth >= el.scrollWidth),
        "Class paths should fit"
      ).toBe(true)
      await item.click()
      await list.waitFor({ state: "hidden" })
      await expect(combo(page, "Class list")).toHaveText(
        "inputGroupAddonVariants/align/inline-start",
        { useInnerText: true }
      )
      await expect(page.locator(".changes")).toContainText("--tm-input-padding")
      expect(await page.locator(".changes").innerText()).not.toBe(
        initialChanges
      )
      await click(page, "Close")
      await page.getByRole("dialog").waitFor({ state: "hidden" })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width)

      collector.assertNoErrors()
    } finally {
      await context.close()
    }
  }
})
