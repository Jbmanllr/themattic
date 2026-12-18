import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const p = await browser.newPage({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(6000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const role = (name, r = "button") => p.getByRole(r, { name, exact: true });
const click = (name) => role(name).click();
const type = async (el, text) => {
  await el.fill(text);
  await el.press("Enter");
};
const value = (label, text) => type(role(label, "textbox"), text);
const set = (name, text) => type(p.locator("#tm-" + name), text);
const section = (title) =>
  p
    .locator("aside .fold")
    .filter({
      has: p.locator(".fold-title", { hasText: new RegExp("^" + title + "$") }),
    });
const openSection = async (title) => {
  const trigger = section(title);
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const openFoundations = async (title) => {
  await click("Foundations");
  await openSection(title);
};
const openComponent = async (family, title) => {
  await click("Components");
  await p.locator(".component-pill").filter({ hasText: family }).click();
  if (title) await openSection(title);
};
const openDisclosure = async (name) => {
  const trigger = p.getByRole("button", { name: new RegExp("^" + name) });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const closeDisclosure = async (name) => {
  const trigger = p.getByRole("button", { name: new RegExp("^" + name) });
  if (
    (await trigger.count()) &&
    (await trigger.getAttribute("aria-expanded")) === "true"
  )
    await trigger.click();
};
const openRawCss = async () => {
  const trigger = p.locator(".material-paint .raw-css-trigger").first();
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const scope = (name) => pick(p, "Apply to", name);
const light = (name) => pick(p, "Lighting", name);
const token = async () => {
  await openRawCss();
  return p.locator(".material-paint textarea").first().inputValue();
};
const loc = (sel) => p.frameLocator("iframe").locator(sel).first();
const style = (sel, prop) =>
  loc(sel).evaluate((el, prop) => getComputedStyle(el)[prop], prop);
const image = (sel = ".tm-card") => style(sel, "backgroundImage");
const filter = (sel = ".tm-card") => style(sel, "backdropFilter");
const primary = "[data-test=primary]";
try {
  await p.goto("http://127.0.0.1:5200/?panel=materials#Overview");
  await loc("#workspace").waitFor();
  assert.equal(
    await section("Materials & Elevation").getAttribute("aria-expanded"),
    "true",
  );
  const copy = () => click("Copy to…");
  const destination = (name) => role(name, "checkbox");
  const dialog = p.getByRole("dialog");
  const checkToolbar = async () => {
    for (const sel of [
      '[id^="paint-target-"]',
      '[id^="paint-scope-"]',
      '[id^="paint-state-"]',
    ]) {
      const field = p.locator(sel);
      if (await field.count()) {
        await field.scrollIntoViewIfNeeded();
        assert.ok(await field.isVisible(), sel + " should stay accessible");
      }
    }
  };
  await openComponent("Cards", "Frames & Ornaments");
  await openDisclosure("Title gradient");
  assert.ok(await role("Copy to…").isDisabled());
  const stack =
    "linear-gradient(174deg, var(--primary), transparent 52.8%), radial-gradient(red, blue)";
  await openRawCss();
  await set("title-rule-image", stack);
  await checkToolbar();
  const oldCard = await image(),
    oldButton = await image(primary);
  await copy();
  assert.equal(await destination("Title rule").count(), 0);
  await destination("Card").click();
  await click("Cancel");
  await dialog.waitFor({ state: "hidden" });
  await copy();
  assert.ok(await role("Copy gradient").isDisabled());
  const search = role("Filter targets", "searchbox");
  await search.fill("Card");
  await destination("Card").click();
  await search.fill("Primary buttons");
  await destination("Primary buttons").click();
  await destination("Primary buttons · Hover").click();
  await click("Copy to 3 targets");
  await dialog.waitFor({ state: "hidden" });
  assert.match(await image(), /174deg.*radial-gradient/);
  assert.match(await image(primary), /174deg.*radial-gradient/);
  await click("Undo");
  assert.equal(await image(), oldCard);
  assert.equal(await image(primary), oldButton);
  await click("Redo");
  await light("Dome");
  await closeDisclosure("Title gradient");
  await openComponent("Buttons", "Material & Glass");
  await pick(p, "Paint target", "Primary buttons");
  await pick(p, "State", "Hover");
  assert.equal(await token(), stack);
  await click("light");
  assert.notEqual(await token(), stack);
  await click("dark");
  await openComponent("Cards", "Material & Glass");
  assert.equal(await token(), stack);
  await openFoundations("Materials & Elevation");
  await pick(p, "Paint target", "Shared panels");
  await light("Well");
  await openComponent("Menus & Dialogs", "Material & Glass");
  await pick(p, "Paint target", "Dialog");
  assert.match(
    await p.locator(".paint-source").textContent(),
    /Follows Panels/,
  );
  assert.equal(await token(), "");
  await copy();
  await destination("Inset frame").click();
  await click("Copy to 1 target");
  await dialog.waitFor({ state: "hidden" });
  await openComponent("Cards", "Frames & Ornaments");
  await pick(p, "Inset frame", "On");
  await openDisclosure("Frame gradient");
  assert.match(await token(), /170deg/);
  await closeDisclosure("Frame gradient");
  console.log(
    "PASS toolbar, multi-layer copy, source isolation, cancel, search, undo, redo, modes and inheritance",
  );
  await pick(p, "Theme", "Liquid");
  await click("light");
  const assertFixedShell = async () => {
    const size = await p.evaluate(() => [
      scrollY,
      document.documentElement.scrollHeight - innerHeight,
    ]);
    assert.deepEqual(size, [0, 0], "Only the inspector should scroll");
  };
  await openComponent("Buttons", "Material & Glass");
  await pick(p, "Paint target", "Primary buttons");
  await assertFixedShell();
  await openFoundations("Materials & Elevation");
  await pick(p, "Paint target", "Shared panels");
  const initial = await image();
  assert.match(initial, /146deg/);
  await openComponent("Cards", "Material & Glass");
  assert.equal(await token(), "");
  assert.match(
    await p.locator(".paint-source").textContent(),
    /Follows Panels/,
  );
  await light("Dome");
  assert.match(await image(), /155deg/);
  await pick(p, "Card glass", "Frosted");
  await set("card-blur", "5");
  await set("card-opacity", "31");
  assert.match(await filter(), /5px/);
  assert.match(await style(".tm-card", "backgroundColor"), /0\.31/);
  assert.match(await filter("#workspace"), /9px/);
  await openFoundations("Materials & Elevation");
  await pick(p, "Paint target", "Shared panels");
  await light("Well");
  assert.match(await image(), /155deg/);
  // Liquid has its own dialog lens. Reset its two independent overrides
  // to demonstrate that both the surface image and blur still cascade.
  await loc(primary).click();
  await loc(".tm-dialog").waitFor();
  const lens = await image(".tm-dialog");
  assert.match(lens, /radial-gradient/);
  assert.doesNotMatch(lens, /170deg/);
  assert.match(await filter(".tm-dialog"), /28px/);
  await p.keyboard.press("Escape");
  await loc(".tm-dialog").waitFor({ state: "hidden" });
  await openComponent("Menus & Dialogs", "Material & Glass");
  await pick(p, "Paint target", "Dialog");
  await click("Inherit");
  await pick(p, "Dialog glass", "Inherit");
  await loc(primary).click();
  await loc(".tm-dialog").waitFor();
  assert.match(await image(".tm-dialog"), /170deg/);
  assert.match(await filter(".tm-dialog"), /22px/);
  await p.keyboard.press("Escape");
  await loc(".tm-dialog").waitFor({ state: "hidden" });
  await click("Reset --tm-dialog-image");
  await click("Reset --tm-dialog-filter");
  await loc(primary).click();
  await loc(".tm-dialog").waitFor();
  assert.equal(await image(".tm-dialog"), lens);
  assert.match(await filter(".tm-dialog"), /28px/);
  await p.keyboard.press("Escape");
  await loc(".tm-dialog").waitFor({ state: "hidden" });
  await openComponent("Cards", "Material & Glass");
  await click("Inherit");
  assert.match(await image(), /170deg/);
  await light("Off");
  assert.equal(await image(), "none");
  await click("Reset --tm-card-image");
  assert.match(await image(), /170deg/);
  await click("dark");
  assert.match(await image(), /146deg/);
  assert.match(await filter(), /22px/);
  await click("light");
  assert.match(await filter(), /5px/);
  console.log(
    "PASS card, dialog, nested input, inheritance, explicit none, reset, tint, blur and modes",
  );
  await click("Add gradient");
  await click("Add stop");
  const before = await token();
  await role("Stop 2", "slider").press("ArrowRight");
  assert.notEqual(await token(), before);
  await value("Stop position", "56");
  await value("Stop color", "#c4205f");
  await value("Stop opacity", "43");
  assert.match(await token(), /196 32 95 .*43%\) 56%/);
  await value("Gradient angle", "113");
  await click("Duplicate gradient");
  await pick(p, "Gradient type", "Radial");
  await value("Gradient center X", "34");
  await value("Gradient size", "65% 80%");
  assert.match(await token(), /65% 80% at 34%/);
  await click("Move gradient up");
  assert.match(await token(), /^radial-gradient/);
  await click("Move gradient down");
  assert.match(await token(), /^linear-gradient\(113deg/);
  await pick(p, "Gradient type", "Conic");
  await role("Repeating gradient", "checkbox").click();
  assert.match(await image(), /repeating-conic-gradient/);
  await click("Remove gradient");
  assert.doesNotMatch(await token(), /conic/);
  await openRawCss();
  await set(
    "card-image",
    "linear-gradient(in oklab, red, blue), linear-gradient(83deg, red, blue)",
  );
  await p.locator('[aria-label="Select gradient 2"]').click();
  await value("Gradient angle", "97");
  assert.match(
    await token(),
    /^linear-gradient\(in oklab, red, blue\), linear-gradient\(97deg/,
  );
  console.log("PASS stops, types, layers and raw sibling");
  await openComponent("Buttons", "Material & Glass");
  await pick(p, "Paint target", "Secondary & outline");
  await scope("Outline");
  await pick(p, "State", "Hover");
  await light("Dome");
  assert.match(await token(), /155deg/);
  await pick(p, "State", "Pressed");
  await light("Well");
  const outline = ".tm-outline:not([aria-pressed])";
  const btn = loc(outline);
  const rest = await image(outline);
  await btn.hover();
  assert.match(await image(outline), /155deg/);
  await p.mouse.down();
  assert.match(await image(outline), /170deg/);
  await p.mouse.move(0, 0);
  await p.mouse.up();
  assert.equal(await image(outline), rest);
  await click("Export");
  const css = await p.getByRole("dialog").locator("pre").innerText();
  await click("Close");
  assert.match(css, /--tm-card-image: .*97deg/);
  assert.match(css, /--tm-button-outline-hover-image: .*155deg/);
  await pick(p, "Theme", "Relief");
  await openComponent("Segmented", "Material & Glass");
  assert.equal(await token(), "var(--tm-primary-image)");
  await click("Add gradient");
  assert.match(await token(), /^linear-gradient/);
  await click("Reset --tm-selected-image");
  assert.equal(await token(), "var(--tm-primary-image)");
  await pick(p, "Theme", "Prisme");
  await openComponent("Cards", "Frames & Ornaments");
  await openDisclosure("Header art layers");
  const arc = await token();
  assert.match(arc, /var\(--chart-3\)/);
  await value("Gradient center X", "garbage");
  assert.equal(await token(), arc);
  await value("Gradient center X", "92%");
  assert.match(await token(), /at 92% -18%/);
  assert.match(
    await loc("[data-slot=card-action]").evaluate(
      (el) => getComputedStyle(el, "::before").backgroundImage,
    ),
    /at 92%/,
  );
  await p
    .locator(".material-paint")
    .getByRole("button", { name: "Reset --tm-action-image", exact: true })
    .click();
  assert.equal(await token(), arc);
  await closeDisclosure("Header art layers");
  await pick(p, "Theme", "Nova");
  await openFoundations("Materials & Elevation");
  await pick(p, "Paint target", "All materials");
  await light("Well");
  assert.match(await image(), /170deg/);
  assert.match(await image(primary), /170deg/);
  await pick(p, "Paint target", "Shared panels");
  await light("Dome");
  assert.match(await image(), /155deg/);
  assert.match(await image(primary), /170deg/);
  await click("Inherit");
  assert.match(await image(), /170deg/);
  console.log("PASS pointer states, aliases, global and family fallbacks");
  await p.locator("input[type=file]").setInputFiles({
    name: "test.css",
    mimeType: "text/css",
    buffer: Buffer.from(css),
  });
  await p.reload();
  await loc("#workspace").waitFor();
  assert.match(await image(), /97deg/);
  assert.match(await filter(), /5px/);
  await openComponent("Cards", "Material & Glass");
  await p.setViewportSize({ width: 390, height: 830 });
  if (!(await role("Add gradient").isVisible()))
    await click("Toggle inspector");
  await click("Add gradient");
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 820 });
    await assertFixedShell();
    const overflow = await p
      .locator(".scroll")
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(overflow < 2, "horizontal overflow " + width + "px: " + overflow);
  }
  await openComponent("Buttons", "Material & Glass");
  await pick(p, "Paint target", "Secondary & outline");
  await scope("Outline");
  await pick(p, "State", "Pressed");
  await light("Dome");
  await checkToolbar();
  await copy();
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await destination("Card").click();
  await click("Copy to 1 target");
  await dialog.waitFor({ state: "hidden" });
  await openComponent("Cards", "Material & Glass");
  assert.match(await token(), /155deg/);
  assert.deepEqual(errors, []);
  console.log("PASS CSS export/import, reload and compact layouts");
} finally {
  await browser.close();
}
