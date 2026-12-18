import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { pick } from "./pickers.mjs";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const messages = [];
const click = (ctx, name) =>
  ctx.getByRole("button", { name, exact: true }).click();
const combo = (ctx, name) => ctx.getByRole("combobox", { name, exact: true });

try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 1440 ? 900 : 844 },
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => messages.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" ||
        (/Base UI/i.test(m.text()) && m.type() === "warning")
      )
        messages.push(m.text());
    });
    await page.goto("http://127.0.0.1:5200/#Primitives");
    for (const name of ["Theme", "Examples"]) {
      const field = combo(page, name);
      await field.waitFor();
      const measure = () =>
        field.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const scroller = el.closest(".nav-pages");
          return {
            x: Math.round((r.x + (scroller?.scrollLeft ?? 0)) * 100) / 100,
            y: Math.round(r.y * 100) / 100,
            width: Math.round(r.width * 100) / 100,
            height: Math.round(r.height * 100) / 100,
          };
        });
      const bounds = await measure();
      for (
        let i = 0;
        i < 24 && !(await field.evaluate((el) => el.matches(":focus-visible")));
        i++
      )
        await page.keyboard.press("Tab");
      assert.ok(
        await field.evaluate(
          (el) =>
            el.matches(":focus-visible") &&
            getComputedStyle(el).boxShadow.includes("0px 0px 0px 2px"),
        ),
        name + " needs a visible keyboard ring",
      );
      assert.deepEqual(await measure(), bounds);
    }
    const frame = page.frameLocator("iframe");
    if (width === 320) await click(page, "light");
    assert.equal(await page.locator("select").count(), 0);
    await click(frame, "Background for All primitives");
    const text = combo(frame, "Text token");
    await text.click();
    const tokenList = frame.getByRole("listbox");
    await tokenList.waitFor();
    assert.equal(await tokenList.getByRole("option").count(), 30);
    await page.keyboard.press("Escape");
    await tokenList.waitFor({ state: "hidden" });
    assert.ok(await text.isVisible());
    await pick(frame, "Text token", "chart-5");
    await pick(frame, "Background token", "primary");
    assert.deepEqual(
      await frame
        .locator(".primitive-examples")
        .first()
        .evaluate((el) => [el.style.color, el.style.backgroundColor]),
      ["var(--chart-5)", "var(--primary)"],
    );
    await click(frame, "Close backdrop picker");
    await combo(page, "Theme").click();
    await page.locator('[role="option"][aria-selected="true"]:focus').waitFor();
    await page.keyboard.press("ArrowDown");
    await page
      .locator('[role="option"]:focus')
      .filter({ hasText: "Luma" })
      .waitFor();
    await page.keyboard.press("Enter");
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    assert.equal(await combo(page, "Theme").innerText(), "Luma");
    if (width < 820) await click(page, "Toggle inspector");
    const openSection = async (title) => {
      const trigger = page.locator("aside .fold").filter({
        has: page.locator(".fold-title", {
          hasText: new RegExp("^" + title + "$"),
        }),
      });
      if ((await trigger.getAttribute("aria-expanded")) !== "true")
        await trigger.click();
    };
    await openSection("Typography");
    await pick(page, "Font sans", "JetBrains Mono Variable");
    await openSection("Colors");
    await pick(page, "Palette", "Bubblegum");
    await pick(page, "Palette", "From theme");
    if (width < 820) await click(page, "Close inspector");
    await click(page, "Export");
    await click(page, "Stock classes");
    await pick(page, "Source component", "input-group.tsx");
    await combo(page, "Class list").click();
    const list = page.getByRole("listbox");
    const item = list.getByRole("option", {
      name: "inputGroupAddonVariants/align/inline-start",
      exact: true,
    });
    await item.scrollIntoViewIfNeeded();
    assert.ok(
      await list.evaluate((el) => el.clientWidth >= el.scrollWidth),
      "Class paths should fit",
    );
    await item.click();
    await click(page, "Close");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await page.close();
    console.log(
      "PASS",
      engine,
      width,
      "nested menus, keyboard, backdrop colors, typography, palette reset and class selection",
    );
  }
  assert.deepEqual(messages, []);
} finally {
  await browser.close();
}
