import { cn } from "cn"
import { expect, test, type Locator } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

// Exercise the exported Core package in standalone consumer.html without the Studio runtime.
for (const viewport of [
  { name: "desktop", width: 1440, height: 960 },
  { name: "mobile", width: 390, height: 844 },
] as const) {
  test(`Standalone consumer contextual surfaces, portals, fields, and cn local precedence (${viewport.name} ${viewport.width}x${viewport.height}) @smoke`, async ({
    page,
  }) => {
    const collector = attachErrorListeners(page)
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    })

    const first = (selector: string) => page.locator(selector).first()
    const copy = first('[aria-label="Copy workspace link"]')
    const secondary = first('[aria-label="Time range"] .tm-secondary')
    const card = first('[data-slot="card"]')
    const branch = first('[aria-label="Default branch"]')
    const workspace = first("#workspace")
    const away = () => page.mouse.move(0, 0)
    const bg = "backgroundColor"

    async function expectColor(locator: Locator, prop: string, key: string) {
      const result = await locator.evaluate(
        (el, { prop, key }) => {
          const ref = document.createElement("span")
          ref.style.color = "var(--" + key + ")"
          document.body.appendChild(ref)
          const color = getComputedStyle(ref).color
          const defined = getComputedStyle(ref)
            .getPropertyValue("--" + key)
            .trim()
          ref.remove()
          return {
            defined,
            color,
            actual: (getComputedStyle(el) as unknown as Record<string, string>)[
              prop
            ],
          }
        },
        { prop, key }
      )
      expect(result.defined, "Missing --" + key).toBeTruthy()
      expect(result.actual, `${prop} from --${key}`).toBe(result.color)
    }

    for (const mode of ["light", "dark"] as const) {
      await page.goto(`/consumer.html?${mode}`)
      await copy.waitFor()
      await page.addStyleTag({
        content: "* { transition:none!important; animation:none!important }",
      })
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThanOrEqual(0)

      await away()
      await expectColor(copy, bg, "tm-zone-page-control")
      await expectColor(card, bg, "tm-zone-card-surface")
      await expectColor(secondary, bg, "tm-zone-card-control")
      await expectColor(secondary, "color", "tm-zone-card-ink")
      await expectColor(branch, bg, "tm-zone-card-control")
      await expectColor(workspace, bg, "tm-zone-card-field")
      await expectColor(workspace, "borderTopColor", "tm-zone-card-field-edge")
      await workspace.hover()
      await expectColor(workspace, "borderTopColor", "tm-zone-card-field-hover")
      await secondary.hover()
      await expectColor(secondary, bg, "tm-zone-card-hover")
      await away()

      // A semantic wrapper may deliberately override an automatic slot.
      for (const name of ["sidebar", "selected", "tooltip"]) {
        await card.evaluate(
          (el, n) => el.setAttribute("data-tm-surface", n),
          name
        )
        await expectColor(secondary, bg, "tm-zone-" + name + "-control")
        await expectColor(card, bg, "tm-zone-" + name + "-surface")
      }
      await card.evaluate((el) => el.removeAttribute("data-tm-surface"))
      await expectColor(secondary, bg, "tm-zone-card-control")

      await branch.click()
      const menu = first('[data-slot="select-content"]')
      await menu.waitFor()
      await expectColor(menu, bg, "tm-zone-menu-surface")
      await expectColor(menu, "color", "tm-zone-menu-text")
      expect(
        await menu.evaluate((el) => Boolean(el.closest('[data-slot="card"]')))
      ).toBe(false)
      await page.keyboard.press("Escape")
      await menu.waitFor({ state: "hidden" })

      await page.getByRole("button", { name: "Invite", exact: true }).click()
      const dialog = first('[data-slot="dialog-content"]')
      await dialog.waitFor()
      await away()
      await expectColor(dialog, bg, "tm-zone-dialog-surface")
      await expectColor(first("#email"), bg, "tm-zone-dialog-field")
      await expectColor(
        dialog.getByRole("button", { name: "Cancel" }),
        bg,
        "tm-zone-dialog-control"
      )
      await page.keyboard.press("Escape")
      await dialog.waitFor({ state: "hidden" })

      // Family, component and per-instance overrides are independently removable.
      await page.addStyleTag({
        content:
          ":root { --tm-action-secondary-fill: #010203; --tm-action-secondary-hover: #040506; }",
      })
      await expectColor(secondary, bg, "tm-action-secondary-fill")
      await page.addStyleTag({
        content: ":root { --tm-button-secondary-fill: #070809; }",
      })
      await expectColor(secondary, bg, "tm-button-secondary-fill")
      const original = (await secondary.getAttribute("class")) ?? ""
      await secondary.evaluate(
        (el, cls) => el.setAttribute("class", cls),
        cn(original, "bg-green-600")
      )
      await expectColor(secondary, bg, "color-green-600")
      await secondary.hover()
      await expectColor(secondary, bg, "tm-action-secondary-hover")
      await secondary.evaluate(
        (el, cls) => el.setAttribute("class", cls),
        cn(original, "hover:bg-rose-600")
      )
      await expectColor(secondary, bg, "color-rose-600")
      await away()
      await expectColor(secondary, bg, "tm-button-secondary-fill")
    }

    collector.assertNoErrors()
  })
}
