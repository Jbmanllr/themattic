import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(6000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (
    m.type() === "error" ||
    (m.type() === "warning" && /Base UI/.test(m.text()))
  )
    errors.push(m.text());
});
const frame = page.frameLocator("iframe");
const button = (name, doc = frame) =>
  doc.getByRole("button", { name, exact: true });
async function screen(id) {
  await page.waitForURL("**/#" + id);
  await page.locator('iframe[src$="?' + id + '"]').waitFor();
  await frame.locator(".demo-surface").filter({ hasText: /\S/ }).waitFor();
  await frame
    .getByText("Loading…", { exact: true })
    .waitFor({ state: "hidden" });
}
const go = (id) => page.goto("http://127.0.0.1:5200/#" + id);
const link = (name) => frame.getByRole("link", { name, exact: true });
const text = (value) => frame.getByText(value, { exact: true });
const press = async (name) => button(name).click();
try {
  await go("Rentals");
  await press("Zoom in");
  await press("Reset map");
  await press("Villa Maris on map, $284");
  await frame.locator(".rv-map-pop a").click();
  await screen("Rental/maris");
  await press("All photos");
  await press("Next");
  await text("Photo 2 of 5").waitFor();
  await page.keyboard.press("Escape");
  await press("Choose guests");
  await press("Add child");
  await page.keyboard.press("Escape");
  await text("3 guests").waitFor();
  await text("$980").waitFor();
  await press("Reserve");
  await frame.getByLabel("Guest name").fill("");
  await frame
    .getByRole("checkbox", { name: "I agree to the house rules" })
    .click();
  await frame.getByRole("switch", { name: "Split payment (demo)" }).click();
  await text(
    "$490 now and $490 at check-in. No money will be charged.",
  ).waitFor();
  await press("Confirm booking");
  await text("Enter a guest name").waitFor();
  await frame.getByLabel("Guest name").fill("Test Guest");
  await press("Confirm booking");
  await link("View my trips").click();
  await screen("Trips");
  await frame.getByRole("link", { name: /^Notifications,/ }).click();
  await screen("Notifications");
  await frame
    .getByText(/Villa Maris ·/)
    .first()
    .click();
  await screen("Trips");
  await frame
    .locator("article")
    .filter({ hasText: "Villa Maris" })
    .getByText("View home")
    .click();
  await screen("Rental/maris");
  await text("These dates are already booked. Choose new dates.").waitFor();
  assert.equal(await button("Reserve").isDisabled(), true);
  await link("Trips").click();
  await frame
    .locator("article")
    .filter({ hasText: "Villa Maris" })
    .getByText("Reservation details")
    .click();
  await press("Cancel reservation");
  await press("Confirm cancellation");
  await link("View home").click();
  await screen("Rental/maris");
  assert.equal(await button("Reserve").isEnabled(), true);
  console.log(
    "PASS map to rental, price, guests, validation, booking, notification, overlap and cancellation",
  );
  await go("Blog");
  await frame
    .getByRole("navigation", { name: "Categories" })
    .getByText("Design")
    .click();
  await screen("Category/design");
  await link("A house built around a tree").last().click();
  await screen("Post/courtyard");
  await press("Bookmark A house built around a tree");
  await link("The Journal").click();
  await press("Reading list");
  assert.equal(await frame.locator(".rv-story").count(), 1);
  await link("User settings").click();
  await frame.getByLabel("Display name").fill("Alex Guest");
  await press("Save changes");
  await text("Changes saved").waitFor();
  await frame.getByRole("link", { name: /^Notifications,/ }).click();
  await press("Mark all as read");
  await press("Unread");
  await text("All caught up").waitFor();
  await link("Notification preferences").click();
  await screen("Settings/alerts");
  await frame.getByRole("switch", { name: "Journal stories" }).click();
  await link("Open notification center").click();
  await press("Journal");
  await text("No notifications here").waitFor();
  console.log(
    "PASS categories, article, reading list, profile, read state and notification settings",
  );
  await link("Community").click();
  await press("New discussion");
  await frame.getByLabel("Title", { exact: true }).fill("Sunrise at West Bay");
  await frame
    .getByLabel("Details", { exact: true })
    .fill("Any favorite viewpoints?");
  await press("Post discussion");
  await text("Sunrise at West Bay").waitFor();
  await text("Alex Guest").waitFor();
  await press("Upvote Sunrise at West Bay");
  await frame
    .getByLabel("Your reply")
    .fill("I found a quiet bench at the pier.");
  await press("Post reply");
  await text("1 reply").waitFor();
  await link("All discussions").click();
  await press("Following");
  await frame.getByLabel("Search discussions").fill("quiet bench");
  await text("Sunrise at West Bay").click();
  await text("I found a quiet bench at the pier.").waitFor();
  assert.equal(
    await button("Upvote Sunrise at West Bay").getAttribute("aria-pressed"),
    "true",
  );
  console.log("PASS new discussion, author, reply, follow, search and upvote");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
