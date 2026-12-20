import { readdirSync, readFileSync } from "node:fs"
import { expect, test } from "../helpers/fixtures.ts"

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
}) => {
  test.setTimeout(360_000)
  expect(themeFiles).toHaveLength(23)

  const failures: Array<{
    width: number
    screen: string
    result: unknown[]
  }> = []

  const auditCurrentView = async (
    styleTag: Awaited<ReturnType<typeof page.addStyleTag>>,
    checkPins: boolean,
    requireList: boolean
  ) =>
    styleTag.evaluate(
      async (tag, { files, checkPins: requirePins, requireList: needList }) => {
        const root = document.documentElement
        const issues: unknown[] = []
        for (const [file, css] of files) {
          tag.textContent = css
          void root.offsetHeight
          await document.fonts.ready
          for (const dark of [true, false]) {
            root.classList.toggle("dark", dark)
            if (needList) {
              const listEl = document.querySelector(".rv-list")
              if (!listEl || listEl.clientWidth <= 0) {
                issues.push([
                  file,
                  dark,
                  "expected visible .rv-list",
                  listEl?.clientWidth ?? 0,
                ])
              }
            }
            if (requirePins) {
              const readBoxes = (selector: string) =>
                Array.from(document.querySelectorAll(selector), (el) => ({
                  label: (el as HTMLElement).ariaLabel,
                  rect: el.getBoundingClientRect(),
                })).filter(
                  (item) => item.rect.width > 0 && item.rect.height > 0
                )
              const visiblePins = readBoxes(".rv-pin button")
              const visibleTools = readBoxes(".rv-map-tools button")
              if (visiblePins.length < 2) {
                issues.push([
                  file,
                  dark,
                  "expected >= 2 visible Rove pins",
                  visiblePins.length,
                ])
              }
              if (visibleTools.length < 1) {
                issues.push([
                  file,
                  dark,
                  "expected >= 1 visible Rove map tool",
                  visibleTools.length,
                ])
              }
              const mapControls = [...visiblePins, ...visibleTools]
              for (const [i, item] of mapControls.entries()) {
                const a = item.rect
                for (const other of mapControls.slice(i + 1)) {
                  const b = other.rect
                  if (
                    Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
                    Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
                  ) {
                    issues.push([file, dark, item.label, other.label])
                  }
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
      },
      { files: themeFiles, checkPins, requireList }
    )

  for (const screen of screens) {
    await page.goto(`/preview.html?${screen.toLowerCase()}`)
    await page.locator(".demo-surface > :first-child").waitFor()
    await page
      .getByText("Loading…", { exact: true })
      .waitFor({ state: "hidden" })
    const styleTag = await page.addStyleTag({ content: "html{}" })

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      if (screen === "Rentals" && width <= 640) {
        // Mobile Rentals toggles a single button between "Map (N)" (List active)
        // and "List (N)" (Map active). Audit List first, then switch to Map and back.
        const listBtn = page.getByRole("button", { name: /^List \(/ })
        if (await listBtn.isVisible()) {
          await listBtn.click()
        }
        const listResult = await auditCurrentView(styleTag, false, true)
        if (listResult.length > 0) {
          failures.push({ width, screen: "Rentals (List)", result: listResult })
        }
        await page.getByRole("button", { name: /^Map \(/ }).click()
        const mapResult = await auditCurrentView(styleTag, true, false)
        if (mapResult.length > 0) {
          failures.push({ width, screen: "Rentals (Map)", result: mapResult })
        }
        await listBtn.click()
      } else {
        const isRentals = screen === "Rentals"
        const result = await auditCurrentView(styleTag, isRentals, isRentals)
        if (result.length > 0) {
          failures.push({ width, screen, result })
        }
      }
    }
  }

  expect(failures).toEqual([])
})
