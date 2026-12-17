import assert from "node:assert/strict"
import {
  button,
  darkMode,
  downloadCss,
  importCss,
  radius,
  withStock,
} from "./helpers.mjs"

const box = (el) => {
  const style = getComputedStyle(el)
  return [parseFloat(style.height), parseFloat(style.fontSize)]
}

async function change(field, value) {
  await field.fill(String(value))
  await field.press("Enter")
}

async function checkSwitch(track) {
  const outer = await track.boundingBox()
  const thumb = await track.locator("[data-slot=switch-thumb]").boundingBox()
  assert.ok(
    thumb.y >= outer.y && thumb.y + thumb.height <= outer.y + outer.height
  )
  assert.ok(Math.abs(outer.x + outer.width - thumb.x - thumb.width - 1) < 1)
}

export async function scale(page) {
  const copy = button(page, "Copy Link")
  const editor = button(page, "Interface settings")
  await editor.click()
  await page.getByRole("switch", { name: "Follow selected theme" }).click()
  await page.keyboard.press("Escape")
  await page.getByRole("tab", { name: "Other" }).click()
  const scale = page.getByRole("textbox", { name: "Scale", exact: true })
  const spacing = page.getByRole("textbox", { name: "Spacing Y", exact: true })
  assert.equal(await scale.inputValue(), "100")
  assert.equal(await spacing.inputValue(), "0.25")
  assert.deepEqual(await copy.evaluate(box), [32, 14])
  const original = await editor.evaluate(box)
  await change(scale, 125)
  assert.deepEqual(await copy.evaluate(box), [40, 17.5])
  assert.deepEqual(await editor.evaluate(box), original)
  assert.equal(await spacing.inputValue(), "0.25")
  await button(page, "Undo").click()
  assert.deepEqual(await copy.evaluate(box), [32, 14])
  await button(page, "Redo").click()
  await button(page, "Dark mode").click()
  assert.equal(await scale.inputValue(), "125")
  const trigger = button(page, "Profile of Olivia Martin")
  await trigger.click()
  const profile = page.getByRole("dialog", { name: "Olivia Martin" })
  await profile.waitFor()
  await profile.evaluate((el) =>
    Promise.allSettled(el.getAnimations().map((a) => a.finished))
  )
  const anchor = await trigger.boundingBox()
  const popup = await profile.boundingBox()
  assert.ok(Math.abs(popup.x - anchor.x) < 1)
  assert.equal(popup.width, 280)
  await page.keyboard.press("Escape")
  await change(spacing, 0.2)
  assert.deepEqual(await copy.evaluate(box), [32, 17.5])
  await change(spacing, 0.25)
  await page.setViewportSize({ width: 320, height: 780 })
  await page.getByRole("tab", { name: "Preview", exact: true }).click()
  const cards = page.locator('.demo-surface [data-slot="card"]')
  const clipped = await cards.evaluateAll((els) =>
    els
      .filter((el) => el.scrollWidth > el.clientWidth + 2)
      .map((el) => el.innerText.slice(0, 30))
  )
  assert.deepEqual(clipped, [])
  const range = page.getByRole("button", { name: /Jan 20, 2022/ })
  assert.ok(await range.evaluate((el) => el.scrollWidth <= el.clientWidth))
}

export async function scaleCss(page) {
  await importCss(page, ":root { --themattic-scale: 125% }")
  const css = await downloadCss(page)
  await button(page, "Undo").click()
  await importCss(page, css)
  await page.getByRole("tab", { name: "Link settings" }).click()
  await withStock(page, css, async (stock) => {
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      for (const standard of [
        button(page, "Copy Link"),
        button(stock, "Standard"),
        stock.getByLabel("Field", { exact: true }),
      ]) {
        assert.deepEqual(await standard.evaluate(box), [40, 17.5])
        assert.equal(await radius(standard), 12.5)
      }
      for (const compact of [
        button(page, "Link permission · Can view"),
        button(stock, "Compact"),
      ]) {
        assert.deepEqual(await compact.evaluate(box), [35, 16])
        assert.equal(await radius(compact), 10.5)
      }
      await checkSwitch(stock.getByRole("switch", { name: "Sharing" }))
      await checkSwitch(page.getByRole("switch", { name: "Public link" }))
      const downloads = page.getByRole("switch", { name: "Allow downloads" })
      if (!dark) await downloads.click()
      await checkSwitch(downloads)
    }
  })
}

export async function scaleTheme(page) {
  const scale = page.getByRole("textbox", { name: "Scale", exact: true })
  const other = page.getByRole("tab", { name: "Other", exact: true })
  await other.click()
  await page
    .getByRole("slider", { name: "Scale", exact: true })
    .press("ArrowRight")
  assert.equal(await scale.inputValue(), "100.5")
  await change(scale, "87,5")
  assert.equal(await scale.inputValue(), "87.5")
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Pocket")
  await button(page, "Save theme").click()
  await button(page, "Theme preset · Pocket").waitFor()
  await change(scale, 110)
  await page.reload()
  await other.click()
  assert.equal(await scale.inputValue(), "110")
  await button(page, "Reset to preset").click()
  assert.equal(await scale.inputValue(), "87.5")
  await button(page, "Theme preset · Pocket").click()
  await page.getByRole("option", { name: "Default", exact: true }).click()
  assert.equal(await scale.inputValue(), "100")
  await button(page, "Theme preset · Default").click()
  await page.getByRole("option", { name: "Pocket", exact: true }).click()
  await importCss(page, ":root { --spacing: 0.3rem }")
  assert.equal(await scale.inputValue(), "87.5")
  await button(page, "Import").click()
  for (const css of [
    ":root { --themattic-scale: 0% }",
    ":root { --themattic-scale: 100px }",
    ":root { --themattic-scale: 130% }",
    ":root { --themattic-scale: 90% } .dark { --themattic-scale: 110% }",
  ]) {
    await page.getByRole("textbox", { name: "Theme CSS" }).fill(css)
    await button(page, "Import theme").click()
    await page
      .getByText(/Invalid value for --themattic-scale/)
      .waitFor({ timeout: 2000 })
  }
  await page.keyboard.press("Escape")
  await button(page, "Dark mode").click()
  assert.equal(await scale.inputValue(), "87.5")
}
