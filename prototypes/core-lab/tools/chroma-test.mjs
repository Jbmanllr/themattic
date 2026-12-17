import assert from "node:assert/strict";
import themes from "../src/themes.json" with { type: "json" };
import collection from "../src/collection.json" with { type: "json" };
import profiles from "../src/profiles.json" with { type: "json" };
import { seedPlans } from "../src/colorTheme.ts";
import * as engine from "../src/chroma.ts";

const linear = (mode) =>
  engine.seed(themes.Linear[mode], mode, profiles.Linear);
const dark = linear("dark");
const light = linear("light");
for (const [mode, plan, expected] of [
  [
    "dark",
    dark,
    [
      [5.52, 10.149, 14.777],
      [9.232, 13.861, 18.49],
      [12.72, 17.349, 21.977],
    ],
  ],
  [
    "light",
    light,
    [
      [97.94, 99.997, 95.883],
      [100, 100, 95.886],
      [100, 100, 95.886],
    ],
  ],
]) {
  const rows = engine.matrix(plan, mode);
  for (const [i, key] of ["page", "dialog", "menu"].entries()) {
    for (const [n, role] of ["surface", "control", "hover"].entries()) {
      assert.ok(
        Math.abs(rows[key][role][0] - expected[i][n]) < 0.00101,
        mode + " " + key + " " + role,
      );
    }
  }
}
const ref = engine.compile(dark, "dark");
assert.equal(ref["tm-zone-page-control"], "lch(10.149% 0.689 272)");
assert.equal(ref["tm-zone-menu-control"], "lch(17.349% 1.139 272)");
assert.equal(ref["tm-zone-card-control"], "lch(17.574% 1.589 272)");
assert.equal(ref["primary-foreground"], "lch(100% 5 288.421)");
assert.equal(ref["tm-dialog-fill"], "lch(9.232% 0.85 272)");
assert.equal(ref["tm-action-primary-hover"], undefined);
assert.equal(
  engine.custom(dark, "dark", [12, 0.1, 300, 1])["tm-zone-custom-control"],
  "lch(16.629% 0.389 300)",
);
let checked = 0;
for (const [name, theme] of Object.entries(themes)) {
  const authored = Object.hasOwn(collection, name);
  const plans = seedPlans(theme, profiles[name]);
  for (const mode of ["dark", "light"]) {
    const palette = plans[mode];
    if (authored) {
      const rows = engine.matrix(palette, mode);
      const source = { ...theme.light, ...(mode === "dark" ? theme.dark : {}) };
      for (const [color, token] of [
        [rows.page.primary, "primary"],
        [rows.page.control, "secondary"],
        [rows.page.hover, "tm-action-secondary-hover"],
        [rows.page.actionHover, "tm-action-primary-hover"],
        [rows.sidebar.active, "sidebar-accent"],
        [rows.tooltip.text, "tm-tooltip-foreground"],
      ]) {
        assert.equal(
          engine.hex(color),
          source[token],
          name + " " + mode + " " + token,
        );
      }
      assert.deepEqual(palette.overrides, {});
      for (const [zone, row] of Object.entries(rows)) {
        for (const { score, target, unknown, fg, bg } of engine.checks(row)) {
          assert.ok(
            !unknown && score >= target,
            [name, mode, zone, fg, bg, score].join(" "),
          );
          checked++;
        }
        assert.notEqual(engine.hex(row.control), engine.hex(row.hover));
        assert.notEqual(engine.hex(row.primary), engine.hex(row.actionHover));
      }
      const changed = engine.setRule(palette, "dialog", "control", {
        kind: "fixed",
        value: [48, 7, 10, 1],
      });
      const updated = engine.matrix(changed, mode);
      assert.deepEqual(rows.page, updated.page);
      assert.deepEqual(updated.dialog.control, [48, 7, 10, 1]);
      assert.notDeepEqual(rows.dialog.hover, updated.dialog.hover);
    }
    const payload = engine.planSchema.parse(
      JSON.parse(JSON.stringify(palette)),
    );
    const parsed = JSON.parse(engine.dtcg(payload, mode));
    for (const zone of engine.zones) {
      for (const role of engine.roles) {
        const paint = parsed[zone][role].$value;
        assert.equal(paint.colorSpace, "srgb");
        assert.ok(paint.components.every((n) => n >= 0 && n <= 1));
        assert.match(paint.hex, /^#[a-f\d]{6}$/i);
      }
    }
  }
}
console.log("PASS", checked, "authored contrast pairs and scoped overrides");
const darkPage = engine.matrix(dark, "dark").page;
const lightPage = engine.matrix(light, "light").page;
const check = (row, fg, bg) =>
  engine.checks(row).find((t) => t.fg === fg && t.bg === bg);
assert.ok(check(lightPage, "onPrimary", "primary").score < 3.95);
assert.ok(check(darkPage, "onPrimary", "actionHover").score < 4.01);
for (const [plan, mode] of [
  [dark, "dark"],
  [light, "light"],
]) {
  const patch = engine.fixAA(plan, mode, "page", "onPrimary");
  assert.ok(patch);
  const tested = engine.matrix(patch, mode);
  assert.ok(
    engine
      .checks(tested.page)
      .filter((c) => c.fg === "onPrimary")
      .every((c) => c.score >= 4.5),
  );
  assert.deepEqual(tested.card, engine.matrix(plan, mode).card);
}
assert.ok(
  Math.abs(
    check(
      { ...darkPage, text: [0, 0, 0, 0.5], surface: [100, 0, 0, 1] },
      "text",
      "surface",
    ).score - 3.97665,
  ) < 0.001,
);
assert.equal(
  check({ ...darkPage, surface: [0, 0, 0, 0.5] }, "text", "surface").unknown,
  true,
);

const linked = engine.setRule(dark, "all", "control", {
  kind: "token",
  from: "primary",
});
const customColor = [27.25, 12.5, 340, 0.5];
const local = engine.setRule(linked, "menu", "control", {
  kind: "fixed",
  value: customColor,
});
const rule = { kind: "relative", from: "control", value: [4, 1, 25, 0.25] };
const relative = engine.setRule(local, "menu", "hover", rule);
const colorMatrix = engine.matrix(relative, "dark");
assert.deepEqual(colorMatrix.page.control, dark.accent);
assert.deepEqual(colorMatrix.menu.hover, [31.25, 13.5, 5, 0.75]);
assert.deepEqual(
  engine.planSchema.parse(JSON.parse(JSON.stringify(relative))),
  relative,
);
const reset = engine.setRule(relative, "menu", "control", undefined);
assert.deepEqual(engine.matrix(reset, "dark").menu.control, dark.accent);
assert.deepEqual(engine.matrix(relative, "dark").menu.control, customColor);
const stored = JSON.parse(engine.dtcg(relative, "dark")).menu.control.$value;
assert.equal(stored.alpha, 0.5);
assert.equal(stored.hex, engine.hex(customColor).slice(0, 7));
assert.deepEqual(engine.fromCss(engine.cssVal(customColor)), customColor);
assert.equal(engine.hex(engine.fromCss("#33445580")), "#33445580");
assert.equal(
  engine.hex(engine.fromCss(engine.oklch(customColor))),
  engine.hex(customColor),
);
assert.equal(engine.fromCss("var(--primary)"), undefined);
assert.equal(engine.fromCss("red; color: black"), undefined);
assert.equal(engine.clipped([50, 150, 240, 1]), true);
assert.equal(engine.clipped([100, 0, 0, 1]), false);
assert.deepEqual(
  engine.offset(
    [40, 40, 5, 0.5],
    engine.difference([30, 35, 350, 1], [40, 40, 5, 0.5]),
  ),
  [30, 35, 350, 1],
);
const loop = engine.setRule(dark, "all", "control", {
  kind: "token",
  from: "hover",
});
assert.throws(() => engine.matrix(loop, "dark"), /cycle/i);
for (const value of [
  loop,
  engine.setRule(linked, "menu", "primary", { kind: "token", from: "control" }),
  { ...dark, fake: 4 },
  { ...dark, contrast: 151 },
  { ...dark, base: [40, 30, 20, 1.5] },
  { ...dark, base: [40, NaN, 20, 1] },
  { ...dark, menu: [0, 1, 2] },
  ...["all/surface", "junk/menu", "page/-", "menu/control/a"].map((k) => ({
    ...dark,
    overrides: { [k]: rule },
  })),
  { ...dark, overrides: { "page/ink": { kind: "token", from: "bag" } } },
  {
    ...dark,
    overrides: {
      "page/ink": { kind: "token", from: "base", value: customColor },
    },
  },
])
  assert.equal(engine.planSchema.safeParse(value).success, false);
for (const [mode, plan, base] of [
  ["dark", dark, [100, 0, 0, 1]],
  ["light", light, [0, 0, 0, 1]],
]) {
  const row = engine.compute(plan, mode, "all", base);
  for (const measurement of engine
    .checks(row)
    .filter(({ fg }) => fg === "text" || fg === "ink")) {
    assert.ok(
      measurement.score >= 4.5,
      mode + " inverted surface " + measurement.fg + " on " + measurement.bg,
    );
  }
  assert.deepEqual(row.actionHover, engine.matrix(plan, mode).page.actionHover);
}
for (const primary of ["var(--constructor)", "var(--primary)"]) {
  assert.deepEqual(engine.seed({ primary }, "dark").accent, [100, 0, 0, 1]);
  const neutral = engine.seed(
    { background: "#131313", primary: "#3281ee" },
    "dark",
  );
  assert.deepEqual(neutral.dialog, [0, 0, 0, 0]);
  assert.equal(engine.matrix(neutral, "dark").page.control[1], neutral.base[1]);
  assert.deepEqual(
    seedPlans(structuredClone(themes.Linear), structuredClone(profiles.Linear))
      .dark,
    dark,
  );
}
const vivid = [50, 150, 240, 0.3];
const mapped = engine.fitSrgb(vivid);
assert.deepEqual(engine.fitSrgb([100, 5, 280, 0.4]), [100, 0, 280, 0.4]);
assert.deepEqual(engine.fitSrgb([0, 5, 280, 0.4]), [0, 0, 280, 0.4]);
assert.deepEqual(engine.fitSrgb(customColor), customColor);
assert.deepEqual(engine.fitSrgb(mapped), mapped);
assert.deepEqual([mapped[0], mapped[2], mapped[3]], [50, 240, 0.3]);
assert.ok(mapped[1] > 36.99 && mapped[1] < 37.03);
assert.equal(engine.clipped(mapped), false);
const vividPlan = engine.setRule(dark, "menu", "control", {
  kind: "fixed",
  value: vivid,
});
const clipExport = JSON.parse(engine.dtcg(vividPlan, "dark"));
const fitExport = JSON.parse(engine.dtcg(vividPlan, "dark", true));
assert.deepEqual(clipExport.page.control, fitExport.page.control);
assert.equal(fitExport.page.onPrimary.$value.hex, "#ffffff");
assert.equal(clipExport.menu.control.$value.hex, engine.hex(vivid).slice(0, 7));
const fitColor = fitExport.menu.control.$value;
assert.equal(fitColor.hex, "#0082ad");
assert.equal(fitColor.alpha, 0.3);
assert.notEqual(fitColor.hex, clipExport.menu.control.$value.hex);
assert.deepEqual(engine.matrix(vividPlan, "dark").menu.control, vivid);
console.log(
  "PASS chroma · 23 presets × 2 modes × 7 surfaces × 15 roles, LCH, aliases, cycles, resets, alpha, contrast, CSS, DTCG with sRGB gamut mapping",
);
