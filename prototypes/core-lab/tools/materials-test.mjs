import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit, firefox }[engine].launch();
const p = await browser.newPage({
  viewport: { width: 1470, height: 1040 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(7500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const f = p.frameLocator("iframe");
const click = (name) => p.getByRole("button", { name, exact: true }).click();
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
const openPaint = async (target) => {
  if (target === "Page canvas") {
    await openFoundations("Materials & Elevation");
    await pick(p, "Paint target", "Page canvas");
  } else if (target === "Panels & menus") {
    await openFoundations("Materials & Elevation");
    await pick(p, "Paint target", "Shared panels");
  } else if (target === "Primary buttons" || target === "Secondary & outline") {
    await openComponent("Buttons", "Material & Glass");
    await pick(p, "Paint target", target);
  } else if (target === "Fields & selects") {
    await openComponent("Inputs & Selects", "Material & Glass");
  } else if (target === "Selected choices") {
    await openComponent("Segmented", "Material & Glass");
  } else {
    await openComponent("Switches & Sliders", "Materials");
    await pick(p, "Paint target", target);
  }
};
const openRawCss = async () => {
  const trigger = p.locator(".material-paint .raw-css-trigger");
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const loc = (selector) => f.locator(selector).first();
const style = (sel, key) =>
  loc(sel).evaluate((el, k) => getComputedStyle(el)[k], key);
const enter = async (k, v) => {
  const el = p.locator("#tm-" + k);
  await el.fill(v);
  await el.press("Enter");
};
const image = (sel) => style(sel, "backgroundImage");
const card = ".tm-card",
  primary = "[data-test=primary]",
  field = "#workspace",
  track = ".tm-switch";
try {
  await p.goto("http://127.0.0.1:5200/#Overview");
  await loc(field).waitFor();
  for (const name of ["Clay", "Relief", "Studio", "Glass", "Liquid"]) {
    await pick(p, "Theme", name);
    for (const mode of ["light", "dark"]) {
      await click(mode);
      for (const el of [
        card,
        primary,
        ".tm-outline",
        "[data-slot=switch-thumb]",
        "[aria-pressed=true]",
      ]) {
        assert.match(
          await image(el),
          /gradient\(/,
          name + " " + mode + " " + el,
        );
      }
      const isGlass = ["Glass", "Liquid"].includes(name);
      const filter = await style(card, "backdropFilter");
      if (isGlass) assert.match(filter, /blur\(22px\)/);
      else assert.equal(filter, "none");
      const idle = await style(primary, "boxShadow");
      const box = await loc(primary).boundingBox();
      await loc(primary).hover();
      await p.mouse.down();
      const pressed = await style(primary, "boxShadow");
      assert.notEqual(pressed, idle, name + " " + mode + " physical press");
      assert.match(pressed, /inset/);
      const now = await loc(primary).boundingBox();
      assert.deepEqual([now.width, now.height], [box.width, box.height]);
      await p.mouse.move(1, 1);
      await p.mouse.up();
      assert.equal(await style(primary, "boxShadow"), idle);
    }
    console.log("PASS", name, "paint, press and geometry in both modes");
  }
  await click("light");
  const original = await image(card);
  for (const [target, selector] of [
    ["Page canvas", "body"],
    ["Panels & menus", card],
    ["Primary buttons", primary],
    ["Secondary & outline", ".tm-outline"],
    ["Fields & selects", field],
    ["Selected choices", "[aria-pressed=true]"],
    ["Switch track", track],
    ["Switch & slider thumb", "[data-slot=switch-thumb]"],
  ]) {
    await openPaint(target);
    const outline = target === "Secondary & outline";
    const preset = await image(selector);
    if (outline) {
      await pick(p, "Apply to", "Outline");
      await click("Inherit");
      assert.notEqual(await image(selector), preset);
      await pick(p, "Apply to", "Entire family");
    }
    const before = await image(selector);
    await pick(p, "Lighting", "Off");
    assert.equal(await image(selector), "none", target);
    await pick(p, "Lighting", "Dome");
    assert.match(await image(selector), /155deg/);
    await p.locator(".material-paint .revert").click();
    assert.equal(await image(selector), before);
    if (outline) {
      await pick(p, "Apply to", "Outline");
      await click("Reset --tm-button-outline-image");
      assert.equal(await image(selector), preset);
    }
  }
  await openPaint("Progress & slider");
  await pick(p, "Lighting", "Gloss");
  await click("Primitives");
  await loc("[data-slot=slider-range]").waitFor({ state: "attached" });
  assert.match(await image("[data-slot=slider-range]"), /47%/);
  const progress = "[data-slot=progress-indicator]";
  const independent = await image(progress);
  assert.notEqual(independent, await image("[data-slot=slider-range]"));
  await pick(p, "Apply to", "Progress");
  await click("Inherit");
  assert.match(await image(progress), /47%/);
  await click("Reset --tm-progress-image");
  assert.equal(await image(progress), independent);
  await click("Overview");
  await loc(field).waitFor();
  await openComponent("Switches & Sliders", "Colors");
  await enter("switch-on-fill", "#ff00ff");
  if ((await loc(track).getAttribute("aria-checked")) !== "true")
    await loc(track).click();
  assert.equal(await style(track, "backgroundColor"), "rgb(255, 0, 255)");
  await openPaint("Panels & menus");
  await openRawCss();
  await enter("surface-image", "linear-gradient(47deg, red, blue)");
  assert.match(await image(card), /47deg/);
  await enter("surface-blur", "6");
  await enter("control-blur", "3");
  await enter("surface-opacity", "41");
  await enter("control-opacity", "52%");
  assert.match(await style(card, "backgroundColor"), /0\.41/);
  assert.match(await style(field, "backgroundColor"), /0\.52/);
  assert.match(await style(card, "backdropFilter"), /6px/);
  assert.match(await style(field, "backdropFilter"), /3px/);
  await click("dark");
  assert.doesNotMatch(await image(card), /47deg/);
  assert.match(await style(card, "backdropFilter"), /22px/);
  await click("light");
  assert.match(await image(card), /47deg/);
  await click("Reset --tm-surface-image");
  assert.equal(await image(card), original);
  await click("Export");
  const css = await p.getByRole("dialog").locator("pre").innerText();
  assert.match(css, /--tm-surface-blur: 6px/);
  await click("Close");
  await pick(p, "Theme", "Nova");
  await p.locator("input[type=file]").setInputFiles({
    name: "liquid.css",
    mimeType: "text/css",
    buffer: Buffer.from(css),
  });
  await p.reload();
  await loc(field).waitFor();
  assert.match(await style(card, "backdropFilter"), /6px/);
  assert.match(await image(card), /gradient/);
  console.log(
    "PASS",
    engine,
    "nine paint targets, tint, mode isolation, blur, reset, CSS import and reload",
  );
  if (engine === "chromium") {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    assert.equal(await style(card, "backdropFilter"), "none");
    assert.equal(await style(field, "backdropFilter"), "none");
    assert.equal(await image("body"), "none");
    await p.emulateMedia({ forcedColors: "active" });
    assert.equal(await image(primary), "none");
    assert.equal(await image(card), "none");
    console.log("PASS opaque fallback and forced colors");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
