import { pick } from "./pickers.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const name = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[name].launch();
const p = await browser.newPage({ viewport: { width: 1250, height: 625 } });
p.setDefaultTimeout(4000);
const frame = p.frameLocator("iframe");
const scope = (label) =>
  p.getByRole("button", { name: label, exact: true }).click();
const set = async (k, v) => {
  const box = p.locator("#tm-" + k);
  await box.fill(String(v));
  await box.press("Enter");
};
const shape = async (padding, gap) => {
  const measured = await frame
    .locator(
      '.primitive-search, [data-specimen="Input group"], [data-specimen="Input"], [data-specimen="Textarea"]',
    )
    .evaluateAll((nodes) =>
      nodes.flatMap((node) =>
        Array.from(
          node.querySelectorAll(
            'input,textarea,[data-slot="input-group-addon"]',
          ),
          (e) => {
            const css = getComputedStyle(e);
            const side = e.dataset.align;
            const wrap = e.closest('[data-slot="input-group"]');
            if (side) {
              const outer = wrap.getBoundingClientRect();
              const box = e.getBoundingClientRect();
              const start = side !== "inline-end";
              const edge = start
                ? box.left -
                  outer.left -
                  parseFloat(getComputedStyle(wrap).borderLeftWidth)
                : outer.right -
                  box.right -
                  parseFloat(getComputedStyle(wrap).borderRightWidth);
              return [side, start ? css.paddingLeft : css.paddingRight, edge];
            }
            return [
              e.getAttribute("aria-label"),
              css.paddingLeft,
              css.paddingRight,
              !!wrap?.querySelector('[data-align="inline-start"]'),
              !!wrap?.querySelector('[data-align="inline-end"]'),
            ];
          },
        ),
      ),
    );
  assert.ok(measured.length >= 12);
  for (const [id, left, right, start, end] of measured) {
    if (start === undefined) {
      assert.equal(left, padding + "px", id + " outer padding was " + left);
      assert.ok(
        Math.abs(right) < 0.1,
        id + " margin displaced the edge by " + right,
      );
    } else {
      assert.equal(left, (start ? gap : padding) + "px", id + " left");
      assert.equal(right, (end ? gap : padding) + "px", id + " right");
    }
  }
};
const openScale = async () => {
  await scope("Foundations");
  const trigger = p.locator("aside .fold").filter({
    has: p.locator(".fold-title", { hasText: /^Scale & Radius$/ }),
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
};
try {
  await p.goto("http://127.0.0.1:5200/#Primitives");
  await frame.getByRole("tab", { name: "Fields" }).click();
  await openScale();
  await set("field-padding", 8.5);
  await scope("Components");
  await scope("Inputs & Selects");
  await set("input-padding", 15.5);
  await shape(15.5, 5.25);
  await p
    .getByRole("slider", { name: "Padding slider", exact: true })
    .press("ArrowRight");
  await shape(16, 5.25);
  assert.equal(
    (await p.locator("code.hint").textContent()).trim(),
    "--tm-input-padding",
  );
  assert.equal(
    await p
      .getByRole("slider", { name: "Addon gap slider", exact: true })
      .inputValue(),
    "5.25",
  );
  await set("input-gap", 9);
  await shape(16, 9);
  await scope("light");
  await shape(16, 9);
  await openScale();
  await set("field-padding", 12);
  await shape(16, 9);
  await scope("Components");
  await p.locator('[title="Reset --tm-input-padding"]').click();
  await shape(12, 9);
  await set("input-padding", 0);
  await shape(0, 9);
  await pick(p, "Theme", "Nova");
  await shape(10, 6);
  console.log(
    "PASS",
    name,
    "outer edges, search, input, textarea, suffix, button, gap, modes, fallback, zero, Nova",
  );
} finally {
  await browser.close();
}
