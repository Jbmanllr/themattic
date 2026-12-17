import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick, options } from "./pickers.mjs";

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
try {
  await page.goto("http://127.0.0.1:5200/#Issues");
  await screen("Issues");
  assert.equal(new Set(await options(page, "Examples")).size, 25);
  await button("Previous example", page).click();
  await screen("Application");
  await button("Next example", page).click();
  await screen("Issues");
  await button("Next example", page).click();
  await screen("Agent");
  console.log("PASS library, previous, next and wraparound");
  await pick(page, "Examples", "Shop catalog");
  await screen("Catalog");
  const tile = frame.locator(".al-tile a").nth(1);
  const name = await tile.locator("strong").innerText();
  await tile.click();
  await screen("Product");
  assert.equal(await frame.locator("h1").innerText(), name);
  await button("Help").click();
  await screen("FAQ");
  await frame.getByRole("searchbox", { name: "Search help" }).fill("payment");
  await button("Will my card be charged?").click();
  await button("Helpful").click();
  assert.equal(await button("Helpful").getAttribute("aria-pressed"), "true");
  await page.goBack();
  await screen("Product");
  assert.equal(await frame.locator("h1").innerText(), name);
  await page.goForward();
  await screen("FAQ");
  await button("Shop").click();
  await screen("Catalog");
  console.log("PASS shop selection, FAQ search and feedback, Back and Forward");
  await pick(page, "Examples", "Dispatch map");
  await screen("Operations");
  await frame.getByLabel("Search routes").fill("Maya");
  await button("Zoom in").click();
  await button("Route").click();
  await button("Complete next stop").click();
  await frame.getByText(/8 of 11 stops completed/).waitFor();
  await page.keyboard.press("Escape");
  console.log("PASS dispatch filter, map and delivery");
  await pick(page, "Examples", "Studio finances");
  await screen("Reports");
  await frame.getByRole("button", { name: /^Jan invoices/ }).click();
  await frame
    .locator("[data-slot=card-title]")
    .getByText("$7,380", { exact: true })
    .waitFor();
  await button("New invoice").click();
  await frame.getByLabel("Client", { exact: true }).fill("Fox Studio");
  await frame.getByLabel("Amount (USD)").fill("100");
  await button("Create invoice").click();
  await frame
    .locator("[data-slot=card-title]")
    .getByText("$7,480", { exact: true })
    .waitFor();
  await pick(frame, "Invoice status", "Pending");
  await frame.getByText("Fox Studio").click();
  await button("Mark as paid").click();
  await button("Show all invoices for Jan 2025").click();
  await frame.getByText("Fox Studio").waitFor();
  assert.equal(await frame.locator(".folio-line").count(), 4);
  await button("Overview", page).click();
  await button("Charts", page).click();
  await screen("Charts");
  await frame.getByText("Area Chart - Interactive", { exact: true }).waitFor();
  await frame.getByRole("tab", { name: "Bar Charts", exact: true }).click();
  await frame.getByText("Bar Chart - Interactive", { exact: true }).waitFor();
  await frame.getByRole("tab", { name: "Pie Charts", exact: true }).click();
  await frame.getByText("Pie Chart - Interactive", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS invoice creation, totals, payment status, filters, charts and console",
  );
} finally {
  await browser.close();
}
