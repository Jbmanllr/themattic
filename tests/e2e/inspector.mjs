import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(5000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const section = (title) =>
  page
    .locator("aside .fold")
    .filter({ has: page.locator(".fold-title", { hasText: new RegExp("^" + title + "$") }) });
const openSection = async (title) => {
  const trigger = section(title);
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const tokens = (values) =>
  page.evaluate((values) => {
    for (const [key, value] of Object.entries(values))
      document.documentElement.style.setProperty("--" + key, value);
  }, values);
const style = (locator, property) =>
  locator.evaluate((node, key) => getComputedStyle(node)[key], property);
const field = async (target, expected, bottom = expected) => {
  assert.equal(await style(target, "borderTopColor"), expected);
  assert.equal(await style(target, "borderBottomColor"), bottom);
};
const ring = async (target) => {
  await target.focus();
  assert.ok(await target.evaluate((node) => node.matches(":focus-visible")));
  assert.match(await style(target, "boxShadow"), /0px 0px 0px 2px/);
};
try {
  await page.goto("http://127.0.0.1:5200/");
  await page.addStyleTag({ content: "* { transition: none !important }" });
  const preview = page.frameLocator("iframe").locator("#workspace");
  const original = await style(preview, "borderTopColor");
  await openSection("Scale & Radius");
  const height = page.locator("#tm-control-height");
  const search = page.locator(".find");
  const input = "rgb(31, 76, 195)",
    edge = "rgb(137, 52, 18)",
    bottom = "rgb(9, 8, 7)";
  await tokens({
    input,
    border: "rgb(123, 123, 123)",
    radius: "0px",
    destructive: "rgb(240, 13, 61)",
  });
  await field(height, input);
  assert.equal(await style(height, "borderRadius"), "0px");
  assert.equal(
    await style(page.locator("aside"), "borderLeftColor"),
    "rgb(123, 123, 123)",
  );
  await click("Find a token");
  await page.locator(".find input").blur();
  await field(search, input);
  await tokens({ "tm-field-border": edge, "tm-field-bottom-border": bottom });
  await field(search, edge, bottom);
  await click("Close token search");
  await field(height, edge, bottom);
  assert.equal(await style(preview, "borderTopColor"), original);
  await page.keyboard.press("Tab");
  await ring(page.getByRole("button", { name: "Foundations", exact: true }));
  await click("Components");
  await click("Menus & Dialogs");
  await openSection("Shadows");
  const x = page.getByLabel("Layer X", { exact: true });
  await field(x, edge, bottom);
  await field(page.getByLabel("Shadow target", { exact: true }), edge, bottom);
  await click("Add shadow layer");
  await page.getByRole("button", { name: /^Advanced · Raw CSS/ }).click();
  await field(page.getByLabel("Shadow CSS", { exact: true }), edge, bottom);
  await x.fill("invalid");
  assert.equal(await x.getAttribute("aria-invalid"), "true");
  await field(x, "rgb(240, 13, 61)");
  await x.press("Escape");
  await field(x, edge, bottom);
  await ring(page.getByRole("button", { name: "Select layer 2", exact: true }));
  await click("Export");
  const css = await page.getByRole("dialog").locator("pre").textContent();
  assert.ok(
    !css.includes(edge) && !css.includes(bottom) && !css.includes("--studio-"),
  );
  console.log(
    "PASS",
    engine,
    "field inheritance, bottom edge, separators, zero radius, invalid state, focus on selected controls, preview and export isolation",
  );
} finally {
  await browser.close();
}
