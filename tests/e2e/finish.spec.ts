import { expect, test, type Locator } from "@playwright/test"
import { pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleNode } from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 910 },
  reducedMotion: "reduce",
})

test("Prisme, Écrin, and Bitmap motifs, inset frames, ornaments, grouped shadows, and media fallbacks", async ({
  page,
  browserName,
}) => {
  test.setTimeout(150_000)
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")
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
  const openFoundations = async (title: string) => {
    await click("Foundations")
    await openSection(title)
  }
  const openComponent = async (family: string, title?: string) => {
    await click("Components")
    await page.locator(".component-pill").filter({ hasText: family }).click()
    if (title) await openSection(title)
  }
  const group = frame.locator('[data-slot="button-group"]').first()
  const card = frame.locator('[data-slot="card"]').first()
  const style = (
    node: Locator,
    prop: keyof CSSStyleDeclaration,
    pseudo: string | null = null
  ) =>
    node.evaluate(
      (el, [k, p]) =>
        String(
          getComputedStyle(el, p as string | null)[
            k as keyof CSSStyleDeclaration
          ]
        ),
      [prop, pseudo] as const
    )
  const settled = () => settleNode(card)
  const edit = async (key: string, v: string) => {
    const input = page.locator("#tm-" + key)
    await input.fill(v)
    await input.press("Enter")
    await settled()
  }

  await page.goto("/motifs")
  await group.waitFor()
  for (const theme of ["Prisme", "Écrin", "Bitmap"]) {
    await pick(page, "Theme", theme)
    for (const mode of ["light", "dark"] as const) {
      await click(mode)
      await frame
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      await settled()
      expect(await frame.locator(".motif-art > svg").count()).toBe(4)

      for (const [position, align] of [
        ["Top left", "start"],
        ["Center", "center"],
        ["Bottom right", "end"],
      ] as const) {
        await frame.getByLabel(position, { exact: true }).click()
        expect(
          await frame
            .locator(".motif-art")
            .evaluateAll((items) =>
              items.map((el) => getComputedStyle(el).alignItems)
            )
        ).toEqual(Array(4).fill(align))
      }

      for (const title of ["Waves", "Folds", "Orbs", "Flutes"]) {
        const buttons = frame
          .getByRole("group", { name: title, exact: true })
          .getByRole("button")
        expect(await buttons.count()).toBe(3)
        const area = frame.locator(".motif-art").filter({
          has: frame.getByRole("group", { name: title, exact: true }),
        })
        const art = area.locator(":scope > svg")
        const before = await art.innerHTML()
        await buttons.last().click()
        expect(await buttons.last().getAttribute("aria-pressed")).toBe("true")
        expect(await art.innerHTML()).not.toBe(before)

        const open = () =>
          frame.getByRole("button", { name: title + " options" }).click()
        await open()
        const menu = frame.getByRole("menu")
        await menu.waitFor()
        if (theme === "Prisme") {
          expect(await style(menu, "backdropFilter")).toMatch(/blur\(13px\)/)
        }
        await frame.getByText("Flip horizontally", { exact: true }).click()
        expect(await style(art, "scale")).toMatch(/-1/)
        await page.keyboard.press("Escape")
        await menu.waitFor({ state: "hidden" })
        await open()
        await frame.getByText("Reset", { exact: true }).click()
        await menu.waitFor({ state: "hidden" })
        expect(await art.innerHTML()).toBe(before)
        expect(await buttons.nth(1).getAttribute("aria-pressed")).toBe("true")
      }

      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 910 })
        await settled()
        expect(
          await frame
            .locator(".motifs")
            .evaluate((el) => [
              el.scrollWidth - el.clientWidth,
              ...Array.from(el.querySelectorAll(".motif-art"), (n) =>
                Math.max(0, n.scrollWidth - n.clientWidth)
              ),
            ]),
          `${theme} ${width}`
        ).toEqual([0, 0, 0, 0, 0])
      }
    }
  }

  await pick(page, "Theme", "Prisme")
  await click("Overview")
  await frame.locator(".workspace").waitFor()
  await settled()
  const action = frame.locator('[data-slot="card-action"]').first()
  expect(await style(action, "backgroundImage", "::before")).toMatch(
    /radial-gradient/
  )
  expect(await style(group, "backdropFilter")).toMatch(/blur\(13px\)/)

  await openComponent("Segmented", "Material & Glass")
  await edit("finish-blur", "7")
  expect(await style(group, "backdropFilter")).toMatch(/7px/)
  await click("Undo")
  await settled()
  expect(await style(group, "backdropFilter")).toMatch(/13px/)
  await click("Redo")
  await settled()
  expect(await style(group, "backdropFilter")).toMatch(/7px/)
  await click("Reset --tm-finish-blur")
  await settled()
  expect(await style(group, "backdropFilter")).toMatch(/13px/)

  await openComponent("Cards", "Frames & Ornaments")
  await pick(page, "Header art", "Off")
  await settled()
  expect(await style(action, "backgroundImage", "::before")).toBe("none")
  await click("Reset --tm-action-image")

  if (browserName === "chromium") {
    const session = await page.context().newCDPSession(page)
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    })
    await settled()
    expect(await style(group, "backdropFilter")).toBe("none")
    expect(await style(group, "backgroundColor")).not.toMatch(/rgba/)
    await session.send("Emulation.setEmulatedMedia", { features: [] })
    await page.emulateMedia({ forcedColors: "active" })
    await settled()
    expect(await style(group, "backdropFilter")).toBe("none")
    expect(await style(action, "display", "::before")).toBe("none")
    await page.emulateMedia({ forcedColors: "none" })
  }

  await openComponent("Segmented", "Shadows")
  await pick(page, "Shadow target", "Grouped choices")
  expect(await page.locator(".shadow-row").count()).toBe(4)
  const initial = await style(group, "boxShadow")
  await page.getByRole("checkbox", { name: "Inset shadow" }).click()
  await settled()
  expect(await style(group, "boxShadow")).not.toBe(initial)
  await click("Reset --tm-segment-shadow")
  await settled()
  expect(await style(group, "boxShadow")).toBe(initial)

  await openComponent("Cards", "Frames & Ornaments")
  await click("dark")
  const frameStyle = (key: keyof CSSStyleDeclaration) =>
    style(card, key, "::after")
  const shape = async (label: string) => {
    await pick(page, "Frame shape", label)
    await settled()
  }
  await pick(page, "Inset frame", "On")
  await settled()
  expect(await frameStyle("clipPath")).toBe("none")
  expect(await frameStyle("borderTopLeftRadius")).toBe("18px")
  await edit("finish-inset", "9")
  expect(await frameStyle("borderTopLeftRadius")).toBe("15px")
  await shape("Square")
  expect(await frameStyle("borderTopLeftRadius")).toBe("0px")
  await shape("Rounded")
  await edit("frame-radius", "11")
  expect(await frameStyle("borderTopLeftRadius")).toBe("11px")
  await pick(page, "Stroke style", "Dashed")
  await edit("frame-opacity", "65")
  expect(await frameStyle("borderTopStyle")).toBe("dashed")
  expect(await frameStyle("opacity")).toBe("0.65")
  await pick(page, "Card frame", "Off")
  await settled()
  expect(await frameStyle("display")).toBe("none")
  await pick(page, "Card frame", "Inherit")
  await settled()
  expect(await frameStyle("display")).toBe("block")
  await pick(page, "Stroke style", "Solid")
  await shape("Cut")
  await edit("finish-cut", "10")
  expect(await frameStyle("clipPath")).toMatch(/^polygon/)
  await shape("Auto")
  expect(await frameStyle("clipPath")).toBe("none")
  await pick(page, "Stroke style", "Dashed")
  await page.getByRole("button", { name: /^Frame gradient/ }).click()
  await pick(page, "Lighting", "Gloss")
  await settled()
  expect(await frameStyle("backgroundImage")).toMatch(/linear-gradient/)
  expect(await frameStyle("maskImage")).not.toBe("none")
  await shape("Cut")
  expect(await frameStyle("clipPath")).toMatch(/^polygon/)
  expect(await frameStyle("backgroundImage")).toMatch(/linear-gradient/)
  expect(await frameStyle("backgroundColor")).toBe("rgba(0, 0, 0, 0)")
  await shape("Auto")
  await click("light")
  await settled()
  expect(await frameStyle("display")).toBe("none")
  await click("dark")
  await settled()
  expect(await frameStyle("borderTopLeftRadius")).toBe("15px")

  await pick(page, "Theme", "Écrin")
  await settled()
  const geometry = () =>
    card.evaluate((el) => {
      const node = el as HTMLElement
      return [
        node.offsetWidth,
        node.offsetHeight,
        getComputedStyle(node).boxShadow,
      ]
    })
  const box = await geometry()
  expect(await style(card, "clipPath", "::after")).toMatch(/^polygon/)
  await edit("finish-inset", "10")
  expect(await style(card, "top", "::after")).toBe("10px")
  await pick(page, "Inset frame", "Off")
  await settled()
  expect(await style(card, "display", "::after")).toBe("none")
  expect(await geometry()).toEqual(box)

  await pick(page, "Theme", "Bitmap")
  await settled()
  expect(await style(frame.locator("body"), "backgroundImage")).toMatch(
    /conic-gradient/
  )
  await openFoundations("Materials & Elevation")
  await pick(page, "Page texture", "Off")
  await settled()
  expect(await style(frame.locator("body"), "backgroundImage")).toBe("none")
  await openComponent("Cards", "Frames & Ornaments")
  await edit("title-rule-height", "8")
  expect(
    await style(
      frame.locator('[data-slot="card-title"]').first(),
      "height",
      "::after"
    )
  ).toBe("8px")

  await pick(page, "Theme", "Folio")
  await settled()
  expect(await style(card, "borderLeftWidth", "::before")).toBe("3px")
  await pick(page, "Theme", "Velocity")
  await settled()
  expect(await style(card, "borderTopWidth", "::before")).toBe("3px")
  await pick(page, "Theme", "Linear")
  await settled()
  expect(await style(card, "borderTopWidth", "::before")).toBe("0px")
  expect(await style(card, "display", "::after")).toBe("none")
  expect(await style(group, "backdropFilter")).toBe("none")

  collector.assertNoErrors()
})
