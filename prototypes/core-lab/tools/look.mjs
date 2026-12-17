import { chromium } from "playwright";
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: +process.argv[3] || 1320, height: 840 },
});
p.on("pageerror", console.error);
await p.goto("http://127.0.0.1:5200/" + (process.argv[2] || ""));
await p.waitForTimeout(700);
await p.screenshot({ path: "look.png" });
for (const f of p.frames())
  console.log(
    await f.locator("[data-test=primary]").evaluateAll((els) =>
      els.map((e) => {
        let s = getComputedStyle(e);
        return [
          s.height,
          s.paddingInline,
          s.borderRadius,
          s.fontSize,
          s.lineHeight,
          s.backgroundColor,
          s.boxShadow,
        ];
      }),
    ),
  );
await browser.close();
