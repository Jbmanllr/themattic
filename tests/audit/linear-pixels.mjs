// Local reproduction of measured CSS. No Linear credentials or workspace data.
// Left column uses an isolated reference recipe, right clones a real primitive.
import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
const outDir = join("test-results", "linear-pixels")
mkdirSync(outDir, { recursive: true })
import { chromium } from "playwright"
const b = await chromium.launch({ args: ["--force-device-scale-factor=2"] })
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 950 },
    deviceScaleFactor: 2,
  })
  await p.goto("http://127.0.0.1:5200/#Primitives")
  await p
    .frameLocator("iframe")
    .locator('[aria-label="Edit default button"]')
    .waitFor()
  const f = p.frames()[1]
  await f.evaluate(async () => {
    await document.fonts.ready
    const box = document.createElement("section")
    box.id = "compare"
    box.style.cssText =
      "position:fixed;inset:15px auto auto 15px;z-index:9999;background:var(--background);padding:16px;display:grid;grid-template-columns:repeat(2,180px);gap:12px;justify-items:center;align-items:center;font-size:13px"
    document.body.appendChild(box)
    const css = document.createElement("style")
    css.textContent = `
#compare *,#compare *::after{transition:none!important}
#compare{line-height:24px}
#compare .b0.hover{background:lch(47 50.26 286.91)}
.dark #compare .b0.hover{background:lch(52.418 61.103 288.421)}
#compare .b1.hover{background:lch(95.883 .157 282)}
.dark #compare .b1.hover{background:lch(14.777 1.075 272)}
#compare .b1.hover::after{box-shadow:rgb(0 0 0 / 15%) 0 0 0 .5px,var(--s)}
.dark #compare .b1.hover::after{box-shadow:rgb(255 255 255 / 22.9%) 0 0 0 .5px,var(--s)}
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
    for (const name of ["Relevé Linear · CSS", "Themattic · shadcn"]) {
      let t = document.createElement("span")
      t.innerText = name
      box.append(t)
    }
    for (const [i, name] of [
      "Create project",
      "Documentation",
      "Save",
    ].entries()) {
      const ref = document.createElement("button")
      ref.className = "ref " + ["b0", "b1", "b0 b2"][i]
      ref.textContent = name
      box.appendChild(ref)
      let button = (
        i === 1
          ? [...document.querySelectorAll("button")].find(
              (e) => e.textContent === "Secondary"
            )
          : document.querySelector(
              i
                ? '[aria-label="Edit lg button"]'
                : '[aria-label="Edit default button"]'
            )
      ).cloneNode()
      button.textContent = name
      box.appendChild(button)
    }
  })

  for (const mode of ["light", "dark"]) {
    await p.getByRole("button", { name: mode, exact: true }).click()
    await f.waitForFunction(
      (mode) =>
        document.documentElement.classList.contains("dark") ===
        (mode === "dark"),
      mode
    )
    const btns = f.locator("#compare button")
    const widths = await btns.evaluateAll((nodes) =>
      nodes.map((e) => e.getBoundingClientRect().width)
    )
    for (const [i, target] of [102.55, 108.51, 55.44].entries()) {
      assert.ok(
        Math.abs(widths[i * 2 + 1] - target) < 0.01,
        mode + " " + widths
      )
    }
    for (const state of ["rest", "primary", "secondary"]) {
      await p.mouse.move(0, 0)
      await f
        .locator("#compare .ref")
        .evaluateAll(
          (buttons, id) =>
            buttons.forEach((b, i) => b.classList.toggle("hover", i === id)),
          ["primary", "secondary"].indexOf(state)
        )
      if (state !== "rest") await btns.nth(state === "primary" ? 1 : 3).hover()
      const data = (
        await f.locator("#compare").screenshot({
          path: join(outDir, mode + "-" + state + ".png"),
          animations: "disabled",
        })
      ).toString("base64")
      const stats = await p.evaluate(async (data) => {
        const img = new Image()
        img.src = "data:image/png;base64," + data
        await img.decode()
        let c = document.createElement("canvas")
        c.width = img.width
        c.height = img.height
        let ctx = c.getContext("2d")
        ctx.drawImage(img, 0, 0)
        const pix = ctx.getImageData(0, 0, c.width, c.height).data
        return [
          [84, 164],
          [164, 244],
          [244, 336],
        ].map(([a, b]) => {
          let diff = 0,
            large = 0,
            max = 0
          for (let y = a; y < b; y++)
            for (let x = 32; x < 392; x++) {
              let i = 4 * (y * c.width + x)
              const d = Math.max(
                ...[0, 1, 2].map((j) =>
                  Math.abs(pix[i + j] - pix[i + j + 384 * 4])
                )
              )
              if (d) diff++
              if (d > 3) large++
              max = Math.max(max, d)
            }
          return { diff, large, max }
        })
      }, data)
      console.log(mode, state, stats)
      assert.ok(stats.every((row) => row.max <= 1))
    }
  }
  console.log(
    "PASS Linear measured CSS vs shadcn, two modes and three states, maximum deviation 1/255 per RGB channel"
  )
} finally {
  await b.close()
}
