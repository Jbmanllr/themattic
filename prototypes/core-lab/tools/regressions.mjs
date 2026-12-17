import { pick, options } from "./pickers.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const read = (path) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");
const palettes = JSON.parse(read("src/palettes.json"));
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const page = await browser.newPage({ viewport: { width: 1370, height: 940 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const preview = page.frameLocator("iframe");
const button = preview.locator("[data-test=primary]");
const workspace = preview.locator("#workspace");
const theme = page
  .getByRole("combobox", { name: "Theme", exact: true })
  .locator("[data-slot=select-value]");
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const find = async (key) => {
  if (!key) {
    const close = page.getByRole("button", {
      name: "Close token search",
      exact: true,
    });
    if (await close.isVisible()) await close.click();
    return;
  }
  const toggle = page.getByRole("button", {
    name: "Find a token",
    exact: true,
  });
  if ((await toggle.getAttribute("aria-pressed")) !== "true")
    await toggle.click();
  await page.getByRole("textbox", { name: "Find a token" }).fill(key);
};
const openFoundations = async (title) => {
  await find("");
  await click("Foundations");
  const trigger = page.locator("aside .fold").filter({
    has: page.locator(".fold-title", { hasText: new RegExp("^" + title + "$") }),
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
const openComponent = async (family) => {
  await find("");
  await click("Components");
  await page.locator(".component-pill").filter({ hasText: family }).click();
};
const height = "tm-control-height";

async function settle() {
  // Flush React effects and the resulting layout without a fixed delay.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}
async function ready() {
  await button.waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "* { transition: none !important }" });
  await settle();
}
async function edit(key, value) {
  const input = page.locator("#" + key);
  await input.fill(value);
  await input.press("Enter");
  await settle();
}
async function exported() {
  await click("Export");
  const text = await page.getByRole("dialog").locator("pre").textContent();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  return text;
}
async function importCss(text) {
  await page.locator("input[type=file]").setInputFiles({
    name: "theme.css",
    mimeType: "text/css",
    buffer: Buffer.from(text),
  });
  await theme.filter({ hasText: /^Imported$/ }).waitFor();
  await settle();
}
const metrics = () =>
  button.evaluate((el) => {
    const s = getComputedStyle(el);
    return [
      s.height,
      s.paddingLeft,
      s.borderRadius,
      s.fontSize,
      s.backgroundColor,
      s.color,
    ];
  });

async function bothModes() {
  const results = [];
  for (const mode of ["light", "dark"]) {
    await click(mode);
    await settle();
    results.push(await metrics());
  }
  return results;
}

async function checkThemes() {
  const names = await options(page, "Theme");
  assert.equal(names.length, 23);
  for (const name of names) {
    await pick(page, "Theme", name);
    const before = await bothModes();
    const sheet = await exported();
    const preset = read(
      "package/themes/" +
        (name === "Écrin" ? "ecrin" : name.toLowerCase()) +
        ".css",
    );
    // Parse both documents with the same CSS engine. Preserve every key,
    // formula and mode while ignoring declaration order and indentation.
    const declarations = (text) =>
      page.evaluate((source) => {
        const css = new CSSStyleSheet();
        css.replaceSync(source);
        return Array.from(css.cssRules, (r) => [
          r.selectorText,
          Object.fromEntries(
            Array.from(r.style, (k) => [k, r.style.getPropertyValue(k).trim()]),
          ),
        ]);
      }, text);
    const expected = await declarations(preset);
    assert.deepEqual(
      await declarations(sheet),
      expected,
      name + " differs from the packaged theme",
    );
    await importCss(sheet);
    assert.deepEqual(
      await bothModes(),
      before,
      name + " rendering after reimport",
    );
    assert.deepEqual(
      await declarations(await exported()),
      expected,
      name + " tokens after reimport",
    );
  }
  console.log(
    "PASS",
    names.length,
    "packaged themes, CSS and rendering in both modes",
  );
}

async function checkPalettes() {
  await pick(page, "Theme", "Linear");
  await openFoundations("Colors");
  const geometry = (await metrics()).slice(0, 4);
  let count = 0;
  for (const [name, colors] of Object.entries(palettes)) {
    await pick(page, "Palette", name);
    for (const mode of ["light", "dark"]) {
      await click(mode);
      await settle();
      const names = Object.keys(colors[mode]);
      const values = await preview.locator("html").evaluate((root, keys) => {
        const s = getComputedStyle(root);
        return Object.fromEntries(
          keys.map((k) => [k, s.getPropertyValue("--" + k).trim()]),
        );
      }, names);
      assert.deepEqual(values, colors[mode], name + " " + mode);
      assert.deepEqual(
        (await metrics()).slice(0, 4),
        geometry,
        name + " changed geometry",
      );
      count += names.length;
    }
  }
  await page.locator('[title="Reset edits"]').click();
  await openFoundations("Scale & Radius");
  console.log("PASS", count, "palette values and unchanged geometry");
}

async function checkLengths() {
  const before = await metrics();
  const original = await exported();
  for (const invalid of ["calc(28px + 2px", "-5px", "bogus"]) {
    await edit(height, invalid);
    assert.deepEqual(await metrics(), before, invalid + " changed dark mode");
    assert.equal(await exported(), original, invalid + " changed the export");
  }
  await edit(height, "2rem");
  assert.equal((await metrics())[0], "32px");
  const slider = page.getByRole("slider", {
    name: "Base height slider",
    exact: true,
  });
  await slider.press("ArrowRight");
  await settle();
  assert.equal((await metrics())[0], "32.5px");
  await edit(height, "calc(var(--spacing) * 8)");
  assert.equal((await metrics())[0], (await slider.inputValue()) + "px");
  await page.locator('[title="Reset edits"]').click();
  const darkOverride = original.replace(
    ".dark {",
    ".dark {\n  --tm-control-height: 48px;",
  );
  await importCss(darkOverride);
  assert.equal((await metrics())[0], "48px");
  await edit(height, "37");
  const [light, dark] = await bothModes();
  assert.equal(light[0], before[0]);
  assert.equal(dark[0], "37px");
  await page.locator('[title="Reset --tm-control-height"]').click();
  await settle();
  assert.equal((await metrics())[0], "48px");
  console.log("PASS CSS validation, rem and calc, dark-only height and reset");
}

async function checkFocus() {
  await pick(page, "Theme", "Linear");
  await find("tm-focus-width");
  await edit("tm-focus-width", "5");
  await find("tm-field-shadow");
  await edit("tm-field-shadow", "none");
  const focusRing = async () => {
    await workspace.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await settle();
    const ring = await workspace.evaluate(
      (el) => el.matches(":focus-visible") && getComputedStyle(el).outline,
    );
    assert.ok(
      ring && ring.includes("5px") && ring.includes("solid"),
      "Missing keyboard outline: " + ring,
    );
  };
  await focusRing();
  const sheet = (await exported()).replace(
    /--tm-field-shadow:[^;]+;/g,
    "--tm-field-shadow: none;",
  );
  assert.ok(sheet.includes("--tm-field-shadow: none;"));
  await importCss(sheet);
  await focusRing();
  console.log("PASS focus outline after raw shadow edit and import");
}

async function checkScopes() {
  await find("");
  await pick(page, "Theme", "Nova");
  await openComponent("Cards");
  await edit("tm-card-space", "22");
  assert.equal(
    await preview
      .locator("[data-slot=card]")
      .first()
      .evaluate((e) => getComputedStyle(e).rowGap),
    "22px",
  );
  await openFoundations("Scale & Radius");
  await edit("spacing", "5px");
  await edit("radius", "12px");
  assert.equal((await metrics())[0], "40px");
  assert.equal(
    await button.evaluate((e) => getComputedStyle(e).borderRadius),
    "12px",
  );
  await click("Primitives");
  const sample = (size) =>
    preview.locator('[aria-label="Edit ' + size + ' button"]');
  const role = (size) => preview.locator('[aria-label="Role ' + size + '"]');
  const readStyle = (el, prop) =>
    el.evaluate((e, k) => getComputedStyle(e)[k], prop);
  await sample("sm").waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "* { transition: none !important }" });
  await settle();
  await openComponent("Buttons");
  await click("lg");
  await edit("tm-button-radius-lg", "3");
  assert.equal(await readStyle(sample("lg"), "borderRadius"), "3px");
  assert.equal(await readStyle(sample("default"), "borderRadius"), "12px");
  await openComponent("Inputs & Selects");
  await click("Select");
  await click("sm");
  await edit("tm-select-padding-sm", "23");
  await edit("tm-select-padding-end-sm", "17");
  assert.equal(await readStyle(role("sm"), "paddingLeft"), "23px");
  assert.equal(await readStyle(role("sm"), "paddingRight"), "17px");
  assert.equal(await readStyle(role("default"), "paddingLeft"), "12.5px");
  assert.equal(await readStyle(role("default"), "paddingRight"), "10px");
  await openComponent("Buttons");
  await edit("tm-button-size", "19");
  for (const size of ["xs", "sm", "default", "lg"])
    assert.equal(await readStyle(sample(size), "fontSize"), "19px");
  await click("Overview");
  await button.waitFor();
  await openFoundations("Scale & Radius");
  await pick(page, "Theme", "Linear");
  console.log(
    "PASS immediate edit, global scales, lg radius, Select sm and button typography",
  );
}

async function checkRadius() {
  await click("Primitives");
  const sample = preview.locator('[aria-label="Edit default button"]');
  await sample.waitFor();
  await page
    .frames()[1]
    .addStyleTag({ content: "* {transition:none!important}" });
  const radius = (el) =>
    el.first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius);
  const controls = [
    sample,
    preview.locator('[aria-label="Edit sm button"]'),
    ...["input", "input-group", "select-trigger", "switch", "slider-thumb"].map(
      (slot) => preview.locator('[data-slot="' + slot + '"]'),
    ),
    preview.locator('[aria-label="Bold default"]'),
  ];
  const values = () => Promise.all(controls.map(radius));
  await openFoundations("Scale & Radius");
  const slider = page.getByRole("slider", {
    name: "Radius slider",
    exact: true,
  });
  const cards = preview.locator("[data-slot=card]");
  const extra = [
    cards,
    preview.locator("[data-slot=checkbox]"),
    preview.locator("[data-specimen=Tabs] [data-slot=tabs-list]"),
    preview.locator("[data-slot=badge]"),
  ];
  const corners = () => Promise.all([...controls, ...extra].map(radius));
  const names = await options(page, "Theme");
  assert.equal(names.length, 23);
  for (const name of names) {
    await pick(page, "Theme", name);
    await settle();
    const before = await corners();
    await slider.press("Home");
    await settle();
    assert.deepEqual(
      await corners(),
      before.map(() => "0px"),
      name + " zero radius",
    );
    await slider.fill("8");
    await settle();
    const linked = await corners();
    assert.ok(
      linked.every((px) => parseFloat(px) > 0),
      name + " linked corners " + linked.join(","),
    );
    await page.locator('[title="Reset --radius"]').click();
    await settle();
    assert.deepEqual(await corners(), before, name + " reset");
  }
  console.log("PASS global radius and reset across 23 presets × 12 specimens");
  await pick(page, "Theme", "Linear");
  await settle();
  const initial = await values();
  assert.equal(initial[0], "9999px");
  await slider.press("Home");
  await settle();
  assert.deepEqual(
    await values(),
    controls.map(() => "0px"),
  );
  assert.equal(await radius(preview.locator("[data-slot=card]")), "0px");
  await slider.fill("4");
  await settle();
  assert.deepEqual(
    await values(),
    controls.map(() => "4px"),
  );
  await openComponent("Buttons");
  await edit("tm-button-radius", "6");
  await openFoundations("Scale & Radius");
  await slider.fill("3");
  await settle();
  assert.equal(await radius(sample), "6px");
  assert.equal(await radius(controls[2]), "3px");
  await page.locator('[title="Reset --radius"]').click();
  await settle();
  assert.equal(await radius(sample), "6px");
  assert.equal(await radius(controls[2]), initial[2]);
  await page.locator('[title="Reset edits"]').click();
  await settle();
  assert.deepEqual(await values(), initial);
  await slider.fill("2");
  await settle();
  const linked = await exported();
  await importCss(linked);
  assert.deepEqual(
    await values(),
    controls.map(() => "2px"),
  );
  await slider.fill("5");
  await settle();
  assert.deepEqual(
    await values(),
    controls.map(() => "5px"),
  );
  console.log(
    "PASS Linear global radius, zero, scoped override, reset and CSS roundtrip",
  );
}

async function checkRecovery() {
  await pick(page, "Theme", "Linear");
  await find("font-sans");
  await edit("font-sans", "initial");
  await page.reload();
  await ready();
  await openFoundations("Typography");
  await importCss(
    ":root {--primary:#00f; --background:white} .dark {--background:black}",
  );
  await page.reload();
  await ready();
  assert.equal(await theme.innerText(), "Imported");
  await page.evaluate(() =>
    localStorage.setItem("tm-core-draft", '{"name":"Bogus"}'),
  );
  await page.reload();
  await ready();
  assert.equal(await theme.innerText(), "Linear");
  console.log("PASS initial font, missing font and corrupt stored draft");
}
try {
  await page.goto("http://127.0.0.1:5200/");
  await ready();
  await checkThemes();
  await checkPalettes();
  await checkLengths();
  await checkFocus();
  await checkScopes();
  await checkRecovery();
  await checkRadius();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
