import type { Locator } from "@playwright/test"
import { expect, test } from "../helpers/fixtures.ts"
import { pick } from "../helpers/pickers.ts"
import {
  openComponent,
  openSection,
  previewFrame,
  sectionTrigger,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 900 },
})

test("Inspector field inheritance, separators, invalid state, focus rings, and preview/export isolation @smoke", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()
  const tokens = (values: Record<string, string>) =>
    page.evaluate((entries) => {
      for (const [key, value] of Object.entries(entries)) {
        document.documentElement.style.setProperty("--" + key, value)
      }
    }, values)
  const style = (locator: Locator, property: keyof CSSStyleDeclaration) =>
    locator.evaluate(
      (node, key) => String(getComputedStyle(node)[key]),
      property
    )
  const field = async (
    target: Locator,
    expected: string,
    bottom = expected
  ) => {
    await expect.poll(() => style(target, "borderTopColor")).toBe(expected)
    await expect.poll(() => style(target, "borderBottomColor")).toBe(bottom)
  }
  const ring = async (target: Locator) => {
    await target.focus()
    expect(
      await target.evaluate((node) => node.matches(":focus-visible"))
    ).toBe(true)
    expect(await style(target, "boxShadow")).toMatch(/0px 0px 0px 2px/)
  }

  await page.goto("/")
  await page.addStyleTag({ content: "* { transition: none !important }" })
  const preview = previewFrame(page).locator("#workspace")
  await preview.waitFor()
  const original = await style(preview, "borderTopColor")

  await openSection(page, "Scale & Radius")
  const height = page.locator("#tm-control-height")
  const search = page.locator(".find")
  const input = "rgb(31, 76, 195)"
  const edge = "rgb(137, 52, 18)"
  const bottom = "rgb(9, 8, 7)"

  await tokens({
    input,
    border: "rgb(123, 123, 123)",
    radius: "0px",
    destructive: "rgb(240, 13, 61)",
  })
  await field(height, input)
  expect(await style(height, "borderRadius")).toBe("0px")
  expect(await style(page.locator("aside"), "borderLeftColor")).toBe(
    "rgb(123, 123, 123)"
  )

  await click("Find a token")
  await page.locator(".find input").blur()
  await field(search, input)
  await tokens({ "tm-field-border": edge, "tm-field-bottom-border": bottom })
  await field(search, edge, bottom)
  await click("Close token search")
  await field(height, edge, bottom)
  expect(await style(preview, "borderTopColor")).toBe(original)

  await page.keyboard.press("Tab")
  await ring(page.getByRole("button", { name: "Foundations", exact: true }))
  await click("Components")
  await click("Menus & Dialogs")
  await openSection(page, "Shadows")
  const x = page.getByLabel("Layer X", { exact: true })
  await field(x, edge, bottom)
  await field(page.getByLabel("Shadow target", { exact: true }), edge, bottom)
  await click("Add shadow layer")
  await page.getByRole("button", { name: /^Advanced · Raw CSS/ }).click()
  await field(page.getByLabel("Shadow CSS", { exact: true }), edge, bottom)
  await x.fill("invalid")
  expect(await x.getAttribute("aria-invalid")).toBe("true")
  await field(x, "rgb(240, 13, 61)")
  await x.press("Escape")
  await field(x, edge, bottom)
  await ring(page.getByRole("button", { name: "Select layer 2", exact: true }))

  await click("Export")
  const css =
    (await page.getByRole("dialog").locator("pre").textContent()) ?? ""
  expect(css).not.toContain(edge)
  expect(css).not.toContain(bottom)
  expect(css).not.toContain("--studio-")
})

test("Components tab measures length expressions on first click and expanded sections", async ({
  page,
}) => {
  await page.goto("/")
  await previewFrame(page).locator("#workspace").waitFor()

  // First click on Components lazy-loads ComponentsTab after the initial layout
  // pass; newly mounted [data-length] fields must still measure into sliders.
  await page.getByRole("button", { name: "Components", exact: true }).click()
  const buttonHeight = page.locator("#tm-button-height")
  const buttonPadding = page.locator("#tm-button-padding")
  await buttonHeight.waitFor()
  await expect
    .poll(() => page.locator('#studio-inspector [data-slot="slider"]').count())
    .toBeGreaterThanOrEqual(2)
  await expect(buttonHeight).toHaveAttribute("placeholder", /^\d+(?:\.\d+)?px$/)
  await expect(buttonPadding).toHaveAttribute(
    "placeholder",
    /^\d+(?:\.\d+)?px$/
  )

  // Expanding a collapsed section after a mode change measures newly mounted
  // calc()/var() fields immediately without requiring a second interaction.
  await openComponent(page, "Cards")
  const cardSpace = page.locator("#tm-card-space")
  await cardSpace.waitFor()
  await sectionTrigger(page, "Layout & Border").click()
  await cardSpace.waitFor({ state: "hidden" })
  await page.getByRole("button", { name: "light", exact: true }).click()
  await openSection(page, "Layout & Border")
  await expect(cardSpace).toHaveAttribute("placeholder", /^\d+(?:\.\d+)?px$/)
  await expect(
    cardSpace.locator("..").locator('[data-slot="slider"]')
  ).toBeVisible()
})

test("Escape in non-color TokenField, Sizing Metric, and GradientEditor Value cancels only the field edit", async ({
  page,
}) => {
  await page.goto("/")
  await previewFrame(page).locator("#workspace").waitFor()

  // Non-color TokenField in SearchPanel must not close Token Search on Escape.
  await page.getByRole("button", { name: "Find a token", exact: true }).click()
  const searchInput = page.getByRole("textbox", { name: "Find a token" })
  await searchInput.fill("radius")
  const radius = page.locator("#radius")
  await radius.waitFor()
  const initialRadius = await radius.inputValue()
  await radius.click()
  await radius.fill("99px")
  await radius.press("Escape")
  await expect(searchInput).toBeVisible()
  await expect(radius).toHaveValue(initialRadius)
  await page
    .getByRole("button", { name: "Close token search", exact: true })
    .click()

  // Sizing.Metric and GradientEditor.Value in the mobile drawer must not close
  // the inspector drawer when cancelling an edit with Escape.
  await page.setViewportSize({ width: 700, height: 800 })
  await settleFrames(page)
  if ((await page.locator(".shell.closed").count()) > 0) {
    await page
      .getByRole("button", { name: "Toggle inspector", exact: true })
      .click()
  }
  await openSection(page, "Scale & Radius")
  const scaleInput = page.locator("#tm-scale")
  await scaleInput.waitFor()
  await scaleInput.click()
  await scaleInput.fill("115")
  await scaleInput.press("Escape")
  await expect(page.locator(".shell.closed")).toHaveCount(0)
  await expect(scaleInput).toHaveValue("100%")

  await openSection(page, "Materials & Elevation")
  await page.getByRole("button", { name: "Add gradient", exact: true }).click()
  const angleInput = page.getByRole("textbox", {
    name: "Gradient angle",
    exact: true,
  })
  await angleInput.waitFor()
  await angleInput.click()
  await angleInput.fill("45deg")
  await angleInput.press("Escape")
  await expect(page.locator(".shell.closed")).toHaveCount(0)
  await expect(angleInput).toHaveValue("135deg")
})

test("--tm-field-focus-edge is a mode-isolated color token and dark-owned light edits do not appear as Dark Modified-only ghosts", async ({
  page,
}) => {
  await page.goto("/")
  await previewFrame(page).locator("#workspace").waitFor()

  await page.getByRole("button", { name: "light", exact: true }).click()
  await page.getByRole("button", { name: "Find a token", exact: true }).click()
  const searchInput = page.getByRole("textbox", { name: "Find a token" })
  await searchInput.fill("tm-field-focus-edge")
  const focusEdge = page.locator(".color-line #tm-field-focus-edge")
  await expect(focusEdge).toBeVisible()
  await focusEdge.click()
  await focusEdge.fill("#ff0000")
  await focusEdge.press("Enter")

  await page.getByRole("button", { name: "dark", exact: true }).click()
  const modifiedChip = page.getByRole("button", { name: /^Modified only/ })
  await modifiedChip.click()
  await expect(page.locator("#tm-field-focus-edge")).toHaveCount(0)

  // Dark-owned non-color tokens (e.g. Nova's --tm-switch-off-opacity) edited in
  // Light mode must not appear as ghost items in Dark "Modified only".
  await pick(page, "Theme", "Nova")
  await modifiedChip.click()
  await page.getByRole("button", { name: "light", exact: true }).click()
  await searchInput.fill("tm-switch-off-opacity")
  const switchOpacity = page.locator("#tm-switch-off-opacity")
  await switchOpacity.waitFor()
  await switchOpacity.click()
  await switchOpacity.fill("50%")
  await switchOpacity.press("Enter")

  await page.getByRole("button", { name: "dark", exact: true }).click()
  await modifiedChip.click()
  await expect(page.locator("#tm-switch-off-opacity")).toHaveCount(0)
})
