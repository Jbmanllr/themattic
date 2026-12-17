import assert from "node:assert/strict"
import {
  button,
  downloadCss,
  importCss,
  withStock,
  darkMode,
} from "./helpers.mjs"

async function open(page) {
  await page.getByRole("tab", { name: "Other", exact: true }).click()
  const section = button(page, "Spacing overrides")
  if ((await section.getAttribute("aria-expanded")) !== "true")
    await section.click()
}

const field = (page, name) => page.getByRole("textbox", { name, exact: true })
async function set(page, name, value) {
  await field(page, name).fill(String(value))
  await field(page, name).press("Enter")
}

async function measures(page) {
  return page
    .getByRole("region", { name: "Share this document" })
    .evaluate((el) => {
      const input = el.querySelector('[aria-label="Document link"]')
      const row = input.parentElement
      const action = input.nextElementSibling
      const content = row.parentElement
      const icon = content.querySelector("svg")
      const read = (node, prop) =>
        Number(parseFloat(getComputedStyle(node)[prop]).toFixed(2))
      return {
        heights: [action.offsetHeight, input.offsetHeight],
        padding: [read(action, "paddingLeft"), read(input, "paddingTop")],
        gap: [read(row, "columnGap"), read(content, "rowGap")],
        icon: [read(icon, "width"), read(icon, "height")],
      }
    })
}

export async function overrides(page) {
  await open(page)
  const base = {
    heights: [32, 32],
    padding: [10, 4],
    gap: [8, 16],
    icon: [16, 16],
  }
  assert.equal(await field(page, "Control size").inputValue(), "0.25")
  assert.deepEqual(await measures(page), base)
  await set(page, "Control size", 0.21875)
  const compact = { ...base, heights: [28, 28] }
  assert.deepEqual(await measures(page), compact)
  await set(page, "Spacing Y", 0.3125)
  assert.deepEqual(await measures(page), {
    heights: [28, 28],
    padding: [12.5, 5],
    gap: [10, 20],
    icon: [20, 20],
  })
  await button(page, "Reset control size").click()
  assert.deepEqual((await measures(page)).heights, [40, 40])
  await button(page, "Undo").click()
  assert.deepEqual((await measures(page)).heights, [28, 28])

  const pair = async (name) =>
    Promise.all(
      ["X", "Y"].map((axis) => field(page, name + " " + axis).inputValue())
    )
  const padding = button(page, "Link padding X and Y")
  const gap = button(page, "Link gap X and Y")
  assert.equal(await padding.getAttribute("aria-pressed"), "true")
  await padding.click()
  await set(page, "Padding X", 0.2)
  await set(page, "Spacing Y", 0.25)
  assert.deepEqual(await pair("Padding"), ["0.2", "0.25"])
  assert.deepEqual(await measures(page), { ...compact, padding: [8, 4] })
  await padding.click()
  await set(page, "Padding Y", 0.3)
  assert.deepEqual(await pair("Padding"), ["0.25", "0.3"])
  await set(page, "Gap X", 0.3125)
  await gap.click()
  await set(page, "Gap Y", 0.1875)
  await set(page, "Spacing X", 0.21875)
  const custom = {
    heights: [28, 28],
    padding: [10, 4.8],
    gap: [10, 12],
    icon: [14, 14],
  }
  assert.deepEqual(await measures(page), custom)
  assert.deepEqual(await pair("Spacing"), ["0.21875", "0.21875"])
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Independent")
  await button(page, "Save theme").click()
  await button(page, "Theme preset · Independent").waitFor()
  await button(page, "Reset padding").click()
  assert.deepEqual(await measures(page), { ...custom, padding: [8.75, 3.5] })
  await button(page, "Undo").click()
  assert.deepEqual(await measures(page), custom)
  await gap.click()
  await page.getByRole("slider", { name: "Gap Y", exact: true }).press("End")
  assert.deepEqual(await pair("Gap"), ["0.35", "0.225"])
  await page.reload()
  await open(page)
  assert.deepEqual(await pair("Gap"), ["0.35", "0.225"])
  assert.equal(await gap.getAttribute("aria-pressed"), "true")
  await button(page, "Reset to preset").click()
  await button(page, "Dark mode").click()
  assert.equal(await gap.getAttribute("aria-pressed"), "false")
  assert.deepEqual(await measures(page), custom)
  await button(page, "Reset gap").click()
  assert.deepEqual((await measures(page)).gap, [7, 14])
  // Large padding alone shouldn't make a select taller than its paired input.
  await set(page, "Padding Y", 0.35)
  await set(page, "Control size", 0.15)
  const share = page.getByRole("region", { name: "Share this document" })
  const selectHeight = await share
    .locator('[data-slot="select-trigger"]')
    .first()
    .evaluate((el) => el.offsetHeight)
  assert.equal(selectHeight, (await measures(page)).heights[0])
  await page.setViewportSize({ width: 320, height: 780 })
  await page.getByRole("tab", { name: "Controls", exact: true }).click()
  await open(page)
  const track = page
    .locator('[data-slot="slider"]')
    .filter({ has: page.getByRole("slider", { name: "Gap X" }) })
    .locator('[data-slot="slider-track"]')
  const bounds = await track.boundingBox()
  assert.ok(bounds.width >= 44)
  await track.click({
    position: { x: bounds.width * 0.8, y: bounds.height / 2 },
  })
  assert.ok(
    Math.abs(Number(await field(page, "Gap X").inputValue()) - 0.31) < 0.01
  )
  assert.equal(await field(page, "Gap Y").inputValue(), "0.21875")
}

export async function overridesCss(page) {
  await open(page)
  const link = button(page, "Link padding X and Y")
  await link.click()
  await set(page, "Padding X", 0.3125)
  await set(page, "Padding Y", 0.1875)
  await set(page, "Control size", 0.21875)
  await set(page, "Gap X", 0.28125)
  await button(page, "Link gap X and Y").click()
  await set(page, "Gap Y", 0.15625)
  const css = await downloadCss(page)
  await button(page, "Reset to preset").click()
  await importCss(page, css)
  assert.equal(await link.getAttribute("aria-pressed"), "false")
  assert.equal(
    await button(page, "Link gap X and Y").getAttribute("aria-pressed"),
    "false"
  )
  await withStock(page, css, async (stock) => {
    for (const dark of [false, true]) {
      if (dark) await darkMode(page, stock)
      assert.deepEqual(await measures(page), {
        heights: [28, 28],
        padding: [12.5, 3],
        gap: [9, 10],
        icon: [16, 16],
      })
      const dims = await stock.evaluate(() => {
        const read = (el, ...props) =>
          props.map((prop) => parseFloat(getComputedStyle(el)[prop]))
        const get = (label) =>
          document.querySelector('[aria-label="' + label + '"]')
        const card = document.querySelector("[data-slot=card]")
        const grid = get("Spacing sample")
        const action = (text) =>
          [...document.querySelectorAll("button")].find(
            (node) => node.textContent === text
          )
        return {
          standard: read(
            action("Standard"),
            "height",
            "paddingLeft",
            "columnGap"
          ),
          compact: read(action("Compact"), "height"),
          field: read(get("Field"), "height", "paddingTop"),
          square: read(get("Icon"), "width", "height"),
          select: read(get("Access"), "height"),
          group: read(get("Single line"), "height"),
          tabs: read(get("Sharing options"), "height"),
          card: read(card, "paddingTop", "paddingBottom", "rowGap"),
          inset: read(grid.parentElement, "paddingLeft", "paddingRight"),
          grid: read(
            grid,
            "marginLeft",
            "marginTop",
            "paddingLeft",
            "paddingTop",
            "paddingRight",
            "columnGap",
            "rowGap"
          ),
          row: read(
            grid.firstElementChild,
            "marginLeft",
            "paddingLeft",
            "paddingTop",
            "columnGap"
          ),
          literal: read(grid.firstElementChild.lastElementChild, "paddingLeft"),
          overlap: read(get("Profile"), "marginInlineEnd"),
          stack: read(get("Stack").firstElementChild, "marginBlockEnd"),
          explicit: read(
            action("Literal"),
            "height",
            "paddingLeft",
            "paddingTop",
            "rowGap"
          ),
        }
      })
      assert.deepEqual(dims, {
        standard: [28, 12.5, 6.75],
        compact: [24.5],
        field: [28, 3],
        square: [21, 21],
        select: [24.5],
        group: [28],
        tabs: [28],
        card: [12, 0, 10],
        inset: [20, 7],
        grid: [8, 8, 15, 9, 7.5, 9, 5],
        row: [-4, 20, 3, 13.5],
        literal: [9],
        overlap: [-9],
        stack: [5],
        explicit: [35, 7, 7, 11],
      })
    }

    // At 80%, a control step can be smaller than the two fixed 1px borders.
    await stock.evaluate(() => {
      const root = document.documentElement.style
      root.setProperty("--themattic-scale", "80%")
      root.setProperty("--themattic-control-size", "0.15rem")
      root.setProperty("--themattic-padding-y", "0.35rem")
    })
    const small = await stock
      .getByLabel("Access", { exact: true })
      .boundingBox()
    assert.ok(
      Math.abs(small.height - 13.44) < 0.02,
      `Select height ${small.height}px`
    )
  })
}
