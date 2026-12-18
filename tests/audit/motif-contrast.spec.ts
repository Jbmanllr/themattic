import { expect, test } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import { attachErrorListeners } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1500, height: 1110 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
})

// With glyphs hidden, sample the actual rendered artwork, tint and backdrop
// blur beneath every text range across Prisme, Écrin, and Bitmap.
test("Motif artwork label contrast clears >= 4.5:1 across all 216 pixel-sampled labels", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")

  await page.goto("/motifs")
  const sample = frame.locator(".motifs")
  await sample.waitFor()
  const previewFrame = page.frames()[1]
  expect(previewFrame).toBeDefined()
  await previewFrame!.addStyleTag({
    content:
      ".motif-art button { -webkit-text-fill-color: transparent; transition: none; }",
  })

  const summary: string[] = []
  for (const name of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", name)
    for (const mode of ["light", "dark"] as const) {
      await page.getByRole("button", { name: mode, exact: true }).click()
      await frame
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      const scores: number[] = []
      for (const location of ["Top left", "Center", "Bottom right"]) {
        await frame.getByLabel(location, { exact: true }).click()
        await page.mouse.move(0, 0)
        const boxes = await sample.evaluate(async (root) => {
          await document.fonts.ready
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r()))
          )
          const origin = root.getBoundingClientRect()
          return [...root.querySelectorAll(".motif-art button")].map((el) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            const rect = range.getBoundingClientRect()
            return {
              x: rect.x - origin.x,
              y: rect.y - origin.y,
              w: rect.width,
              h: rect.height,
              text: getComputedStyle(el).color,
            }
          })
        })
        expect(boxes).toHaveLength(12)
        const png = (
          await sample.screenshot({ animations: "disabled" })
        ).toString("base64")
        scores.push(
          ...(await page.evaluate(
            async ({ png, boxes }) => {
              const img = new Image()
              img.src = "data:image/png;base64," + png
              await img.decode()
              const canvas = document.createElement("canvas")
              canvas.width = img.width
              canvas.height = img.height
              const ctx = canvas.getContext("2d", { willReadFrequently: true })!
              ctx.drawImage(img, 0, 0)
              const linear = (byte: number) => {
                const n = byte / 255
                return n <= 0.04045
                  ? n / 12.92
                  : Math.pow((n + 0.055) / 1.055, 2.4)
              }
              const luminance = (arr: Uint8ClampedArray, i: number) =>
                0.2126 * linear(arr[i]!) +
                0.7152 * linear(arr[i + 1]!) +
                0.0722 * linear(arr[i + 2]!)
              return boxes.map(({ x, y, w, h, text }) => {
                if (w < 1 || h < 1) throw Error("Empty text range")
                ctx.fillStyle = text
                ctx.fillRect(0, 0, 1, 1)
                const ink = luminance(ctx.getImageData(0, 0, 1, 1).data, 0)
                const pixels = ctx.getImageData(
                  Math.floor(x),
                  Math.floor(y),
                  Math.ceil(w),
                  Math.ceil(h)
                ).data
                let result = 21
                for (let i = 0; i < pixels.length; i += 4) {
                  const bg = luminance(pixels, i)
                  result = Math.min(
                    result,
                    (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05)
                  )
                }
                return result
              })
            },
            { png, boxes }
          ))
        )
      }
      const minContrast = Math.min(...scores)
      summary.push(
        `${testInfo.project.name} ${name} ${mode}: ${scores.length} labels, min ${minContrast.toFixed(2)}`
      )
      expect(
        minContrast,
        `${testInfo.project.name} ${name} ${mode} minimum contrast ${minContrast.toFixed(3)} < 4.5`
      ).toBeGreaterThanOrEqual(4.5)
    }
  }
  await testInfo.attach("motif-contrast-summary", {
    body: summary.join("\n"),
    contentType: "text/plain",
  })
  collector.assertNoErrors()
})
