import { expect, test, type FrameLocator, type Page } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
})

test("Rove multi-page demo navigation via clean paths, booking flow, journal, notifications, and community", async ({
  page,
}) => {
  test.setTimeout(90_000)
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")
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

  const go = (id: string) => page.goto("/" + id.toLowerCase())
  const link = (name: string) => frame.getByRole("link", { name, exact: true })
  const text = (value: string) => frame.getByText(value, { exact: true })
  const press = async (name: string) => button(name).click()

  await go("Rentals")
  await press("Zoom in")
  await press("Reset map")
  await press("Villa Maris on map, $284")
  await frame.locator(".rv-map-pop a").click()
  await screen("Rental/maris")
  await press("All photos")
  await press("Next")
  await text("Photo 2 of 5").waitFor()
  await page.keyboard.press("Escape")
  await press("Choose guests")
  await press("Add child")
  await page.keyboard.press("Escape")
  await text("3 guests").waitFor()
  await text("$980").waitFor()
  await press("Reserve")
  await frame.getByLabel("Guest name").fill("")
  await frame
    .getByRole("checkbox", { name: "I agree to the house rules" })
    .click()
  await frame.getByRole("switch", { name: "Split payment (demo)" }).click()
  await text(
    "$490 now and $490 at check-in. No money will be charged."
  ).waitFor()
  await press("Confirm booking")
  await text("Enter a guest name").waitFor()
  await frame.getByLabel("Guest name").fill("Test Guest")
  await press("Confirm booking")
  await link("View my trips").click()
  await screen("Trips")
  await frame.getByRole("link", { name: /^Notifications,/ }).click()
  await screen("Notifications")
  await frame
    .getByText(/Villa Maris ·/)
    .first()
    .click()
  await screen("Trips")
  await frame
    .locator("article")
    .filter({ hasText: "Villa Maris" })
    .getByText("View home")
    .click()
  await screen("Rental/maris")
  await text("These dates are already booked. Choose new dates.").waitFor()
  expect(await button("Reserve").isDisabled()).toBe(true)
  await link("Trips").click()
  await frame
    .locator("article")
    .filter({ hasText: "Villa Maris" })
    .getByText("Reservation details")
    .click()
  await press("Cancel reservation")
  await press("Confirm cancellation")
  await link("View home").click()
  await screen("Rental/maris")
  expect(await button("Reserve").isEnabled()).toBe(true)

  await go("Blog")
  await frame
    .getByRole("navigation", { name: "Categories" })
    .getByText("Design")
    .click()
  await screen("Category/design")
  await link("A house built around a tree").last().click()
  await screen("Post/courtyard")
  await press("Bookmark A house built around a tree")
  await link("The Journal").click()
  await press("Reading list")
  expect(await frame.locator(".rv-story").count()).toBe(1)
  await link("User settings").click()
  await frame.getByLabel("Display name").fill("Alex Guest")
  await press("Save changes")
  await text("Changes saved").waitFor()
  await frame.getByRole("link", { name: /^Notifications,/ }).click()
  await press("Mark all as read")
  await press("Unread")
  await text("All caught up").waitFor()
  await link("Notification preferences").click()
  await screen("Settings/alerts")
  await frame.getByRole("switch", { name: "Journal stories" }).click()
  await link("Open notification center").click()
  await press("Journal")
  await text("No notifications here").waitFor()

  await link("Community").click()
  await press("New discussion")
  await frame.getByLabel("Title", { exact: true }).fill("Sunrise at West Bay")
  await frame
    .getByLabel("Details", { exact: true })
    .fill("Any favorite viewpoints?")
  await press("Post discussion")
  await text("Sunrise at West Bay").waitFor()
  await text("Alex Guest").waitFor()
  await press("Upvote Sunrise at West Bay")
  await frame
    .getByLabel("Your reply")
    .fill("I found a quiet bench at the pier.")
  await press("Post reply")
  await text("1 reply").waitFor()
  await link("All discussions").click()
  await press("Following")
  await frame.getByLabel("Search discussions").fill("quiet bench")
  await text("Sunrise at West Bay").click()
  await text("I found a quiet bench at the pier.").waitFor()
  expect(
    await button("Upvote Sunrise at West Bay").getAttribute("aria-pressed")
  ).toBe("true")

  collector.assertNoErrors()
})
