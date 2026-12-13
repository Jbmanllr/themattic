import assert from "node:assert/strict"
import {
  button,
  downloadCss,
  importCss,
  radius,
  withStock,
} from "./helpers.mjs"

async function connect(page, url, before = "") {
  assert.notEqual(new URL(page.url()).origin, new URL(url).origin)
  const script = await page.getByLabel("Setup script code").textContent()
  await page.route(url, async (route) => {
    const response = await route.fetch()
    const html = await response.text()
    await route.fulfill({
      response,
      body: html.replace("<head>", "<head>" + before + script),
    })
  })
  await page.getByLabel("Website URL").fill(url)
  await button(page, "Load preview").click()
  await page.getByText("Variables received", { exact: true }).waitFor()
  const site = page.frame({ url })
  await button(site, "Standard").waitFor()
  return site
}

async function received(site, value, dark = false) {
  await site.waitForFunction(
    ({ value, dark }) => {
      const root = document.documentElement
      return (
        root.classList.contains("dark") === dark &&
        getComputedStyle(root).getPropertyValue("--radius-button").trim() ===
          value &&
        !document
          .getAnimations()
          .some((animation) => animation.transitionProperty?.endsWith("radius"))
      )
    },
    { value, dark }
  )
}

async function corners(site) {
  return {
    standard: await radius(button(site, "Standard")),
    field: await radius(site.getByLabel("Field", { exact: true })),
    menu: await radius(button(site, "Menu")),
    select: await radius(site.getByLabel("Access")),
    local: await radius(button(site, "Local")),
    native: await radius(button(site, "Native")),
    token: await radius(button(site, "Token")),
    corner: await radius(button(site, "Corner")),
  }
}

export async function custom(page) {
  await importCss(
    page,
    `:root { --radius: 4px; --radius-button: 8px; --radius-input: 3px }
     .dark { --radius-button: 2px; --radius-input: 6px }`
  )
  await page.getByRole("tab", { name: "Custom", exact: true }).click()
  const native =
    '@import "tailwindcss"; @theme inline { --radius-lg: var(--radius); }'
  await withStock(page, native, async (_, url) => {
    // Simulate a child that ignores dark-mode updates after the initial receipt.
    const site = await connect(
      page,
      url,
      `<script>
      window.addEventListener("message", event => {
        if (event.data?.type !== "TWEAKCN_THEME_UPDATE") return
        if (event.data.payload.themeState.currentMode === "dark") {
          event.stopImmediatePropagation()
          document.title = "Update withheld"
        }
      })
    </script>`
    )
    await received(site, "0.5rem")
    assert.equal(await radius(button(site, "Standard")), 4)
    await button(page, "Dark mode").click()
    await site.waitForFunction(() => document.title === "Update withheld")
    const receipt = page.getByText("Variables received", { exact: true })
    assert.equal(await receipt.isVisible(), false)
    await button(page, "Dark mode").click()
    await receipt.waitFor()
    await button(page, "Close preview").click()
  })

  await withStock(page, await downloadCss(page), async (stock, url) => {
    const site = await connect(page, url)
    await received(site, "0.5rem")
    const installed = await corners(site)
    assert.deepEqual(installed, await corners(stock))
    assert.deepEqual(installed, {
      standard: 8,
      field: 3,
      menu: 8,
      select: 3,
      local: 13,
      native: 4,
      token: 17,
      corner: 0,
    })

    // Import live so the downloaded stylesheet cannot supply the new overrides.
    await importCss(
      page,
      `:root { --radius-button: 11px; --radius-badge: 5px;
        --radius-avatar: 6px; --radius-tab: 10px; --radius-switch: 4px;
        --radius-trigger: 7px }`
    )
    await received(site, "0.6875rem")
    assert.equal(await radius(button(site, "Standard")), 11)
    assert.equal(await radius(button(site, "Local")), 13)
    const sharing = site.getByRole("switch", { name: "Sharing" })
    assert.equal(await radius(sharing), 4)
    assert.equal(
      await radius(site.getByRole("switch", { name: "Downloads" })),
      4
    )
    assert.equal(await radius(site.getByText("Badge", { exact: true })), 5)
    assert.equal(await radius(site.getByLabel("Profile")), 6)
    assert.equal(
      await radius(site.getByRole("tablist", { name: "Sharing options" })),
      10
    )
    assert.equal(await radius(button(site, "Menu")), 7)
    assert.equal(await radius(site.getByLabel("Access")), 7)

    await page.getByRole("tab", { name: "Radius", exact: true }).click()
    const buttons = page.getByRole("radiogroup", { name: "Buttons radius" })
    await buttons.getByRole("radio", { name: "Auto" }).click()
    await received(site, "")
    assert.equal(await radius(button(site, "Standard")), 4)
    await buttons.getByRole("radio", { name: "Pill" }).click()
    await received(site, "9999px")
    assert.equal(await radius(button(site, "Standard")), 9999)

    await button(page, "Dark mode").click()
    await received(site, "0.125rem", true)
    assert.equal(await radius(button(site, "Standard")), 2)
    assert.equal(await radius(site.getByLabel("Field", { exact: true })), 6)
    await button(page, "Dark mode").click()
    await received(site, "9999px")
    await button(page, "Theme preset · Default").click()
    await page.getByRole("option", { name: "Neutral", exact: true }).click()
    await received(site, "")
    assert.equal(await radius(button(site, "Standard")), 10)
    assert.equal(await radius(site.getByLabel("Field", { exact: true })), 10)
    assert.equal(await radius(button(site, "Menu")), 10)
    assert.equal(await radius(site.getByLabel("Access")), 8)
    assert((await radius(sharing)) > 100)
    assert((await radius(site.getByLabel("Profile"))) > 100)
    await button(page, "Close preview").click()
  })
}
