import { expect, test, type Locator } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 900 },
})

test("Inspector field inheritance, separators, invalid state, focus rings, and preview/export isolation @smoke", async ({
  page,
}) => {
  const collector = attachErrorListeners(page)

  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()
  const section = (title: string) =>
    page.locator("aside .fold").filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    })
  const openSection = async (title: string) => {
    const trigger = section(title)
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }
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
  const preview = page.frameLocator("iframe").locator("#workspace")
  await preview.waitFor()
  const original = await style(preview, "borderTopColor")

  await openSection("Scale & Radius")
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
  await openSection("Shadows")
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
  collector.assertNoErrors()
})
