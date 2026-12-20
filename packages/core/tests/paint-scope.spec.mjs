import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { attachErrorListeners } from "./helpers.mjs"

const css = readFileSync(new URL("../core.css", import.meta.url), "utf8")
const items = {
  card: '<div class="tm-card"></div>',
  menu: '<div class="tm-menu"></div>',
  dialog: '<div class="tm-dialog"></div>',
  primary: '<button class="tm-primary tm-action">Test</button>',
  secondary: '<button class="tm-secondary tm-action">Test</button>',
  outline: '<button class="tm-outline tm-action">Test</button>',
  ghost: '<button class="tm-ghost tm-action">Ghost</button>',
  field: '<input class="tm-field" data-slot="input">',
  container:
    '<div class="tm-field" data-slot="input-group"><input class="tm-field" data-slot="input-group-control"></div>',
  textarea: '<textarea class="tm-field" data-slot="textarea"></textarea>',
  select:
    '<button class="tm-field tm-select" data-slot="select-trigger"></button>',
  native:
    '<select class="tm-field tm-select" data-slot="native-select"></select>',
  switch:
    '<button class="tm-switch"><span data-slot="switch-thumb"></span></button>',
  slider: '<span data-slot="slider-thumb"></span>',
  progress: '<div data-slot="progress-indicator"></div>',
  range: '<div data-slot="slider-range"></div>',
  group:
    '<div data-slot="button-group"><button class="tm-outline tm-action" aria-pressed="false">A</button><button aria-pressed="true" class="tm-secondary tm-action">B</button></div>',
  toggles:
    '<div data-slot="toggle-group" data-tm-segmented="true"><button data-slot="toggle-group-item" class="tm-toggle tm-action" aria-pressed="true">C</button></div>',
  tabs: '<div data-slot="tabs-list" data-variant="default"><button data-slot="tabs-trigger" data-active>D</button></div>',
  line: '<div data-slot="tabs-list" data-variant="line"><button data-slot="tabs-trigger" data-active>E</button></div>',
}

test("Core paint scopes, interactive states, nested glass, forced-colors, and unthemed frames @smoke", async ({
  page,
  browserName,
}) => {
  const errors = attachErrorListeners(page)

  await page.setContent(
    "<style>@layer components,utilities;</style><style>" +
      css +
      "</style><style>@layer utilities{.local{background-image:none}}</style>" +
      Object.entries(items)
        .map(([k, v]) => v.replace(" ", " id=" + k + " "))
        .join("")
  )

  const set = async (k) =>
    page.evaluate((entries) => {
      for (const [name, v] of Object.entries(entries))
        document.documentElement.style.setProperty(
          "--tm-" + name + "-image",
          v === "none"
            ? "none"
            : v === null
              ? ""
              : "linear-gradient(" + v + "deg,red,blue)"
        )
    }, k)

  const check = async (k) => {
    for (const [name, v] of Object.entries(k)) {
      const i = await page
        .locator("#" + name)
        .evaluate((el) => getComputedStyle(el).backgroundImage)
      expect(
        v === null ? i === "none" : i.includes(v + "deg"),
        name + " expected " + v + " got " + i
      ).toBe(true)
    }
  }

  await set({ material: 1 })
  await check({
    card: 1,
    menu: 1,
    primary: 1,
    ghost: null,
    "group [aria-pressed=false]": null,
    "line button": null,
    "container input": null,
  })

  await set({
    surface: 2,
    card: 3,
    secondary: 4,
    "button-outline": 5,
    field: 6,
    input: 7,
    "input-group": 8,
    "native-select": 9,
    thumb: 10,
    "slider-thumb": 11,
    range: 12,
    progress: 13,
    selected: 14,
    "selected-toggle": 15,
    "selected-tab": 16,
  })
  await check({
    card: 3,
    menu: 2,
    dialog: 2,
    primary: 1,
    secondary: 4,
    outline: 5,
    field: 7,
    container: 8,
    textarea: 6,
    select: 6,
    native: 9,
    "switch span": 10,
    slider: 11,
    progress: 13,
    range: 12,
    "group [aria-pressed=true]": 14,
    "toggles button": 15,
    "tabs button": 16,
    "line button": null,
  })

  await set({
    "button-outline-hover": 17,
    "button-outline-pressed": 18,
    "selected-button": 19,
    card: "none",
    menu: null,
  })
  await check({ card: null, menu: 2, "group [aria-pressed=true]": 19 })
  await page.hover("#outline")
  await check({ outline: 17 })
  await page.mouse.down()
  await check({ outline: 18 })
  await page.mouse.up()
  await page.hover("#group [aria-pressed=false]")
  await check({ "group [aria-pressed=false]": null })
  await page.locator("#outline").evaluate((el) => el.classList.add("local"))
  await page.hover("#outline")
  await check({ outline: null })

  await set({
    dialog: 21,
    menu: 22,
    "button-secondary": 23,
    textarea: 24,
    select: 25,
    "switch-thumb": 26,
    "slider-range": 27,
    switch: 28,
  })
  await check({
    dialog: 21,
    menu: 22,
    secondary: 23,
    textarea: 24,
    select: 25,
    "switch span": 26,
    range: 27,
    switch: 28,
    slider: 11,
    progress: 13,
    native: 9,
    "container input": null,
  })

  for (const [id, rest] of [
    ["primary", 1],
    ["secondary", 23],
  ]) {
    await set({
      ["button-" + id + "-hover"]: 29,
      ["button-" + id + "-pressed"]: 30,
    })
    await page.hover("#" + id)
    await check({ [id]: 29 })
    await page.mouse.down()
    await check({ [id]: 30 })
    await page.mouse.up()
    await page.mouse.move(0, 0)
    await check({ [id]: rest })
    await page.locator("#" + id).evaluate((el) => {
      el.disabled = true
    })
    await page.hover("#" + id)
    await check({ [id]: rest })
  }

  await page.evaluate(() => {
    const card = document.getElementById("card")
    for (const id of [
      "group",
      "menu",
      "field",
      "textarea",
      "select",
      "native",
      "container",
    ])
      card.append(document.getElementById(id))
    const rule = document.documentElement.style
    for (const [name, size] of Object.entries({
      surface: 1,
      control: 2,
      finish: 3,
      card: 4,
      menu: 5,
      input: 6,
      textarea: 7,
      select: 8,
      "native-select": 9,
      "input-group": 10,
      "button-outline": 11,
      "button-secondary": 12,
    })) {
      rule.setProperty("--tm-" + name + "-filter", "blur(" + size + "px)")
      rule.setProperty("--tm-" + name + "-opacity", size + 20 + "%")
    }
  })

  for (const [id, n] of Object.entries({
    card: 4,
    dialog: 1,
    menu: 5,
    group: 3,
    field: 6,
    textarea: 7,
    select: 8,
    native: 9,
    container: 10,
    outline: 11,
    secondary: 12,
    "container input": 0,
  })) {
    const filter = await page
      .locator("#" + id)
      .evaluate((el) => getComputedStyle(el).backdropFilter)
    expect(filter, id).toBe(n ? "blur(" + n + "px)" : "none")
  }

  await page
    .locator("#card")
    .evaluate((el) => el.style.setProperty("--tm-input-filter", "initial"))
  expect(
    await page
      .locator("#field")
      .evaluate((el) => getComputedStyle(el).backdropFilter)
  ).toBe("blur(2px)")

  await set({ card: null })
  await check({ card: 2 })
  await set({ surface: null })
  await check({ card: 1 })
  await set({ material: null })
  await check({ card: null })

  if (browserName === "chromium") {
    await page.emulateMedia({ forcedColors: "active" })
    await check({ "tabs button": null, field: null, slider: null })
  }

  // Only core.css is loaded. No recipe should be needed for a plain frame.
  await page.emulateMedia({ forcedColors: "none" })
  await page.setContent(`<style>${css}</style>
    <style>:root {
      --primary: navy;
      --tm-card-radius: 24px;
      --tm-dialog-radius: 15px;
      --tm-finish-frame: block;
      --tm-title-rule-height: 6px;
    }</style>
    <div data-slot="card"><div data-slot="card-title">Title</div></div>
    <div data-slot="dialog-content"></div>
    <div data-slot="alert-dialog-content"></div>`)

  const panels = page.locator("body > div")
  const geometry = () =>
    panels.evaluateAll((els) =>
      els.map((el) => {
        const frame = getComputedStyle(el, "::after")
        return [frame.borderTopLeftRadius, frame.clipPath, frame.display]
      })
    )

  expect(await geometry()).toEqual([
    ["18px", "none", "block"],
    ["9px", "none", "block"],
    ["9px", "none", "block"],
  ])
  expect(
    await page
      .locator('[data-slot="card-title"]')
      .evaluate((el) => getComputedStyle(el, "::after").backgroundImage)
  ).toBe("none")

  await page.addStyleTag({
    content: `
    :root { --tm-finish-inset: 20px; }
    [data-slot="alert-dialog-content"] { --tm-dialog-frame: none; }`,
  })
  expect(await geometry()).toEqual([
    ["4px", "none", "block"],
    ["0px", "none", "block"],
    ["0px", "none", "none"],
  ])

  // Bare --tm-finish-cut without --tm-frame-shape: cut must not activate cut frames.
  await page.addStyleTag({
    content: `:root { --tm-finish-cut: 10px; }`,
  })
  expect(await geometry()).toEqual([
    ["4px", "none", "block"],
    ["0px", "none", "block"],
    ["0px", "none", "none"],
  ])

  await page.addStyleTag({
    content: `:root { --tm-frame-shape: cut; }`,
  })
  const cutGeometry = await geometry()
  expect(cutGeometry[0][1]).toMatch(/^polygon\(/)
  expect(cutGeometry[1][1]).toMatch(/^polygon\(/)
  expect(cutGeometry[2][2]).toBe("none")
  expect(errors, `Unexpected runtime errors:\n${errors.join("\n")}`).toEqual([])
})

test("Core Drawer popup Surface scoping and data-tm-surface override preservation @smoke", async ({
  page,
}) => {
  const errors = attachErrorListeners(page)

  await page.setContent(`<style>${css}</style>
    <style>
      :root {
        --tm-zone-page-surface: rgb(11, 12, 13);
        --tm-zone-page-border: rgb(14, 15, 16);
        --tm-zone-page-text: rgb(17, 18, 19);
        --tm-zone-dialog-surface: rgb(21, 22, 23);
        --tm-zone-dialog-border: rgb(24, 25, 26);
        --tm-zone-dialog-text: rgb(27, 28, 29);
        --tm-zone-card-surface: rgb(31, 32, 33);
        --tm-zone-card-border: rgb(34, 35, 36);
        --tm-zone-card-text: rgb(37, 38, 39);
      }
      .probe {
        background-color: var(--_tm-zone-surface);
        border: 1px solid var(--_tm-zone-border);
        color: var(--_tm-zone-text);
      }
    </style>
    <div id="drawer-default" data-slot="drawer-popup" class="probe">
      <div id="drawer-handle" data-slot="drawer-swipe-handle" class="probe"></div>
      <div id="drawer-default-content" data-slot="drawer-content" class="probe"></div>
    </div>
    <div id="drawer-card" data-slot="drawer-popup" data-tm-surface="card" class="probe">
      <div id="drawer-card-content" data-slot="drawer-content" class="probe"></div>
    </div>`)

  const readSurface = (id) =>
    page.locator(`#${id}`).evaluate((el) => {
      const style = getComputedStyle(el)
      return {
        surface: style.getPropertyValue("--_tm-zone-surface").trim(),
        border: style.getPropertyValue("--_tm-zone-border").trim(),
        text: style.getPropertyValue("--_tm-zone-text").trim(),
        bg: style.backgroundColor,
        borderColor: style.borderTopColor,
        color: style.color,
      }
    })

  const expectedDialog = {
    surface: "rgb(21, 22, 23)",
    border: "rgb(24, 25, 26)",
    text: "rgb(27, 28, 29)",
    bg: "rgb(21, 22, 23)",
    borderColor: "rgb(24, 25, 26)",
    color: "rgb(27, 28, 29)",
  }
  const expectedCard = {
    surface: "rgb(31, 32, 33)",
    border: "rgb(34, 35, 36)",
    text: "rgb(37, 38, 39)",
    bg: "rgb(31, 32, 33)",
    borderColor: "rgb(34, 35, 36)",
    color: "rgb(37, 38, 39)",
  }

  expect(await readSurface("drawer-default")).toEqual(expectedDialog)
  expect(await readSurface("drawer-handle")).toEqual(expectedDialog)
  expect(await readSurface("drawer-default-content")).toEqual(expectedDialog)
  expect(await readSurface("drawer-card")).toEqual(expectedCard)
  expect(await readSurface("drawer-card-content")).toEqual(expectedCard)

  expect(errors, `Unexpected runtime errors:\n${errors.join("\n")}`).toEqual([])
})
