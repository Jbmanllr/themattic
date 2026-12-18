import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pick } from "./pickers.mjs";

// With glyphs hidden, sample the actual rendered artwork, tint and backdrop
// blur beneath every text range. Geometry and layout are unchanged.
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 1110 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const frame = page.frameLocator("iframe");
  await page.goto("http://127.0.0.1:5200/#Motifs");
  const sample = frame.locator(".motifs");
  await sample.waitFor();
  await page.frames()[1].addStyleTag({
    content:
      ".motif-art button { -webkit-text-fill-color: transparent; transition: none; }",
  });
  for (const name of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", name);
    for (const mode of ["light", "dark"]) {
      await page.getByRole("button", { name: mode, exact: true }).click();
      const scores = [];
      for (const location of ["Top left", "Center", "Bottom right"]) {
        await frame.getByLabel(location, { exact: true }).click();
        await page.mouse.move(0, 0);
        const boxes = await sample.evaluate(async (root) => {
          await document.fonts.ready;
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          const origin = root.getBoundingClientRect();
          return [...root.querySelectorAll(".motif-art button")].map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const rect = range.getBoundingClientRect();
            return {
              x: rect.x - origin.x,
              y: rect.y - origin.y,
              w: rect.width,
              h: rect.height,
              text: getComputedStyle(el).color,
            };
          });
        });
        assert.equal(boxes.length, 12);
        const png = (
          await sample.screenshot({ animations: "disabled" })
        ).toString("base64");
        scores.push(
          ...(await page.evaluate(
            async ({ png, boxes }) => {
              const img = new Image();
              img.src = "data:image/png;base64," + png;
              await img.decode();
              const canvas = document.createElement("canvas");
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              ctx.drawImage(img, 0, 0);
              const linear = (byte) => {
                const n = byte / 255;
                return n <= 0.04045
                  ? n / 12.92
                  : Math.pow((n + 0.055) / 1.055, 2.4);
              };
              const luminance = (arr, i) =>
                0.2126 * linear(arr[i]) +
                0.7152 * linear(arr[i + 1]) +
                0.0722 * linear(arr[i + 2]);
              return boxes.map(({ x, y, w, h, text }) => {
                if (w < 1 || h < 1) throw Error("Empty text range");
                ctx.fillStyle = text;
                ctx.fillRect(0, 0, 1, 1);
                const ink = luminance(ctx.getImageData(0, 0, 1, 1).data, 0);
                const pixels = ctx.getImageData(
                  Math.floor(x),
                  Math.floor(y),
                  Math.ceil(w),
                  Math.ceil(h),
                ).data;
                let result = 21;
                for (let i = 0; i < pixels.length; i += 4) {
                  const bg = luminance(pixels, i);
                  result = Math.min(
                    result,
                    (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05),
                  );
                }
                return result;
              });
            },
            { png, boxes },
          )),
        );
      }
      console.log(
        engine,
        name,
        mode,
        scores.length,
        "labels, minimum contrast",
        Math.min(...scores).toFixed(2),
      );
      assert.ok(scores.every((s) => s >= 4.5));
    }
  }
  console.log(
    "PASS",
    engine,
    "216 measured label backgrounds across 4 illustrations and 3 positions",
  );
} finally {
  await browser.close();
}
