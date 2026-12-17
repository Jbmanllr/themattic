import { pick, options } from "./pickers.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1250, height: 840 } });
p.setDefaultTimeout(3000);
p.on("pageerror", console.error);
await p.goto("http://127.0.0.1:5200/#Primitives");
const f = p.frameLocator("iframe");
const b = f.locator('[aria-label="Edit sm button"]');
await b.waitFor();
await p.getByText("Colors & hover").click();
console.log("palettes", (await options(p, "Palette")).length);
await pick(p, "Palette", "Bubblegum");
await p.waitForTimeout(300);
const style = () =>
  b.evaluate((e) => [
    getComputedStyle(e).backgroundColor,
    getComputedStyle(e).height,
  ]);
const a = await style();
await pick(p, "Palette", "Amber Minimal");
await p.waitForTimeout(300);
const next = await style();
assert.equal(a[1], next[1]);
assert.notEqual(a[0], next[0]);
console.log("PASS independent palette", a, next);
await p.locator('[title="Reset edits"]').click();
await f.getByRole("tab", { name: "Fields" }).click();
await f.locator('[aria-label="Find a primitive"]').fill("select");
await p.waitForTimeout(350);
console.log("Select results", await f.locator(".primitive-row").count());
await p.getByText("Compare stock classes").click();
await p.screenshot({ path: "diff.png" });
await browser.close();
