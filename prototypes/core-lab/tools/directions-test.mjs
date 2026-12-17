import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, webkit } from "playwright";
import { options, pick } from "./pickers.mjs";

const engine = process.argv[2] || "chromium";
const themes =
  process.argv.length > 3
    ? process.argv.slice(3)
    : [
        "Clay",
        "Relief",
        "Studio",
        "Glass",
        "Liquid",
        "Écrin",
        "Prisme",
        "Bitmap",
      ];
const out = mkdtempSync(join(tmpdir(), "directions-" + engine + "-"));
console.log("Results", out);
const browser = await { chromium, webkit }[engine].launch();
const desktop = { width: 1500, height: 940 };
const page = await browser.newPage({
  viewport: desktop,
  reducedMotion: "reduce",
});
page.setDefaultTimeout(4000);
const frame = page.frameLocator("iframe");
const row = (name) =>
  frame.locator('[data-specimen="' + name + '"] .primitive-examples');
const errors = [];
const results = [];
const save = () =>
  writeFileSync(
    join(out, "audit.json"),
    JSON.stringify({ results, errors }, null, 2),
  );
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.status() + " " + r.url());
});

const modules = readdirSync(new URL("../src/components/ui/", import.meta.url))
  .filter((s) => s.endsWith(".tsx"))
  .map((s) => s.slice(0, -4));
const settle = (el) =>
  el.evaluate(async (node) => {
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    await document.fonts.ready;
    // Spinner, skeleton and scroll-driven animations have no finite end.
    const finite = node
      .getAnimations({ subtree: true })
      .filter((animation) =>
        Number.isFinite(animation.effect?.getComputedTiming().endTime),
      );
    await Promise.allSettled(finite.map((animation) => animation.finished));
  });

// Let the browser resolve LCH and composite alpha. Measures text against its
// local stack of CSS fills, not images, filters or the stroke of the glyphs.
function measure(nodes) {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const luminance = () => {
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data.slice(0, 3);
    return [r, g, b]
      .map((n) => n / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
  };
  const paint = (color) => {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  };
  const ratios = [],
    overflow = [],
    slots = new Set();
  for (const root of nodes) {
    const name =
      root.closest("[data-specimen]")?.dataset.specimen || root.dataset.slot;
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const rect = el.getBoundingClientRect();
      if (
        !rect.width ||
        !rect.height ||
        el.closest(".sr-only, figcaption, [hidden]")
      )
        continue;
      if (el.dataset.slot) slots.add(el.dataset.slot);
      if (
        el.matches(
          ".primitive-examples,button,[data-slot=badge],[data-slot=card-title]",
        ) &&
        el.scrollWidth > el.clientWidth + 1
      )
        overflow.push([name, el.dataset.slot, el.scrollWidth - el.clientWidth]);
      const bar = el.matches(".recharts-bar-rectangle path");
      const thumb = el.matches("[data-slot=switch-thumb]");
      const icon =
        el.matches("button[aria-label] > svg") &&
        [
          "Icon button",
          "Toggle",
          "Toggle group",
          "Button group",
          "Input group button",
        ].includes(name);
      const graphic = bar || thumb || icon;
      if (
        el.closest(":disabled, [aria-disabled=true], [data-disabled]") ||
        (!graphic && el.closest("[aria-hidden=true]"))
      )
        continue;
      if (
        el.htmlFor &&
        document
          .getElementById(el.htmlFor)
          ?.matches(":disabled, [aria-disabled=true]")
      )
        continue;
      const placeholder = el.matches(":placeholder-shown");
      let text;
      if (bar) text = "Bar";
      else if (thumb) text = "Thumb";
      else if (icon) text = el.parentElement.getAttribute("aria-label");
      else if (el.matches("input,textarea,select"))
        text = el.value || el.placeholder;
      else
        text = Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join("")
          .trim();
      if (!text || el.matches("input[type=range], [data-slot=input-otp]"))
        continue;
      const style = getComputedStyle(el, placeholder ? "::placeholder" : null);
      if (style.visibility !== "visible") continue;
      const layers = [];
      for (let n = thumb ? el.parentElement : el; n; n = n.parentElement)
        layers.unshift(getComputedStyle(n));
      if (layers.some((s) => s.opacity === "0")) continue;
      paint("white");
      for (const layer of layers) paint(layer.backgroundColor);
      const bg = luminance();
      context.globalAlpha = layers.reduce(
        (a, s) => a * Number(s.opacity),
        placeholder ? Number(style.opacity) : 1,
      );
      const ink = bar
        ? style.fill
        : thumb
          ? style.backgroundColor
          : icon
            ? style.stroke
            : style.color;
      paint(ink);
      context.globalAlpha = 1;
      const fg = luminance(),
        ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      const large =
        parseFloat(style.fontSize) >=
        (Number(style.fontWeight) >= 700 ? 18.67 : 24);
      ratios.push({
        name,
        slot: el.closest("[data-slot]")?.dataset.slot,
        text,
        ratio,
        min: graphic || large ? 3 : 4.5,
        ink,
      });
    }
  }
  return { slots: [...slots], overflow, ratios };
}

async function inventory() {
  await settle(frame.locator(".primitive-list"));
  const layout = await frame.locator(".primitive-list").evaluate((root) => {
    const rows = [...root.querySelectorAll("[data-specimen]")];
    const samples = rows.flatMap((row) =>
      [...row.querySelectorAll("[data-example]")].map((sample) => {
        const { width, height } = sample
          .querySelector(".primitive-example")
          .getBoundingClientRect();
        return [
          row.dataset.specimen,
          sample.dataset.example,
          width,
          height,
          sample.querySelector(".primitive-measure").textContent,
        ];
      }),
    );
    return {
      width: innerWidth,
      groups: [...root.querySelectorAll(".primitive-heading")].map(
        (e) => e.textContent,
      ),
      rows: rows.map((r) => [
        r.dataset.specimen,
        r.querySelector(".primitive-examples").getBoundingClientRect().height,
      ]),
      samples,
      scroll: Math.max(
        ...[
          document.documentElement,
          root.parentElement,
          document.querySelector(".demo-surface"),
        ].map((el) => el.scrollWidth - el.clientWidth),
      ),
      overflow: rows
        .filter((r) => {
          const el = r.querySelector(".primitive-examples");
          return el.scrollWidth > el.clientWidth + 1;
        })
        .map((r) => r.dataset.specimen),
      images: [...root.querySelectorAll("img")]
        .filter((img) => !img.naturalWidth)
        .map((img) => img.alt),
    };
  });
  assert.equal(layout.groups.length, 7);
  assert.equal(layout.rows.length, 52);
  assert.equal(layout.samples.length, 47);
  for (const [name, h] of layout.rows) assert.ok(h > 18, name);
  for (const [name, size, w, h, reported] of layout.samples) {
    assert.ok(
      w > 0 && h > 0 && Math.abs(parseFloat(reported) - h) < 0.01,
      JSON.stringify([name, size, w, h, reported]),
    );
    if (name === "Icon button") assert.equal(w, h, size);
  }
  assert.deepEqual(layout.images, []);
  return layout;
}

async function interactions(result) {
  const check = async (el) => {
    await settle(el);
    result.checks.push(await el.evaluateAll(measure));
  };
  const shot = async (label) =>
    page.screenshot({
      path: join(out, [result.theme, result.mode, label].join("-") + ".png"),
    });
  const label = (name) => frame.getByLabel(name, { exact: true });
  const slot = (name, k) => row(name).locator('[data-slot="' + k + '"]');
  const click = async (name, text) =>
    row(name).getByText(text, { exact: true }).click();
  const state = async (el, key, value) =>
    assert.equal(
      await el.getAttribute("aria-" + key),
      String(value),
      key + " of " + el,
    );

  await shot("controls");
  for (const [name, count] of [
    ["Button states", 2],
    ["Button group", 1],
    ["Toggle", 1],
    ["Input", 1],
    ["Switch", 1],
    ["Checkbox", 1],
    ["Radio group", 1],
  ]) {
    const disabled = row(name).locator(
      "[data-slot]:is(:disabled,[aria-disabled=true])",
    );
    assert.equal(await disabled.count(), count, name);
    for (const el of await disabled.all()) {
      assert.ok(await el.isDisabled(), name);
      assert.equal(
        await el.evaluate((e) => e.tabIndex >= 0 && !e.disabled),
        false,
        name,
      );
    }
  }

  for (const variant of await row("Button variants").locator("button").all()) {
    const metrics = () =>
      variant.evaluate((e) => {
        const s = getComputedStyle(e);
        return {
          size: [e.offsetWidth, e.offsetHeight],
          paint: [
            s.backgroundColor,
            s.color,
            s.textDecorationLine,
            s.borderColor,
            s.boxShadow,
          ],
        };
      });
    const rest = await metrics();
    await variant.hover();
    await check(variant);
    const hover = await metrics();
    assert.deepEqual(hover.size, rest.size);
    // Links can permanently opt into underlining via --tm-link-decoration.
    if ((await variant.textContent()) === "Link")
      assert.equal(hover.paint[2], "underline");
    else
      assert.notDeepEqual(
        hover.paint,
        rest.paint,
        (await variant.innerText()) + " hover",
      );
    await variant.click();
    await state(variant, "current", true);
    await check(row("Button"));
    await check(row("Icon button"));
  }
  await click("Button variants", "Default");
  await click("Button states", "Continue");
  await row("Button states").getByText("Done").waitFor();
  await click("Button group", "Save");
  await click("Button group", "Clear");
  await label("Bold default").click();
  await state(label("Bold default"), "pressed", true);
  const aligned = label("Text alignment default outline").getByLabel(
    "Align center",
  );
  await aligned.click();
  await state(aligned, "pressed", true);

  const input = label("Your name");
  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await settle(input);
  assert.ok(
    await input.evaluate(
      (e) =>
        e.matches(":focus-visible") &&
        parseFloat(getComputedStyle(e).outlineWidth) > 0,
    ),
    "Missing keyboard indicator",
  );
  await check(input);
  await input.fill("Atlas");
  assert.equal(await input.inputValue(), "Atlas");
  await label("Clear projects").click();
  assert.ok(await label("Clear projects").isDisabled());
  await label("Notes").fill("Atlas");
  await row("Textarea").getByText("5/120").waitFor();
  await label("Project key").fill("abc");
  await state(label("Project key"), "invalid", false);
  await check(row("Field & label"));
  await label("Sample code").click();
  await label("Sample code").press("ArrowRight");
  await label("Sample code").press("ArrowRight");
  await label("Sample code").pressSequentially("12");
  assert.equal(await label("Sample code").inputValue(), "4212");

  async function portal(trigger, kind, choice) {
    const popup = frame.locator(
      '[data-demo][data-slot="' + kind + '"]:visible',
    );
    if (kind === "tooltip-content" || kind === "hover-card-content")
      await trigger.hover();
    else if (trigger)
      await trigger.click({
        button: kind === "context-menu-content" ? "right" : "left",
      });
    await popup.waitFor();
    await check(popup);
    const surface = await popup.evaluate((e) => {
      const box = e.getBoundingClientRect();
      return {
        slot: e.dataset.slot,
        fill: getComputedStyle(e).backgroundColor,
        portal: !e.closest("#root"),
        visible:
          box.left >= -1 &&
          box.right <= innerWidth + 1 &&
          box.top >= -1 &&
          box.bottom <= innerHeight + 1,
        box: box.toJSON(),
      };
    });
    result.portals.push(surface);
    assert.ok(surface.portal && surface.visible, JSON.stringify(surface));
    if (["dialog-content", "dropdown-menu-content"].includes(kind))
      await shot(kind);
    if (choice) await choice(popup);
    if (
      !choice ||
      [
        "menubar-content",
        "dropdown-menu-content",
        "context-menu-content",
      ].includes(kind)
    ) {
      await page.keyboard.press("Escape");
      await page.mouse.move(1, 1);
    }
    await popup.waitFor({ state: "hidden" });
  }
  const choose = (text) => async (popup) => {
    const target = popup.getByText(text, { exact: true });
    await target.hover();
    await check(target);
    await target.click();
  };
  for (const size of ["sm", "default"]) {
    const role = label("Role " + size);
    await portal(role, "select-content", choose("Viewer"));
    assert.equal(await role.innerText(), "Viewer");
    const native = label("Native role " + size);
    await native.selectOption("Owner");
    assert.equal(await native.inputValue(), "Owner");
  }
  const team = label("Find team");
  await team.fill("Res");
  await portal(null, "combobox-content", choose("Research"));
  assert.equal(await team.inputValue(), "Research");
  await portal(slot("Calendar", "popover-trigger"), "popover-content", (p) =>
    p.locator("button[data-day]").nth(10).click(),
  );
  assert.doesNotMatch(await row("Calendar").innerText(), /Pick date/);

  for (const [name, role] of [
    ["Switch", "switch"],
    ["Checkbox", "checkbox"],
    ["Radio group", "radio"],
  ]) {
    const target = row(name).getByRole(role).nth(1);
    const old = await target.getAttribute("aria-checked");
    await target.click();
    await state(target, "checked", old !== "true");
    await check(row(name));
  }
  const sliders = await row("Slider").getByRole("slider").all();
  assert.equal(sliders.length, 3);
  for (const slider of sliders) {
    const value = Number(await slider.inputValue());
    await slider.press("ArrowRight");
    assert.equal(Number(await slider.inputValue()), value + 1);
  }
  await row("Slider").scrollIntoViewIfNeeded();
  await shot("choices");
  await row("Alert").scrollIntoViewIfNeeded();
  await shot("display");
  for (const tab of await row("Tabs")
    .getByRole("tab", { name: "Private" })
    .all()) {
    await tab.click();
    await state(tab, "selected", true);
  }
  assert.equal(await row("Tabs").getByText("4 files").count(), 2);
  await check(row("Tabs"));
  for (const [name, text] of [
    ["Sidebar button", "Archive"],
    ["Sidebar submenu", "Sent"],
  ]) {
    await click(name, text);
    await state(row(name).getByRole("button", { name: text }), "pressed", true);
  }
  await label("Page 3").click();
  await state(label("Page 3"), "current", "page");
  await click("Accordion", "Shared files");
  await row("Accordion").getByText("8 files accessible to the team.").waitFor();
  await click("Accordion", "Details");
  await row("Accordion").getByText("12 files · 36 MB").waitFor();
  await row("Menubar").scrollIntoViewIfNeeded();
  await shot("navigation");
  await portal(
    slot("Breadcrumb", "navigation-menu-trigger"),
    "navigation-menu-content",
    choose("Orbit"),
  );
  assert.equal(
    await slot("Breadcrumb", "breadcrumb-page").innerText(),
    "Orbit",
  );
  await portal(
    slot("Menubar", "menubar-trigger").first(),
    "menubar-content",
    choose("List"),
  );

  for (const key of ["tooltip", "hover-card", "popover"])
    await portal(slot("Hints", key + "-trigger"), key + "-content");
  for (const [key, text] of [
    ["dropdown-menu", "Orbit"],
    ["context-menu", "Meridian"],
    ["dialog", "Atlas"],
  ]) {
    await portal(
      slot("Menus", key + "-trigger"),
      key + "-content",
      choose(text),
    );
    assert.equal(await row("Menus").locator("output").innerText(), text);
  }
  for (const key of ["dialog", "sheet", "drawer"])
    await portal(
      slot("Dialog & sheet", key + "-trigger"),
      key === "drawer" ? "drawer-popup" : key + "-content",
    );
  for (const size of ["sm", "default"])
    await portal(
      label("Open " + size + " alert dialog"),
      "alert-dialog-content",
      choose("Star"),
    );

  const handle = slot("Resizable", "resizable-handle");
  const panel = slot("Resizable", "resizable-panel").first();
  const before = await panel.boundingBox();
  await handle.press("ArrowRight");
  await settle(handle);
  assert.ok((await panel.boundingBox()).width > before.width);
  const area = slot("ScrollArea", "scroll-area-viewport");
  assert.ok(
    await area.evaluate((e) => {
      e.scrollTop = e.scrollHeight;
      return e.scrollTop > 0;
    }),
  );
  await row("Card").scrollIntoViewIfNeeded();
  await shot("cards");
  await row("Message").scrollIntoViewIfNeeded();
  await shot("layout");
}
try {
  await page.goto("http://127.0.0.1:5200/#Primitives");
  await row("Button").waitFor();
  const available = await options(page, "Theme");
  assert.deepEqual(
    themes.filter((t) => !available.includes(t)),
    [],
    "Missing themes",
  );
  for (const theme of themes)
    for (const mode of ["light", "dark"]) {
      await page.setViewportSize(desktop);
      await page.reload();
      await row("Button").waitFor();
      await pick(page, "Theme", theme);
      await page.getByRole("button", { name: mode, exact: true }).click();
      await frame
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor();
      await page.mouse.move(1, 1);
      const result = { theme, mode, layouts: [], portals: [], checks: [] };
      results.push(result);
      for (const width of [320, 390, desktop.width]) {
        await page.setViewportSize({ width, height: desktop.height });
        const layout = await inventory();
        result.layouts.push(layout);
        if (layout.scroll > 1 || layout.overflow.length)
          errors.push([
            theme,
            mode,
            width,
            "overflow",
            layout.scroll,
            layout.overflow,
          ]);
      }
      if (mode === "dark") {
        const light = results.find(
          (r) => r.theme === theme && r.mode === "light",
        );
        for (const [index, layout] of result.layouts.entries()) {
          const ref = light.layouts[index];
          assert.deepEqual(
            layout.samples,
            ref.samples,
            theme + " size changed in dark mode at " + layout.width,
          );
          assert.deepEqual(
            layout.rows,
            ref.rows,
            theme + " row changed in dark mode at " + layout.width,
          );
        }
      }
      result.checks.push(
        await frame.locator(".primitive-examples").evaluateAll(measure),
      );
      assert.equal(
        result.checks[0].ratios.filter(
          (r) => r.name === "Chart" && r.text === "Bar",
        ).length,
        24,
      );
      await interactions(result);
      assert.equal(result.portals.length, 17);
      const allSlots = new Set(result.checks.flatMap((c) => c.slots));
      const missing = modules.filter(
        (module) =>
          ![...allSlots].some(
            (slot) => slot === module || slot.startsWith(module + "-"),
          ),
      );
      result.components = modules.filter((module) => !missing.includes(module));
      const overflow = result.checks.flatMap((c) => c.overflow);
      const ratios = result.checks.flatMap((c) => c.ratios);
      const low = ratios.filter((r) => r.ratio < r.min);
      console.log(
        theme,
        mode,
        modules.length - missing.length,
        "components",
        result.portals.length,
        "portals",
        ratios.length,
        "contrast samples",
        low.length,
        "low",
        overflow.length,
        "overflows",
      );
      if (missing.length || low.length || overflow.length)
        errors.push({ theme, mode, missing, low, overflow });
      save();
    }
  assert.deepEqual(errors, []);
} catch (e) {
  await page.screenshot({ path: join(out, "failure.png") });
  throw e;
} finally {
  save();
  await browser.close();
}
