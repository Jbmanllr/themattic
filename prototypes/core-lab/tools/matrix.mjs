import { pick } from "./pickers.mjs";
import { chromium, webkit } from "playwright";
import { readFileSync as read, writeFileSync as write } from "node:fs";
const previous = JSON.parse(read("tools/reference/chromium-theme-matrix.json"));
// Retain the historical shadcn snapshot. Live Linear supersedes only these
// measurements (Projects, issue confirmation and Preferences).
const linear = previous.Linear;
for (const [i, height, padding, size, leading] of [
  [1, 24, 8, 12, "12px"],
  [2, 28, 10, 12, "normal"],
  [3, 32, 12, 13, "normal"],
]) {
  linear.button[i].splice(
    0,
    6,
    height + "px",
    padding + "px",
    "9999px",
    size + "px",
    "500",
    leading,
  );
  linear.icon[i][0] = height + "px";
}
linear.input = [
  "32px",
  "12px",
  "8px",
  "13px",
  "400",
  "normal",
  "none",
  "normal",
];
linear.select = [
  ["24px", "8px", "8px", "12px", "450", "normal", "none", "normal"],
  ["30px", "10px", "8px", "13px", "450", "normal", "none", "normal"],
];
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const p = await browser.newPage({ viewport: { width: 1430, height: 940 } });
p.on("pageerror", (err) => console.error("ERROR", err.message));
p.setDefaultTimeout(5000);
const url = "http://127.0.0.1:5200/";
const stage = () => p.frames()[1];
const until = async (page, selector) => {
  await p.getByRole("button", { name: page, exact: true }).click();
  await p.frameLocator("iframe").locator(selector).first().waitFor();
};
const pause = (ms) => p.waitForTimeout(ms);
const result = {};
try {
  await p.goto(url + "#Primitives");
  await p.frameLocator("iframe").locator(".primitive-row").first().waitFor();
  console.log("catalogue", await stage().locator(".primitive-row").count());
  await stage().addStyleTag({ content: "* {transition:none!important}" });
  for (const theme of Object.keys(previous)) {
    await pick(p, "Theme", theme);
    for (const mode of ["light", "dark"]) {
      await p.click("[aria-label=" + mode + "]");
      await pause(40);
      const rows = await stage().evaluate(() => {
        const metrics = (e) => {
          const s = getComputedStyle(e);
          return [
            s.height,
            s.paddingLeft,
            s.borderRadius,
            s.fontSize,
            s.fontWeight,
            s.lineHeight,
            s.textTransform,
            s.letterSpacing,
          ];
        };
        return Object.fromEntries(
          ["button", "icon", "input", "select"].map((k, i) => [
            k,
            [
              ...document.querySelectorAll(
                [
                  '[aria-label^="Edit "][aria-label$=" button"]:not([aria-label*="icon"])',
                  '[aria-label^="Edit "][aria-label*="icon"]',
                  "[data-slot=input]",
                  "[data-slot=select-trigger]",
                ][i],
              ),
            ]
              .slice(0, [4, 4, 1, 2][i])
              .map(metrics),
          ]),
        );
      });
      result[theme + " " + mode] = rows;
      const mismatches = [];
      for (const key of ["button", "icon", "input", "select"])
        for (const [i, row] of rows[key].entries()) {
          const ref =
            key === "input" ? previous[theme].input : previous[theme][key][i];
          for (const j of [0, 1, 2, 3, 4, 5, 6, 7])
            if (
              (row[j] !== ref[j] &&
                Math.abs(parseFloat(row[j]) - parseFloat(ref[j])) > 0.05) ||
              (row[j] !== ref[j] &&
                isNaN(parseFloat(row[j]) - parseFloat(ref[j])))
            )
              mismatches.push(
                key + i + "[" + j + "]" + row[j] + " vs " + ref[j],
              );
        }
      if (mismatches.length)
        throw Error(theme + " " + mode + " " + mismatches.join(", "));
      if (mode === "dark")
        console.log(
          theme,
          rows.button.map((x) => x[0]).join("/"),
          mismatches.length,
          mismatches.slice(0, 7).join(", "),
        );
    }
  }
  write(engine + "-matrix.json", JSON.stringify(result, null, 2));
  await until("Overrides", "[data-case]");
  for (const mode of ["dark", "light"]) {
    await p.click("[aria-label=" + mode + "]");
    const collect = (e) => {
      const s = getComputedStyle(e);
      return [
        s.height,
        s.width,
        s.borderRadius,
        s.fontSize,
        s.backgroundColor,
        s.fontWeight,
        s.paddingLeft,
        s.boxShadow.slice(-50),
      ];
    };
    await pause(220);
    for (let i = 0; i < 7; i++) {
      const el = stage().locator('[data-case="' + i + '"]');
      const baseline = await el.evaluate(collect);
      await el.hover();
      await pause(210);
      const hover = await el.evaluate(collect);
      console.log(
        mode,
        i,
        baseline.join(" "),
        "->",
        hover[4],
        hover[0] === baseline[0] && hover[1] === baseline[1]
          ? "stable"
          : "SHRINK",
      );
    }
  }
  await until("Overview", ".workspace");
  await p.waitForTimeout(100);
  console.log(
    "groups",
    await stage()
      .locator("[data-slot=button-group] button")
      .evaluateAll((els) =>
        els.map((e) => {
          let s = getComputedStyle(e);
          return s.borderRadius;
        }),
      ),
  );
  console.log(
    "fields",
    await stage()
      .locator("input,[data-slot=input-group],[data-slot=input-group] button")
      .evaluateAll((els) =>
        els.map((e) => [e.dataset.slot, getComputedStyle(e).height]),
      ),
  );
  for (const demo of [
    "Cards",
    "Typography",
    "Dashboard",
    "Application",
    "Mail",
    "Marketing",
  ]) {
    await pick(p, "Examples", demo);
    await p
      .frameLocator("iframe")
      .locator(".demo-surface > div")
      .first()
      .waitFor();
    await pause(150);
    console.log(
      demo,
      await stage().evaluate(() => [
        document.body.innerText.slice(0, 22).replaceAll("\n", " "),
        document.querySelector(".demo-surface").scrollWidth - innerWidth,
      ]),
    );
  }
} finally {
  await browser.close();
}
