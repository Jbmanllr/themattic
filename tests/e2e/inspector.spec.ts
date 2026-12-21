import type { Locator } from "@playwright/test"
import { expect, test } from "../helpers/fixtures.ts"
import { pick } from "../helpers/pickers.ts"
import {
  openComponent,
  openRawCss,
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

test("Mobile viewport two-step Escape exits ColorPanel CssColor, ColorPanel Measure, and RawCssField before closing the inspector drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/colors")
  await previewFrame(page).locator(".cd-sample").first().waitFor()
  await settleFrames(page)

  const toggleInspector = page.getByRole("button", {
    name: "Toggle inspector",
    exact: true,
  })
  const ensureDrawerOpen = async () => {
    if ((await page.locator(".shell.closed").count()) > 0) {
      await toggleInspector.click()
      await expect(page.locator(".shell:not(.closed)")).toBeVisible()
    }
  }

  // 1. ColorInputs.CssColor: Escape #1 cancels invalid edit, clears error, blurs input,
  //    keeps the mobile bottom-sheet open; Escape #2 closes drawer and restores focus.
  await ensureDrawerOpen()
  await page.getByRole("button", { name: "Base color", exact: true }).click()
  const baseCss = page.getByLabel("Base CSS", { exact: true })
  await baseCss.waitFor()
  const initialBaseCss = await baseCss.inputValue()
  await baseCss.click()
  await baseCss.fill("not-a-color")
  await expect(baseCss).toHaveAttribute("aria-invalid", "true")
  await expect(page.locator(".cp-css [role='alert']")).toBeVisible()
  await baseCss.press("Escape")
  await expect(baseCss).toHaveValue(initialBaseCss)
  await expect(baseCss).not.toHaveAttribute("aria-invalid", /.*/)
  await expect(page.locator(".cp-css [role='alert']")).toHaveCount(0)
  await expect(baseCss).not.toBeFocused()
  await expect(page.locator(".shell.closed")).toHaveCount(0)

  await page.keyboard.press("Escape")
  await expect(page.locator(".shell.closed")).toBeVisible()
  await expect(toggleInspector).toBeFocused()

  // 2. ColorInputs.Measure: Escape #1 cancels out-of-range edit, clears error, blurs input,
  //    keeps the mobile bottom-sheet open; Escape #2 closes drawer and restores focus.
  await ensureDrawerOpen()
  const contrast = page.getByLabel("Theme contrast", { exact: true })
  await contrast.waitFor()
  const initialContrast = await contrast.inputValue()
  await contrast.click()
  await contrast.fill("999")
  await expect(contrast).toHaveAttribute("aria-invalid", "true")
  await expect(page.locator(".cp-contrast [role='alert']")).toBeVisible()
  await contrast.press("Escape")
  await expect(contrast).toHaveValue(initialContrast)
  await expect(contrast).not.toHaveAttribute("aria-invalid", /.*/)
  await expect(page.locator(".cp-contrast [role='alert']")).toHaveCount(0)
  await expect(contrast).not.toBeFocused()
  await expect(page.locator(".shell.closed")).toHaveCount(0)

  await page.keyboard.press("Escape")
  await expect(page.locator(".shell.closed")).toBeVisible()
  await expect(toggleInspector).toBeFocused()

  // 3. RawCssField with retained invalid alert: Escape #1 clears retained invalid text
  //    and alert, blurs textarea, keeps drawer open; Escape #2 closes drawer and restores focus.
  await ensureDrawerOpen()
  await openComponent(page, "Menus & Dialogs", "Shadows")
  const shadowEditor = page.locator(".shadow-editor")
  await shadowEditor.waitFor()
  await openRawCss(page, shadowEditor)
  const rawCss = page.getByLabel("Shadow CSS", { exact: true })
  await rawCss.waitFor()
  const initialShadowCss = await rawCss.inputValue()
  await rawCss.fill("not a shadow")
  await rawCss.blur()
  await expect(rawCss).toHaveAttribute("aria-invalid", "true")
  await expect(rawCss).toHaveValue("not a shadow")
  await expect(shadowEditor.locator(".shadow-css [role='alert']")).toBeVisible()

  await rawCss.focus()
  await rawCss.press("Escape")
  await expect(rawCss).toHaveValue(initialShadowCss)
  await expect(rawCss).not.toHaveAttribute("aria-invalid", /.*/)
  await expect(shadowEditor.locator(".shadow-css [role='alert']")).toHaveCount(
    0
  )
  await expect(rawCss).not.toBeFocused()
  await expect(page.locator(".shell.closed")).toHaveCount(0)

  await page.keyboard.press("Escape")
  await expect(page.locator(".shell.closed")).toBeVisible()
  await expect(toggleInspector).toBeFocused()
})

test("Numeric measure inputs support ArrowUp/ArrowDown stepping with Shift/Alt modifiers, clamping, and Escape revert", async ({
  page,
}) => {
  await page.goto("/colors")
  await previewFrame(page).locator(".cd-sample").first().waitFor()
  await settleFrames(page)

  // ColorInputs.Measure: Theme contrast (min 50, max 150, step 1, Shift 10, Alt 0.1)
  const contrast = page.getByLabel("Theme contrast", { exact: true })
  await contrast.waitFor()
  await expect(contrast).toHaveValue("100")
  await contrast.focus()
  await contrast.press("ArrowUp")
  await expect(contrast).toHaveValue("101")
  await expect(contrast).toBeFocused()
  await contrast.press("Shift+ArrowUp")
  await expect(contrast).toHaveValue("111")
  await contrast.press("Alt+ArrowDown")
  await expect(contrast).toHaveValue("110.9")

  // Inclusive max/min clamping
  await contrast.fill("148")
  await contrast.press("Shift+ArrowUp")
  await expect(contrast).toHaveValue("150")
  await contrast.press("ArrowUp")
  await expect(contrast).toHaveValue("150")

  await contrast.fill("52")
  await contrast.press("Shift+ArrowDown")
  await expect(contrast).toHaveValue("50")
  await contrast.press("ArrowDown")
  await expect(contrast).toHaveValue("50")

  // ShadowEditor.Measure: Layer X (min -96, max 96, step 1, Shift 10, Alt 0.5)
  await openComponent(page, "Menus & Dialogs", "Shadows")
  const layerX = page.getByLabel("Layer X", { exact: true })
  await layerX.waitFor()
  const initialX = Number(await layerX.inputValue())
  await layerX.focus()
  await layerX.press("ArrowUp")
  await expect(layerX).toHaveValue(String(Number((initialX + 1).toFixed(5))))
  await layerX.press("Alt+ArrowUp")
  await expect(layerX).toHaveValue(String(Number((initialX + 1.5).toFixed(5))))
  await layerX.press("Shift+ArrowDown")
  await expect(layerX).toHaveValue(String(Number((initialX - 8.5).toFixed(5))))

  // Commit-on-blur/Enter parity: valid edit reverts cleanly on Escape without committing.
  const beforeEscape = await layerX.inputValue()
  await layerX.fill("-3.5")
  await layerX.press("Escape")
  await expect(layerX).toHaveValue(beforeEscape)
  await expect(layerX).not.toBeFocused()

  // Clamping at max/min bounds (-96..96)
  await layerX.focus()
  await layerX.fill("92")
  await layerX.press("Shift+ArrowUp")
  await expect(layerX).toHaveValue("96")
  await layerX.press("ArrowUp")
  await expect(layerX).toHaveValue("96")

  await layerX.fill("-92")
  await layerX.press("Shift+ArrowDown")
  await expect(layerX).toHaveValue("-96")
  await layerX.press("ArrowDown")
  await expect(layerX).toHaveValue("-96")
})
