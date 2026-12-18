import { expect, test } from "@playwright/test"
import { options, pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  expectColorWithinRgb,
  settleNode,
} from "../helpers/studio.ts"
import themesData from "../../src/generated/themes.json" with { type: "json" }
import collectionData from "../../src/generated/collection.json" with { type: "json" }

const themes = themesData as Record<
  string,
  { light: Record<string, string>; dark: Record<string, string> }
>
const collection = collectionData as Record<string, unknown>

test.use({
  viewport: { width: 1440, height: 910 },
})

test("All 14 curated gallery Presets render fonts, hover/dialog colors (<= 1/255 RGB), Colors surfaces, and responsive layouts", async ({
  page,
}) => {
  test.setTimeout(240_000)
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")
  const workspace = frame.locator("#workspace")
  const invite = frame.locator("[data-test=primary]")
  const covers = page.locator(".cover")

  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()
  const select = (name: string) =>
    page
      .getByRole("button", { name: new RegExp("^Apply " + name + " ") })
      .click()
  const font = (stack: string) => stack.split(",")[0]!.replaceAll('"', "")
  const metrics = () =>
    invite.evaluate((el) => {
      const node = el as HTMLElement
      const style = getComputedStyle(node)
      return [
        style.backgroundColor,
        node.offsetWidth,
        node.offsetHeight,
        style.transitionDuration,
      ] as [string, number, number, string]
    })

  await page.goto("/themes")
  await covers.first().waitFor()
  const names = Object.keys(collection)
  const available = await options(page, "Theme")
  expect(available).toHaveLength(23)
  expect(await covers.count()).toBe(names.length)
  for (const name of names) expect(available).toContain(name)

  for (const mode of ["light", "dark"] as const) {
    await click(mode)
    await settleNode(covers.first())
    expect(
      await covers.evaluateAll((nodes) =>
        nodes.every((el) => {
          const node = el as HTMLElement
          return (
            node.offsetHeight > 120 &&
            node.getBoundingClientRect().bottom <= innerHeight &&
            node.scrollWidth <= node.clientWidth
          )
        })
      )
    ).toBe(true)
  }

  await page
    .locator(".other-themes")
    .getByRole("button", { name: "Linear" })
    .click()
  await workspace.fill("Studio North 8")
  await frame.getByRole("button", { name: "14d", exact: true }).click()

  for (const name of names) {
    await click("Browse themes")
    await select(name)
    for (const mode of ["light", "dark"] as const) {
      const palette: Record<string, string> = {
        ...themes[name]!.light,
        ...(mode === "dark" ? themes[name]!.dark : {}),
      }
      await click(mode)
      await frame
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      await page.mouse.move(1, 1)
      await settleNode(invite)

      expect(await workspace.inputValue()).toBe("Studio North 8")
      expect(
        await frame
          .getByRole("button", { name: "14d", exact: true })
          .getAttribute("aria-pressed")
      ).toBe("true")

      if (palette["tm-button-secondary-pressed-fill"]) {
        const selected = frame.getByRole("button", {
          name: "14d",
          exact: true,
        })
        const expectedPressed =
          palette["tm-button-secondary-pressed-fill"] === "var(--primary)"
            ? palette.primary!
            : palette["secondary-foreground"]!
        expectColorWithinRgb(
          await selected.evaluate((el) => getComputedStyle(el).backgroundColor),
          expectedPressed,
          `${name} ${mode} pressed secondary`
        )
      }

      const style = await frame.locator(".workspace").evaluate((el) => {
        const title = el.querySelector("h1")!
        return {
          heading: getComputedStyle(title).fontFamily,
          body: getComputedStyle(el).fontFamily,
          nativeSystem: document.fonts.check("16px system-ui"),
          loaded: [...document.fonts]
            .filter((f) => f.status === "loaded")
            .map((f) => f.family.replace(/['"]/g, "")),
          sizes: [...el.querySelectorAll<HTMLElement>(".sizes button")].map(
            (b) => b.offsetHeight
          ),
          contextual:
            document.documentElement.hasAttribute("data-tm-contextual"),
        }
      })

      const heading = palette["tm-heading-font"]!.replace(
        "var(--font-sans)",
        palette["font-sans"]!
      ).replace("var(--font-serif)", palette["font-serif"]!)
      expect(font(style.heading), name).toBe(font(heading))
      expect(font(style.body), name).toBe(font(palette["font-sans"]!))
      for (const family of [font(style.heading), font(style.body)]) {
        expect(
          family === "system-ui"
            ? style.nativeSystem
            : style.loaded.includes(family),
          `${name} missing ${family} in ${style.loaded.join(", ")}`
        ).toBe(true)
      }
      expect(style.contextual).toBe(true)
      expect(style.sizes).toHaveLength(4)
      expect(
        style.sizes.every((x, i, a) => i === 0 || x > a[i - 1]!),
        `${name} ${style.sizes.join(",")}`
      ).toBe(true)

      const [base, width, height, duration] = await metrics()
      expectColorWithinRgb(base, palette.primary!, `${name} ${mode} primary`)
      expect(height).toBe(style.sizes[2])
      expect(
        Math.abs(
          parseFloat(duration) * 1000 - parseFloat(palette["tm-duration"]!)
        ),
        `${name} ${duration}`
      ).toBeLessThan(0.1)

      await invite.hover()
      await settleNode(invite)
      const [hover, w, h] = await metrics()
      expectColorWithinRgb(
        hover,
        palette["tm-action-primary-hover"]!,
        `${name} ${mode} hover`
      )
      expect([w, h], `${name} hover geometry`).toEqual([width, height])

      await invite.click()
      const dialog = frame.getByRole("dialog")
      await dialog.waitFor()
      await settleNode(dialog)
      expectColorWithinRgb(
        await dialog.evaluate((el) => getComputedStyle(el).backgroundColor),
        palette["tm-dialog-fill"]!,
        `${name} ${mode} dialog`
      )
      await page.keyboard.press("Escape")
      await dialog.waitFor({ state: "hidden" })
    }
  }

  await page.emulateMedia({ reducedMotion: "reduce" })
  await settleNode(invite)
  expect(parseFloat((await metrics())[3])).toBe(0)

  await page
    .getByRole("navigation", { name: "Preview navigation" })
    .getByRole("button", { name: "Colors", exact: true })
    .click()
  await pick(page, "Theme", "Velocity")
  const samples = frame.getByRole("button", { name: /^Create/ })
  await samples.first().waitFor()
  await click("Browse themes")
  await select("Folio")
  await samples.first().waitFor()
  expect(new URL(page.url()).pathname).toBe("/colors")

  for (const name of names) {
    await pick(page, "Theme", name)
    for (const mode of ["light", "dark"] as const) {
      await click(mode)
      await frame
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      await page.mouse.move(1, 1)
      const opts = frame.locator(".cd-actions .tm-secondary")
      await settleNode(opts.first())
      const rows = await opts.evaluateAll((nodes) =>
        nodes.map((el) => {
          const s = getComputedStyle(el)
          return [
            s.fontFamily,
            s.backgroundColor,
            s.getPropertyValue("--_tm-zone-control"),
          ] as [string, string, string]
        })
      )
      expect(rows).toHaveLength(3)
      for (const [family, fill, target] of rows) {
        expect(font(family), `${name} sample type`).toBe(
          font(themes[name]!.light["font-sans"]!)
        )
        expectColorWithinRgb(fill, target, `${name} ${mode} sample fill`)
      }
      await opts.first().hover()
      await settleNode(opts.first())
      const [over, target] = await opts
        .first()
        .evaluate((el) => [
          getComputedStyle(el).backgroundColor,
          getComputedStyle(el).getPropertyValue("--_tm-zone-hover"),
        ])
      expectColorWithinRgb(over!, target!, `${name} ${mode} sample hover`)
    }
  }

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 820 })
    await page.goto("about:blank")
    await page.goto("/themes")
    await covers.first().waitFor()
    await settleNode(covers.first())
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll(".cover,.caption,.collection")].every(
            (el) => el.scrollWidth <= el.clientWidth + 1
          )
      ),
      `gallery overflow ${width}`
    ).toBe(true)

    for (const name of names) {
      await select(name)
      await settleNode(invite)
      const overflow = await invite.evaluate(
        () => document.documentElement.scrollWidth - innerWidth
      )
      expect(overflow, `${name} preview ${width} overflow`).toBeLessThanOrEqual(
        1
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        ),
        `${name} studio overflow ${width}`
      ).toBe(true)
      await click("Browse themes")
    }
  }

  collector.assertNoErrors()
})
