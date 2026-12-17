import assert from "node:assert/strict"
import { button, radius } from "./helpers.mjs"

export async function interfaceSettings(page) {
  const field = page.getByRole("textbox", { name: "primary", exact: true })
  const preview = page.getByRole("textbox", { name: "Document link" })
  const settings = button(page, "Interface settings")
  const follow = page.getByRole("switch", { name: "Follow selected theme" })
  const background = (el) => getComputedStyle(el).backgroundColor
  const editor = page.locator("body")
  const original = await editor.evaluate(background)
  const corners = await radius(field)
  await button(page, "Theme preset · Default").click()
  await page.getByRole("option", { name: "Linear", exact: true }).click()
  assert.equal(await editor.evaluate(background), original)
  assert.equal(await radius(field), corners)
  assert.equal(await radius(preview), 9999)
  await settings.click()
  assert.equal(await follow.isChecked(), false)
  await follow.click()
  assert.notEqual(await editor.evaluate(background), original)
  assert.equal(await radius(field), 9999)
  assert.equal((await field.boundingBox()).height, 28)
  await page.keyboard.press("Escape")
  await button(page, "Undo").click()
  await button(page, "Theme preset · Default").waitFor()
  await button(page, "Redo").click()
  await button(page, "Theme preset · Linear").waitFor()
  await page.reload()
  await button(page, "Theme preset · Linear").waitFor()
  assert.equal(await radius(field), 9999)
  await page.setViewportSize({ width: 375, height: 812 })
  const brand = await page
    .getByRole("heading", { name: "Themattic" })
    .boundingBox()
  const gear = await settings.boundingBox()
  assert.ok(gear.y < brand.y + brand.height, "Settings stay alongside the logo")
  await settings.click()
  assert.equal(await follow.isChecked(), true)
  await follow.click()
  await page.setViewportSize({ width: 1440, height: 960 })
  assert.equal(await editor.evaluate(background), original)
  assert.equal(await radius(field), corners)
  assert.equal(await radius(preview), 9999)
  await page.reload()
  await settings.click()
  assert.equal(await follow.isChecked(), false)
  assert.equal(await radius(preview), 9999)
}

export async function colorValues(page) {
  const field = page.getByRole("textbox", { name: "primary", exact: true })
  const precise = "oklch(0.56738 0.15853 275.2053 / 0.94567)"
  await field.fill(precise)
  await field.press("Enter")
  assert.equal(
    await field.inputValue(),
    "oklch(0.5674 0.1585 275.2053 / 0.9457)"
  )
  assert.match(
    await field.evaluate((el) => getComputedStyle(el).fontFamily),
    /mono/i
  )
  await field.focus()
  assert.equal(await field.inputValue(), precise)
  await field.blur()
  await button(page, "Code").click()
  const css = await page.getByLabel("Generated CSS").inputValue()
  assert.ok(css.includes("--primary: " + precise + ";"))
}

async function assertAligned(first, ...others) {
  const row = await first.boundingBox()
  for (const control of others) {
    const box = await control.boundingBox()
    assert.equal(box.height, row.height, String(control))
    assert.equal(box.y, row.y, String(control))
  }
}

export async function demoControls(page) {
  const control = (name) => page.getByRole("button", { name, exact: true })
  const select = (name) => page.getByRole("combobox", { name, exact: true })
  async function preview(name) {
    await control("Choose preview").click()
    await page.getByRole("menuitem", { name, exact: true }).click()
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await preview("Dashboard")
  await assertAligned(control("Toggle dashboard menu"), select("Sidebar style"))
  await assertAligned(
    control("Cover page"),
    control("Move Cover page"),
    control("Section actions").first()
  )

  await preview("Mail")
  await control("Mail folders").click()
  await assertAligned(select("Mail account"), control("Back to messages"))
  await page.setViewportSize({ width: 1440, height: 960 })
  await control("Reply").waitFor()
  await assertAligned(
    select("Mail account"),
    control("All mail"),
    control("Reply")
  )
}

export async function workspace(page) {
  const role = (type, name) => page.getByRole(type, { name, exact: true })
  const button = (name) => role("button", name)
  const tab = (name) => role("tab", name)
  const card = role("region", "Share this document")
  const sharing = role("switch", "Public link")
  const downloads = role("switch", "Allow downloads")
  const access = role("combobox", "Access for Isabella Nguyen")
  const link = role("textbox", "Document link")
  const copy = button("Copy Link")

  const color = role("textbox", "primary")
  const swatch = button("Pick primary color")
  const palette = button("Tailwind colors for primary")
  async function colorColumnWidth(height, gap) {
    await assertAligned(color, swatch, palette)
    const background = await color.boundingBox()
    const foreground = await role("textbox", "primary-foreground").boundingBox()
    assert.equal(background.height, height)
    assert.equal(foreground.y - background.y - background.height, gap)
    assert.equal(foreground.x, background.x, "Color inputs share a left edge")
    assert.equal(
      foreground.width,
      background.width,
      "Color inputs have equal widths"
    )
    return background.width
  }
  let colorWidth = await colorColumnWidth(28, 4)
  await assertAligned(link, copy)
  assert.equal(
    (await link.boundingBox()).height,
    32,
    "Preview keeps theme spacing"
  )

  assert.ok(
    await card.evaluate(
      (el) =>
        el.closest('[role="tabpanel"]').querySelector('[data-slot="card"]') ===
        el
    ),
    "Sharing is the first example"
  )
  assert.equal(await sharing.isChecked(), true)
  assert.ok(await card.getByText("Public", { exact: true }).isVisible())
  assert.equal(new URL(await link.inputValue()).hostname, "example.com")
  await tab("People").press("ArrowRight")
  await page.keyboard.press("Enter")
  await button("Link permission · Can view").click()
  await role("menuitemradio", "Can edit").click()
  const permission = button("Link permission · Can edit")
  await downloads.click()
  await sharing.press("Space")
  await page.getByText("Restricted", { exact: true }).waitFor()
  for (const control of [permission, downloads, link, copy]) {
    assert.ok(await control.isDisabled(), String(control))
  }
  await tab("People").click()
  await access.click()
  await role("option", "Can view").click()
  await button("Profile of Olivia Martin").press("Enter")
  await role("dialog", "Olivia Martin").getByText("Document owner").waitFor()
  await page.keyboard.press("Escape")
  await tab("Link settings").click()
  assert.equal(await downloads.isChecked(), true)
  assert.equal(await permission.innerText(), "Can edit")
  await tab("People").click()
  assert.equal(await access.innerText(), "Can view")

  await tab("Link settings").click()

  // Cross the breakpoint with sharing off, then edit without losing the demo.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 })
    await tab("Preview").waitFor()
    if (width === 320) await button("Dark mode").click()
    await assertAligned(link, copy)
    assert.ok(
      await link.evaluate((el) => el.clientWidth >= el.scrollWidth),
      "Document link fits"
    )
    assert.equal(
      await tab("Link settings").getAttribute("aria-selected"),
      "true"
    )
    await sharing.evaluate((el) => el.scrollIntoView({ block: "start" }))
    const y = (await card.boundingBox()).y
    await tab("Controls").click()
    await tab("Colors").waitFor()
    const previousWidth = colorWidth
    colorWidth = await colorColumnWidth(32, 8)
    assert.ok(
      colorWidth < previousWidth,
      "The color field shrinks with the panel"
    )
    const end = await palette.boundingBox()
    assert.ok(end.x + end.width <= width, "The palette button stays visible")
    assert.equal(await sharing.count(), 0)
    assert.equal(await role("tabpanel", "Preview").count(), 0)
    assert.ok(
      await page
        .locator('[data-slot="chart"]')
        .evaluateAll(
          (charts) =>
            charts.length > 0 &&
            charts.every(
              (chart) => chart.clientWidth > 0 && chart.clientHeight > 0
            )
        ),
      "Hidden preview charts retain positive dimensions"
    )
    await tab("Other").click()
    await button("Shadow").click()
    const offset = role("textbox", "Offset Y")
    await offset.focus()
    const row = await offset.boundingBox()
    assert.ok(row.y + row.height < (await button("Studio").boundingBox()).y)
    await offset.fill("7")
    await offset.press("Enter")
    await tab("Colors").click()
    await tab("Controls").press("ArrowRight")
    await page.keyboard.press("Enter")
    await sharing.waitFor()
    assert.equal(await tab("Colors").count(), 0)
    assert.equal(await role("tabpanel", "Controls").count(), 0)
    assert.equal(
      await tab("Link settings").getAttribute("aria-selected"),
      "true"
    )
    assert.equal(await sharing.isChecked(), false)
    assert.equal(await downloads.isChecked(), true)
    assert.equal(await permission.innerText(), "Can edit")
    assert.equal((await card.boundingBox()).y, y)
    await tab("People").click()
    assert.equal(await access.innerText(), "Can view")
    assert.ok(
      await card.evaluate(
        (el) =>
          el.clientWidth >= el.scrollWidth &&
          el.getBoundingClientRect().right <= innerWidth
      )
    )
    await tab("Link settings").click()
  }

  // Changing layouts resets the example, but keeps edits and preview navigation.
  await page.setViewportSize({ width: 1440, height: 960 })
  await tab("Cards").waitFor()
  assert.equal(await sharing.isChecked(), false)
  await button("Inspector").click()
  assert.equal(await sharing.isChecked(), true)
  assert.equal(await tab("People").getAttribute("aria-selected"), "true")
  assert.equal(
    (await tab("People").boundingBox()).y,
    (await tab("Link settings").boundingBox()).y
  )
  assert.ok(
    (await tab("Dashboard").boundingBox()).y >
      (await tab("Cards").boundingBox()).y
  )
  await tab("Cards").press("ArrowDown")
  await page.keyboard.press("Enter")
  await tab("Dashboard").waitFor()
  assert.equal(await tab("Dashboard").getAttribute("aria-selected"), "true")
  await tab("Cards").click()

  const panel = role("complementary", "Theme controls")
  const focused = (el) =>
    el.evaluate((node) => node.contains(document.activeElement))
  await button("Show controls").click()
  for (const name of ["Show controls", "Theme controls"]) {
    if (name === "Theme controls") await button("Focus").click()
    const opener = button(name)
    await opener.press("Enter")
    await panel.waitFor()
    assert.ok(await focused(panel), name + " moves focus into panel")
    await tab("Other").click()
    await button("Shadow").click()
    assert.equal(await role("textbox", "Offset Y").inputValue(), "7")
    const preset = role("combobox", "HSL preset")
    await preset.press("Enter")
    await page.getByRole("listbox").waitFor()
    await page.keyboard.press("Escape")
    await page.getByRole("listbox").waitFor({ state: "hidden" })
    assert.ok(await panel.isVisible())
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "hidden" })
    assert.ok(await focused(opener), name + " restores focus")
  }

  await button("Theme controls").click()
  const move = button("Move controls")
  const left = (await panel.boundingBox()).x
  await move.click()
  assert.ok((await panel.boundingBox()).x > 720)
  await move.press("Enter")
  assert.equal((await panel.boundingBox()).x, left)
  await button("Close controls").click()

  await button("Import").click()
  await role("textbox", "Theme CSS").fill(":root { --radius: 8px; }")
  await button("Import theme").click()
  const notification = page.getByText("Theme imported", { exact: true })
  await notification.waitFor()
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  await button("Code").click()
  await role("dialog", "Theme code").waitFor()
  assert.ok(await notification.isVisible())
  await page.keyboard.press("Escape")
}
