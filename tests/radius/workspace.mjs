import assert from "node:assert/strict"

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
