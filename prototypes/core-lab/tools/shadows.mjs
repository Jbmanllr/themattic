import { pick } from "./pickers.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({ viewport: { width: 1250, height: 820 } });
page.setDefaultTimeout(3000);
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const section = (title) =>
  page
    .locator("aside .fold")
    .filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    });
const openSection = async (title) => {
  const trigger = section(title);
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const openComponentShadow = async (family, title = "Shadows") => {
  await click("Components");
  await page.locator(".component-pill").filter({ hasText: family }).click();
  await openSection(title);
};
const stack = page.locator(".shadow-editor");
const count = async (n) =>
  assert.equal(await page.locator(".shadow-row").count(), n);
const entry = (label) => page.getByLabel(label, { exact: true });
const field = async (label, s) => {
  await entry(label).fill(s);
  await entry(label).press("Enter");
};
const openRawCss = async () => {
  const trigger = page.getByRole("button", { name: /^Advanced · Raw CSS/ });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const surface = page.frameLocator("iframe").locator("[data-slot=card]").first();
const shadow = () => surface.evaluate((el) => getComputedStyle(el).boxShadow);
try {
  await page.goto("http://127.0.0.1:5200/");
  await openComponentShadow("Cards", "Shadow");
  await stack.waitFor();
  await count(1);
  const original = await shadow();
  await click("Add shadow layer");
  await count(2);
  await field("Layer X", "-3.5");
  await field("Layer Y", "7");
  await field("Layer Blur", "14");
  await field("Layer Spread", "-1");
  await entry("Shadow color").fill("#cc2288");
  await field("Layer opacity", "42.5");
  await click("Move layer up");
  await page.waitForFunction(() =>
    document.querySelector(".shadow-row")?.innerText.includes("-3.5"),
  );
  const current = await shadow();
  assert.ok(current.includes("-3.5px 7px 14px -1px"), current);
  assert.ok(
    current.indexOf("-3.5px") < current.indexOf("0px 0.5px 1px 1px"),
    current,
  );
  await click("light");
  await count(2);
  assert.ok(!(await shadow()).includes("-3.5px"));
  await click("dark");
  assert.equal(await shadow(), current);
  await openComponentShadow("Menus & Dialogs");
  await count(3);
  await pick(page, "Shadow target", "Dialog");
  await count(5);
  assert.equal(await button("Add shadow layer").isDisabled(), true);
  await click("Remove layer");
  await count(4);
  await click("Auto");
  await count(0);
  await click("None");
  await click("Layers");
  await count(4);
  await click("Foundations");
  await openSection("Materials & Elevation");
  await pick(page, "Shadow target", "Shared controls");
  await count(1);
  await click("None");
  await count(0);
  await click("Export");
  const dl = page.waitForEvent("download");
  await page.locator('a[download="theme.css"]').click();
  const content = readFileSync(await (await dl).path());
  assert.match(
    content.toString(),
    /--tm-card-shadow: -3.5px 7px 14px -1px rgb\(204 34 136 \/ 42.5%\)/,
  );
  assert.ok(content.toString().includes("--tm-control-shadow: 0 0 #0000;"));
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await openComponentShadow("Cards", "Shadow");
  await page.locator('[title="Reset --tm-card-shadow"]').click();
  assert.equal(await shadow(), original);
  await page.locator("input[type=file]").setInputFiles({
    name: "theme.css",
    mimeType: "text/css",
    buffer: content,
  });
  await page.waitForFunction(() =>
    document.querySelector(".themePick span")?.textContent.includes("Imported"),
  );
  await count(2);
  assert.equal(await shadow(), current);
  await click("Move layer down");
  await click("Remove layer");
  await click("Remove layer");
  await count(0);
  assert.equal(await button("None").getAttribute("aria-pressed"), "true");
  assert.ok(
    (await shadow()).includes("0px 0px 0px 0.5px"),
    "ring must survive",
  );
  await pick(page, "Theme", "Nova");
  assert.equal(await button("Auto").getAttribute("aria-pressed"), "true");
  await click("Layers");
  await count(1);
  await page.setViewportSize({ width: 390, height: 740 });
  assert.equal(
    await page
      .locator(".scroll")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
    0,
  );
  await page.goto("http://127.0.0.1:5200/?panel=surfaces#Overview");
  await stack.waitFor();
  assert.equal(await section("Shadow").getAttribute("aria-expanded"), "true");
  await openComponentShadow("Inputs & Selects");
  await pick(page, "Shadow target", "Fields");
  await click("Layers");
  await field("Layer Blur", "22");
  assert.equal(await entry("Layer Blur").inputValue(), "22");
  await openComponentShadow("Buttons");
  await pick(page, "Shadow target", "Primary button");
  await click("Layers");
  await field("Layer Blur", "13");
  await openRawCss();
  await entry("Shadow CSS").fill("inset 0 0 3px #f07");
  await entry("Shadow CSS").blur();
  await count(0);
  assert.equal(await entry("Shadow CSS").inputValue(), "inset 0 0 3px #f07");
  await openComponentShadow("Inputs & Selects");
  await pick(page, "Shadow target", "Fields");
  assert.equal(await entry("Layer Blur").inputValue(), "22");
  await openComponentShadow("Buttons");
  await pick(page, "Shadow target", "Primary button");
  await openRawCss();
  assert.equal(await entry("Shadow CSS").inputValue(), "inset 0 0 3px #f07");
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    engine,
    "live color and geometry, reorder, limit, modes, restore, reset, CSS roundtrip, ring, mobile",
  );
} catch (err) {
  await page.screenshot({ path: engine + "-shadow-failure.png" });
  throw err;
} finally {
  await browser.close();
}
