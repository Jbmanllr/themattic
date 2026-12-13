import assert from "node:assert/strict"
import {
  button,
  downloadCss,
  importCss,
  radius,
  withStock,
} from "./helpers.mjs"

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
      assert.deepEqual(await Promise.all(samples.map(radius)), expected)
      assert.equal(await radius(button(page, "Copy Link")), expected[1])
      assert.equal(
        await radius(page.locator("[data-slot=card]").first()),
        expected[3]
      )
    }
  })
}
