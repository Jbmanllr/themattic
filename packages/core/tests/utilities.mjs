import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { compile } from "tailwindcss";
import { chromium, webkit } from "playwright";

// Compile a standalone Tailwind consumer. Exercise classes that are absent
// from the demo screens, without adding test-only classes to the preview.
const read = (file) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const { build } = await compile(
  [
    read("node_modules/tailwindcss/theme.css"),
    read("package/core.css"),
    "@tailwind utilities;",
  ].join("\n"),
);
const cases = [
  ["p-2.5", "padding", "5px 15px"],
  ["p-3 px-2 pb-1", "padding", "6px 12px 2px"],
  ["py-2 ps-2 pe-1", "padding", "4px 6px 4px 12px"],
  ["p-[13px]", "padding", "13px"],
  ["gap-2", "gap", "6px 10px"],
  ["gap-2 gap-x-3 gap-y-1", "gap", "3px 15px"],
  ["gap-[11px]", "gap", "11px"],
  ["m-2", "margin", "16px 14px"],
  ["-m-2", "margin", "-16px -14px"],
  ["mx-3 -mt-2 mb-0.5", "margin", "-16px 21px 4px"],
  ["-ms-1 me-2", "margin", "0px 14px 0px -7px"],
  ["m-[13px]", "margin", "13px"],
  ["space-x-2", "marginRight", "10px", true],
  ["space-x-2 space-x-reverse", "marginLeft", "10px", true],
  ["space-y-2", "marginBottom", "6px", true],
  ["-space-y-2 space-y-reverse", "marginTop", "-6px", true],
  ["-space-x-0.5", "marginRight", "-2.5px", true],
  ["space-y-[11px]", "marginBottom", "11px", true],
  ["h-11", "height", "44px"],
  ["h-[44px]", "height", "44px"],
  ["p-2 md:px-4", "padding", "4px 24px"],
];
const css = build(cases.flatMap(([name]) => name.split(" ")));
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
try {
  const page = await browser.newPage();
  await page.setContent("<!DOCTYPE html><body></body>");
  await page.addStyleTag({ content: css });
  const result = await page.evaluate((cases) => {
    const root = document.documentElement;
    root.style.cssText =
      "--spacing:4px;--tm-spacing-x:7px;--tm-spacing-y:8px;--tm-padding-x:6px;--tm-padding-y:2px;--tm-gap-x:5px;--tm-gap-y:3px;--tm-control-scale:1.2";
    return cases
      .map(([name, property, expected, child]) => {
        const el = document.createElement("div");
        el.className = name;
        el.append(document.createElement("div"), document.createElement("div"));
        document.body.append(el);
        const actual = getComputedStyle(child ? el.firstElementChild : el)[
          property
        ];
        return { name, property, expected, actual };
      })
      .filter((v) => v.expected !== v.actual);
  }, cases);
  assert.deepEqual(result, []);
  console.log("PASS", engine, cases.length, "Tailwind utility combinations");
} finally {
  await browser.close();
}
