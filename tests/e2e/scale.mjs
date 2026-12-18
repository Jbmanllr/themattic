import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(5000);
const frame = page.frameLocator("iframe");
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const openScale = async () => {
  await click("Foundations");
  const trigger = page.locator("aside .fold").filter({
    has: page.locator(".fold-title", { hasText: /^Scale & Radius$/ }),
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const searchToken = async (token) => {
  const toggle = button("Find a token");
  if ((await toggle.getAttribute("aria-pressed")) !== "true")
    await toggle.click();
  await page.getByRole("textbox", { name: "Find a token" }).fill(token);
};
const closeSearch = async () => {
  const close = button("Close token search");
  if (await close.isVisible()) await close.click();
};
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
page.on("console", (msg) => {
  if (
    msg.type() === "error" ||
    (msg.type() === "warning" && msg.text().includes("Base UI"))
  )
    errors.push(msg.text());
});
const settle = () =>
  page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
async function edit(key, value) {
  const box = page.locator("#" + key);
  await box.fill(String(value));
  await box.press("Enter");
  await settle();
}
const sample = (size) => '[aria-label="Edit ' + size + ' button"]';
const bounds = async (selector, key, expected) => {
  const got = await frame
    .locator(selector)
    .first()
    .evaluate((el, k) => parseFloat(getComputedStyle(el)[k]), key);
  assert.ok(
    Math.abs(got - expected) < 0.05,
    selector + " " + key + " " + got + " vs " + expected,
  );
};
const disableTransitions = async () => {
  await frame.locator(sample("default")).waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "*{transition:none!important}" });
};
try {
  await page.goto("http://127.0.0.1:5200/#Primitives");
  await disableTransitions();
  const sizes = ["xs", "sm", "default", "lg"];
  for (const [name, steps] of Object.entries({
    Blockprint: [7, 8, 10, 11],
    Clay: [7, 8.5, 10, 12],
    Relief: [7, 8.5, 10, 12],
    Studio: [6.5, 8, 9.5, 11],
    Glass: [7, 8.5, 10, 12],
    Liquid: [7, 8.5, 10.5, 12],
    Écrin: [7, 8.5, 9.5, 11],
    Prisme: [7, 8.5, 10, 12],
    Bitmap: [7, 8.5, 9, 10.5],
    Velocity: [6.5, 8, 9.5, 12],
    Folio: [7, 8, 9.5, 11],
    Raster: [6, 7, 8, 10],
    Relay: [6, 7, 7.5, 9],
    Mochi: [7, 8.5, 10, 11.5],
    Nova: [6, 7, 8, 9],
    Luma: [6, 8, 9, 10],
    Lyra: [6, 7, 8, 9],
    Maia: [6, 8, 9, 10],
    Vega: [6, 8, 9, 10],
    Sera: [7, 9, 10, 11],
    Rhea: [6, 7, 8, 9],
    Mira: [5, 6, 7, 8],
    Linear: [6, 24 / 3.5, 8, 32 / 3.5],
  })) {
    await pick(page, "Theme", name);
    await openScale();
    await edit("spacing", "5px");
    await edit("tm-control-scale", "120");
    for (const [i, size] of sizes.entries()) {
      await bounds(sample(size), "height", steps[i] * 6);
      const icon = sample(size === "default" ? "icon" : "icon-" + size);
      await bounds(icon, "height", steps[i] * 6);
      await bounds(icon, "width", steps[i] * 6);
    }
    await bounds(
      "[data-specimen=Input] [data-slot=input]",
      "height",
      (name === "Linear" ? 32 / 3.5 : steps[2]) * 6,
    );
    await bounds('[aria-label="Role sm"]', "height", steps[1] * 6);
    for (const size of ["sm", "default"]) {
      const ratio = await frame
        .locator("[data-slot=switch][data-size=" + size + "]")
        .first()
        .evaluate(
          (el) =>
            el.querySelector("[data-slot=switch-thumb]").offsetHeight /
            el.offsetHeight,
        );
      assert.ok(ratio <= 1, name + " switch thumb exceeds track");
    }
    await page.locator('[title="Reset edits"]').click();
  }
  console.log(
    "PASS",
    engine,
    "23 themes, control and icon sizes, fields and switch tracks",
  );
  // Linear uses a 3.5px step at a 16px root. Percent scale affects rem,
  // explicit heights stay fixed, and a component can shadow a family value.
  await openScale();
  await edit("tm-scale", "125%");
  await bounds(sample("default"), "height", 35);
  await bounds(sample("default"), "fontSize", 15);
  await edit("tm-control-scale", "120%");
  await bounds(sample("default"), "height", 42);
  await searchToken("tm-control-height-sm");
  await edit("tm-control-height-sm", "33px");
  await closeSearch();
  await click("Components");
  await click("Buttons");
  await click("sm");
  await edit("tm-button-height-sm", "42px");
  await openScale();
  await edit("tm-control-scale", "110");
  await bounds(sample("sm"), "height", 42);
  await bounds('[aria-label="Role sm"]', "height", 33);
  await click("Components");
  await click("Reset --tm-button-height-sm");
  await bounds(sample("sm"), "height", 33);
  await searchToken("tm-control-height-sm");
  await click("Reset --tm-control-height-sm");
  await closeSearch();
  await bounds(sample("sm"), "height", 24 * 1.25 * 1.1);
  async function exported() {
    await click("Export");
    const text = await page.getByRole("dialog").locator("pre").textContent();
    await click("Close");
    return text;
  }
  async function loadCss(text) {
    await page.locator("input[type=file]").setInputFiles({
      name: "theme.css",
      mimeType: "text/css",
      buffer: Buffer.from(text),
    });
    await page
      .getByRole("combobox", { name: "Theme", exact: true })
      .filter({ hasText: "Imported" })
      .waitFor();
    await settle();
  }
  const consumer = await browser.newPage();
  const linear = await exported();
  for (const suffix of ["", "?dark"]) {
    await consumer.goto("http://127.0.0.1:5200/consumer.html" + suffix);
    await consumer.addStyleTag({
      content: "*{transition:none!important}" + linear,
    });
    const actual = await consumer
      .locator("[data-test=primary]")
      .evaluate((el) => parseFloat(getComputedStyle(el).height));
    assert.ok(Math.abs(actual - 38.5) < 0.05, "consumer " + actual);
  }
  await consumer.close();
  await page.locator('[title="Reset edits"]').click();
  await pick(page, "Theme", "Nova");
  await openScale();
  const advanced = page.getByRole("button", { name: /Spacing overrides/ });
  await advanced.click();
  const toggle = (group) => click("Link " + group + " axes");
  const rail = page
    .locator("#tm-spacing-x")
    .locator("..")
    .locator("[data-slot=slider]");
  const before = await rail.boundingBox();
  await rail.getByRole("slider").press("ArrowRight");
  await settle();
  const after = await rail.boundingBox();
  assert.equal(after.x, before.x);
  assert.equal(after.width, before.width);
  assert.equal(await page.locator("#tm-spacing-y").inputValue(), "0.25125rem");
  await click("Reset --tm-spacing-x");
  await click("Reset --tm-spacing-y");
  await toggle("spacing");
  await edit("tm-spacing-x", "6px");
  await bounds(sample("default"), "paddingLeft", 15);
  await bounds(sample("default"), "height", 32);
  await toggle("spacing");
  await edit("tm-spacing-y", "5px");
  await bounds(sample("default"), "paddingLeft", 17.5);
  await bounds(sample("default"), "height", 40);
  await click("Overrides");
  const main = "main";
  await frame.locator(main).waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "*{transition:none!important}" });
  const card = "[data-slot=card]";
  const header = "[data-slot=card-header]";
  await bounds(header, "paddingLeft", 28);
  await bounds(card, "paddingTop", 20);
  await bounds(card, "rowGap", 20);
  await toggle("padding");
  await toggle("gap");
  await edit("tm-padding-x", "3px");
  await edit("tm-padding-y", "2px");
  await edit("tm-gap-x", "4px");
  await edit("tm-gap-y", "3px");
  await bounds(header, "paddingLeft", 12);
  await bounds(card, "paddingTop", 8);
  await bounds(card, "rowGap", 12);
  await bounds(main, "paddingLeft", 15);
  await bounds(main, "paddingTop", 10);
  await bounds(main, "columnGap", 20);
  await bounds(main, "rowGap", 15);
  await edit("tm-control-scale", "120");
  await bounds('[data-case="0"]', "height", 48);
  await bounds('[data-case="0"]', "paddingLeft", 7.5);
  await bounds('[data-case="6"]', "height", 44);
  await bounds('[data-case="6"]', "paddingLeft", 18);
  const css = await exported();
  await page.reload();
  await frame.locator(main).waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "*{transition:none!important}" });
  await bounds(main, "columnGap", 20);
  await bounds('[data-case="0"]', "height", 48);
  await openScale();
  assert.equal(
    await button("Link gap axes").getAttribute("aria-pressed"),
    "false",
  );
  await click("Reset --tm-padding-x");
  await bounds(header, "paddingLeft", 28);
  await bounds(card, "paddingTop", 8);
  await loadCss(css);
  await bounds(header, "paddingLeft", 12);
  await bounds(card, "paddingTop", 8);
  await bounds('[data-case="0"]', "height", 48);
  await page.locator("#tm-spacing-x").waitFor();
  await click("Reset --tm-padding-x");
  await bounds(header, "paddingLeft", 28);
  await loadCss(
    ":root { --spacing: .25rem; --primary: #123; --background: white; } .dark { --background: black; }",
  );
  await bounds('[data-case="0"]', "height", 32);
  await bounds('[data-case="0"]', "paddingLeft", 10);
  await edit("spacing", "0.3125rem");
  await bounds('[data-case="0"]', "height", 40);
  await bounds(main, "paddingLeft", 25);
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    engine,
    "rem, controls, size, axis inheritance, layout, local utilities, export, reload, consumer and TweakCN tokens",
  );
} finally {
  await browser.close();
}
