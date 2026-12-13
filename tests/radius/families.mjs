import assert from "node:assert/strict"
import {
  panel,
  choice,
  field,
  enter,
  button,
  darkMode,
  radius,
  importCss,
  downloadCss,
  withStock,
} from "./helpers.mjs"

export async function families(page) {
  await panel(page).click()
  const auto = choice(page, "Buttons", "Auto")
  const custom = choice(page, "Buttons", "Custom")
  const pill = choice(page, "Buttons", "Pill")
  const action = button(page, "Copy Link")
  const documentLink = page.getByLabel("Document link")
  const toolbar = button(page, "Save")
  const original = await radius(toolbar)
  await enter(page, "Base", 0)
  // Option-Tab enables native control navigation with WebKit’s default keyboard settings.
  const key =
    page.context().browser().browserType().name() === "webkit"
      ? "Alt+Tab"
      : "Tab"
  await field(page, "Base").press(key)
  assert.equal(await auto.evaluate((el) => el === document.activeElement), true)
  assert.equal(await auto.isChecked(), true)
  await page.keyboard.press("ArrowRight")
  assert.equal(await custom.isChecked(), true)
  assert.equal(await field(page, "Buttons").inputValue(), "0")
  await page.keyboard.press("ArrowRight")
  assert.equal(await pill.isChecked(), true)
  assert.equal(await field(page, "Buttons").count(), 0)
  assert.equal(await radius(action), 9999)
  assert.equal(await radius(documentLink), 0)
  assert.equal(await radius(page.locator("[data-slot=card]").first()), 4)
  await enter(page, "Base", 40)
  assert.equal(await radius(action), 9999)
  await custom.click()
  const input = field(page, "Buttons")
  assert.equal(await input.inputValue(), "0")
  assert.equal(
    await page
      .getByRole("slider", { name: "Buttons radius slider (px)" })
      .getAttribute("max"),
    "24"
  )
  await enter(page, "Buttons", 11)
  await pill.click()
  await choice(page, "Inputs", "Custom").click()
  assert.equal(await field(page, "Inputs").inputValue(), "14")
  await enter(page, "Inputs", 0)
  await enter(page, "Base", 8)
  await page.getByText("2 overrides", { exact: true }).waitFor()
  await page.getByRole("tab", { name: "Colors", exact: true }).click()
  await panel(page).click()
  await custom.click()
  assert.equal(await input.inputValue(), "11")
  assert.equal(await radius(action), 11)
  assert.equal(await radius(documentLink), 0)
  assert.equal(await radius(toolbar), original)
  await button(page, "Undo").click()
  assert.equal(await pill.isChecked(), true)
  await button(page, "Redo").click()
  assert.equal(await input.inputValue(), "11")
  await button(page, "Reset to preset").click()
  assert.equal(await auto.isChecked(), true)
  await custom.click()
  assert.equal(await input.inputValue(), "10")
  await choice(page, "Inputs", "Pill").click()
  await choice(page, "Inputs", "Custom").click()
  assert.equal(await field(page, "Inputs").inputValue(), "14")
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 720 })
    await page.getByRole("tab", { name: "Controls", exact: true }).click()
    for (const family of ["Buttons", "Inputs"]) {
      for (const option of ["Auto", "Custom", "Pill"]) {
        const box = await choice(page, family, option).boundingBox()
        assert(
          box.width >= 40 &&
            box.height >= 40 &&
            box.x >= 0 &&
            box.x + box.width <= width
        )
      }
    }
  }
}

export async function roundtrip(page) {
  await panel(page).click()
  const original = await downloadCss(page)
  const custom = choice(page, "Buttons", "Custom")
  const pill = choice(page, "Buttons", "Pill")
  const dark = button(page, "Dark mode")
  const input = field(page, "Buttons")
  const linked = button(page, "Link modes for Buttons")
  await importCss(
    page,
    ":root { --radius-button: 3px; --radius-input: 0 } .dark { --radius-button: 8px }"
  )
  await linked.waitFor()
  assert.equal(await input.inputValue(), "3")
  await enter(page, "Buttons", 8)
  const equal = await downloadCss(page)
  const fresh = await page.context().browser().newPage()
  try {
    await fresh.goto(page.url())
    await importCss(fresh, equal)
    await panel(fresh).click()
    await enter(fresh, "Buttons", 5)
    await button(fresh, "Dark mode").click()
    assert.equal(await field(fresh, "Buttons").inputValue(), "8")
  } finally {
    await fresh.close()
  }
  await enter(page, "Buttons", 4)
  await importCss(page, ":root { --primary: #123456 }")
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Separate")
  await button(page, "Save theme").click()
  await page.reload()
  await panel(page).click()
  const css = await downloadCss(page)
  await importCss(page, original)
  assert.equal(await linked.isVisible(), false)
  for (const label of ["Buttons", "Inputs"])
    assert(await choice(page, label, "Auto").isChecked())
  await importCss(page, css)
  assert.equal(await input.inputValue(), "4")
  await pill.click()
  await dark.click()
  assert.equal(await input.inputValue(), "8")
  assert.equal(await field(page, "Inputs").inputValue(), "0")
  await pill.click()
  await dark.click()
  await custom.click()
  assert.equal(await input.inputValue(), "4")
  await dark.click()
  await custom.click()
  assert.equal(await input.inputValue(), "8")
  await linked.click()
  await dark.click()
  assert.equal(await input.inputValue(), "8")
  await importCss(page, ":root { --radius-button: 9999px }")
  await custom.click()
  assert.equal(await input.inputValue(), "8")
}

export async function bindings(page) {
  await importCss(
    page,
    `
    :root { --radius:10px; --radius-button:3px; --radius-input:8px }
    .dark { --radius-button:9999px; --radius-input:0px }
  `
  )
  await withStock(page, await downloadCss(page), async (stock) => {
    const share = page.getByRole("region", { name: "Share this document" })
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      const buttons = dark ? 9999 : 3
      const inputs = dark ? 0 : 8
      assert.equal(await radius(button(stock, "Responsive")), 0)
      if (dark) assert((await radius(button(stock, "Variant compact"))) > 100)
      assert((await radius(button(stock, "Round"))) > 100)
      assert((await radius(button(page, "Decrease"))) > 100)
      for (const label of [
        "Standard",
        "Compact",
        "Icon",
        "Menu",
        "Open",
        "Help",
      ]) {
        assert.equal(await radius(button(stock, label)), buttons, label)
      }
      for (const label of ["Field", "Access", "Single line"]) {
        assert.equal(
          await radius(stock.getByLabel(label, { exact: true })),
          inputs,
          label
        )
      }
      assert.equal(await radius(share.getByLabel("Document link")), inputs)
      assert.equal(
        await radius(share.getByLabel("Access for Isabella Nguyen")),
        inputs
      )
      assert.equal(await radius(button(share, "Copy Link")), buttons)
      await share.getByRole("tab", { name: "Link settings" }).click()
      assert.equal(
        await radius(button(share, "Link permission · Can view")),
        buttons
      )
      await share.getByRole("tab", { name: "People" }).click()
      await button(stock, "Open").click()
      assert.equal(await radius(button(stock, "Inside")), buttons)
      await stock.keyboard.press("Escape")
      await button(stock, "Inside").waitFor({ state: "detached" })
    }
    for (const [label, expected] of [
      ["Inner", 0],
      ["Multiple lines", 10],
      ["Text", 10],
    ]) {
      assert.equal(
        await radius(stock.getByLabel(label, { exact: true })),
        expected,
        label
      )
    }
    for (const [label, expected] of [
      ["Square", 0],
      ["Native", 10],
      ["Embedded", 10],
      ["Local", 13],
      ["Token", 17],
      ["Corner", 0],
      ["First", 10],
      ["Last", 0],
    ]) {
      assert.equal(await radius(button(stock, label)), expected, label)
    }
    assert.equal(
      await radius(stock.getByRole("button", { name: /next month/i })),
      10
    )
    const right = (locator) =>
      locator.evaluate((el) =>
        parseFloat(getComputedStyle(el).borderTopRightRadius)
      )
    assert.equal(await right(stock.getByLabel("Joined")), 0)
    assert.equal(await radius(stock.getByLabel("Joined")), 10)
    assert.equal(await right(button(stock, "First")), 0)
    assert.equal(await right(button(stock, "Corner")), 10)
  })
}
