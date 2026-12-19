import { readFileSync } from "node:fs"
import { palettes } from "@themattic/theme/palettes"
import { expect, test, type Locator, type Page } from "@playwright/test"
import { formatColorValue } from "../../src/exportColorFormat.ts"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
} from "../../src/storage.ts"
import { options, pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  expectColorWithinRgb,
  importFileViaDialog,
  settleFrames,
} from "../helpers/studio.ts"

const read = (path: string) =>
  readFileSync(new URL("../../" + path, import.meta.url), "utf8")

test.use({
  viewport: { width: 1370, height: 940 },
})

function createHelpers(page: Page) {
  const preview = page.frameLocator("iframe")
  const button = preview.locator("[data-test=primary]")
  const workspace = preview.locator("#workspace")
  const theme = page
    .getByRole("combobox", { name: "Theme", exact: true })
    .locator("[data-slot=select-value]")
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click()

  const find = async (key: string) => {
    if (!key) {
      const close = page.getByRole("button", {
        name: "Close token search",
        exact: true,
      })
      if (await close.isVisible()) await close.click()
      return
    }
    const toggle = page.getByRole("button", {
      name: "Find a token",
      exact: true,
    })
    if ((await toggle.getAttribute("aria-pressed")) !== "true") {
      await toggle.click()
    }
    await page.getByRole("textbox", { name: "Find a token" }).fill(key)
  }

  const openFoundations = async (title: string) => {
    await find("")
    await click("Foundations")
    const trigger = page.locator("aside .fold").filter({
      has: page.locator(".fold-title", {
        hasText: new RegExp("^" + title + "$"),
      }),
    })
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click()
    }
  }

  const openComponent = async (family: string) => {
    await find("")
    await click("Components")
    await page.locator(".component-pill").filter({ hasText: family }).click()
  }

  const ready = async () => {
    await button.waitFor()
    await page
      .frames()[1]!
      .addStyleTag({ content: "* { transition: none !important }" })
    await settleFrames(page)
  }

  const edit = async (key: string, value: string) => {
    const input = page.locator("#" + key)
    await input.fill(value)
    await input.press("Enter")
    await settleFrames(page)
  }

  const exported = async () => {
    await click("Export")
    const text =
      (await page.getByRole("dialog").locator("pre").textContent()) ?? ""
    await click("Close")
    await page.getByRole("dialog").waitFor({ state: "hidden" })
    return text
  }

  const importCss = async (text: string) => {
    await importFileViaDialog(page, {
      name: "theme.css",
      mimeType: "text/css",
      content: text,
    })
    await theme.filter({ hasText: /^Imported$/ }).waitFor()
    await settleFrames(page)
  }

  const metrics = () =>
    button.evaluate((el) => {
      const s = getComputedStyle(el)
      return [
        s.height,
        s.paddingLeft,
        s.borderRadius,
        s.fontSize,
        s.backgroundColor,
        s.color,
      ]
    })

  const bothModes = async () => {
    const results: string[][] = []
    for (const mode of ["light", "dark"] as const) {
      await click(mode)
      await preview
        .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
        .waitFor()
      await settleFrames(page)
      results.push(await metrics())
    }
    return results
  }

  return {
    preview,
    button,
    workspace,
    theme,
    click,
    find,
    openFoundations,
    openComponent,
    ready,
    edit,
    exported,
    importCss,
    metrics,
    bothModes,
  }
}

test.describe("Core regressions", () => {
  test("CSS length validation, focus outline, scoped overrides, and corrupt draft recovery @smoke", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const collector = attachErrorListeners(page)
    const h = createHelpers(page)
    const height = "tm-control-height"

    await page.goto("/")
    await h.ready()
    await h.openFoundations("Scale & Radius")

    // Lengths, validation, dark-only height, and reset
    const before = await h.metrics()
    const original = await h.exported()
    for (const invalid of ["calc(28px + 2px", "-5px", "bogus"]) {
      await h.edit(height, invalid)
      expect(await h.metrics(), `${invalid} changed dark mode`).toEqual(before)
      expect(await h.exported(), `${invalid} changed export`).toBe(original)
    }
    await h.edit(height, "2rem")
    expect((await h.metrics())[0]).toBe("32px")
    const slider = page.getByRole("slider", {
      name: "Base height slider",
      exact: true,
    })
    await slider.press("ArrowRight")
    await settleFrames(page)
    expect((await h.metrics())[0]).toBe("32.5px")
    await h.edit(height, "calc(var(--spacing) * 8)")
    expect((await h.metrics())[0]).toBe((await slider.inputValue()) + "px")
    await page.locator('[title="Reset edits"]').click()
    const darkOverride = original.replace(
      ".dark {",
      ".dark {\n  --tm-control-height: 48px;"
    )
    await h.importCss(darkOverride)
    expect((await h.metrics())[0]).toBe("48px")
    await h.edit(height, "37")
    const [light, dark] = await h.bothModes()
    expect(light![0]).toBe(before[0])
    expect(dark![0]).toBe("37px")
    await page.locator('[title="Reset --tm-control-height"]').click()
    await settleFrames(page)
    expect((await h.metrics())[0]).toBe("48px")

    // Focus outline after raw shadow edit and import
    await pick(page, "Theme", "Linear")
    await h.find("tm-focus-width")
    await h.edit("tm-focus-width", "5")
    await h.find("tm-field-shadow")
    await h.edit("tm-field-shadow", "none")
    const focusRing = async () => {
      await h.workspace.focus()
      await page.keyboard.press("Shift+Tab")
      await page.keyboard.press("Tab")
      await settleFrames(page)
      const ring = await h.workspace.evaluate(
        (el) => el.matches(":focus-visible") && getComputedStyle(el).outline
      )
      expect(
        Boolean(ring && ring.includes("5px") && ring.includes("solid")),
        `Missing keyboard outline: ${String(ring)}`
      ).toBe(true)
    }
    await focusRing()
    const sheet = (await h.exported()).replace(
      /--tm-field-shadow:[^;]+;/g,
      "--tm-field-shadow: none;"
    )
    expect(sheet).toContain("--tm-field-shadow: none;")
    await h.importCss(sheet)
    await focusRing()

    // Scoped overrides
    await h.find("")
    await pick(page, "Theme", "Nova")
    await h.openComponent("Cards")
    await h.edit("tm-card-space", "22")
    expect(
      await h.preview
        .locator("[data-slot=card]")
        .first()
        .evaluate((e) => getComputedStyle(e).rowGap)
    ).toBe("22px")
    await h.openFoundations("Scale & Radius")
    await h.edit("spacing", "5px")
    await h.edit("radius", "12px")
    expect((await h.metrics())[0]).toBe("40px")
    expect(
      await h.button.evaluate((e) => getComputedStyle(e).borderRadius)
    ).toBe("12px")

    await h.click("Primitives")
    const sample = (size: string) =>
      h.preview.locator('[aria-label="Edit ' + size + ' button"]')
    const role = (size: string) =>
      h.preview.locator('[aria-label="Role ' + size + '"]')
    const readStyle = (el: Locator, prop: keyof CSSStyleDeclaration) =>
      el.evaluate((e, k) => String(getComputedStyle(e)[k]), prop)
    await sample("sm").waitFor()
    await page
      .frames()[1]!
      .addStyleTag({ content: "* { transition: none !important }" })
    await settleFrames(page)
    await h.openComponent("Buttons")
    await h.click("lg")
    await h.edit("tm-button-radius-lg", "3")
    expect(await readStyle(sample("lg"), "borderRadius")).toBe("3px")
    expect(await readStyle(sample("default"), "borderRadius")).toBe("12px")
    await h.openComponent("Inputs & Selects")
    await h.click("Select")
    await h.click("sm")
    await h.edit("tm-select-padding-sm", "23")
    await h.edit("tm-select-padding-end-sm", "17")
    expect(await readStyle(role("sm"), "paddingLeft")).toBe("23px")
    expect(await readStyle(role("sm"), "paddingRight")).toBe("17px")
    expect(await readStyle(role("default"), "paddingLeft")).toBe("12.5px")
    expect(await readStyle(role("default"), "paddingRight")).toBe("10px")
    await h.openComponent("Buttons")
    await h.edit("tm-button-size", "19")
    for (const size of ["xs", "sm", "default", "lg"]) {
      expect(await readStyle(sample(size), "fontSize")).toBe("19px")
    }

    // Recovery: initial font, imported theme persistence, corrupt draft backup
    await h.click("Overview")
    await h.ready()
    await pick(page, "Theme", "Linear")
    await h.find("font-sans")
    await h.edit("font-sans", "initial")
    await page.reload()
    await h.ready()
    await h.openFoundations("Typography")
    await h.importCss(
      ":root {--primary:#00f; --background:white} .dark {--background:black}"
    )
    await page.reload()
    await h.ready()
    expect(await h.theme.innerText()).toBe("Imported")
    const corruptPayload = '{"version":1,"draft":{"name":"Bogus"}}'
    await page.evaluate(
      ([k, v]) => localStorage.setItem(k!, v!),
      [STUDIO_DRAFT_STORAGE_KEY, corruptPayload]
    )
    await page.reload()
    await h.ready()
    expect(await h.theme.innerText()).toBe("Linear")
    expect(
      await page.evaluate(
        (k) => localStorage.getItem(k),
        STUDIO_DRAFT_RECOVERY_KEY
      )
    ).toBe(corruptPayload)

    collector.assertNoErrors()
  })

  test("All 23 packaged Presets match exported CSS and survive reimport across both modes", async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const collector = attachErrorListeners(page)
    const h = createHelpers(page)

    await page.goto("/")
    await h.ready()
    const names = await options(page, "Theme")
    expect(names).toHaveLength(23)

    const declarations = (text: string) =>
      page.evaluate((source) => {
        const css = new CSSStyleSheet()
        css.replaceSync(source)
        return Array.from(css.cssRules, (r) => {
          const rule = r as CSSStyleRule
          return [
            rule.selectorText,
            Object.fromEntries(
              Array.from(rule.style, (k) => [
                k,
                rule.style.getPropertyValue(k).trim(),
              ])
            ),
          ] as [string, Record<string, string>]
        })
      }, text)

    const normalizeToOklchExport = (
      rules: Array<[string, Record<string, string>]>
    ) =>
      rules.map(([selector, props]) => [
        selector,
        Object.fromEntries(
          Object.entries(props).map(([k, v]) => [
            k,
            formatColorValue(v, "oklch").value,
          ])
        ),
      ])

    for (const name of names) {
      await pick(page, "Theme", name)
      const before = await h.bothModes()
      const sheet = await h.exported()
      const preset = read(
        "packages/core/themes/" +
          (name === "Écrin" ? "ecrin" : name.toLowerCase()) +
          ".css"
      )
      const expected = normalizeToOklchExport(await declarations(preset))
      expect(
        await declarations(sheet),
        `${name} differs from the packaged theme`
      ).toEqual(expected)
      await h.importCss(sheet)
      const after = await h.bothModes()
      for (const modeIndex of [0, 1] as const) {
        const modeLabel = modeIndex === 0 ? "light" : "dark"
        expect(
          after[modeIndex]!.slice(0, 4),
          `${name} ${modeLabel} geometry after reimport`
        ).toEqual(before[modeIndex]!.slice(0, 4))
        expectColorWithinRgb(
          after[modeIndex]![4]!,
          before[modeIndex]![4]!,
          `${name} ${modeLabel} backgroundColor after reimport`
        )
        expectColorWithinRgb(
          after[modeIndex]![5]!,
          before[modeIndex]![5]!,
          `${name} ${modeLabel} color after reimport`
        )
      }
      expect(
        await declarations(await h.exported()),
        `${name} tokens after reimport`
      ).toEqual(expected)
    }

    collector.assertNoErrors()
  })

  test("All 45 Palettes apply colors in both modes without altering button geometry", async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const collector = attachErrorListeners(page)
    const h = createHelpers(page)

    await page.goto("/")
    await h.ready()
    await pick(page, "Theme", "Linear")
    await h.openFoundations("Colors")
    const geometry = (await h.metrics()).slice(0, 4)

    for (const [name, colors] of Object.entries(palettes)) {
      await pick(page, "Palette", name)
      for (const mode of ["light", "dark"] as const) {
        await h.click(mode)
        await h.preview
          .locator(mode === "dark" ? "html.dark" : "html:not(.dark)")
          .waitFor()
        await settleFrames(page)
        const keys = Object.keys(colors[mode])
        const values = await h.preview
          .locator("html")
          .evaluate((root, tokenKeys) => {
            const s = getComputedStyle(root)
            return Object.fromEntries(
              tokenKeys.map((k) => [k, s.getPropertyValue("--" + k).trim()])
            )
          }, keys)
        expect(values, `${name} ${mode}`).toEqual(colors[mode])
        expect(
          (await h.metrics()).slice(0, 4),
          `${name} changed geometry`
        ).toEqual(geometry)
      }
    }

    collector.assertNoErrors()
  })

  test("Global radius cascade, zero radius, scoped overrides, reset, and CSS round-trip across 23 Presets", async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const collector = attachErrorListeners(page)
    const h = createHelpers(page)

    await page.goto("/primitives")
    const sample = h.preview.locator('[aria-label="Edit default button"]')
    await sample.waitFor()
    await page
      .frames()[1]!
      .addStyleTag({ content: "* {transition:none!important}" })
    const radius = (el: Locator) =>
      el.first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius)
    const controls = [
      sample,
      h.preview.locator('[aria-label="Edit sm button"]'),
      ...[
        "input",
        "input-group",
        "select-trigger",
        "switch",
        "slider-thumb",
      ].map((slot) => h.preview.locator('[data-slot="' + slot + '"]')),
      h.preview.locator('[aria-label="Bold default"]'),
    ]
    const values = () => Promise.all(controls.map(radius))
    await h.openFoundations("Scale & Radius")
    const slider = page.getByRole("slider", {
      name: "Radius slider",
      exact: true,
    })
    const extra = [
      h.preview.locator("[data-slot=card]"),
      h.preview.locator("[data-slot=checkbox]"),
      h.preview.locator("[data-specimen=Tabs] [data-slot=tabs-list]"),
      h.preview.locator("[data-slot=badge]"),
    ]
    const corners = () => Promise.all([...controls, ...extra].map(radius))
    const names = await options(page, "Theme")
    expect(names).toHaveLength(23)

    for (const name of names) {
      await pick(page, "Theme", name)
      await settleFrames(page)
      const before = await corners()
      await slider.press("Home")
      await settleFrames(page)
      expect(await corners(), `${name} zero radius`).toEqual(
        before.map(() => "0px")
      )
      await slider.fill("8")
      await settleFrames(page)
      const linked = await corners()
      expect(
        linked.every((px) => parseFloat(px) > 0),
        `${name} linked corners ${linked.join(",")}`
      ).toBe(true)
      await page.locator('[title="Reset --radius"]').click()
      await settleFrames(page)
      expect(await corners(), `${name} reset`).toEqual(before)
    }

    await pick(page, "Theme", "Linear")
    await settleFrames(page)
    const initial = await values()
    expect(initial[0]).toBe("9999px")
    await slider.press("Home")
    await settleFrames(page)
    expect(await values()).toEqual(controls.map(() => "0px"))
    expect(await radius(h.preview.locator("[data-slot=card]"))).toBe("0px")
    await slider.fill("4")
    await settleFrames(page)
    expect(await values()).toEqual(controls.map(() => "4px"))
    await h.openComponent("Buttons")
    await h.edit("tm-button-radius", "6")
    await h.openFoundations("Scale & Radius")
    await slider.fill("3")
    await settleFrames(page)
    expect(await radius(sample)).toBe("6px")
    expect(await radius(controls[2]!)).toBe("3px")
    await page.locator('[title="Reset --radius"]').click()
    await settleFrames(page)
    expect(await radius(sample)).toBe("6px")
    expect(await radius(controls[2]!)).toBe(initial[2])
    await page.locator('[title="Reset edits"]').click()
    await settleFrames(page)
    expect(await values()).toEqual(initial)

    await slider.fill("2")
    await settleFrames(page)
    const linked = await h.exported()
    await h.importCss(linked)
    expect(await values()).toEqual(controls.map(() => "2px"))
    await slider.fill("5")
    await settleFrames(page)
    expect(await values()).toEqual(controls.map(() => "5px"))

    collector.assertNoErrors()
  })
})
