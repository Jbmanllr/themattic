import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
import { pick, options } from "./pickers.mjs";
const browser = await { chromium, webkit, firefox }[
  process.argv[2] || "chromium"
].launch();
const p = await browser.newPage({
  viewport: { width: 1470, height: 1040 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(9000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const f = p.frameLocator("iframe");
const enter = async (k, v) => {
  const el = p.locator("#" + k);
  await el.fill(v);
  await el.press("Enter");
};
const click = (name) => target(name).click();
const section = (title) =>
  p
    .locator("aside .fold")
    .filter({
      has: p.locator(".fold-title", { hasText: new RegExp("^" + title + "$") }),
    });
const panel = async (name) => {
  await click("Foundations");
  const trigger = section(name);
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const choose = (label, value) => pick(p, label, value);
const key = (k, btn) =>
  p
    .locator("#tm-" + k)
    .locator("..")
    .getByRole("slider")
    .press(btn);
const rect = (label) =>
  f
    .locator('[aria-label="' + label + '"]')
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
const target = (label) => p.getByRole("button", { name: label, exact: true });
const reset = () => p.locator('[title="Reset edits"]').click();
try {
  await p.goto("http://127.0.0.1:5200/#Primitives");
  await f.locator(".primitive-row").first().waitFor();
  await choose("Theme", "Nova");
  await panel("Scale & Radius");
  for (const token of ["tm-control-height", "tm-action-padding"]) {
    const line = p.locator("#" + token).locator("..");
    await line.scrollIntoViewIfNeeded();
    const rail = line.locator("[data-slot=slider-track]");
    const value = async () =>
      Number(await line.getByRole("slider").inputValue());
    const start = await value();
    const bounds = await rail.boundingBox();
    const knob = await line.locator("[data-slot=slider-thumb]").boundingBox();
    const x = knob.x + knob.width / 2,
      y = knob.y + knob.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    let last = start;
    for (const offset of [4, 8, 14, 24]) {
      await p.mouse.move(x + offset, y);
      // Cross the keyboard coalescing threshold while the pointer stays down.
      if (offset === 8) await p.waitForTimeout(820);
      const pos = await rail.boundingBox();
      assert.equal(pos.x, bounds.x, token);
      assert.equal(pos.width, bounds.width, token);
      assert.ok((await value()) >= last);
      last = await value();
    }
    await p.mouse.up();
    assert.ok(last > start);
    await click("Undo");
    assert.equal(await value(), start);
    await click("Redo");
    assert.equal(await value(), last);
    await click("Undo");
    assert.equal(await value(), start);
  }
  console.log(
    "PASS stable rail, monotonic drag, one Undo and Redo after pause",
  );
  await key("control-scale", "Home");
  assert.equal(await rect("Role sm"), 14);
  assert.equal(await rect("Role default"), 16);
  await reset();
  await panel("Scale & Radius");
  await p.getByRole("button", { name: /Spacing overrides/ }).click();
  await click("Link spacing axes");
  await key("spacing-x", "End");
  await click("Link spacing axes");
  await key("spacing-x", "Home");
  assert.equal(await p.locator("#tm-spacing-x").inputValue(), "0.4rem");
  assert.equal(await p.locator("#tm-spacing-y").inputValue(), "0.15rem");
  assert.ok((await rect("Your name")) > 19);
  await enter("tm-spacing-x", "0.16rem");
  assert.equal(await p.locator("#tm-spacing-y").inputValue(), "0.15rem");
  await key("spacing-y", "End");
  assert.equal(await p.locator("#tm-spacing-x").inputValue(), "0.5rem");
  await reset();
  await click("Link padding axes");
  await key("padding-y", "End");
  assert.equal(await rect("Role sm"), 28);
  assert.equal(await rect("Role default"), 32);
  await click("Components");
  await click("Inputs & Selects");
  await click("Select");
  await enter("tm-select-height", "30px");
  assert.equal(await rect("Role default"), 30);
  await reset();
  await click("Buttons");
  await enter("tm-button-height", "2em");
  assert.equal(await rect("Edit default button"), 28);
  assert.equal(
    await p
      .locator("#tm-button-height")
      .locator("..")
      .getByRole("slider")
      .count(),
    0,
  );
  await enter("tm-button-height", "2rem");
  await key("button-height", "ArrowRight");
  assert.equal(await rect("Edit default button"), 32.5);
  console.log("PASS Select min and padding, linked axes, em and rem");
  await choose("Theme", "Linear");
  await panel("Typography");
  for (const menu of ["Font sans", "Heading font", "Font serif", "Font mono"]) {
    const names = await options(p, menu);
    assert.equal(names.length, new Set(names).size);
  }
  await p.locator("nav").getByRole("button", { name: "Colors", exact: true }).click();
  await p.getByRole("button", { name: /Contrast checks/ }).click();
  await p.getByRole("button", { name: /Advanced · Direct overrides/ }).click();
  for (const k of ["primary", "primary-foreground", "tm-button-primary-hover"])
    await enter(k, "#000000");
  const rows = p
    .locator(".cp-pair")
    .filter({ hasText: "Primary foreground on primary" });
  assert.equal(await rows.count(), 2);
  for (const row of await rows.all()) {
    assert.equal((await row.locator("code").innerText()).trim(), "1.00:1");
    assert.equal(await row.getByRole("button").count(), 0);
  }
  await reset();
  const fix = target("Fix Primary foreground on Primary hover");
  await fix.click();
  await click("Apply fix");
  assert.equal(await fix.count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS direct contrast and reset");
} finally {
  await browser.close();
}
