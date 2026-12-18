import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { pick } from "./pickers.mjs";
import themes from "../src/themes.json" with { type: "json" };
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(4500);
const f = page.frameLocator("iframe");
const demo = f.getByRole("region", { name: "Segmented controls" });
const groups = demo.locator("[data-tm-segmented]");
const control = (i, n) => groups.nth(i).getByText(n + "d", { exact: true });
const style = (loc, key) =>
  loc.evaluate((el, k) => getComputedStyle(el)[k], key);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
async function settle() {
  await demo.evaluate(async (root) => {
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    await document.fonts.ready;
    await Promise.allSettled(
      root
        .getAnimations({ subtree: true })
        .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    );
  });
}
async function field(key, color) {
  const input = page.locator("#tm-" + key);
  await input.fill(color);
  await input.press("Enter");
  await settle();
}
try {
  await page.goto("http://127.0.0.1:5200/#Motifs");
  await demo.waitFor();
  await pick(page, "Theme", "Prisme");
  assert.equal(await groups.count(), 3);
  const modeSwitch = f.getByRole("switch", { name: "Shared finish" });
  const panels = demo.getByRole("tabpanel");
  for (let i = 0; i < 3; i++) {
    await control(i, 14).click();
    await settle();
    assert.equal(
      await control(i, 14).getAttribute(
        i === 2 ? "aria-selected" : "aria-pressed",
      ),
      "true",
    );
    assert.equal(await demo.getByText("2,318", { exact: true }).count(), i + 1);
  }
  assert.equal(await panels.count(), 1);
  assert.match(await panels.innerText(), /2,318/);
  await control(2, 14).press("ArrowRight");
  await control(2, 30).press("Enter");
  await settle();
  assert.match(await panels.innerText(), /5,107/);
  await control(1, 14).press("ArrowLeft");
  await control(1, 7).press("Space");
  await settle();
  assert.equal(await control(1, 7).getAttribute("aria-pressed"), "true");
  await modeSwitch.click();
  await settle();
  for (let i = 0; i < 3; i++)
    assert.equal(await style(groups.nth(i), "backdropFilter"), "none");
  assert.match(await panels.innerText(), /5,107/);
  await modeSwitch.click();
  for (let i = 0; i < 3; i++) await control(i, 7).click();
  await page.mouse.move(0, 0);
  for (const name of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", name);
    for (const mode of ["light", "dark"]) {
      await click(mode);
      await settle();
      const result = await groups.evaluateAll((items) =>
        items.map((group) => {
          const g = getComputedStyle(group),
            active = getComputedStyle(
              group.querySelector("[aria-pressed=true],[aria-selected=true]"),
            );
          return [
            group.offsetWidth,
            group.offsetHeight,
            g.borderRadius,
            g.backdropFilter,
            g.paddingTop,
            g.columnGap,
            g.backgroundColor,
            g.boxShadow,
            active.backgroundColor,
            active.color,
            active.height,
          ];
        }),
      );
      assert.deepEqual(
        result[0],
        result[1],
        name + " " + mode + " ToggleGroup",
      );
      assert.deepEqual(result[0], result[2], name + " " + mode + " Tabs");
      const hovers = [];
      for (let i = 0; i < 3; i++) {
        await control(i, 7).hover();
        await settle();
        hovers.push(await style(control(i, 7), "backgroundColor"));
      }
      assert.equal(
        new Set(hovers).size,
        1,
        name + " selected hovers " + hovers.join("; "),
      );
      await page.mouse.move(0, 0);
      if (name === "Prisme")
        assert.match(
          await style(groups.first(), "backdropFilter"),
          /blur\(13px\)/,
        );
      if (process.env.THEME_PHOTOS)
        await page.screenshot({
          path:
            process.env.THEME_PHOTOS +
            "/" +
            engine +
            "-segments-" +
            name +
            "-" +
            mode +
            ".png",
        });
    }
  }
  console.log(
    "PASS",
    engine,
    "three real controls, state, tab panels, keyboard, shared and native styles in both modes",
  );
  await pick(page, "Theme", "Prisme");
  await click("light");
  await field("segment-active-fill", "#713c51");
  const fills = () =>
    Promise.all([0, 1, 2].map((i) => style(control(i, 7), "backgroundColor")));
  assert.deepEqual(await fills(), Array(3).fill("rgb(113, 60, 81)"));
  await pick(page, "Selection scope", "Tabs");
  await field("segment-tab-active-fill", "#1b4b32");
  assert.deepEqual(await fills(), [
    "rgb(113, 60, 81)",
    "rgb(113, 60, 81)",
    "rgb(27, 75, 50)",
  ]);
  await click("dark");
  await settle();
  assert.ok(
    (await fills()).every(
      (c) => !["rgb(27, 75, 50)", "rgb(113, 60, 81)"].includes(c),
    ),
  );
  await click("light");
  await click("Reset --tm-segment-tab-active-fill");
  await settle();
  assert.deepEqual(await fills(), Array(3).fill("rgb(113, 60, 81)"));
  await pick(page, "Selection scope", "All three");
  await click("Reset --tm-segment-active-fill");
  console.log(
    "PASS",
    engine,
    "family fill, local Tabs override, mode isolation and reset",
  );
  for (const name of Object.keys(themes)) {
    await pick(page, "Theme", name);
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 940 });
      await settle();
      assert.ok(
        await demo.evaluate((el) =>
          [el, ...el.querySelectorAll("[data-slot=card]")].every(
            (n) => n.scrollWidth <= n.clientWidth + 1,
          ),
        ),
        name + " " + width,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS", engine, "23 presets at 320, 768, 1440");
} finally {
  await browser.close();
}
