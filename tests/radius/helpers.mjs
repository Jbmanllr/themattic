import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { createServer } from "vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"

export const button = (page, name) =>
  page.getByRole("button", { name, exact: true })
export const radius = (locator) =>
  locator.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))

export async function importCss(page, css) {
  await button(page, "Import").click()
  await page.getByRole("textbox", { name: "Theme CSS" }).fill(css)
  await button(page, "Import theme").click()
  await page
    .getByRole("dialog", { name: "Import CSS" })
    .waitFor({ state: "hidden" })
}

export async function downloadCss(page) {
  await button(page, "Code").click()
  const download = page.waitForEvent("download")
  await button(page, "Download CSS").click()
  const css = await readFile(await (await download).path(), "utf8")
  assert.equal(css, await page.getByLabel("Generated CSS").inputValue())
  if (page.context().browser().browserType().name() === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await button(page, "Copy CSS").click()
    await page
      .getByText("Copied to clipboard", { exact: true })
      .first()
      .waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), css)
  }
  await page.keyboard.press("Escape")
  await page
    .getByRole("dialog", { name: "Theme code" })
    .waitFor({ state: "hidden" })
  return css
}

export async function darkMode(page, stock) {
  await button(page, "Dark mode").click()
  await stock.evaluate(() => document.documentElement.classList.add("dark"))
  // Other transitions may be cancelled as the mode changes in WebKit.
  await stock.waitForFunction(
    () =>
      !document
        .getAnimations()
        .some((animation) => animation.transitionProperty?.endsWith("radius"))
  )
}

// Use the real Vite/Tailwind compiler on a separate origin with no editor CSS.
export async function withStock(page, css, check) {
  const id = resolve("tests/radius/theme.css")
  const server = await createServer({
    configFile: false,
    cacheDir: "node_modules/.vite-stock",
    resolve: { alias: { "@": resolve("src") } },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "downloaded-theme",
        resolveId(source) {
          if (source === "./theme.css") return id
        },
        load(source) {
          if (source === id) return css
        },
      },
    ],
    server: { host: "127.0.0.1", port: 0 },
  })
  const stock = await page.context().newPage()
  stock.setDefaultTimeout(7500)
  try {
    await server.listen()
    const url = server.resolvedUrls.local[0] + "tests/radius/stock.html"
    await stock.goto(url)
    await button(stock, "Standard").waitFor()
    await check(stock, url)
  } finally {
    await stock.close()
    await server.close()
  }
}

export const panel = (page) =>
  page.getByRole("tab", { name: "Radius", exact: true })
export const choice = (page, label, name) =>
  page
    .getByRole("radiogroup", { name: label + " radius" })
    .getByRole("radio", { name, exact: true })
export const field = (page, label) =>
  page.getByRole("textbox", { name: label + " radius (px)" })
export async function enter(page, label, value) {
  const box = field(page, label)
  await box.fill(String(value))
  await box.press("Enter")
}
