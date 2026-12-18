import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(5500);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (
    msg.type() === "error" ||
    (/Base UI/.test(msg.text()) && msg.type() === "warning")
  )
    errors.push(msg.text());
});
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click();
const frame = page.frameLocator("iframe");
const preview = page.locator("iframe");
const settings = () => click("Preview size");
const settle = () =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
      ),
  );
async function check(width, height, fit = true) {
  await settle();
  const size = await preview.evaluate((el) => {
    const win = el.contentWindow,
      rect = el.getBoundingClientRect();
    const box = el.closest(".preview-area").getBoundingClientRect();
    const nav = document.querySelector("nav");
    return {
      w: win.innerWidth,
      h: win.innerHeight,
      available: box.width,
      rendered: rect.width,
      inset: Math.min(
        rect.left - box.left,
        rect.top - box.top,
        box.right - rect.right,
        box.bottom - rect.bottom,
      ),
      desktop: win.matchMedia("(min-width: 64rem)").matches,
      overflow: Math.max(
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight - innerHeight,
        nav.scrollWidth - nav.clientWidth,
      ),
    };
  });
  assert.equal(size.w, width ?? size.available);
  if (height) assert.equal(size.h, height);
  assert.equal(size.desktop, size.w >= 1024);
  assert.ok(size.overflow <= 1, JSON.stringify(size));
  if (fit) assert.ok(size.inset >= -1, JSON.stringify(size));
  else assert.equal(size.rendered, size.w);
}
async function preset(label) {
  const name = "Preview " + label;
  if (!(await btn(name).isVisible())) await settings();
  await click(name);
  await page.locator(".screen-settings").waitFor({ state: "hidden" });
}
async function custom(width, height, fit = true) {
  await settings();
  for (const [name, n] of [
    ["Width (px)", width],
    ["Height (px)", height],
  ])
    await page.getByRole("spinbutton", { name }).fill(String(n));
  const checkbox = page.getByRole("checkbox", { name: "Fit to space" });
  if ((await checkbox.isChecked()) !== fit) await checkbox.click();
  await click("Apply");
  await page.locator(".screen-settings").waitFor({ state: "hidden" });
  await check(width, height, fit);
}
try {
  await page.goto("http://127.0.0.1:5200/#Overview");
  await frame.locator("#workspace").waitFor();
  await check();
  await frame.locator("#workspace").fill("Responsive studio");
  await frame.getByRole("button", { name: "14d" }).click();
  await frame.getByRole("button", { name: "Invite", exact: true }).click();
  await frame.locator("#email").fill("draft@example.com");
  for (const [label, width] of Object.entries({
    base: 390,
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    "2xl": 1536,
  })) {
    await preset(label);
    await check(width);
    assert.equal(
      await frame
        .locator(".gridwork")
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
        ),
      width < 736 ? 1 : 2,
    );
    assert.equal(
      await frame.locator("#email").inputValue(),
      "draft@example.com",
    );
  }
  await frame.getByRole("button", { name: "Cancel" }).click();
  assert.equal(
    await frame.locator("#workspace").inputValue(),
    "Responsive studio",
  );
  assert.equal(
    await frame
      .getByRole("button", { name: "14d" })
      .getAttribute("aria-pressed"),
    "true",
  );
  console.log(
    "PASS six preset widths, real breakpoints, responsive columns, interactive scaled dialog and preserved drafts",
  );
  await custom(735, 812);
  await custom(1536, 940, false);
  await custom(736, 414);
  await click("Toggle inspector");
  await check(736, 414);
  await click("Full screen");
  await check(736, 414);
  await click("Exit full screen");
  await click("Browse themes");
  assert.ok(!(await btn("Preview size").isVisible()));
  await click("Overview");
  await check(736, 414);
  await click("Toggle inspector");
  await preset("Auto");
  await check();
  console.log(
    "PASS custom dimensions, fit, actual size, full screen, gallery, inspector and auto",
  );
  await preset("sm");
  for (const name of [
    "Motifs",
    "Primitives",
    "Colors",
    "Overrides",
    "Charts",
    "Cards",
    "Typography",
    "Dashboard",
    "Application",
    "Mail",
    "Marketing",
    "Issue tracker",
    "AI agent",
    "Dispatch map",
    "Studio finances",
    "Music",
    "Video",
    "Shop catalog",
    "Product detail",
    "Help & FAQ",
    "Rental map",
    "Rental details",
    "My trips",
    "Blog",
    "Category",
    "Blog post",
    "User settings",
    "Notifications",
    "Discussion board",
    "Thread",
  ]) {
    if (
      ["Motifs", "Primitives", "Colors", "Overrides", "Charts"].includes(name)
    )
      await click(name);
    else await pick(page, "Examples", name);
    await frame.locator("#root").filter({ hasText: /\S/ }).waitFor();
    await frame
      .locator("#root")
      .getByText("Loading…", { exact: true })
      .waitFor({ state: "hidden" });
    await check(640);
  }
  console.log("PASS width preserved on all 31 preview pages");
  await click("Overview");
  await frame.locator("#workspace").waitFor();
  await click("Toggle inspector");
  for (const width of [1280, 1024, 840, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 790 });
    await settle();
    await preset("2xl");
    await check(1536);
    await preset("Auto");
    await check();
  }
  await custom(375, 812);
  await page.reload();
  await frame.locator("#workspace").waitFor();
  await check();
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop to phone, compact picker, no page or Base UI errors",
  );
} finally {
  await browser.close();
}
