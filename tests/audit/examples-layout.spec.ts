import { readdirSync, readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

const themesDir = new URL("../../packages/core/themes/", import.meta.url)
const themeFiles = readdirSync(themesDir)
  .filter((n) => n.endsWith(".css"))
  .sort()
  .map((file): [string, string] => [
    file,
    readFileSync(new URL(file, themesDir), "utf8"),
  ])

const screens = [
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
] as const

const widths = [320, 390, 640, 768, 1024, 1124, 1536] as const

test.use({
  viewport: { width: 1110, height: 800 },
  reducedMotion: "reduce",
})

test("All 20 screens × 23 Presets × light/dark × 7 widths have <= 1px overflow and zero overlapping Rove pins", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "examples-layout runs on Chromium only")
  test.setTimeout(360_000)

  const collector = attachErrorListeners(page)
  const failures: Array<{
    width: number
    screen: string
    result: unknown[]
  }> = []

  for (const screen of screens) {
    await page.goto(`/preview.html?${screen.toLowerCase()}`)
    await page.locator(".demo-surface > :first-child").waitFor()
    await page
      .getByText("Loading…", { exact: true })
      .waitFor({ state: "hidden" })
    const styleTag = await page.addStyleTag({ content: "html{}" })

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      if (screen === "Rentals" && width === 320) {
        await page.getByRole("button", { name: /^Map \(/ }).click()
      }
      const result = await styleTag.evaluate(async (tag, files) => {
        const root = document.documentElement
        const issues: unknown[] = []
        for (const [file, css] of files) {
          tag.textContent = css
          void root.offsetHeight
          await document.fonts.ready
          for (const dark of [true, false]) {
            root.classList.toggle("dark", dark)
            const pins = Array.from(
              document.querySelectorAll(".rv-pin button,.rv-map-tools button"),
              (el) => ({
                label: (el as HTMLElement).ariaLabel,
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
                ) {
                  issues.push([file, dark, pin.label, other.label])
                }
              }
            }
            for (const n of document.querySelectorAll(
              "body,.rove-top,.rove-content,.rv-list,.rv-sidebar,.al-header,.demo-surface,.demo-surface > :first-child,.folio-line:first-of-type,.folio-bars,.folio-grid,.alva-help .help-topics, .dispatch-filters, .dispatch-body, .dispatch-map, .dispatch-list"
            )) {
              if (n.scrollWidth - n.clientWidth > 1) {
                issues.push([
                  file,
                  dark,
                  n.className || n.tagName,
                  n.scrollWidth - n.clientWidth,
                ])
              }
            }
          }
        }
        return issues
      }, themeFiles)
      if (result.length > 0) {
        failures.push({ width, screen, result })
      }
    }
  }

  expect(failures).toEqual([])
  collector.assertNoErrors()
})
