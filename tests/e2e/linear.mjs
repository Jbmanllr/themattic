import { cn } from "cn";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch(
  engine === "chromium" ? { args: ["--force-device-scale-factor=2"] } : {},
);
const page = await browser.newPage({
  viewport: { width: 1440, height: 950 },
  deviceScaleFactor: 2,
});
page.setDefaultTimeout(4000);
const frame = page.frameLocator("iframe"),
  el = (s) => frame.locator(s).first();
const sample = (n) => el('[aria-label="Edit ' + n + ' button"]');
const failures = [];
let count = 0;
async function match(node, expected, label) {
  const got = await node.evaluate(
    (e, props) =>
      Object.fromEntries(props.map((k) => [k, getComputedStyle(e)[k]])),
    Object.keys(expected),
  );
  for (const [k, v] of Object.entries(expected)) {
    count++;
    // WebKit exposes float32 rounding on LCH coordinates. Compare at source precision.
    const normalized = v.startsWith("lch(")
      ? got[k].replace(/[0-9.]+/g, (n) => String(+Number(n).toFixed(3)))
      : got[k];
    if (normalized !== v) failures.push([label, k, got[k], v].join(" "));
  }
}
const click = (name) => page.getByRole("button", { name, exact: true }).click();
try {
  await page.goto("http://127.0.0.1:5200/#Primitives");
  await pick(page, "Theme", "Linear");
  await sample("default").waitFor();
  const secondary = frame
    .getByRole("button", { name: "Secondary", exact: true })
    .first();
  await match(
    secondary,
    { transitionTimingFunction: "ease", transitionDuration: "0.15s" },
    "transition",
  );
  const original = await secondary.getAttribute("class");
  for (const extra of ["", "shadow-none", "border-0", "border-input"]) {
    const merged = cn(original, extra);
    const layer = await secondary.evaluate((base, classes) => {
      const test = base.cloneNode(true);
      test.className = classes;
      base.after(test);
      const after = getComputedStyle(test, "::after"),
        style = getComputedStyle(test);
      const result = [after.content, style.borderTopWidth, after.boxShadow];
      test.remove();
      return result;
    }, merged);
    assert.equal(layer[0], extra ? "none" : '""', extra);
    if (!extra) assert.ok(layer[2].includes("0.5px 1px 1px"));
    if (extra === "border-0") assert.equal(layer[1], "0px");
  }
  await page
    .frames()[1]
    .addStyleTag({ content: "* { transition:none!important }" });
  for (const mode of ["light", "dark"]) {
    await click(mode);
    const dark = mode === "dark";
    const color = dark ? "lch(47.918 59.303 288.421)" : "lch(53 52.26 286.91)";
    const hover = dark ? "lch(52.418 61.103 288.421)" : "lch(47 50.26 286.91)";
    await page.mouse.move(0, 0);
    for (const [size, h, p, t] of [
      ["sm", 24, 8, 12],
      ["default", 28, 10, 12],
      ["lg", 32, 12, 13],
    ]) {
      const b = sample(size);
      await match(
        b,
        {
          height: h + "px",
          paddingLeft: p + "px",
          fontSize: t + "px",
          fontWeight: "500",
          borderTopWidth: "0.5px",
          borderRadius: "9999px",
          backgroundColor: color,
        },
        mode + size,
      );
      await b.hover();
      await match(
        b,
        { height: h + "px", backgroundColor: hover },
        "hover " + size,
      );
      await page.mouse.down();
      await match(
        b,
        { height: h + "px", backgroundColor: hover, translate: "none" },
        "pressed " + size,
      );
      await page.mouse.up();
    }
    for (const variant of ["Secondary", "Outline", "Ghost"]) {
      const b = frame
        .getByRole("button", { name: variant, exact: true })
        .first();
      await page.mouse.move(0, 0);
      const ghost = variant === "Ghost";
      await match(
        b,
        {
          height: "28px",
          backgroundColor: ghost
            ? "rgba(0, 0, 0, 0)"
            : dark
              ? "lch(10.149 0.689 272)"
              : "lch(99.997 0.5 282)",
        },
        "rest " + variant,
      );
      await b.hover();
      await match(
        b,
        {
          height: "28px",
          backgroundColor: ghost
            ? dark
              ? "lch(14.006 0.593 272)"
              : "lch(94.854 0.5 282)"
            : dark
              ? "lch(14.777 1.075 272)"
              : "lch(95.883 0.157 282)",
        },
        "hover " + variant,
      );
    }
    const tab =
      "[data-specimen=Tabs] [data-slot=tabs-list][data-variant=default] [data-slot=tabs-trigger]";
    await match(
      el(tab + "[data-active]"),
      {
        height: "28px",
        backgroundColor: dark ? "lch(16.706 0.979 272)" : "lch(93.483 0.5 282)",
      },
      "active tab",
    );
    await match(
      el(tab + ":not([data-active])"),
      {
        height: "28px",
        backgroundColor: dark ? "lch(10.149 0.593 272)" : "lch(99.997 0.5 282)",
      },
      "inactive tab",
    );
    const input = el("[data-specimen=Input] [data-slot=input]");
    await match(
      input,
      {
        height: "32px",
        paddingLeft: "12px",
        paddingTop: "6px",
        fontSize: "13px",
        fontWeight: "400",
        lineHeight: "normal",
        letterSpacing: "normal",
        borderRadius: "8px",
        borderTopColor: dark ? "lch(34.545 2.38 272)" : "lch(86.5 0 282)",
      },
      "Input",
    );
    await input.hover();
    await match(
      input,
      { borderTopColor: dark ? "lch(31.745 7.38 272)" : "lch(78.5 0 282)" },
      "Input hover",
    );
    await input.click();
    await match(
      input,
      { outlineOffset: "-1px", outlineStyle: "solid", outlineWidth: "1px" },
      "Input focus",
    );
    for (const [size, h, p, t, w, track, thumb] of [
      ["sm", 24, 8, 12, 22, 14, 10],
      ["default", 30, 10, 13, 30, 20, 14],
    ]) {
      const sel = el('[aria-label="Role ' + size + '"]');
      await match(
        sel,
        {
          height: h + "px",
          paddingLeft: p + "px",
          fontSize: t + "px",
          fontWeight: "450",
          borderRadius: "8px",
        },
        "Select " + size,
      );
      const sw = el("[data-slot=switch][data-size=" + size + "]");
      await match(
        sw,
        { width: w + "px", height: track + "px" },
        "Switch " + size,
      );
      await match(
        sw.locator("[data-slot=switch-thumb]"),
        { width: thumb + "px", height: thumb + "px" },
        "Thumb " + size,
      );
      for (const checked of [true, false]) {
        if (((await sw.getAttribute("aria-checked")) === "true") !== checked)
          await sw.click();
        const pos = await sw.evaluate((e) => {
          const track = e.getBoundingClientRect(),
            thumb = e
              .querySelector("[data-slot=switch-thumb]")
              .getBoundingClientRect();
          return [
            thumb.left - track.left,
            track.right - thumb.right,
            thumb.top - track.top,
          ];
        });
        const edge = (track - thumb) / 2,
          far = w - thumb - edge;
        assert.deepEqual(
          pos,
          checked ? [far, edge, edge] : [edge, far, edge],
          size + " switch " + checked,
        );
      }
      await sw.click();
    }
    await match(
      el("[data-slot=checkbox]"),
      { height: "14px", width: "14px", borderRadius: "3px" },
      "Checkbox",
    );
    await match(el("[data-slot=card]"), { borderRadius: "10px" }, "Card");
  }
  assert.deepEqual(failures, []);
  console.log(
    "PASS",
    engine,
    count,
    "Linear property comparisons across light and dark",
  );
} finally {
  await browser.close();
}
