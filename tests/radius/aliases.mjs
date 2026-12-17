import assert from "node:assert/strict"
import {
  button,
  darkMode,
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
      if (dark) await darkMode(page, stock)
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
        button(page, "Upgrade Plan"),
        share.getByRole("textbox", { name: "Document link" }),
        share,
        share.getByText("Public", { exact: true }),
      ]
      await checkRadii(preview, expected.slice(0, 5))
      assert.equal(await radius(button(share, "Copy Link")), expected[0])
      for (const sample of [
        stock.getByLabel("Profile"),
        button(share, "Profile of Olivia Martin"),
        stock.getByRole("switch", { name: "Sharing" }),
        share.getByRole("switch", { name: "Public link" }),
      ])
        assert((await radius(sample)) > 100)
      assert.equal(await radius(stock.getByLabel("Square avatar")), 0)
      await checkRadii(
        [
          stock.getByRole("tablist", { name: "Sharing options" }),
          stock.getByRole("tab", { name: "Members" }),
          share.getByRole("tablist"),
          share.getByRole("tab", { name: "People" }),
          button(stock, "Menu"),
          stock.getByLabel("Access"),
        ],
        dark ? [0, 0, 0, 0, 0, 0] : [8, 6, 8, 6, 8, 6]
      )
    }
  })
}
