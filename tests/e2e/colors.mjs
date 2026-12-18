import { chromium, webkit, firefox } from "playwright";
import { pick } from "./pickers.mjs";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit, firefox }[engine].launch(
  engine === "firefox" && process.env.FIREFOX
    ? { executablePath: process.env.FIREFOX }
    : {},
);
const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
p.setDefaultTimeout(7500);
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
const button = (context, name) =>
  context.getByRole("button", { name, exact: true });
const click = (name) => button(p, name).click();
const f = p.frameLocator("iframe");
const sw = (name) => f.getByText(name, { exact: true }).first().click();
const exact = (name) => p.getByLabel(name, { exact: true });
const snap = async (n) => {
  if (process.env.COLOR_PHOTOS)
    await p.screenshot({
      path: process.env.COLOR_PHOTOS + "/" + engine + "-" + n + ".png",
    });
};
const rows = f.locator(".cd-sample");
const values = () =>
  rows.evaluateAll((list) =>
    list.map((el) => [
      getComputedStyle(el).backgroundColor,
      ...Array.from(
        el.querySelectorAll(".cd-actions button"),
        (btn) => getComputedStyle(btn).backgroundColor,
      ),
    ]),
  );
const wait = () => p.waitForTimeout(245);
const field = async (name, value) => {
  const input = exact(name);
  await input.fill(value);
  await input.press("Enter");
  await wait();
};
const draft = () =>
  p.evaluate(() => JSON.parse(localStorage.getItem("tm-core-draft")));
const file = async (name) => {
  const event = p.waitForEvent("download");
  await p.getByRole("link", { name, exact: true }).click();
  const d = await event;
  assert.equal(d.suggestedFilename(), name);
  return readFile(await d.path(), "utf8");
};
const upload = async (content) => {
  await p.locator("input[type=file]").setInputFiles({
    name: "themattic.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(content)),
  });
  await wait();
};
const pass = (...args) => console.log("PASS", engine, ...args);
try {
  await p.goto("http://127.0.0.1:5200/#Colors");
  await rows.first().waitFor();
  await wait();
  await snap("colors");
  const before = await values();
  assert.equal(before.length, 3);
  assert.equal(new Set(before.map((r) => r[1])).size, 3);
  for (const mode of ["light", "dark"]) {
    await click(mode);
    await p.mouse.move(0, 0);
    await wait();
    const rest = await values();
    const actual = [];
    for (const z of [0, 1, 2]) {
      let pair = [];
      for (const action of ["Options", "Create"]) {
        const el = button(rows.nth(z), action);
        const h = await el.evaluate((e) => e.getBoundingClientRect().height);
        await el.hover();
        await wait();
        assert.equal(
          await el.evaluate((e) => e.getBoundingClientRect().height),
          h,
        );
        pair.push(
          await el.evaluate((e) => getComputedStyle(e).backgroundColor),
        );
      }
      actual.push(pair);
    }
    await sw("Hover");
    await wait();
    const hover = await values();
    assert.deepEqual(
      hover.map((r) => r.slice(1)),
      actual,
    );
    assert.notDeepEqual(hover, rest);
    await button(rows.nth(1), "Options").click();
    assert.match(await exact("Color surface").innerText(), /Dialog/);
    assert.match(await exact("Color role").innerText(), /Control hover/);
    await sw("Hover");
    pass(
      mode,
      "simulated hover matches real hover on six buttons and keeps dimensions",
    );
  }
  await button(rows.nth(1), "Options").click();
  await pick(p, "Color scope", "Dialog only");
  await pick(p, "Color rule", "Fixed");
  await field("Token CSS", "#cc4a1f");
  const edited = await values();
  assert.equal(edited[0][1], before[0][1]);
  assert.equal(edited[2][1], before[2][1]);
  assert.notEqual(edited[1][1], before[1][1]);
  await click("Undo");
  await wait();
  assert.deepEqual(await values(), before);
  await click("Redo");
  await wait();
  assert.deepEqual(await values(), edited);
  await sw("Original");
  await wait();
  assert.deepEqual(await values(), before);
  await sw("Original");
  await wait();
  assert.deepEqual(await values(), edited);
  await click("light");
  await wait();
  assert.notEqual((await values())[1][1], edited[1][1]);
  await click("dark");
  await p.reload();
  await rows.first().waitFor();
  await wait();
  assert.deepEqual(await values(), edited);
  pass("dialog-only override, undo/redo, original, separate modes and reload");
  await button(f, "All 7 surfaces").click();
  assert.equal(await rows.count(), 7);
  assert.equal(await f.locator("td button").count(), 105);
  await button(f, "Menu · Primary").click();
  await pick(p, "Color scope", "Menu only");
  await pick(p, "Color rule", "Relative");
  await field("Token L", "-12");
  await click("Accent color");
  await field("Accent CSS", "#758cfe");
  const changed = await values();
  assert.notEqual(changed[0][2], before[0][2]);
  assert.notEqual(changed[0][2], changed[2][2]);
  assert.equal(changed[1][1], edited[1][1]);
  await button(f, "Page · Control").click();
  await pick(p, "Color rule", "Reference");
  await pick(p, "Color source", "Control hover");
  assert.match(await p.locator(".cp-inspect").innerText(), /cycle/i);
  await pick(p, "Color source", "Primary");
  await p.mouse.move(0, 0);
  await wait();
  const ref = await values();
  assert.equal(ref[0][1], ref[0][2]);
  assert.equal(ref[1][1], edited[1][1]);
  assert.equal(ref[2][1], ref[2][2]);
  pass(
    "105 interactive tokens, independent local and global rules, relative color, cycle rejection",
  );
  await button(f, "Compare and filter").click();
  await button(f, "Pin current").click();
  await button(f, "Light · Control").waitFor();
  await snap("comparison");
  assert.equal(
    await button(f, "Pinned · dark · Control").innerText(),
    await button(f, "Dark · Control").innerText(),
  );
  await f.getByLabel("Filter color tokens").fill("hover");
  assert.equal(await f.locator("tbody tr").count(), 3);
  await f.getByLabel("Filter color tokens").fill("");
  await click("Copy to light");
  await exact("Copy Control · Dialog").click();
  assert.equal((await draft()).recipes.default.light, undefined);
  await click("Apply to light");
  assert.equal(
    (await draft()).recipes.default.light.overrides["dialog/control"].kind,
    "fixed",
  );
  await click("Undo");
  assert.equal((await draft()).recipes.default.light, undefined);
  await button(f, "Compare and filter").click();
  pass(
    "pinned light/dark comparison, searchable matrix and selective transfer with undo",
  );
  await click("Export");
  await click("Files");
  await wait();
  await snap("files");
  const project = JSON.parse(await file("themattic.json"));
  const a = JSON.parse(await file("Light.tokens.json")),
    b = JSON.parse(await file("Dark.tokens.json"));
  for (const m of [a, b])
    assert.equal(Object.values(m).flatMap(Object.keys).length, 105);
  assert.equal(b.dialog.control.$value.hex, "#cc4a1f");
  assert.notEqual(a.dialog.control.$value.hex, "#cc4a1f");
  await p.getByRole("switch", { name: "Reduce chroma to fit sRGB" }).click();
  const fitted = JSON.parse(await file("Dark.tokens.json"));
  assert.equal(fitted.dialog.control.$value.hex, b.dialog.control.$value.hex);
  await pick(p, "Export surface", "Dialog");
  const css = await file("shadcn.css");
  assert.ok(!css.includes("--tm-") && css.includes(".dark"));
  await click("Close");
  await p.locator('[title="Reset edits"]').click();
  await wait();
  assert.equal((await values())[1][1], before[1][1]);
  await upload(project);
  assert.deepEqual(await draft(), project.draft);
  assert.deepEqual(await values(), ref);
  for (const invalid of [
    { ...project, version: 222 },
    {
      ...project,
      draft: {
        ...project.draft,
        edits: { light: { radius: "12px; color:red" }, dark: {} },
      },
    },
  ]) {
    await upload(invalid);
    assert.deepEqual(await draft(), project.draft);
    await p.locator("main > button").click();
  }
  pass(
    "DTCG and flattened CSS downloads, editable project round-trip, bad files rejected atomically",
  );
  await click("Overview");
  await f.locator("[data-test=primary]").waitFor();
  await wait();
  assert.equal(
    await f
      .locator("[data-test=primary]")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    ref[0][2],
  );
  await click("Colors");
  await rows.first().waitFor();
  await pick(p, "Palette", "Bubblegum");
  await button(f, "Switch to Generated").click();
  await pick(p, "Palette", "From theme");
  await wait();
  assert.deepEqual((await values()).slice(0, 3), ref.slice(0, 3));
  pass("preview navigation, palette activation and per-palette recovery");
  await p.locator('[title="Reset edits"]').click();
  await p.getByRole("button", { name: /^Contrast checks/ }).click();
  const fix = p.getByRole("button", { name: /^Fix Primary foreground/ }).first();
  const originalDraft = await draft();
  await fix.click();
  assert.deepEqual(await draft(), originalDraft);
  await click("Apply fix");
  assert.notDeepEqual(await draft(), originalDraft);
  await click("Undo");
  assert.deepEqual(await draft(), originalDraft);
  await click("Primitives");
  const secondary = button(f, "Secondary").first();
  await secondary.waitFor();
  const fill = () =>
    secondary.evaluate((e) => getComputedStyle(e).backgroundColor);
  const old = await fill();
  await button(f, "Background for All primitives").click();
  await pick(f, "Background token", "primary");
  await wait();
  assert.notEqual(await fill(), old);
  await f.getByRole("switch", { name: "Adapt controls to background" }).click();
  await wait();
  assert.equal(await fill(), old);
  assert.equal(
    await f
      .locator(".primitive-examples")
      .first()
      .evaluate((e) => e.style.backgroundColor),
    "var(--primary)",
  );
  await button(f, "Close backdrop picker").click();
  await click("Colors");
  await rows.first().waitFor();
  pass(
    "contrast correction preview and undo, optional adaptation to custom backdrop",
  );
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 820 });
    if (await button(p, "Close inspector").isVisible())
      await click("Close inspector");
    await snap("mobile-" + width);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.ok(
      await f
        .locator(".cd-canvas")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    );
    await button(rows.first(), "Options").click();
    await exact("Color role").waitFor();
    await wait();
    await snap("inspector-" + width);
    const sampleBox = await rows.first().boundingBox(),
      panelBox = await p.locator("aside").boundingBox();
    assert.ok(
      sampleBox.y + sampleBox.height <= panelBox.y + 1,
      "selected sample above inspector",
    );
    assert.ok(
      await p.locator("aside").evaluate((e) => e.scrollWidth <= e.clientWidth),
    );
    await click("Close inspector");
  }
  assert.deepEqual(errors, []);
  pass("390 and 320 px preview and inspector, no page errors");
} finally {
  await browser.close();
}
