import { chromium, expect, test } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

// Local reproduction of measured CSS. No Linear credentials or workspace data.
// Compares an isolated reference CSS recipe against a cloned Synced adapter at
// identical pixel coordinates (eliminating horizontal Skia float32 tessellation
// drift) across light/dark modes and rest/hover states.
test.use({
  viewport: { width: 1440, height: 950 },
  deviceScaleFactor: 2,
})

test("Linear measured CSS vs Synced adapter matches paired width and <= 1/255 RGB", async ({
  page: defaultPage,
  browserName,
  baseURL,
}, testInfo) => {
  test.setTimeout(90_000)
  const scaledBrowser =
    browserName === "chromium"
      ? await chromium.launch({ args: ["--force-device-scale-factor=2"] })
      : null
  const page = scaledBrowser
    ? await scaledBrowser.newPage({
        viewport: { width: 1440, height: 950 },
        deviceScaleFactor: 2,
        baseURL,
      })
    : defaultPage
  try {
    const collector = attachErrorListeners(page)

    await page.goto("/primitives")
    await page
      .frameLocator("iframe")
      .locator('[aria-label="Edit default button"]')
      .waitFor()
    const previewFrame = page.frames()[1]
    expect(previewFrame).toBeDefined()
    const f = previewFrame!

    await f.evaluate(async () => {
      await document.fonts.ready
      const css = document.createElement("style")
      css.textContent = `
#slot-ref *,#slot-ref *::after,#slot-clone *,#slot-clone *::after{transition:none!important}
.slot{position:fixed;inset:15px auto auto 15px;z-index:9999;background:var(--background);padding:16px;display:grid;grid-template-columns:180px;gap:12px;justify-items:center;align-items:center;font-size:13px;line-height:24px}
.slot .b0.hover{background:lch(47 50.26 286.91)}
.dark .slot .b0.hover{background:lch(52.418 61.103 288.421)}
.slot .b1.hover{background:lch(95.883 .157 282)}
.dark .slot .b1.hover{background:lch(14.777 1.075 272)}
.slot .b1.hover::after{box-shadow:rgb(0 0 0 / 15%) 0 0 0 .5px,var(--s)}
.dark .slot .b1.hover::after{box-shadow:rgb(255 255 255 / 22.9%) 0 0 0 .5px,var(--s)}
.ref{padding:0 10px;height:28px;display:inline-flex;align-items:center;justify-content:center;line-height:normal;font-weight:500;font-size:12px;border-radius:9999px;border:0.5px solid transparent;position:relative;--s:rgb(0 0 0 / 2%) 0 3px 6px -2px,rgb(0 0 0 / 4%) 0 1px 1px 0}
.dark .ref{--s:rgb(0 0 0 / 30%) 0 .5px 1px 1px}
.b0{background:lch(53 52.26 286.91);color:lch(100 5 286.91);box-shadow:var(--s)}
.dark .b0{background:lch(47.918 59.303 288.421);color:lch(100 5 288.421)}
.b1{background:lch(99.997 .5 282);color:lch(19.588 1.25 282)}
.dark .b1{background:lch(10.149 .689 272);color:lch(90.451 1.2 272)}
.b1::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:rgb(0 0 0 / 9%) 0 0 0 .5px,var(--s)}
.dark .b1::after{box-shadow:rgb(255 255 255 / 13.7%) 0 0 0 .5px,var(--s)}
.b2{font-size:13px;height:32px;padding:0 12px}
`
      document.head.appendChild(css)

      const refBox = document.createElement("section")
      refBox.id = "slot-ref"
      refBox.className = "slot"
      const cloneBox = document.createElement("section")
      cloneBox.id = "slot-clone"
      cloneBox.className = "slot"

      for (const [i, name] of [
        "Create project",
        "Documentation",
        "Save",
      ].entries()) {
        const ref = document.createElement("button")
        ref.className = "ref " + ["b0", "b1", "b0 b2"][i]
        ref.textContent = name
        refBox.appendChild(ref)

        const source =
          i === 1
            ? [...document.querySelectorAll("button")].find(
                (e) => e.textContent === "Secondary"
              )
            : document.querySelector(
                i
                  ? '[aria-label="Edit lg button"]'
                  : '[aria-label="Edit default button"]'
              )
        const button = source!.cloneNode() as HTMLButtonElement
        button.textContent = name
        cloneBox.appendChild(button)
      }
      document.body.append(refBox, cloneBox)
    })

    for (const mode of ["light", "dark"] as const) {
      await page.getByRole("button", { name: mode, exact: true }).click()
      await f.waitForFunction(
        (targetMode) =>
          document.documentElement.classList.contains("dark") ===
          (targetMode === "dark"),
        mode
      )
      const refWidths = await f
        .locator("#slot-ref button")
        .evaluateAll((nodes) =>
          nodes.map((e) => e.getBoundingClientRect().width)
        )
      const cloneWidths = await f
        .locator("#slot-clone button")
        .evaluateAll((nodes) =>
          nodes.map((e) => e.getBoundingClientRect().width)
        )
      expect(refWidths).toHaveLength(3)
      expect(cloneWidths).toHaveLength(3)
      for (let i = 0; i < 3; i++) {
        expect(
          Math.abs(cloneWidths[i]! - refWidths[i]!),
          `${mode} button pair ${i}: cloned=${cloneWidths[i]} vs ref=${refWidths[i]}`
        ).toBeLessThan(0.01)
      }

      for (const state of ["rest", "primary", "secondary"] as const) {
        await page.mouse.move(0, 0)
        await f.evaluate((id) => {
          document
            .querySelectorAll("#slot-ref .ref")
            .forEach((b, i) => b.classList.toggle("hover", i === id))
          document.getElementById("slot-ref")!.style.zIndex = "10000"
          document.getElementById("slot-clone")!.style.zIndex = "9999"
        }, ["primary", "secondary"].indexOf(state))
        const refPng = (
          await f.locator("#slot-ref").screenshot({
            path: testInfo.outputPath(`${mode}-${state}-ref.png`),
            animations: "disabled",
          })
        ).toString("base64")

        await f.evaluate(() => {
          document.getElementById("slot-ref")!.style.zIndex = "9999"
          document.getElementById("slot-clone")!.style.zIndex = "10000"
        })
        if (state !== "rest") {
          await f
            .locator("#slot-clone button")
            .nth(state === "primary" ? 0 : 1)
            .hover()
        }
        const clonePng = (
          await f.locator("#slot-clone").screenshot({
            path: testInfo.outputPath(`${mode}-${state}-clone.png`),
            animations: "disabled",
          })
        ).toString("base64")

        const stats = await page.evaluate(
          async ([a, b]) => {
            const load = async (s: string) => {
              const img = new Image()
              img.src = "data:image/png;base64," + s
              await img.decode()
              const c = document.createElement("canvas")
              c.width = img.width
              c.height = img.height
              const ctx = c.getContext("2d")!
              ctx.drawImage(img, 0, 0)
              return ctx.getImageData(0, 0, c.width, c.height)
            }
            const ia = await load(a!)
            const ib = await load(b!)
            let diff = 0
            let max = 0
            for (let i = 0; i < ia.data.length; i += 4) {
              const d = Math.max(
                Math.abs(ia.data[i]! - ib.data[i]!),
                Math.abs(ia.data[i + 1]! - ib.data[i + 1]!),
                Math.abs(ia.data[i + 2]! - ib.data[i + 2]!)
              )
              if (d) diff++
              if (d > max) max = d
            }
            return {
              sameSize: ia.width === ib.width && ia.height === ib.height,
              diff,
              max,
            }
          },
          [refPng, clonePng]
        )

        expect(stats.sameSize).toBe(true)
        expect(
          stats.max,
          `${testInfo.project.name} ${mode} ${state}: max RGB delta ${stats.max}`
        ).toBeLessThanOrEqual(1)
      }
    }

    collector.assertNoErrors()
  } finally {
    await scaledBrowser?.close()
  }
})
