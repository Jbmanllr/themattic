import assert from "node:assert/strict";
import { chromium, webkit, firefox } from "playwright";
import { formatHex } from "culori";
import { pick, options } from "./pickers.mjs";
import themes from "../src/themes.json" with { type: "json" };
import collection from "../src/collection.json" with { type: "json" };

const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit, firefox }[engine].launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 910 } });
const frame = page.frameLocator("iframe");
const workspace = frame.locator("#workspace");
const invite = frame.locator("[data-test=primary]");
const covers = page.locator(".cover");
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (response) => {
  if (response.status() >= 400) errors.push(response.url());
});
page.setDefaultTimeout(7500);
const url = "http://127.0.0.1:5200/#Themes";
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const select = (name) =>
  page
    .getByRole("button", { name: new RegExp("^Apply " + name + " ") })
    .click();
const font = (stack) => stack.split(",")[0].replaceAll('"', "");
const shot = async (label) => {
  if (process.env.THEME_PHOTOS)
    await page.screenshot({
      path: process.env.THEME_PHOTOS + "/" + engine + "-" + label + ".png",
    });
};
const settled = async (node) =>
  node.evaluate(async (el) => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await document.fonts.ready;
    await Promise.allSettled(el.getAnimations().map((anim) => anim.finished));
  });
const metrics = () =>
  invite.evaluate((el) => {
    const style = getComputedStyle(el);
    return [
      style.backgroundColor,
      el.offsetWidth,
      el.offsetHeight,
      style.transitionDuration,
    ];
  });

try {
  await page.goto(url);
  await covers.first().waitFor();
  const names = Object.keys(collection);
  const available = await options(page, "Theme");
  assert.equal(available.length, 23);
  assert.equal(await covers.count(), names.length);
  for (const name of names) assert.ok(available.includes(name));
  for (const mode of ["light", "dark"]) {
    await click(mode);
    await settled(covers.first());
    assert.ok(
      await covers.evaluateAll((nodes) =>
        nodes.every(
          (el) =>
            el.offsetHeight > 120 &&
            el.getBoundingClientRect().bottom <= innerHeight &&
            el.scrollWidth <= el.clientWidth,
        ),
      ),
    );
    await shot("gallery-" + mode);
  }
  await page
    .locator(".other-themes")
    .getByRole("button", { name: "Linear" })
    .click();
  await workspace.fill("Studio North 8");
  await frame.getByRole("button", { name: "14d", exact: true }).click();
  for (const name of names) {
    await click("Browse themes");
    await select(name);
    for (const mode of ["light", "dark"]) {
      const palette = {
        ...themes[name].light,
        ...(mode === "dark" ? themes[name].dark : {}),
      };
      await click(mode);
      await page.mouse.move(1, 1);
      await settled(invite);
      assert.equal(await workspace.inputValue(), "Studio North 8");
      assert.equal(
        await frame
          .getByRole("button", { name: "14d", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      if (palette["tm-button-secondary-pressed-fill"]) {
        const selected = frame.getByRole("button", {
          name: "14d",
          exact: true,
        });
        assert.equal(
          formatHex(
            await selected.evaluate(
              (el) => getComputedStyle(el).backgroundColor,
            ),
          ),
          palette["tm-button-secondary-pressed-fill"] === "var(--primary)"
            ? palette.primary
            : palette["secondary-foreground"],
        );
      }
      const style = await frame.locator(".workspace").evaluate((el) => {
        const title = el.querySelector("h1");
        return {
          heading: getComputedStyle(title).fontFamily,
          body: getComputedStyle(el).fontFamily,
          nativeSystem: document.fonts.check("16px system-ui"),
          loaded: [...document.fonts]
            .filter((f) => f.status === "loaded")
            .map((f) => f.family.replace(/['"]/g, "")),
          sizes: [...el.querySelectorAll(".sizes button")].map(
            (b) => b.offsetHeight,
          ),
          contextual:
            document.documentElement.hasAttribute("data-tm-contextual"),
        };
      });
      const heading = palette["tm-heading-font"]
        .replace("var(--font-sans)", palette["font-sans"])
        .replace("var(--font-serif)", palette["font-serif"]);
      assert.equal(font(style.heading), font(heading), name);
      assert.equal(font(style.body), font(palette["font-sans"]), name);
      for (const family of [font(style.heading), font(style.body)])
        assert.ok(
          // System faces aren't downloaded FontFace entries.
          family === "system-ui"
            ? style.nativeSystem
            : style.loaded.includes(family),
          name + " missing " + family + " in " + style.loaded,
        );
      assert.ok(style.contextual);
      assert.equal(style.sizes.length, 4);
      assert.ok(
        style.sizes.every((x, i, a) => i === 0 || x > a[i - 1]),
        name + " " + style.sizes,
      );
      const [base, width, height, duration] = await metrics();
      assert.equal(formatHex(base), palette.primary, name + " " + mode);
      assert.equal(height, style.sizes[2]);
      assert.ok(
        Math.abs(
          parseFloat(duration) * 1000 - parseFloat(palette["tm-duration"]),
        ) < 0.1,
        name + " " + duration,
      );
      await shot(name + "-" + mode);
      await invite.hover();
      await settled(invite);
      const [hover, w, h] = await metrics();
      assert.equal(
        formatHex(hover),
        palette["tm-action-primary-hover"],
        name + " " + mode + " hover",
      );
      assert.deepEqual([w, h], [width, height], name + " hover geometry");
      await invite.click();
      const dialog = frame.getByRole("dialog");
      await dialog.waitFor();
      await settled(dialog);
      assert.equal(
        formatHex(
          await dialog.evaluate((el) => getComputedStyle(el).backgroundColor),
        ),
        palette["tm-dialog-fill"],
        name + " " + mode + " dialog",
      );
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
    }
  }
  console.log(
    "PASS",
    engine,
    "14 gallery themes, fonts, in-place text and range state, sizes, hover color and geometry, dialogs in both modes",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settled(invite);
  assert.equal(parseFloat((await metrics())[3]), 0);
  await click("Colors");
  await pick(page, "Theme", "Velocity");
  const samples = frame.getByRole("button", { name: /^Create/ });
  await samples.first().waitFor();
  await click("Browse themes");
  await select("Folio");
  await samples.first().waitFor();
  assert.equal(new URL(page.url()).hash, "#Colors");
  for (const name of names) {
    await pick(page, "Theme", name);
    for (const mode of ["light", "dark"]) {
      await click(mode);
      await page.mouse.move(1, 1);
      const opts = frame.locator(".cd-actions .tm-secondary");
      await settled(opts.first());
      const rows = await opts.evaluateAll((nodes) =>
        nodes.map((el) => {
          const s = getComputedStyle(el);
          return [
            s.fontFamily,
            s.backgroundColor,
            s.getPropertyValue("--_tm-zone-control"),
          ];
        }),
      );
      assert.equal(rows.length, 3);
      for (const [family, fill, target] of rows) {
        assert.equal(
          font(family),
          font(themes[name].light["font-sans"]),
          name + " sample type",
        );
        assert.equal(formatHex(fill), formatHex(target), name + " sample fill");
      }
      await opts.first().hover();
      await settled(opts.first());
      const [over, target] = await opts
        .first()
        .evaluate((el) => [
          getComputedStyle(el).backgroundColor,
          getComputedStyle(el).getPropertyValue("--_tm-zone-hover"),
        ]);
      assert.equal(formatHex(over), formatHex(target), name + " sample hover");
    }
  }
  console.log(
    "PASS",
    engine,
    "secondary button follows local surface, hover and type in Colors for all 14 themes",
  );
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("about:blank");
    await page.goto(url);
    await covers.first().waitFor();
    await settled(covers.first());
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll(".cover,.caption,.collection")].every(
            (el) => el.scrollWidth <= el.clientWidth + 1,
          ),
      ),
      "gallery overflow " + width,
    );
    await shot("gallery-" + width);
    for (const name of names) {
      await select(name);
      await settled(invite);
      const overflow = await invite.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert.ok(
        overflow <= 1,
        name + " preview " + width + " overflow " + overflow,
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " studio overflow " + width,
      );
      await click("Browse themes");
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    engine,
    "reduced motion, Colors return, gallery and overview at 320, 390 and 768 px",
  );
} finally {
  await browser.close();
}
