import { expect, test } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleFrames } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
})

test("Preview viewport presets, custom dimensions, all 31 preview pages, and responsive shell widths @smoke", async ({
  page,
}) => {
  test.setTimeout(120_000)
  const collector = attachErrorListeners(page)
  const btn = (name: string) => page.getByRole("button", { name, exact: true })
  const click = (name: string) => btn(name).click()
  const frame = page.frameLocator("iframe")
  const preview = page.locator("iframe")
  const settings = () => click("Preview size")

  async function check(width?: number, height?: number, fit = true) {
    await settleFrames(page)
    await expect
      .poll(async () => {
        return preview.evaluate((el) => {
          const iframe = el as HTMLIFrameElement
          const win = iframe.contentWindow!
          const rect = iframe.getBoundingClientRect()
          const box = iframe.closest(".preview-area")!.getBoundingClientRect()
          const nav = document.querySelector("nav")!
          return {
            w: win.innerWidth,
            h: win.innerHeight,
            available: box.width,
            rendered: rect.width,
            inset: Math.min(
              rect.left - box.left,
              rect.top - box.top,
              box.right - rect.right,
              box.bottom - rect.bottom
            ),
            desktop: win.matchMedia("(min-width: 64rem)").matches,
            overflow: Math.max(
              document.documentElement.scrollWidth - innerWidth,
              document.documentElement.scrollHeight - innerHeight,
              nav.scrollWidth - nav.clientWidth
            ),
          }
        })
      })
      .toMatchObject({
        w: width ?? expect.any(Number),
      })

    const size = await preview.evaluate((el) => {
      const iframe = el as HTMLIFrameElement
      const win = iframe.contentWindow!
      const rect = iframe.getBoundingClientRect()
      const box = iframe.closest(".preview-area")!.getBoundingClientRect()
      const nav = document.querySelector("nav")!
      return {
        w: win.innerWidth,
        h: win.innerHeight,
        available: box.width,
        rendered: rect.width,
        inset: Math.min(
          rect.left - box.left,
          rect.top - box.top,
          box.right - rect.right,
          box.bottom - rect.bottom
        ),
        desktop: win.matchMedia("(min-width: 64rem)").matches,
        overflow: Math.max(
          document.documentElement.scrollWidth - innerWidth,
          document.documentElement.scrollHeight - innerHeight,
          nav.scrollWidth - nav.clientWidth
        ),
      }
    })
    expect(size.w).toBe(width ?? size.available)
    if (height) expect(size.h).toBe(height)
    expect(size.desktop).toBe(size.w >= 1024)
    expect(size.overflow, JSON.stringify(size)).toBeLessThanOrEqual(1)
    if (fit) expect(size.inset, JSON.stringify(size)).toBeGreaterThanOrEqual(-1)
    else expect(size.rendered).toBe(size.w)
  }

  async function preset(label: string) {
    const name = "Preview " + label
    if (!(await btn(name).isVisible())) await settings()
    await click(name)
    await page.locator(".screen-settings").waitFor({ state: "hidden" })
  }

  async function custom(width: number, height: number, fit = true) {
    await settings()
    for (const [name, n] of [
      ["Width (px)", width],
      ["Height (px)", height],
    ] as const) {
      await page.getByRole("spinbutton", { name }).fill(String(n))
    }
    const checkbox = page.getByRole("checkbox", { name: "Fit to space" })
    if ((await checkbox.isChecked()) !== fit) await checkbox.click()
    await click("Apply")
    await page.locator(".screen-settings").waitFor({ state: "hidden" })
    await check(width, height, fit)
  }

  await page.goto("/")
  await frame.locator("#workspace").waitFor()
  await check()

  await frame.locator("#workspace").fill("Responsive studio")
  await frame.getByRole("button", { name: "14d" }).click()
  await frame.getByRole("button", { name: "Invite", exact: true }).click()
  await frame.locator("#email").fill("draft@example.com")

  for (const [label, width] of Object.entries({
    base: 390,
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    "2xl": 1536,
  })) {
    await preset(label)
    await check(width)
    expect(
      await frame
        .locator(".gridwork")
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length
        )
    ).toBe(width < 736 ? 1 : 2)
    expect(await frame.locator("#email").inputValue()).toBe("draft@example.com")
  }

  await frame.getByRole("button", { name: "Cancel" }).click()
  expect(await frame.locator("#workspace").inputValue()).toBe(
    "Responsive studio"
  )
  expect(
    await frame
      .getByRole("button", { name: "14d" })
      .getAttribute("aria-pressed")
  ).toBe("true")

  await custom(735, 812)
  await custom(1536, 940, false)
  await custom(736, 414)
  await click("Toggle inspector")
  await check(736, 414)
  await click("Full screen")
  await check(736, 414)
  await click("Exit full screen")
  await click("Browse themes")
  expect(await btn("Preview size").isVisible()).toBe(false)
  await click("Overview")
  await check(736, 414)
  await click("Toggle inspector")
  await preset("Auto")
  await check()

  await preset("sm")
  const primaryTabs = new Set(["Primitives", "Colors", "Charts"])
  for (const name of [
    "Motifs & segmented",
    "Primitives",
    "Colors",
    "Local overrides",
    "Charts",
    "Cards",
    "Typography",
    "Dashboard",
    "Application",
    "Mail",
    "Marketing",
    "Issue tracker",
    "AI agent",
    "Dispatch map",
    "Studio finances",
    "Music",
    "Video",
    "Shop catalog",
    "Product detail",
    "Help & FAQ",
    "Rental map",
    "Rental details",
    "My trips",
    "Blog",
    "Category",
    "Blog post",
    "User settings",
    "Notifications",
    "Discussion board",
    "Thread",
  ]) {
    if (primaryTabs.has(name)) {
      await click(name)
    } else {
      await pick(page, "Examples", name)
    }
    await frame.locator("#root").filter({ hasText: /\S/ }).waitFor()
    await frame
      .locator("#root")
      .getByText("Loading…", { exact: true })
      .waitFor({ state: "hidden" })
    await check(640)
  }

  await click("Overview")
  await frame.locator("#workspace").waitFor()
  await click("Toggle inspector")
  for (const width of [1280, 1024, 840, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 790 })
    await settleFrames(page)
    await preset("2xl")
    await check(1536)
    await preset("Auto")
    await check()
  }

  await custom(375, 812)
  await page.reload()
  await frame.locator("#workspace").waitFor()
  await check()

  collector.assertNoErrors()
})
