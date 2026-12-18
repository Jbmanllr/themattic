import assert from "node:assert/strict"
import { chromium } from "playwright"
import { readFileSync, readdirSync } from "node:fs"
const b = await chromium.launch()
const p = await b.newPage({
  viewport: { width: 1110, height: 800 },
  reducedMotion: "reduce",
})
p.setDefaultTimeout(5000)
const themesDir = new URL("../../packages/core/themes/", import.meta.url)
const files = readdirSync(themesDir)
  .filter((n) => n.endsWith(".css"))
  .map((file) => [file, readFileSync(new URL(file, themesDir), "utf8")])
try {
  const requested = process.argv.slice(2)
  const screens = requested.length
    ? requested
    : [
        "Issues",
        "Agent",
        "Reports",
        "Operations",
        "Music",
        "Video",
        "Catalog",
        "Product",
        "FAQ",
        "Rentals",
        "Rental",
        "Trips",
        "Blog",
        "Category",
        "Post",
        "Settings",
        "Notifications",
        "Board",
        "Thread",
        "Charts",
      ]
  const failures = []
  for (const screen of screens) {
    await p.goto("http://127.0.0.1:5200/preview.html?" + screen)
    await p.locator(".demo-surface > :first-child").waitFor()
    await p.getByText("Loading…", { exact: true }).waitFor({ state: "hidden" })
    const t = await p.addStyleTag({ content: "html{}" })
    const widths = [320, 390, 640, 768, 1024, 1124, 1536]
    for (const width of widths) {
      await p.setViewportSize({ width, height: 800 })
      if (screen === "Rentals" && width === 320)
        await p.getByRole("button", { name: /^Map \(/ }).click()
      const result = await t.evaluate(async (t, files) => {
        const root = document.documentElement
        const issues = []
        for (const [file, css] of files) {
          t.textContent = css
          root.offsetHeight
          await document.fonts.ready
          for (const dark of [true, false]) {
            root.classList.toggle("dark", dark)
            const pins = Array.from(
              document.querySelectorAll(".rv-pin button,.rv-map-tools button"),
              (el) => ({
                label: el.ariaLabel,
                rect: el.getBoundingClientRect(),
              })
            )
            for (const [i, pin] of pins.entries()) {
              const a = pin.rect
              for (const other of pins.slice(i + 1)) {
                const b = other.rect
                if (
                  Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
                  Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
                )
                  issues.push([file, dark, pin.label, other.label])
              }
            }
            for (const n of document.querySelectorAll(
              "body,.rove-top,.rove-content,.rv-list,.rv-sidebar,.al-header,.demo-surface,.demo-surface > :first-child,.folio-line:first-of-type,.folio-bars,.folio-grid,.alva-help .help-topics, .dispatch-filters, .dispatch-body, .dispatch-map, .dispatch-list"
            )) {
              if (n.scrollWidth - n.clientWidth > 1)
                issues.push([
                  file,
                  dark,
                  n.className || n.tagName,
                  n.scrollWidth - n.clientWidth,
                ])
            }
          }
        }
        return issues
      }, files)
      if (result.length) failures.push({ width, screen, result })
    }
    console.log("DONE", screen, files.length * 2 * widths.length)
  }
  assert.deepEqual(failures, [])
} finally {
  await b.close()
}
