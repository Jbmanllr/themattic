import { chromium, webkit } from "playwright";
import { pick } from "./pickers.mjs";
import assert from "node:assert/strict";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 910 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(6500);
const frame = page.frameLocator("iframe");
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const click = (name) => page.getByRole("button", { name, exact: true }).click();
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
const openFoundations = async (title) => {
  await click("Foundations");
  await openSection(title);
};
const openComponent = async (family, title) => {
  await click("Components");
  await page.locator(".component-pill").filter({ hasText: family }).click();
  if (title) await openSection(title);
};
const group = frame.locator('[data-slot="button-group"]').first();
const card = frame.locator('[data-slot="card"]').first();
const style = (node, prop, pseudo = null) =>
  node.evaluate((el, [k, p]) => getComputedStyle(el, p)[k], [prop, pseudo]);
const settled = () =>
  card.evaluate(async (el) => {
    await document.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    await Promise.allSettled(el.getAnimations().map((a) => a.finished));
  });
const photo = async (name) => {
  if (process.env.THEME_PHOTOS)
    await page.screenshot({
      path: process.env.THEME_PHOTOS + "/" + engine + "-" + name + ".png",
    });
};
const edit = async (key, v) => {
  const input = page.locator("#tm-" + key);
  await input.fill(v);
  await input.press("Enter");
  await settled();
};
try {
  await page.goto("http://127.0.0.1:5200/#Motifs");
  await group.waitFor();
  for (const theme of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", theme);
    for (const mode of ["light", "dark"]) {
      await click(mode);
      await settled();
      assert.equal(await frame.locator(".motif-art > svg").count(), 4);
      await photo("Motifs-" + theme + "-" + mode);
      for (const [position, align] of [
        ["Top left", "start"],
        ["Center", "center"],
        ["Bottom right", "end"],
      ]) {
        await frame.getByLabel(position, { exact: true }).click();
        assert.deepEqual(
          await frame
            .locator(".motif-art")
            .evaluateAll((items) =>
              items.map((el) => getComputedStyle(el).alignItems),
            ),
          Array(4).fill(align),
        );
        if (position === "Center" && theme === "Prisme")
          await photo("Motifs-center-" + mode);
      }
      for (const title of ["Waves", "Folds", "Orbs", "Flutes"]) {
        const buttons = frame
          .getByRole("group", { name: title, exact: true })
          .getByRole("button");
        assert.equal(await buttons.count(), 3);
        const area = frame.locator(".motif-art").filter({
          has: page.getByRole("group", { name: title, exact: true }),
        });
        const art = area.locator(":scope > svg");
        const before = await art.innerHTML();
        await buttons.last().click();
        assert.equal(await buttons.last().getAttribute("aria-pressed"), "true");
        assert.notEqual(await art.innerHTML(), before);
        const open = () =>
          frame.getByRole("button", { name: title + " options" }).click();
        await open();
        const menu = frame.getByRole("menu");
        await menu.waitFor();
        if (theme === "Prisme")
          assert.match(await style(menu, "backdropFilter"), /blur\(13px\)/);
        await frame.getByText("Flip horizontally", { exact: true }).click();
        assert.match(await style(art, "scale"), /-1/);
        await page.keyboard.press("Escape");
        await menu.waitFor({ state: "hidden" });
        await open();
        await frame.getByText("Reset", { exact: true }).click();
        await menu.waitFor({ state: "hidden" });
        assert.equal(await art.innerHTML(), before);
        assert.equal(await buttons.nth(1).getAttribute("aria-pressed"), "true");
      }
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 910 });
        await settled();
        assert.deepEqual(
          await frame
            .locator(".motifs")
            .evaluate((el) => [
              el.scrollWidth - el.clientWidth,
              ...Array.from(el.querySelectorAll(".motif-art"), (n) =>
                Math.max(0, n.scrollWidth - n.clientWidth),
              ),
            ]),
          [0, 0, 0, 0, 0],
          theme + " " + width,
        );
      }
    }
  }
  console.log(
    "PASS",
    engine,
    "4 illustrations × 3 themes × 2 modes, counts, menus, mirror, reset and mobile layout",
  );
  await pick(page, "Theme", "Prisme");
  await click("Overview");
  await frame.locator(".workspace").waitFor();
  await settled();
  const action = frame.locator('[data-slot="card-action"]').first();
  assert.match(
    await style(action, "backgroundImage", "::before"),
    /radial-gradient/,
  );
  assert.match(await style(group, "backdropFilter"), /blur\(13px\)/);
  await openComponent("Segmented", "Material & Glass");
  await edit("finish-blur", "7");
  assert.match(await style(group, "backdropFilter"), /7px/);
  await click("Undo");
  await settled();
  assert.match(await style(group, "backdropFilter"), /13px/);
  await click("Redo");
  await settled();
  assert.match(await style(group, "backdropFilter"), /7px/);
  await click("Reset --tm-finish-blur");
  await settled();
  assert.match(await style(group, "backdropFilter"), /13px/);
  await openComponent("Cards", "Frames & Ornaments");
  await pick(page, "Header art", "Off");
  await settled();
  assert.equal(await style(action, "backgroundImage", "::before"), "none");
  await click("Reset --tm-action-image");
  if (engine === "chromium") {
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await settled();
    assert.equal(await style(group, "backdropFilter"), "none");
    assert.doesNotMatch(await style(group, "backgroundColor"), /rgba/);
    await session.send("Emulation.setEmulatedMedia", { features: [] });
    await page.emulateMedia({ forcedColors: "active" });
    await settled();
    assert.equal(await style(group, "backdropFilter"), "none");
    assert.equal(await style(action, "display", "::before"), "none");
    await page.emulateMedia({ forcedColors: "none" });
  }
  await openComponent("Segmented", "Shadows");
  await pick(page, "Shadow target", "Grouped choices");
  assert.equal(await page.locator(".shadow-row").count(), 4);
  const initial = await style(group, "boxShadow");
  await page.getByRole("checkbox", { name: "Inset shadow" }).click();
  await settled();
  assert.notEqual(await style(group, "boxShadow"), initial);
  await click("Reset --tm-segment-shadow");
  await settled();
  assert.equal(await style(group, "boxShadow"), initial);
  await openComponent("Cards", "Frames & Ornaments");
  await click("dark");
  const frameStyle = (key) => style(card, key, "::after");
  const shape = async (label) => {
    await pick(page, "Frame shape", label);
    await settled();
  };
  await pick(page, "Inset frame", "On");
  await settled();
  assert.equal(await frameStyle("clipPath"), "none");
  assert.equal(await frameStyle("borderTopLeftRadius"), "18px");
  await edit("finish-inset", "9");
  assert.equal(await frameStyle("borderTopLeftRadius"), "15px");
  await shape("Square");
  assert.equal(await frameStyle("borderTopLeftRadius"), "0px");
  await shape("Rounded");
  await edit("frame-radius", "11");
  assert.equal(await frameStyle("borderTopLeftRadius"), "11px");
  await pick(page, "Stroke style", "Dashed");
  await edit("frame-opacity", "65");
  assert.equal(await frameStyle("borderTopStyle"), "dashed");
  assert.equal(await frameStyle("opacity"), "0.65");
  await pick(page, "Card frame", "Off");
  await settled();
  assert.equal(await frameStyle("display"), "none");
  await pick(page, "Card frame", "Inherit");
  await settled();
  assert.equal(await frameStyle("display"), "block");
  await pick(page, "Stroke style", "Solid");
  await shape("Cut");
  await edit("finish-cut", "10");
  assert.match(await frameStyle("clipPath"), /^polygon/);
  await shape("Auto");
  assert.equal(await frameStyle("clipPath"), "none");
  await pick(page, "Stroke style", "Dashed");
  await page.getByRole("button", { name: /^Frame gradient/ }).click();
  await pick(page, "Lighting", "Gloss");
  await settled();
  assert.match(await frameStyle("backgroundImage"), /linear-gradient/);
  assert.notEqual(await frameStyle("maskImage"), "none");
  await shape("Cut");
  assert.match(await frameStyle("clipPath"), /^polygon/);
  assert.match(await frameStyle("backgroundImage"), /linear-gradient/);
  assert.equal(await frameStyle("backgroundColor"), "rgba(0, 0, 0, 0)");
  await shape("Auto");
  await click("light");
  await settled();
  assert.equal(await frameStyle("display"), "none");
  await click("dark");
  await settled();
  assert.equal(await frameStyle("borderTopLeftRadius"), "15px");
  console.log(
    "PASS frame shape, inset, independent radius, style, tint, inheritance, gradient and modes",
  );
  await pick(page, "Theme", "Écrin");
  await settled();
  const geometry = () =>
    card.evaluate((el) => [
      el.offsetWidth,
      el.offsetHeight,
      getComputedStyle(el).boxShadow,
    ]);
  const box = await geometry();
  assert.match(await style(card, "clipPath", "::after"), /^polygon/);
  await edit("finish-inset", "10");
  assert.equal(await style(card, "top", "::after"), "10px");
  await pick(page, "Inset frame", "Off");
  await settled();
  assert.equal(await style(card, "display", "::after"), "none");
  assert.deepEqual(await geometry(), box);
  await pick(page, "Theme", "Bitmap");
  await settled();
  assert.match(
    await style(frame.locator("body"), "backgroundImage"),
    /conic-gradient/,
  );
  await openFoundations("Materials & Elevation");
  await pick(page, "Page texture", "Off");
  await settled();
  assert.equal(await style(frame.locator("body"), "backgroundImage"), "none");
  await openComponent("Cards", "Frames & Ornaments");
  await edit("title-rule-height", "8");
  assert.equal(
    await style(
      frame.locator('[data-slot="card-title"]').first(),
      "height",
      "::after",
    ),
    "8px",
  );
  await pick(page, "Theme", "Folio");
  await settled();
  assert.equal(await style(card, "borderLeftWidth", "::before"), "3px");
  await pick(page, "Theme", "Velocity");
  await settled();
  assert.equal(await style(card, "borderTopWidth", "::before"), "3px");
  await pick(page, "Theme", "Linear");
  await settled();
  assert.equal(await style(card, "borderTopWidth", "::before"), "0px");
  assert.equal(await style(card, "display", "::after"), "none");
  assert.equal(await style(group, "backdropFilter"), "none");
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    engine,
    "Finish, grouped shadows, rules independent of dimensions and shadows, undo, redo, reset, no leakage",
  );
} finally {
  await browser.close();
}
