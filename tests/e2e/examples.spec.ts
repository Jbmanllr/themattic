import type { FrameLocator, Page } from "@playwright/test"
import { expect, test } from "../helpers/fixtures.ts"
import { options, pick } from "../helpers/pickers.ts"
import { previewFrame } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
})

test("Example screen switcher, Shop/FAQ/Dispatch/Finances interactions, Charts tabs, and browser history", async ({
  page,
}) => {
  test.setTimeout(90_000)
  const frame = previewFrame(page)
  const button = (name: string, doc: Page | FrameLocator = frame) =>
    doc.getByRole("button", { name, exact: true })

  async function screen(id: string) {
    const slug = id.toLowerCase()
    await page.waitForURL(new RegExp(`/${slug}$`))
    await page.locator(`iframe[src$="?${slug}"]`).waitFor()
    await frame.locator(".demo-surface").filter({ hasText: /\S/ }).waitFor()
    await frame
      .getByText("Loading…", { exact: true })
      .waitFor({ state: "hidden" })
  }

  await page.goto("/issues")
  await screen("Issues")
  // 25 examples + 2 Core checks (Motifs & segmented, Local overrides)
  expect(new Set(await options(page, "Examples")).size).toBe(27)
  await button("Previous example", page).click()
  await screen("Overrides")
  await button("Next example", page).click()
  await screen("Issues")
  await button("Next example", page).click()
  await screen("Agent")

  await pick(page, "Examples", "Shop catalog")
  await screen("Catalog")
  const tile = frame.locator(".al-tile a").nth(1)
  const name = await tile.locator("strong").innerText()
  await tile.click()
  await screen("Product")
  expect(await frame.locator("h1").innerText()).toBe(name)
  await button("Help").click()
  await screen("FAQ")
  await frame.getByRole("searchbox", { name: "Search help" }).fill("payment")
  await button("Will my card be charged?").click()
  await button("Helpful").click()
  expect(await button("Helpful").getAttribute("aria-pressed")).toBe("true")
  await page.goBack()
  await screen("Product")
  expect(await frame.locator("h1").innerText()).toBe(name)
  await page.goForward()
  await screen("FAQ")
  await button("Shop").click()
  await screen("Catalog")

  await pick(page, "Examples", "Dispatch map")
  await screen("Operations")
  await frame.getByLabel("Search routes").fill("Maya")
  await button("Zoom in").click()
  await button("Route").click()
  await button("Complete next stop").click()
  await frame.getByText(/8 of 11 stops completed/).waitFor()
  await page.keyboard.press("Escape")

  await pick(page, "Examples", "Studio finances")
  await screen("Reports")
  await frame.getByRole("button", { name: /^Jan invoices/ }).click()
  await frame
    .locator("[data-slot=card-title]")
    .getByText("$7,380", { exact: true })
    .waitFor()
  await button("New invoice").click()
  await frame.getByLabel("Client", { exact: true }).fill("Fox Studio")
  await frame.getByLabel("Amount (USD)").fill("100")
  await button("Create invoice").click()
  await frame
    .locator("[data-slot=card-title]")
    .getByText("$7,480", { exact: true })
    .waitFor()
  await pick(frame, "Invoice status", "Pending")
  await frame.getByText("Fox Studio").click()
  await button("Mark as paid").click()
  await button("Show all invoices for Jan 2025").click()
  await frame.getByText("Fox Studio").waitFor()
  expect(await frame.locator(".folio-line").count()).toBe(4)

  await button("Overview", page).click()
  await button("Charts", page).click()
  await screen("Charts")
  await frame.getByText("Area Chart - Interactive", { exact: true }).waitFor()
  await frame.getByRole("tab", { name: "Bar Charts", exact: true }).click()
  await frame.getByText("Bar Chart - Interactive", { exact: true }).waitFor()
  await frame.getByRole("tab", { name: "Pie Charts", exact: true }).click()
  await frame.getByText("Pie Chart - Interactive", { exact: true }).waitFor()
})

test("The address and the preview agree after a chart category pick and a Charts tab click", async ({
  page,
}) => {
  const frame = previewFrame(page)
  await page.goto("/charts")
  await frame.getByText("Area Chart - Interactive", { exact: true }).waitFor()
  await frame.getByRole("tab", { name: "Bar Charts", exact: true }).click()
  await page.waitForURL(/\/charts\/bar$/)

  // /charts names the default category, so the preview must show it again.
  await page.getByRole("button", { name: "Charts", exact: true }).click()
  await page.waitForURL(/\/charts$/)
  await expect(
    frame.getByRole("tab", { name: "Area Charts", exact: true })
  ).toHaveAttribute("aria-selected", "true")

  await page.goBack()
  await page.waitForURL(/\/charts\/bar$/)
  await expect(
    frame.getByRole("tab", { name: "Bar Charts", exact: true })
  ).toHaveAttribute("aria-selected", "true")
})

test("Embedded sync-url and navigate messages while Themes is open preserve /themes and keep Charts in sync", async ({
  page,
}) => {
  const frame = previewFrame(page)
  const browseThemes = page.getByRole("button", {
    name: "Browse themes",
    exact: true,
  })
  const hiddenBarTab = frame.locator('[role="tab"]', { hasText: "Bar Charts" })

  await page.goto("/charts")
  await frame.getByText("Area Chart - Interactive", { exact: true }).waitFor()

  await browseThemes.click()
  await page.waitForURL(/\/themes$/)
  await expect(browseThemes).toHaveAttribute("aria-pressed", "true")
  await expect(page).toHaveTitle("Themes · Themattic")

  // Trigger a real sync-url from the hidden mounted Charts preview, plus a
  // hidden navigate message while the Themes collection is open.
  await hiddenBarTab.evaluate((el) => {
    if (el instanceof HTMLElement) el.click()
  })
  await expect(hiddenBarTab).toHaveAttribute("aria-selected", "true")
  await frame.locator("body").evaluate(() => {
    window.parent.postMessage(
      { kind: "navigate", route: "Catalog" },
      window.location.origin
    )
  })
  await page.evaluate(
    () => new Promise<void>((resolve) => setTimeout(resolve, 100))
  )

  expect(new URL(page.url()).pathname).toBe("/themes")
  await expect(page).toHaveTitle("Themes · Themattic")
  await expect(browseThemes).toHaveAttribute("aria-pressed", "true")

  // Clicking Charts from /themes must reload the preview back to Area Charts
  // because syncedRouteRef recorded the hidden move to Charts/bar.
  await page.getByRole("button", { name: "Charts", exact: true }).click()
  await page.waitForURL(/\/charts$/)
  await expect(
    frame.getByRole("tab", { name: "Area Charts", exact: true })
  ).toHaveAttribute("aria-selected", "true")

  // Re-opening Themes, moving the hidden preview to Bar Charts again, and
  // closing Themes via the toggle must return to /charts/bar and preserve Back.
  await browseThemes.click()
  await page.waitForURL(/\/themes$/)
  await hiddenBarTab.evaluate((el) => {
    if (el instanceof HTMLElement) el.click()
  })
  await expect(hiddenBarTab).toHaveAttribute("aria-selected", "true")
  await page.evaluate(
    () => new Promise<void>((resolve) => setTimeout(resolve, 100))
  )
  expect(new URL(page.url()).pathname).toBe("/themes")

  await browseThemes.click()
  await page.waitForURL(/\/charts\/bar$/)
  await expect(
    frame.getByRole("tab", { name: "Bar Charts", exact: true })
  ).toHaveAttribute("aria-selected", "true")

  await page.goBack()
  await page.waitForURL(/\/themes$/)
  await expect(browseThemes).toHaveAttribute("aria-pressed", "true")
})
