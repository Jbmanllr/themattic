import { pick } from "./pickers.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const p = await browser.newPage({ viewport: { width: 1370, height: 940 } });
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
p.setDefaultTimeout(4000);
const url = "http://127.0.0.1:5200/";
const f = p.frameLocator("iframe");
const el = (k) => f.locator(k).first();
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const openFoundations = async (title) => {
  await click("Foundations");
  const trigger = p.locator("aside .fold").filter({
    has: p.locator(".fold-title", { hasText: new RegExp("^" + title + "$") }),
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const openComponent = async (family) => {
  await click("Components");
  await p.locator(".component-pill").filter({ hasText: family }).click();
};
const style = async (loc, key) =>
  loc.evaluate((e, key) => getComputedStyle(e)[key], key);
const check = async (sel, key, want) => {
  await p.waitForTimeout(210);
  assert.equal(
    await style(el(sel), key),
    want,
    sel + " " + key + " should be " + want,
  );
};
const edit = async (k, v) => {
  const input = p.locator("#" + k);
  await input.fill(v);
  await input.press("Enter");
};
try {
  await p.goto(url);
  const b = "[data-test=primary]",
    input = "#workspace",
    sel = "[data-slot=select-trigger]",
    group = "[data-slot=input-group]";
  await el(b).waitFor();
  await openFoundations("Scale & Radius");
  await edit("tm-control-height", "43");
  for (const s of [b, input, sel, group]) await check(s, "height", "43px");
  await check("[data-slot=input-group-control]", "height", "41px");
  await openComponent("Buttons");
  await edit("tm-button-height", "36");
  await check(b, "height", "36px");
  await check(input, "height", "43px");
  await edit("tm-button-radius", "6");
  await check(b, "borderRadius", "6px");
  await check(
    "[data-slot=button-group] button:first-child",
    "borderTopLeftRadius",
    "6px",
  );
  await check(
    "[data-slot=button-group] button:last-child",
    "borderTopRightRadius",
    "6px",
  );
  console.log("PASS family, component, grouped control");
  await openComponent("Cards");
  await edit("tm-card-space", "22");
  await edit("tm-card-radius", "24");
  await check("[data-slot=card]", "rowGap", "22px");
  await check("[data-slot=card-header]", "borderTopLeftRadius", "24px");
  await openComponent("Menus & Dialogs");
  await edit("tm-dialog-radius", "17");
  await el(b).click();
  await check("[data-slot=dialog-content]", "borderRadius", "17px");
  await p.keyboard.press("Escape");
  await openFoundations("Focus");
  await edit("tm-focus-width", "5");
  await el(input).focus();
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Tab");
  await p.waitForTimeout(230);
  assert.equal(await style(el(input), "outlineWidth"), "5px");
  assert.equal(await style(el(input), "outlineStyle"), "solid");
  assert.equal(await style(el(input), "outlineOffset"), "-1px");
  await el(b).focus();
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Tab");
  await p.waitForTimeout(200);
  assert.equal(await style(el(b), "outlineWidth"), "5px");
  assert.equal(await style(el(b), "outlineOffset"), "2px");
  const shadow = await style(el(b), "boxShadow");
  console.log("focus", shadow);
  assert.ok(shadow.includes("0.5px 1px 1px"));
  console.log("PASS surface, portal and focus with shadow");
  await openFoundations("Colors");
  const overrides = p.getByRole("button", {
    name: /Advanced · Direct overrides/,
  });
  if ((await overrides.getAttribute("aria-expanded")) !== "true")
    await overrides.click();
  await edit("tm-button-primary-hover", "#ff0099");
  await el(b).hover();
  await check(b, "backgroundColor", "rgb(255, 0, 153)");
  await click("light");
  await el(b).hover();
  await p.waitForTimeout(210);
  const light = await style(el(b), "backgroundColor");
  assert.equal(
    light.replace(/[0-9.]+/g, (n) => String(+Number(n).toFixed(3))),
    "lch(47 50.26 286.91)",
  );
  await click("dark");
  await click("Overrides");
  await check('[data-case="0"]', "height", "36px");
  await check('[data-case="1"]', "height", "28px");
  await check('[data-case="1"]', "borderRadius", "8px");
  await el('[data-case="2"]').hover();
  await check('[data-case="2"]', "backgroundColor", "rgb(255, 0, 153)");
  await el('[data-case="3"]').hover();
  assert.notEqual(
    await style(el('[data-case="3"]'), "backgroundColor"),
    "rgb(255, 0, 153)",
  );
  console.log("PASS hover, color modes, stock class used locally");
  await click("Export");
  const css = await p.getByRole("dialog").locator("pre").innerText();
  assert.ok(
    css.includes("--tm-button-height: 36px") &&
      !css.includes("themattic-style"),
  );
  const dl = p.waitForEvent("download");
  await p.locator('a[download="theme.css"]').click();
  const content = read(await (await dl).path());
  assert.equal(content.toString(), css);
  await p.getByRole("button", { name: "Close", exact: true }).click();
  await pick(p, "Theme", "Sera");
  await check('[data-case="0"]', "height", "40px");
  await p
    .locator("input[type=file]")
    .setInputFiles({ name: "my.css", mimeType: "text/css", buffer: content });
  await check('[data-case="0"]', "height", "36px");
  await p.reload();
  await check('[data-case="0"]', "height", "36px");
  console.log("PASS export, reimport, reload");
  await click("Primitives");
  await el('[aria-label="Edit sm button"]').click();
  await edit("tm-button-height-sm", "37");
  await check('[aria-label="Edit sm button"]', "height", "37px");
  await el('[aria-label="Preview on Primary"]').click();
  const backdrop = el(".primitive-examples");
  const prev = await style(backdrop, "backgroundColor");
  await el('[aria-label="Swap page colors"]').click();
  assert.notEqual(await style(backdrop, "backgroundColor"), prev);
  console.log("PASS size selection, backdrop reversal");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await el(".primitive-row").waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.equal(
    await el(".demo-surface").evaluate((e) => e.scrollWidth - e.clientWidth),
    0,
  );
  await p.goto(url + "consumer.html?dark");
  await p.locator(b).waitFor();
  assert.equal(await style(p.locator(b), "height"), "28px");
  assert.equal(await p.locator("iframe").count(), 0);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(errors, []);
  console.log("PASS mobile + standalone");
} catch (error) {
  await p.screenshot({ path: engine + "-error.png" });
  console.log(errors);
  throw error;
} finally {
  await browser.close();
}
