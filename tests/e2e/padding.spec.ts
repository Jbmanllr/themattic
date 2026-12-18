import { expect, test } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleFrames } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1250, height: 625 },
})

test("Input padding and addon gap axes across modes, fallbacks, zero padding, and Nova", async ({
  page,
}) => {
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")
  const scope = (label: string) =>
    page.getByRole("button", { name: label, exact: true }).click()

  const set = async (k: string, v: string | number) => {
    const box = page.locator("#tm-" + k)
    await box.fill(String(v))
    await box.press("Enter")
    await settleFrames(page)
  }

  const shape = async (padding: number, gap: number) => {
    await expect(async () => {
      const measured = await frame
        .locator(
          '.primitive-search, [data-specimen="Input group"], [data-specimen="Input"], [data-specimen="Textarea"]'
        )
        .evaluateAll((nodes) =>
          nodes.flatMap((node) =>
            Array.from(
              node.querySelectorAll<HTMLElement>(
                'input,textarea,[data-slot="input-group-addon"]'
              ),
              (e) => {
                const css = getComputedStyle(e)
                const side = e.dataset.align
                const wrap = e.closest('[data-slot="input-group"]')
                if (side && wrap) {
                  const outer = wrap.getBoundingClientRect()
                  const box = e.getBoundingClientRect()
                  const start = side !== "inline-end"
                  const edge = start
                    ? box.left -
                      outer.left -
                      parseFloat(getComputedStyle(wrap).borderLeftWidth)
                    : outer.right -
                      box.right -
                      parseFloat(getComputedStyle(wrap).borderRightWidth)
                  return [
                    side,
                    start ? css.paddingLeft : css.paddingRight,
                    edge,
                  ] as const
                }
                return [
                  e.getAttribute("aria-label") ?? "",
                  css.paddingLeft,
                  css.paddingRight,
                  Boolean(wrap?.querySelector('[data-align="inline-start"]')),
                  Boolean(wrap?.querySelector('[data-align="inline-end"]')),
                ] as const
              }
            )
          )
        )
      expect(measured.length).toBeGreaterThanOrEqual(12)
      for (const entry of measured) {
        if (entry.length === 3) {
          const [id, left, right] = entry
          expect(left, `${id} outer padding was ${left}`).toBe(padding + "px")
          expect(
            Math.abs(right),
            `${id} margin displaced the edge by ${right}`
          ).toBeLessThan(0.1)
        } else {
          const [id, left, right, start, end] = entry
          expect(left, `${id} left`).toBe((start ? gap : padding) + "px")
          expect(right, `${id} right`).toBe((end ? gap : padding) + "px")
        }
      }
    }).toPass()
  }

  const openScale = async () => {
    await scope("Foundations")
    const trigger = page.locator("aside .fold").filter({
      has: page.locator(".fold-title", { hasText: /^Scale & Radius$/ }),
    })
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }

  await page.goto("/primitives")
  await frame.getByRole("tab", { name: "Fields" }).click()
  await openScale()
  await set("field-padding", 8.5)
  await scope("Components")
  await scope("Inputs & Selects")
  await set("input-padding", 15.5)
  await shape(15.5, 5.25)
  await page
    .getByRole("slider", { name: "Padding slider", exact: true })
    .press("ArrowRight")
  await shape(16, 5.25)
  expect(((await page.locator("code.hint").textContent()) ?? "").trim()).toBe(
    "--tm-input-padding"
  )
  expect(
    await page
      .getByRole("slider", { name: "Addon gap slider", exact: true })
      .inputValue()
  ).toBe("5.25")
  await set("input-gap", 9)
  await shape(16, 9)
  await scope("light")
  await shape(16, 9)
  await openScale()
  await set("field-padding", 12)
  await shape(16, 9)
  await scope("Components")
  await page.locator('[title="Reset --tm-input-padding"]').click()
  await shape(12, 9)
  await set("input-padding", 0)
  await shape(0, 9)
  await pick(page, "Theme", "Nova")
  await shape(10, 6)

  collector.assertNoErrors()
})
