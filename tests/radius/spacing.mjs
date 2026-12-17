import assert from "node:assert/strict"
import {
  button,
  darkMode,
  downloadCss,
  importCss,
  withStock,
} from "./helpers.mjs"

async function set(field, value) {
  await field.fill(String(value))
  await field.press("Enter")
}

const metrics = (el) => {
  const style = getComputedStyle(el)
  return {
    height: Number(parseFloat(style.height).toFixed(1)),
    padding: parseFloat(style.paddingLeft),
    text: parseFloat(style.fontSize),
  }
}

export async function spacing(page) {
  const other = page.getByRole("tab", { name: "Other", exact: true })
  const field = (name) => page.getByRole("textbox", { name, exact: true })
  const link = button(page, "Link X and Y")
  const copy = button(page, "Copy Link")
  await button(page, "Interface settings").click()
  await page.getByRole("switch", { name: "Follow selected theme" }).click()
  await page.keyboard.press("Escape")
  await other.click()
  const control = await link.evaluate(metrics)
  assert.equal(await link.getAttribute("aria-pressed"), "true")
  const x = field("Spacing X")
  const y = field("Spacing Y")
  const pair = async () => [await x.inputValue(), await y.inputValue()]
  assert.deepEqual(await pair(), ["0.25", "0.25"])
  // Linear's 3.5 px step is between two hundredths of a rem.
  await button(page, "Theme preset · Default").click()
  await page.getByRole("option", { name: "Linear", exact: true }).click()
  const horizontal = page.getByRole("slider", {
    name: "Spacing X",
    exact: true,
  })
  const vertical = page.getByRole("slider", { name: "Spacing Y", exact: true })
  await horizontal.press("ArrowRight")
  assert.deepEqual(await pair(), ["0.22875", "0.22875"])
  await vertical.press("ArrowLeft")
  assert.deepEqual(await pair(), ["0.21875", "0.21875"])
  assert.equal(await horizontal.inputValue(), "0.21875")
  assert.equal((await copy.evaluate(metrics)).height, 28)
  await link.click()
  await horizontal.press("ArrowRight")
  assert.deepEqual(await pair(), ["0.22875", "0.21875"])
  await link.click()
  await vertical.press("ArrowUp")
  assert.deepEqual(await pair(), ["0.23875", "0.22875"])
  await button(page, "Theme preset · Linear").click()
  await page.getByRole("option", { name: "Default", exact: true }).click()
  await set(y, 0.2)
  assert.deepEqual(await pair(), ["0.2", "0.2"])
  assert.deepEqual(await copy.evaluate(metrics), {
    height: 25.6,
    padding: 8,
    text: 14,
  })
  await link.click()
  await set(x, "0,3")
  assert.deepEqual(await pair(), ["0.3", "0.2"])
  assert.deepEqual(await copy.evaluate(metrics), {
    height: 25.6,
    padding: 12,
    text: 14,
  })
  await set(y, 0.25)
  const separated = { height: 32, padding: 12, text: 14 }
  assert.deepEqual(await copy.evaluate(metrics), separated)
  assert.deepEqual(await link.evaluate(metrics), control)
  await link.click()
  assert.equal(await link.getAttribute("aria-pressed"), "true")
  assert.deepEqual(await pair(), ["0.3", "0.25"])
  assert.deepEqual(await copy.evaluate(metrics), separated)
  await set(y, 0.27)
  assert.deepEqual(await pair(), ["0.32", "0.27"])
  await set(x, 0.29)
  assert.deepEqual(await pair(), ["0.29", "0.24"])
  await button(page, "Undo").click()
  assert.deepEqual(await pair(), ["0.32", "0.27"])
  await horizontal.press("Home")
  assert.deepEqual(await pair(), ["0.2", "0.15"])
  await vertical.press("End")
  assert.deepEqual(await pair(), ["0.35", "0.3"])
  await set(x, 0.3)
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Wide")
  await button(page, "Save theme").click()
  await button(page, "Theme preset · Wide").waitFor()
  await link.click()
  await set(y, 0.3)
  await page.reload()
  await other.click()
  assert.deepEqual(await pair(), ["0.3", "0.3"])
  assert.equal(await link.getAttribute("aria-pressed"), "false")
  await button(page, "Reset to preset").click()
  await button(page, "Dark mode").click()
  assert.deepEqual(await copy.evaluate(metrics), separated)
  assert.equal(await link.getAttribute("aria-pressed"), "true")
  // Editing X must preserve a custom vertical step in the other mode.
  await importCss(
    page,
    ":root { --spacing: 0.21rem } .dark { --spacing: 0.25rem }"
  )
  await link.click()
  await set(x, 0.28)
  await button(page, "Dark mode").click()
  assert.deepEqual(await pair(), ["0.28", "0.21"])
  await button(page, "Reset to preset").click()
  // An imported gap wider than the whole slider cannot be moved in sync.
  await importCss(page, ":root { --themattic-spacing-x: 0.6rem }")
  await link.click()
  await set(y, 0.2)
  assert.deepEqual(await pair(), ["0.6", "0.25"])
  await link.click()
  await set(x, 0.28)
  assert.deepEqual(await pair(), ["0.28", "0.25"])
  await button(page, "Reset to preset").click()
  await page.setViewportSize({ width: 320, height: 780 })
  await page.getByRole("tab", { name: "Controls", exact: true }).click()
  await other.click()
  await link.press("Space")
  await set(y, 0.33)
  await link.press("Space")
  await set(x, 0.25)
  assert.deepEqual(await pair(), ["0.25", "0.28"])
}

export async function spacingCss(page) {
  await importCss(
    page,
    ":root { --themattic-scale: 125%; --spacing: 0.2rem; --themattic-spacing-x: 0.3rem; }"
  )
  await page.getByRole("tab", { name: "Other", exact: true }).click()
  const link = button(page, "Link X and Y")
  assert.equal(await link.getAttribute("aria-pressed"), "false")
  await link.click()
  const css = await downloadCss(page)
  await button(page, "Reset to preset").click()
  await link.click()
  await importCss(page, css)
  assert.equal(await link.getAttribute("aria-pressed"), "true")
  await withStock(page, css, async (stock) => {
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      for (const action of [
        button(page, "Copy Link"),
        button(stock, "Standard"),
      ]) {
        assert.deepEqual(await action.evaluate(metrics), {
          height: 32,
          padding: 15,
          text: 17.5,
        })
      }
      const sample = stock.getByRole("group", { name: "Spacing sample" })
      const lengths = await sample.evaluate((el) => {
        const grid = getComputedStyle(el)
        const row = getComputedStyle(el.firstElementChild)
        const icon =
          el.firstElementChild.firstElementChild.getBoundingClientRect()
        const explicit = getComputedStyle(el.firstElementChild.lastElementChild)
        return {
          margin: [grid.marginLeft, grid.marginTop],
          padding: [grid.paddingLeft, grid.paddingTop, grid.paddingRight],
          gap: [grid.columnGap, grid.rowGap],
          negative: row.marginLeft,
          row: [row.paddingLeft, row.paddingTop, row.columnGap],
          icon: [icon.width, icon.height],
          explicit: explicit.paddingLeft,
        }
      })
      assert.deepEqual(lengths, {
        margin: ["12px", "8px"],
        padding: ["18px", "12px", "9px"],
        gap: ["12px", "8px"],
        negative: "-6px",
        row: ["24px", "4px", "18px"],
        icon: [16, 16],
        explicit: "9px",
      })
      const profile = stock.getByLabel("Profile", { exact: true })
      assert.equal(
        await profile.evaluate((el) => getComputedStyle(el).marginInlineEnd),
        "-12px"
      )
      const content = stock.locator('[data-slot="card-content"]')
      assert.equal(
        await content.evaluate((el) => getComputedStyle(el).paddingRight),
        "7px"
      )
      const footer = stock.getByText("Local inset", { exact: true })
      assert.equal(
        await footer.evaluate((el) => getComputedStyle(el).paddingLeft),
        "11px"
      )
      for (const context of [stock, page]) {
        const card = context.locator('[data-slot="card-content"]').first()
        assert.equal(
          await card.evaluate((el) => getComputedStyle(el).paddingLeft),
          "24px"
        )
      }
    }
  })
}
