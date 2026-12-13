import assert from "node:assert/strict"
import {
  button,
  downloadCss,
  importCss,
  radius,
  withStock,
} from "./helpers.mjs"

async function checkRadii(samples, expected) {
  const values = await Promise.all(samples.map(radius))
  for (const [i, value] of values.entries()) {
    // WebKit reports a 20.8px badge as 20.799999px.
    assert(
      Math.abs(value - expected[i]) < 0.00001,
      `${samples[i]}: ${value}px, expected ${expected[i]}px`
    )
  }
}

export async function aliases(page) {
  await importCss(page, ":root { --radius: 8px } .dark { --radius: 0 }")
  const css = await downloadCss(page)
  await withStock(page, css, async (stock) => {
    for (const dark of [false, true]) {
      if (dark) {
        await stock.evaluate(() =>
          document.documentElement.classList.add("dark")
        )
        await button(page, "Dark mode").click()
        await stock.evaluate(async () => {
          await Promise.all(
            document.getAnimations().map((animation) => animation.finished)
          )
        })
      }
      const card = stock.locator("[data-slot=card]")
      const expected = dark
        ? [0, 0, 0, 4, 0, 0, 0]
        : [8, 6, 8, 12, 20.8, 14.4, 17.6]
      const samples = [
        button(stock, "Standard"),
        button(stock, "Compact"),
        stock.getByLabel("Field"),
        card,
        stock.getByText("Badge"),
        stock.getByText("2XL"),
        stock.getByText("3XL"),
      ]
      await checkRadii(samples, expected)
      const share = page.getByRole("region", { name: "Share this document" })
      const preview = [
        button(page, "GitHub"),
        button(page, "Copy Link"),
        share.getByRole("textbox", { name: "Document link" }),
        share,
        share.getByText("Public", { exact: true }),
      ]
      await checkRadii(preview, expected.slice(0, 5))
    }
  })
}
