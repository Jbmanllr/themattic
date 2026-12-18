import { readdirSync, writeFileSync } from "node:fs"
import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test"
import { options, pick } from "../helpers/pickers.ts"
import { attachErrorListeners, settleNode } from "../helpers/studio.ts"

const themes = [
  "Clay",
  "Relief",
  "Studio",
  "Glass",
  "Liquid",
  "Écrin",
  "Prisme",
  "Bitmap",
] as const

const desktop = { width: 1500, height: 940 }

const modules = readdirSync(
  new URL("../../src/components/ui/", import.meta.url)
)
  .filter((s) => s.endsWith(".tsx"))
  .map((s) => s.slice(0, -4))

// Let the browser resolve LCH and composite alpha. Measures text against its
// local stack of CSS fills, not images, filters or the stroke of the glyphs.
function measure(nodes: Element[]) {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!
  const luminance = () => {
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data.slice(0, 3)
    return [r!, g!, b!]
      .map((n) => n / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i]!, 0)
  }
  const paint = (color: string) => {
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
  }
  const ratios: Array<{
    name: string | undefined
    slot: string | undefined
    text: string
    ratio: number
    min: number
    ink: string
  }> = []
  const overflow: Array<[string | undefined, string | undefined, number]> = []
  const slots = new Set<string>()

  for (const root of nodes) {
    const rootEl = root as HTMLElement
    const name =
      (rootEl.closest("[data-specimen]") as HTMLElement | null)?.dataset
        .specimen || rootEl.dataset.slot
    for (const raw of [root, ...root.querySelectorAll("*")]) {
      const el = raw as HTMLElement
      const rect = el.getBoundingClientRect()
      if (
        !rect.width ||
        !rect.height ||
        el.closest(".sr-only, figcaption, [hidden]")
      )
        continue
      if (el.dataset.slot) slots.add(el.dataset.slot)
      if (
        el.matches(
          ".primitive-examples,button,[data-slot=badge],[data-slot=card-title]"
        ) &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        overflow.push([name, el.dataset.slot, el.scrollWidth - el.clientWidth])
      }
      const bar = el.matches(".recharts-bar-rectangle path")
      const thumb = el.matches("[data-slot=switch-thumb]")
      const icon =
        el.matches("button[aria-label] > svg") &&
        [
          "Icon button",
          "Toggle",
          "Toggle group",
          "Button group",
          "Input group button",
        ].includes(name ?? "")
      const graphic = bar || thumb || icon
      if (
        el.closest(":disabled, [aria-disabled=true], [data-disabled]") ||
        (!graphic && el.closest("[aria-hidden=true]"))
      )
        continue
      const labelEl = el as HTMLLabelElement
      if (
        labelEl.htmlFor &&
        document
          .getElementById(labelEl.htmlFor)
          ?.matches(":disabled, [aria-disabled=true]")
      )
        continue
      const placeholder = el.matches(":placeholder-shown")
      let text: string
      if (bar) text = "Bar"
      else if (thumb) text = "Thumb"
      else if (icon) text = el.parentElement?.getAttribute("aria-label") ?? ""
      else if (el.matches("input,textarea,select")) {
        const inputEl = el as HTMLInputElement
        text = inputEl.value || inputEl.placeholder
      } else {
        text = Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent ?? "")
          .join("")
          .trim()
      }
      if (!text || el.matches("input[type=range], [data-slot=input-otp]"))
        continue
      const style = getComputedStyle(el, placeholder ? "::placeholder" : null)
      if (style.visibility !== "visible") continue
      const layers: CSSStyleDeclaration[] = []
      for (
        let n: Element | null = thumb ? el.parentElement : el;
        n;
        n = n.parentElement
      ) {
        layers.unshift(getComputedStyle(n))
      }
      if (layers.some((s) => s.opacity === "0")) continue
      paint("white")
      for (const layer of layers) paint(layer.backgroundColor)
      const bg = luminance()
      context.globalAlpha = layers.reduce(
        (a, s) => a * Number(s.opacity),
        placeholder ? Number(style.opacity) : 1
      )
      const ink = bar
        ? style.fill
        : thumb
          ? style.backgroundColor
          : icon
            ? style.stroke
            : style.color
      paint(ink)
      context.globalAlpha = 1
      const fg = luminance()
      const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)
      const large =
        parseFloat(style.fontSize) >=
        (Number(style.fontWeight) >= 700 ? 18.67 : 24)
      ratios.push({
        name,
        slot: (el.closest("[data-slot]") as HTMLElement | null)?.dataset.slot,
        text,
        ratio,
        min: graphic || large ? 3 : 4.5,
        ink,
      })
    }
  }
  return { slots: [...slots], overflow, ratios }
}

type MeasureResult = ReturnType<typeof measure>

interface AuditResult {
  theme: string
  mode: string
  layouts: Array<{
    width: number
    groups: string[]
    rows: Array<[string | undefined, number]>
    samples: Array<
      [string | undefined, string | undefined, number, number, string]
    >
    scroll: number
    overflow: Array<string | undefined>
    images: string[]
  }>
  portals: Array<{
    slot: string | undefined
    fill: string
    portal: boolean
    visible: boolean
    box: unknown
  }>
  checks: MeasureResult[]
  components?: string[]
}

test.describe.configure({ mode: "parallel" })

test.use({
  viewport: desktop,
  reducedMotion: "reduce",
})

async function auditDirectionPreset({
  page,
  testInfo,
  theme,
}: {
  page: Page
  testInfo: TestInfo
  theme: (typeof themes)[number]
}) {
  test.setTimeout(240_000)
  const collector = attachErrorListeners(page)
  const frame = page.frameLocator("iframe")
  const row = (name: string) =>
    frame.locator('[data-specimen="' + name + '"] .primitive-examples')

  const auditErrors: unknown[] = []
  const results: AuditResult[] = []

  async function inventory() {
    const list = frame.locator(".primitive-list")
    await settleNode(list)
    const layout = await list.evaluate((root) => {
      const rows = [...root.querySelectorAll<HTMLElement>("[data-specimen]")]
      const samples = rows.flatMap((r) =>
        [...r.querySelectorAll<HTMLElement>("[data-example]")].map((sample) => {
          const { width, height } = sample
            .querySelector(".primitive-example")!
            .getBoundingClientRect()
          return [
            r.dataset.specimen,
            sample.dataset.example,
            width,
            height,
            sample.querySelector(".primitive-measure")!.textContent ?? "",
          ] as [string | undefined, string | undefined, number, number, string]
        })
      )
      return {
        width: innerWidth,
        groups: [...root.querySelectorAll(".primitive-heading")].map(
          (e) => e.textContent ?? ""
        ),
        rows: rows.map(
          (r) =>
            [
              r.dataset.specimen,
              r.querySelector(".primitive-examples")!.getBoundingClientRect()
                .height,
            ] as [string | undefined, number]
        ),
        samples,
        scroll: Math.max(
          ...[
            document.documentElement,
            root.parentElement!,
            document.querySelector(".demo-surface")!,
          ].map((el) => el.scrollWidth - el.clientWidth)
        ),
        overflow: rows
          .filter((r) => {
            const el = r.querySelector(".primitive-examples")!
            return el.scrollWidth > el.clientWidth + 1
          })
          .map((r) => r.dataset.specimen),
        images: [...root.querySelectorAll("img")]
          .filter((img) => !img.naturalWidth)
          .map((img) => img.alt),
      }
    })
    expect(layout.groups).toHaveLength(7)
    expect(layout.rows).toHaveLength(52)
    expect(layout.samples).toHaveLength(47)
    for (const [name, h] of layout.rows)
      expect(h, String(name)).toBeGreaterThan(18)
    for (const [name, size, w, h, reported] of layout.samples) {
      expect(
        w > 0 && h > 0 && Math.abs(parseFloat(reported) - h) < 0.01,
        JSON.stringify([name, size, w, h, reported])
      ).toBe(true)
      if (name === "Icon button") expect(w, String(size)).toBe(h)
    }
    expect(layout.images).toEqual([])
    return layout
  }

  async function interactions(result: AuditResult) {
    const check = async (el: Locator) => {
      await settleNode(el)
      result.checks.push(await el.evaluateAll(measure))
    }
    const label = (name: string) => frame.getByLabel(name, { exact: true })
    const slot = (name: string, k: string) =>
      row(name).locator('[data-slot="' + k + '"]')
    const click = async (name: string, text: string) =>
      row(name).getByText(text, { exact: true }).click()
    const state = async (el: Locator, key: string, value: string | boolean) =>
      expect(await el.getAttribute("aria-" + key)).toBe(String(value))

    for (const [name, count] of [
      ["Button states", 2],
      ["Button group", 1],
      ["Toggle", 1],
      ["Input", 1],
      ["Switch", 1],
      ["Checkbox", 1],
      ["Radio group", 1],
    ] as const) {
      const disabled = row(name).locator(
        "[data-slot]:is(:disabled,[aria-disabled=true])"
      )
      expect(await disabled.count(), name).toBe(count)
      for (const el of await disabled.all()) {
        expect(await el.isDisabled(), name).toBe(true)
        expect(
          await el.evaluate(
            (e) =>
              (e as HTMLElement).tabIndex >= 0 &&
              !(e as HTMLButtonElement).disabled
          ),
          name
        ).toBe(false)
      }
    }

    for (const variant of await row("Button variants")
      .locator("button")
      .all()) {
      const metrics = () =>
        variant.evaluate((e) => {
          const el = e as HTMLElement
          const s = getComputedStyle(el)
          return {
            size: [el.offsetWidth, el.offsetHeight],
            paint: [
              s.backgroundColor,
              s.color,
              s.textDecorationLine,
              s.borderColor,
              s.boxShadow,
            ],
          }
        })
      const rest = await metrics()
      await variant.hover()
      await check(variant)
      const hover = await metrics()
      expect(hover.size).toEqual(rest.size)
      if ((await variant.textContent()) === "Link") {
        expect(hover.paint[2]).toBe("underline")
      } else {
        expect(hover.paint, (await variant.innerText()) + " hover").not.toEqual(
          rest.paint
        )
      }
      await variant.click()
      await state(variant, "current", true)
      await check(row("Button"))
      await check(row("Icon button"))
    }
    await click("Button variants", "Default")
    await click("Button states", "Continue")
    await row("Button states").getByText("Done").waitFor()
    await click("Button group", "Save")
    await click("Button group", "Clear")
    await label("Bold default").click()
    await state(label("Bold default"), "pressed", true)
    const aligned = label("Text alignment default outline").getByLabel(
      "Align center"
    )
    await aligned.click()
    await state(aligned, "pressed", true)

    const input = label("Your name")
    await input.focus()
    await page.keyboard.press("Shift+Tab")
    await page.keyboard.press("Tab")
    await settleNode(input)
    expect(
      await input.evaluate(
        (e) =>
          e.matches(":focus-visible") &&
          parseFloat(getComputedStyle(e).outlineWidth) > 0
      ),
      "Missing keyboard indicator"
    ).toBe(true)
    await check(input)
    await input.fill("Atlas")
    expect(await input.inputValue()).toBe("Atlas")
    await label("Clear projects").click()
    expect(await label("Clear projects").isDisabled()).toBe(true)
    await label("Notes").fill("Atlas")
    await row("Textarea").getByText("5/120").waitFor()
    await label("Project key").fill("abc")
    await state(label("Project key"), "invalid", false)
    await check(row("Field & label"))
    await label("Sample code").click()
    await label("Sample code").press("ArrowRight")
    await label("Sample code").press("ArrowRight")
    await label("Sample code").pressSequentially("12")
    expect(await label("Sample code").inputValue()).toBe("4212")

    async function portal(
      trigger: Locator | null,
      kind: string,
      choice?: (popup: Locator) => Promise<void>
    ) {
      const popup = frame.locator(
        '[data-demo][data-slot="' + kind + '"]:visible'
      )
      if (kind === "tooltip-content" || kind === "hover-card-content") {
        await trigger!.hover()
      } else if (trigger) {
        await trigger.click({
          button: kind === "context-menu-content" ? "right" : "left",
        })
      }
      await popup.waitFor()
      await check(popup)
      const surface = await popup.evaluate((e) => {
        const el = e as HTMLElement
        const box = el.getBoundingClientRect()
        return {
          slot: el.dataset.slot,
          fill: getComputedStyle(el).backgroundColor,
          portal: !el.closest("#root"),
          visible:
            box.left >= -1 &&
            box.right <= innerWidth + 1 &&
            box.top >= -1 &&
            box.bottom <= innerHeight + 1,
          box: box.toJSON(),
        }
      })
      result.portals.push(surface)
      expect(surface.portal && surface.visible, JSON.stringify(surface)).toBe(
        true
      )
      if (choice) await choice(popup)
      if (
        !choice ||
        [
          "menubar-content",
          "dropdown-menu-content",
          "context-menu-content",
        ].includes(kind)
      ) {
        await page.keyboard.press("Escape")
        await page.mouse.move(1, 1)
      }
      await popup.waitFor({ state: "hidden" })
    }

    const choose = (text: string) => async (popup: Locator) => {
      const target = popup.getByText(text, { exact: true })
      await target.hover()
      await check(target)
      await target.click()
    }

    for (const size of ["sm", "default"]) {
      const role = label("Role " + size)
      await portal(role, "select-content", choose("Viewer"))
      expect(await role.innerText()).toBe("Viewer")
      const native = label("Native role " + size)
      await native.selectOption("Owner")
      expect(await native.inputValue()).toBe("Owner")
    }
    const team = label("Find team")
    await team.fill("Res")
    await portal(null, "combobox-content", choose("Research"))
    expect(await team.inputValue()).toBe("Research")
    await portal(slot("Calendar", "popover-trigger"), "popover-content", (p) =>
      p.locator("button[data-day]").nth(10).click()
    )
    expect(await row("Calendar").innerText()).not.toMatch(/Pick date/)

    for (const [name, role] of [
      ["Switch", "switch"],
      ["Checkbox", "checkbox"],
      ["Radio group", "radio"],
    ] as const) {
      const target = row(name).getByRole(role).nth(1)
      const old = await target.getAttribute("aria-checked")
      await target.click()
      await state(target, "checked", old !== "true")
      await check(row(name))
    }
    const sliders = await row("Slider").getByRole("slider").all()
    expect(sliders).toHaveLength(3)
    for (const slider of sliders) {
      const value = Number(await slider.inputValue())
      await slider.press("ArrowRight")
      expect(Number(await slider.inputValue())).toBe(value + 1)
    }

    for (const tab of await row("Tabs")
      .getByRole("tab", { name: "Private" })
      .all()) {
      await tab.click()
      await state(tab, "selected", true)
    }
    expect(await row("Tabs").getByText("4 files").count()).toBe(2)
    await check(row("Tabs"))
    for (const [name, text] of [
      ["Sidebar button", "Archive"],
      ["Sidebar submenu", "Sent"],
    ] as const) {
      await click(name, text)
      await state(
        row(name).getByRole("button", { name: text }),
        "pressed",
        true
      )
    }
    await label("Page 3").click()
    await state(label("Page 3"), "current", "page")
    await click("Accordion", "Shared files")
    await row("Accordion")
      .getByText("8 files accessible to the team.")
      .waitFor()
    await click("Accordion", "Details")
    await row("Accordion").getByText("12 files · 36 MB").waitFor()
    await portal(
      slot("Breadcrumb", "navigation-menu-trigger"),
      "navigation-menu-content",
      choose("Orbit")
    )
    expect(await slot("Breadcrumb", "breadcrumb-page").innerText()).toBe(
      "Orbit"
    )
    await portal(
      slot("Menubar", "menubar-trigger").first(),
      "menubar-content",
      choose("List")
    )

    for (const key of ["tooltip", "hover-card", "popover"]) {
      await portal(slot("Hints", key + "-trigger"), key + "-content")
    }
    for (const [key, text] of [
      ["dropdown-menu", "Orbit"],
      ["context-menu", "Meridian"],
      ["dialog", "Atlas"],
    ] as const) {
      await portal(
        slot("Menus", key + "-trigger"),
        key + "-content",
        choose(text)
      )
      expect(await row("Menus").locator("output").innerText()).toBe(text)
    }
    for (const key of ["dialog", "sheet", "drawer"]) {
      await portal(
        slot("Dialog & sheet", key + "-trigger"),
        key === "drawer" ? "drawer-popup" : key + "-content"
      )
    }
    for (const size of ["sm", "default"]) {
      await portal(
        label("Open " + size + " alert dialog"),
        "alert-dialog-content",
        choose("Star")
      )
    }

    const handle = slot("Resizable", "resizable-handle")
    const panel = slot("Resizable", "resizable-panel").first()
    const before = (await panel.boundingBox())!
    await handle.press("ArrowRight")
    await settleNode(handle)
    expect((await panel.boundingBox())!.width).toBeGreaterThan(before.width)
    const area = slot("ScrollArea", "scroll-area-viewport")
    expect(
      await area.evaluate((e) => {
        e.scrollTop = e.scrollHeight
        return e.scrollTop > 0
      })
    ).toBe(true)
  }

  await page.goto("/primitives")
  await row("Button").waitFor()
  const available = await options(page, "Theme")
  expect(themes.filter((t) => !available.includes(t))).toEqual([])

  for (const mode of ["light", "dark"] as const) {
    await page.setViewportSize(desktop)
    await page.reload()
    await row("Button").waitFor()
    await pick(page, "Theme", theme)
    await page.getByRole("button", { name: mode, exact: true }).click()
    await frame
      .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
      .waitFor()
    await page.mouse.move(1, 1)

    const result: AuditResult = {
      theme,
      mode,
      layouts: [],
      portals: [],
      checks: [],
    }
    results.push(result)

    for (const width of [320, 390, desktop.width]) {
      await page.setViewportSize({ width, height: desktop.height })
      const layout = await inventory()
      result.layouts.push(layout)
      if (layout.scroll > 1 || layout.overflow.length > 0) {
        auditErrors.push([
          theme,
          mode,
          width,
          "overflow",
          layout.scroll,
          layout.overflow,
        ])
      }
    }

    if (mode === "dark") {
      const light = results.find(
        (r) => r.theme === theme && r.mode === "light"
      )!
      for (const [index, layout] of result.layouts.entries()) {
        const ref = light.layouts[index]!
        expect(
          layout.samples,
          `${theme} size changed in dark mode at ${layout.width}`
        ).toEqual(ref.samples)
        expect(
          layout.rows,
          `${theme} row changed in dark mode at ${layout.width}`
        ).toEqual(ref.rows)
      }
    }

    result.checks.push(
      await frame.locator(".primitive-examples").evaluateAll(measure)
    )
    expect(
      result.checks[0]!.ratios.filter(
        (r) => r.name === "Chart" && r.text === "Bar"
      )
    ).toHaveLength(24)

    await interactions(result)
    expect(result.portals).toHaveLength(17)

    const allSlots = new Set(result.checks.flatMap((c) => c.slots))
    const missing = modules.filter(
      (module) =>
        ![...allSlots].some(
          (slotName) => slotName === module || slotName.startsWith(module + "-")
        )
    )
    result.components = modules.filter((module) => !missing.includes(module))
    const overflow = result.checks.flatMap((c) => c.overflow)
    const ratios = result.checks.flatMap((c) => c.ratios)
    const low = ratios.filter((r) => r.ratio < r.min)
    if (missing.length || low.length || overflow.length) {
      auditErrors.push({ theme, mode, missing, low, overflow })
    }
  }

  writeFileSync(
    testInfo.outputPath(`${theme.toLowerCase()}-audit.json`),
    JSON.stringify({ results, errors: auditErrors }, null, 2)
  )
  expect(auditErrors).toEqual([])
  collector.assertNoErrors()
}

for (const theme of themes) {
  test(`${theme} light/dark pass layout, slot coverage, portals, and WCAG contrast`, async ({
    page,
  }, testInfo) => {
    await auditDirectionPreset({ page, testInfo, theme })
  })
}
