import assert from "node:assert/strict"
import {
  withStock,
  importCss,
  downloadCss,
  darkMode,
  button,
  choice,
  enter,
  field,
  panel,
  radius,
} from "./helpers.mjs"

export async function linear(page) {
  await button(page, "Theme preset · Default").click()
  await page.getByRole("option", { name: "Linear", exact: true }).click()
  const share = page.getByRole("region", { name: "Share this document" })
  const shadow = (el) => getComputedStyle(el).boxShadow
  await withStock(page, await downloadCss(page), async (stock) => {
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      assert.equal(
        await button(page, "Create account").evaluate(shadow),
        await button(stock, "Standard").evaluate(shadow),
        "The account action uses the same shadow as a stock primary button"
      )
      for (const name of ["primary", "primary-foreground"]) {
        const color = page.getByRole("textbox", { name, exact: true })
        assert.match(await color.inputValue(), /^oklch\(/, name)
        assert.ok(
          await color.evaluate((el) => el.scrollWidth <= el.clientWidth),
          `${name} fits the default desktop panel`
        )
      }
      for (const sample of [
        button(share, "Copy Link"),
        share.getByLabel("Document link"),
        share.getByRole("tablist"),
        button(stock, "Standard"),
        stock.getByLabel("Field"),
        stock.getByLabel("Sharing options"),
      ])
        assert.equal(await radius(sample), 9999, String(sample))
      for (const sample of [
        share.getByLabel("Access for Isabella Nguyen"),
        stock.getByLabel("Access"),
        button(stock, "Menu"),
      ])
        assert.equal(await radius(sample), 8, String(sample))
    }
  })
  await panel(page).click()
  assert.equal(await field(page, "Base").inputValue(), "8")
  await enter(page, "Base", 0)
  assert.equal(await radius(button(share, "Copy Link")), 9999)
  assert.equal(await radius(share.getByLabel("Access for Isabella Nguyen")), 8)
}

export async function shapes(page) {
  const share = page.getByRole("region", { name: "Share this document" })
  const profile = button(share, "Profile of Olivia Martin")
  await panel(page).click()
  await enter(page, "Base", 3)
  await choice(page, "Badges", "Auto").press("ArrowRight")
  assert.equal(await field(page, "Badges").inputValue(), "7.8")
  await enter(page, "Badges", "4,5")
  for (const name of ["Public", "Owner"])
    assert.equal(await radius(share.getByText(name, { exact: true })), 4.5)
  await profile.click()
  assert.equal(await radius(page.getByText("Document owner")), 4.5)
  await page.keyboard.press("Escape")
  await choice(page, "Badges", "Pill").click()
  assert.equal(await radius(share.getByText("Owner", { exact: true })), 9999)
  await choice(page, "Badges", "Custom").click()
  assert.equal(await field(page, "Badges").inputValue(), "4.5")

  const photo = profile.locator("img")
  const initials = button(share, "ET · Profile of Ethan Thompson").getByText(
    "ET"
  )
  const presence = profile.getByRole("img", { name: "Online" })
  const outline = () =>
    profile.evaluate((el) =>
      parseFloat(getComputedStyle(el, "::after").borderTopLeftRadius)
    )
  assert(await choice(page, "Avatars", "Circle").isChecked())
  await choice(page, "Avatars", "Base").click()
  assert.equal(await radius(profile), 3)
  await enter(page, "Base", 8)
  assert.equal(await radius(photo), 8)
  await choice(page, "Avatars", "Custom").click()
  assert.equal(await field(page, "Avatars").inputValue(), "8")
  await enter(page, "Avatars", 6)
  for (const sample of [profile, photo, initials])
    assert.equal(await radius(sample), 6)
  assert.equal(await outline(), 6)
  assert((await radius(presence)) > 100)
  await choice(page, "Avatars", "Circle").click()
  assert((await radius(photo)) > 100)
  await choice(page, "Avatars", "Custom").click()
  assert.equal(await field(page, "Avatars").inputValue(), "6")

  const more = page.getByRole("button", { name: /More shapes/ })
  const people = share.getByRole("tab", { name: "People" })
  const strip = share.getByRole("tablist")
  const toolbar = await radius(panel(page))
  assert.equal(await choice(page, "Tabs", "Auto").count(), 0)
  await more.press("Enter")
  await choice(page, "Tabs", "Auto").press("ArrowRight")
  await enter(page, "Tabs", 10)
  assert.equal(await radius(strip), 10)
  assert.equal(await radius(people), 7)
  const sharing = share.getByRole("switch", { name: "Public link" })
  const downloads = share.getByRole("switch", { name: "Allow downloads" })
  await choice(page, "Switches", "Pill").press("ArrowLeft")
  assert.equal(await field(page, "Switches").inputValue(), "9")
  await enter(page, "Switches", 6)
  await share.getByRole("tab", { name: "Link settings" }).click()
  await downloads.click()
  for (const active of [true, false]) {
    if (!active) await sharing.press("Space")
    assert.equal(await downloads.isDisabled(), !active)
    for (const track of [sharing, downloads]) {
      assert.equal(await radius(track), 6)
      assert.equal(await radius(track.locator("[data-slot=switch-thumb]")), 4)
    }
  }
  await more.click()
  assert.match(await more.innerText(), /2 edited/)
  await page.getByText("4 overrides", { exact: true }).waitFor()
  await more.click()
  await enter(page, "Tabs", 1)
  await choice(page, "Switches", "Base").click()
  await enter(page, "Base", 1)
  assert.equal(await radius(people), 0)
  assert.equal(await radius(sharing), 1)
  assert.equal(await radius(downloads.locator("[data-slot=switch-thumb]")), 0)
  assert.equal(await radius(panel(page)), toolbar)

  const menus = "Menus & selects"
  const permission = button(share, "Link permission · Can view")
  const access = share.getByLabel("Access for Isabella Nguyen")
  await choice(page, "Buttons", "Custom").click()
  await enter(page, "Buttons", 3)
  await choice(page, "Inputs", "Custom").click()
  await enter(page, "Inputs", 8)
  for (const [option, menu, select] of [
    ["Auto", 3, 8],
    ["Custom", 6, 6],
    ["Auto", 3, 8],
  ]) {
    await choice(page, menus, option).click()
    if (option === "Custom") {
      assert.equal(await field(page, menus).inputValue(), "3")
      await enter(page, menus, 6)
      await page.getByText("7 overrides", { exact: true }).waitFor()
    }
    assert.equal(await radius(permission), menu)
    assert.equal(await radius(button(share, "Copy Link")), 3)
    assert.equal(await radius(share.getByLabel("Document link")), 8)
    await people.click()
    assert.equal(await radius(access), select)
    assert.equal(await radius(profile), 6)
    assert.equal(await radius(people), 0)
    await share.getByRole("tab", { name: "Link settings" }).click()
  }
}

export async function stockShapes(page) {
  const nativeCSS = await downloadCss(page)
  const share = page.getByRole("region", { name: "Share this document" })
  await panel(page).click()
  await importCss(
    page,
    `
  :root {
    --radius:10px; --radius-button:3px; --radius-input:8px;
    --radius-avatar:6px; --radius-badge:4px; --radius-tab:10px;
    --radius-switch:6px; --radius-trigger:5px;
  }
  .dark {
    --radius-avatar:9999px; --radius-switch:9999px;
    --radius-badge:9999px; --radius-tab:9999px; --radius-trigger:9999px;
  }`
  )
  await importCss(page, ":root { --primary: #123456 }")
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Mixed")
  await button(page, "Save theme").click()
  await page.reload()
  await button(page, "Theme preset · Mixed").waitFor()
  await panel(page).click()
  const mixed = await downloadCss(page)
  await importCss(page, nativeCSS)
  await page.getByText("0 overrides", { exact: true }).waitFor()
  await button(page, "Undo").click()
  await page.getByText("7 overrides", { exact: true }).waitFor()
  await button(page, "Redo").click()
  await page.getByText("0 overrides", { exact: true }).waitFor()
  await importCss(page, mixed)
  await withStock(page, mixed, async (stock) => {
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      await page
        .getByText(dark ? "5 overrides" : "7 overrides", { exact: true })
        .waitFor()
      if (dark) {
        assert(await choice(page, "Avatars", "Circle").isChecked())
        await page.getByRole("button", { name: /More shapes/ }).click()
        assert(await choice(page, "Switches", "Pill").isChecked())
      }
      const trigger = dark ? 9999 : 5
      const badge = dark ? 9999 : 4
      for (const sample of [
        button(stock, "Menu"),
        button(stock, "Open"),
        stock.getByLabel("Access"),
        share.getByLabel("Access for Isabella Nguyen"),
      ])
        assert.equal(await radius(sample), trigger, String(sample))
      assert.equal(await radius(button(stock, "Help")), 3)
      assert.equal(await radius(stock.getByLabel("Field")), 8)
      for (const sample of [
        stock.getByText("Badge"),
        share.getByText("Owner", { exact: true }),
      ])
        assert.equal(await radius(sample), badge)
      await button(stock, "Open").click()
      assert.equal(await radius(stock.getByText("Owner")), badge)
      await stock.keyboard.press("Escape")
      await stock.getByText("Owner").waitFor({ state: "detached" })
      const avatar = button(share, "Profile of Olivia Martin")
      const size = await radius(avatar)
      if (dark) assert(size > 100)
      else assert.equal(size, 6)
      for (const sample of [
        stock.getByLabel("Profile"),
        stock.getByAltText("Photo"),
        stock.getByText("OM", { exact: true }),
        stock.getByText("+2", { exact: true }),
      ])
        assert.equal(await radius(sample), size, String(sample))
      assert((await radius(stock.getByLabel("Online"))) > 100)
      assert.equal(await radius(stock.getByLabel("Square avatar")), 0)
      assert.equal(await radius(stock.getByText("ET", { exact: true })), 0)
      assert.equal(await radius(stock.getByText("IN", { exact: true })), 5)
      assert.equal(await radius(stock.getByText("Opted out")), 26)
      const strip = stock.getByRole("tablist", { name: "Sharing options" })
      assert.equal(await radius(strip), dark ? 9999 : 10)
      assert.equal(
        await radius(strip),
        await radius(share.getByRole("tablist"))
      )
      assert.equal(
        await radius(stock.getByRole("tab", { name: "Members" })),
        dark ? 9996 : 7
      )
      assert.equal(
        await radius(stock.getByRole("tablist", { name: "Navigation" })),
        0
      )
      assert.equal(await radius(stock.getByRole("tab", { name: "Line" })), 8)
      for (const name of ["Sharing", "Downloads"]) {
        const track = stock.getByRole("switch", { name })
        const thumb = track.locator("[data-slot=switch-thumb]")
        if (dark) {
          assert((await radius(track)) > 100)
          assert((await radius(thumb)) > 100)
        } else {
          assert.equal(await radius(track), 6)
          assert.equal(await radius(thumb), 4)
        }
      }
    }
  })
}

export async function mobileShapes(page) {
  const tab = (name) => page.getByRole("tab", { name, exact: true })
  const more = page.getByRole("button", { name: /More shapes/ })
  const menus = "Menus & selects"
  const sharing = page.getByRole("switch", { name: "Public link" })
  await tab("Link settings").click()
  await sharing.click()
  await panel(page).click()
  await more.click()
  for (const [family, max] of [
    ["Badges", 10],
    ["Avatars", 24],
    ["Tabs", 16],
    ["Switches", 10],
    [menus, 24],
  ]) {
    await choice(page, family, "Custom").click()
    const slider = page.getByRole("slider", {
      name: family + " radius slider (px)",
    })
    assert.equal(await slider.getAttribute("max"), String(max))
    await enter(page, family, "27.25")
    assert.equal(await slider.getAttribute("max"), "28")
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 })
    await tab("Controls").click()
    if (width === 320) await button(page, "Dark mode").click()
    const radios = page
      .getByRole("radiogroup", { name: /radius/ })
      .getByRole("radio")
    assert.equal(await radios.count(), 21)
    const columns = await radios.evaluateAll((elements) =>
      elements.map((el) => el.getBoundingClientRect().left)
    )
    assert.equal(new Set(columns).size, 3)
    for (const box of await radios.evaluateAll((elements) =>
      elements.map((el) => el.getBoundingClientRect().toJSON())
    )) {
      assert(
        box.width >= 40 &&
          box.height >= 40 &&
          box.left >= 0 &&
          box.right <= width
      )
    }
    const area = await page
      .getByRole("tabpanel", { name: "Radius", exact: true })
      .boundingBox()
    const picker = await page
      .getByRole("navigation", { name: "Prototype variants" })
      .boundingBox()
    assert(
      area.y + area.height <= picker.y,
      "Picker clears the scrollable controls"
    )
    const last = field(page, menus)
    await last.focus()
    const box = await last.boundingBox()
    assert(box.y + box.height < (await button(page, "Studio").boundingBox()).y)
    await enter(page, menus, "9,5")
    await last.fill("9.5x")
    await last.press("Enter")
    assert.equal(await last.getAttribute("aria-invalid"), "true")
    await last.press("Escape")
    assert.equal(await last.inputValue(), "9.5")
    await tab("Preview").click()
    assert.equal(
      await tab("Link settings").getAttribute("aria-selected"),
      "true"
    )
    assert.equal(await sharing.isChecked(), false)
    assert.equal(await radius(button(page, "Link permission · Can view")), 9.5)
  }
}
