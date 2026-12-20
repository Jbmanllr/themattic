import { readFile } from "node:fs/promises"
import { sameColor } from "@themattic/theme"
import type { FrameLocator, Locator, Page } from "@playwright/test"
import { expect, test } from "../helpers/fixtures.ts"
import { pick } from "../helpers/pickers.ts"
import {
  attachErrorListeners,
  importFileViaDialog,
  importInvalidFileViaDialog,
  openSection,
  previewFrame,
  primaryPreviewButton,
  readStoredDraft,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 940 },
})

interface StoredDraft {
  surfacePlans?: {
    default?: {
      light?: {
        overrides?: Record<string, { kind?: string }>
      }
    }
  }
  edits?: {
    light?: Record<string, string>
    dark?: Record<string, string>
  }
}

test("Generated color workbench: 7 surfaces, 105 tokens, hover simulation, comparison, DTCG/project round-trip, contrast fix, and mobile bottom-sheet", async ({
  page,
}) => {
  test.setTimeout(120_000)
  const button = (context: Page | FrameLocator | Locator, name: string) =>
    context.getByRole("button", { name, exact: true })
  const click = (name: string) => button(page, name).click()
  const f = previewFrame(page)
  const sw = (name: string) =>
    f.getByText(name, { exact: true }).first().click()
  const exact = (name: string) => page.getByLabel(name, { exact: true })
  const rows = f.locator(".cd-sample")

  const values = () =>
    rows.evaluateAll((list) =>
      list.map((el) => [
        getComputedStyle(el).backgroundColor,
        ...Array.from(
          el.querySelectorAll(".cd-actions button"),
          (btn) => getComputedStyle(btn).backgroundColor
        ),
      ])
    )

  const settle = async () => {
    await settleFrames(page)
    await f
      .locator(".cd-sample")
      .first()
      .evaluate(async () => {
        const waitFrame = () =>
          new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r()))
          )
        await waitFrame()
        const running = Array.from(
          document.querySelectorAll(".cd-sample, .cd-actions button")
        ).flatMap((el) => el.getAnimations())
        if (running.length > 0) {
          await Promise.all(
            running.map((anim) => anim.finished.catch(() => undefined))
          )
          await waitFrame()
        }
      })
  }

  const field = async (name: string, value: string) => {
    const input = exact(name)
    await input.fill(value)
    await input.press("Enter")
    await settle()
  }

  const draft = () => readStoredDraft<StoredDraft>(page)

  const file = async (name: string) => {
    const event = page.waitForEvent("download")
    await page.getByRole("link", { name, exact: true }).click()
    const d = await event
    expect(d.suggestedFilename()).toBe(name)
    return readFile((await d.path())!, "utf8")
  }

  await page.goto("/colors")
  await rows.first().waitFor()
  await settle()

  const before = await values()
  expect(before).toHaveLength(3)
  expect(new Set(before.map((r) => r[1])).size).toBe(3)

  for (const mode of ["light", "dark"] as const) {
    await click(mode)
    await f.locator(mode === "dark" ? "html.dark" : "html:not(.dark)").waitFor()
    await page.mouse.move(0, 0)
    await settle()
    const rest = await values()
    const actual: string[][] = []
    for (const z of [0, 1, 2]) {
      const pair: string[] = []
      for (const action of ["Options", "Create"]) {
        const el = button(rows.nth(z), action)
        const h = await el.evaluate((e) => e.getBoundingClientRect().height)
        await el.hover()
        await settle()
        expect(await el.evaluate((e) => e.getBoundingClientRect().height)).toBe(
          h
        )
        pair.push(await el.evaluate((e) => getComputedStyle(e).backgroundColor))
      }
      actual.push(pair)
    }
    await sw("Hover")
    await settle()
    const hover = await values()
    expect(hover.map((r) => r.slice(1))).toEqual(actual)
    expect(hover).not.toEqual(rest)
    await button(rows.nth(1), "Options").click()
    expect(await exact("Color surface").innerText()).toMatch(/Dialog/)
    expect(await exact("Color role").innerText()).toMatch(/Control hover/)
    await sw("Hover")
  }

  await button(rows.nth(1), "Options").click()
  await pick(page, "Color scope", "Dialog only")
  await pick(page, "Color rule", "Fixed")
  await field("Token CSS", "#cc4a1f")
  const edited = await values()
  expect(edited[0]![1]).toBe(before[0]![1])
  expect(edited[2]![1]).toBe(before[2]![1])
  expect(edited[1]![1]).not.toBe(before[1]![1])

  await click("Undo")
  await settle()
  expect(await values()).toEqual(before)
  await click("Redo")
  await settle()
  expect(await values()).toEqual(edited)
  await sw("Original")
  await settle()
  expect(await values()).toEqual(before)
  await sw("Original")
  await settle()
  expect(await values()).toEqual(edited)

  await click("light")
  await f.locator("html:not(.dark)").waitFor()
  await settle()
  expect((await values())[1]![1]).not.toBe(edited[1]![1])
  await click("dark")
  await f.locator("html.dark").waitFor()
  await page.reload()
  await rows.first().waitFor()
  await settle()
  expect(await values()).toEqual(edited)

  await button(f, "All 7 surfaces").click()
  expect(await rows.count()).toBe(7)
  expect(await f.locator("td button").count()).toBe(105)
  await button(f, "Menu · Primary").click()
  await pick(page, "Color scope", "Menu only")
  await pick(page, "Color rule", "Relative")
  await field("Token L", "-12")
  await click("Accent color")
  await field("Accent CSS", "#758cfe")
  const changed = await values()
  expect(changed[0]![2]).not.toBe(before[0]![2])
  expect(changed[0]![2]).not.toBe(changed[2]![2])
  expect(changed[1]![1]).toBe(edited[1]![1])

  await button(f, "Page · Control").click()
  await pick(page, "Color rule", "Reference")
  await pick(page, "Color source", "Control hover")
  expect(await page.locator(".cp-inspect").innerText()).toMatch(/cycle/i)
  await pick(page, "Color source", "Primary")
  await page.mouse.move(0, 0)
  await settle()
  const ref = await values()
  expect(ref[0]![1]).toBe(ref[0]![2])
  expect(ref[1]![1]).toBe(edited[1]![1])
  expect(ref[2]![1]).toBe(ref[2]![2])

  await button(f, "Compare and filter").click()
  await button(f, "Pin current").click()
  await button(f, "Light · Control").waitFor()
  expect(await button(f, "Pinned · dark · Control").innerText()).toBe(
    await button(f, "Dark · Control").innerText()
  )
  await f.getByLabel("Filter color tokens").fill("hover")
  expect(await f.locator("tbody tr").count()).toBe(3)
  await f.getByLabel("Filter color tokens").fill("")

  await click("Copy to light")
  await exact("Copy Control · Dialog").click()
  expect((await draft())?.surfacePlans?.default?.light).toBeUndefined()
  await click("Apply to light")
  await expect
    .poll(
      async () =>
        (await draft())?.surfacePlans?.default?.light?.overrides?.[
          "dialog/control"
        ]?.kind
    )
    .toBe("fixed")
  await click("Undo")
  await expect
    .poll(async () => (await draft())?.surfacePlans?.default?.light)
    .toBeUndefined()
  await button(f, "Compare and filter").click()

  await click("Export")
  await page.getByRole("tab", { name: "Files", exact: true }).click()
  await settle()
  const project = JSON.parse(await file("themattic.json")) as {
    format: string
    version: number
    draft: StoredDraft
  }
  expect(project.format).toBe("themattic.project")
  expect(project.version).toBe(1)

  const a = JSON.parse(await file("Light.tokens.json")) as Record<
    string,
    Record<string, { $value: { hex: string } }>
  >
  const b = JSON.parse(await file("Dark.tokens.json")) as Record<
    string,
    Record<string, { $value: { hex: string } }>
  >
  for (const m of [a, b]) {
    expect(Object.values(m).flatMap(Object.keys)).toHaveLength(105)
  }
  expect(b.dialog!.control!.$value.hex).toBe("#cc4a1f")
  expect(a.dialog!.control!.$value.hex).not.toBe("#cc4a1f")

  await pick(page, "Export surface", "Dialog")
  const css = await file("shadcn.css")
  expect(css).not.toContain("--tm-")
  expect(css).toContain(".dark")
  const darkBlock = css.split(".dark {")[1] ?? ""
  const darkSecondary = darkBlock.match(/--secondary:\s*([^;]+);/)?.[1]?.trim()
  expect(
    darkSecondary && sameColor(darkSecondary, "#cc4a1f"),
    `Expected flattened Dialog dark --secondary to match #cc4a1f (got ${darkSecondary})`
  ).toBe(true)
  await click("Close")
  await page.getByRole("dialog").waitFor({ state: "hidden" })

  await page.locator('[title="Reset edits"]').click()
  await settle()
  expect((await values())[1]![1]).toBe(before[1]![1])

  await importFileViaDialog(page, {
    name: "themattic.json",
    mimeType: "application/json",
    content: JSON.stringify(project),
  })
  await expect.poll(() => draft()).toEqual(project.draft)
  await settle()
  expect(await values()).toEqual(ref)

  for (const invalid of [
    { ...project, version: 222 },
    {
      ...project,
      draft: {
        ...project.draft,
        edits: { light: { radius: "12px; color:red" }, dark: {} },
      },
    },
  ]) {
    await importInvalidFileViaDialog(page, {
      name: "themattic.json",
      mimeType: "application/json",
      content: JSON.stringify(invalid),
    })
    expect(await draft()).toEqual(project.draft)
  }

  await click("Overview")
  await primaryPreviewButton(f).waitFor()
  await settleFrames(page)
  expect(
    await primaryPreviewButton(f).evaluate(
      (e) => getComputedStyle(e).backgroundColor
    )
  ).toBe(ref[0]![2])

  await page
    .getByRole("navigation", { name: "Preview navigation" })
    .getByRole("button", { name: "Colors", exact: true })
    .click()
  await rows.first().waitFor()
  await pick(page, "Palette", "Bubblegum")
  await button(f, "Switch to Generated").click()
  await pick(page, "Palette", "From theme")
  await settle()
  expect((await values()).slice(0, 3)).toEqual(ref.slice(0, 3))

  await page.locator('[title="Reset edits"]').click()
  await page.getByRole("button", { name: /^Contrast checks/ }).click()
  const fix = page
    .getByRole("button", { name: /^Fix Primary foreground/ })
    .first()
  const originalDraft = await draft()
  await fix.click()
  expect(await draft()).toEqual(originalDraft)
  await click("Apply fix")
  await expect.poll(() => draft()).not.toEqual(originalDraft)
  await click("Undo")
  await expect.poll(() => draft()).toEqual(originalDraft)

  await click("Primitives")
  const secondary = button(f, "Secondary").first()
  await secondary.waitFor()
  const fill = () =>
    secondary.evaluate((e) => getComputedStyle(e).backgroundColor)
  const old = await fill()
  await button(f, "Background for All primitives").click()
  await pick(f, "Background token", "primary")
  await expect.poll(() => fill()).not.toBe(old)
  await f.getByRole("switch", { name: "Adapt controls to background" }).click()
  await expect.poll(() => fill()).toBe(old)
  expect(
    await f
      .locator(".primitive-examples")
      .first()
      .evaluate((e) => (e as HTMLElement).style.backgroundColor)
  ).toBe("var(--primary)")
  await button(f, "Close backdrop picker").click()

  await page
    .getByRole("navigation", { name: "Preview navigation" })
    .getByRole("button", { name: "Colors", exact: true })
    .click()
  await rows.first().waitFor()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    if (await button(page, "Close inspector").isVisible()) {
      await click("Close inspector")
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    expect(
      await f
        .locator(".cd-canvas")
        .evaluate((e) => e.scrollWidth <= e.clientWidth)
    ).toBe(true)
    await button(rows.first(), "Options").click()
    await exact("Color role").waitFor()
    await settle()
    const sampleBox = (await rows.first().boundingBox())!
    const panelBox = (await page.locator("aside").boundingBox())!
    expect(
      sampleBox.y + sampleBox.height,
      "selected sample above inspector"
    ).toBeLessThanOrEqual(panelBox.y + 1)
    expect(
      await page
        .locator("aside")
        .evaluate((e) => e.scrollWidth <= e.clientWidth)
    ).toBe(true)
    await click("Close inspector")
  }
})

test("Dual /colors ContrastChecks panels synchronize Fix preview, retain on sibling collapse, invalidate on indirect var() edits, and Undo atomically", async ({
  page,
}) => {
  await page.goto("/colors")
  const f = previewFrame(page)
  await f.locator(".cd-sample").first().waitFor()
  await settleFrames(page)

  const stagePanel = f.locator(".contrast-checks.cc-stage")
  const sidebarPanel = page.locator(".contrast-checks.cc-inspector")
  const stageTrigger = stagePanel.getByRole("button", {
    name: /^Contrast checks/,
  })
  const sidebarTrigger = sidebarPanel.getByRole("button", {
    name: /^Contrast checks/,
  })
  const stagePreview = stagePanel.getByRole("region", {
    name: "Contrast fix preview",
  })
  const sidebarPreview = sidebarPanel.getByRole("region", {
    name: "Contrast fix preview",
  })

  // 1. Disclosures and Issues-only toggles remain independent per panel
  await stageTrigger.click()
  await expect(stagePanel.locator(".cc-body")).toBeVisible()
  await expect(sidebarPanel.locator(".cc-body")).toBeHidden()

  await sidebarTrigger.click()
  await expect(sidebarPanel.locator(".cc-body")).toBeVisible()

  const stageIssues = stagePanel.getByRole("button", { name: /^Issues only/ })
  const sidebarIssues = sidebarPanel.getByRole("button", {
    name: /^Issues only/,
  })
  await sidebarIssues.click()
  await expect(sidebarIssues).toHaveAttribute("aria-pressed", "true")
  await expect(stageIssues).toHaveAttribute("aria-pressed", "false")
  await expect(stagePanel.locator(".cc-pair")).toHaveCount(10)
  expect(await sidebarPanel.locator(".cc-pair").count()).toBeLessThan(10)

  // 2. Triggering Fix in the stage reflects one synchronized preview across both panels
  await stagePanel
    .getByRole("button", { name: /^Fix Primary foreground/ })
    .first()
    .click()
  await expect(stagePreview).toBeVisible()
  await expect(sidebarPreview).toBeVisible()
  await expect(stagePanel.locator(".cc-score-delta").first()).toBeVisible()
  await expect(sidebarPanel.locator(".cc-score-delta").first()).toBeVisible()

  // 3. Collapsing one sibling panel preserves the preview in the open panel;
  //    collapsing the last open panel clears it.
  await stageTrigger.click()
  await expect(stagePanel.locator(".cc-body")).toBeHidden()
  await expect(sidebarPreview).toBeVisible()

  await sidebarTrigger.click()
  await expect(sidebarPanel.locator(".cc-body")).toBeHidden()
  await sidebarTrigger.click()
  await expect(sidebarPanel.locator(".cc-body")).toBeVisible()
  await expect(sidebarPreview).toHaveCount(0)

  // 4. Editing an indirect token referenced via var(...) in a Generated-mode direct
  //    override invalidates the active Fix preview immediately across both panels.
  await page
    .getByRole("button", { name: /Advanced · Direct overrides/ })
    .click()
  const secondaryInput = page.locator("#secondary")
  await secondaryInput.click()
  await secondaryInput.fill("var(--chart-1)")
  await secondaryInput.press("Enter")
  await settleFrames(page)

  await stageTrigger.click()
  await expect(stagePanel.locator(".cc-body")).toBeVisible()
  await stagePanel
    .getByRole("button", { name: /^Fix Primary foreground/ })
    .first()
    .click()
  await expect(stagePreview).toBeVisible()
  await expect(sidebarPreview).toBeVisible()

  await page.getByRole("button", { name: /Charts & Status/ }).click()
  const chartInput = page.locator("#chart-1")
  await chartInput.click()
  await chartInput.fill("#112233")
  await chartInput.press("Enter")
  await expect(stagePreview).toHaveCount(0)
  await expect(sidebarPreview).toHaveCount(0)

  // 5. Applying a synchronized Fix from the sibling panel commits one atomic Undo step
  await stagePanel
    .getByRole("button", { name: /^Fix Primary foreground/ })
    .first()
    .click()
  await expect(stagePreview).toBeVisible()
  await expect(sidebarPreview).toBeVisible()

  const draftBeforeFix = await readStoredDraft<StoredDraft>(page)
  await sidebarPanel
    .getByRole("button", { name: "Apply fix", exact: true })
    .click()
  await expect(stagePreview).toHaveCount(0)
  await expect(sidebarPreview).toHaveCount(0)
  await expect
    .poll(() => readStoredDraft<StoredDraft>(page))
    .not.toEqual(draftBeforeFix)

  await page.getByRole("button", { name: "Undo", exact: true }).click()
  await expect
    .poll(() => readStoredDraft<StoredDraft>(page))
    .toEqual(draftBeforeFix)
})

test("Destination-owned jumps: cold-mount Surface/Role focus from Components tab, #ring inside Borders & Inputs, and mobile /colors closed-drawer boot", async ({
  page,
  browser,
  baseURL,
}) => {
  // 1. Cold-mount Surface/Role jump: boot directly on /colors?panel=surfaces so
  //    ComponentsTab is active and neither FoundationsTab nor ColorPanel has loaded yet.
  await page.goto("/colors?panel=surfaces")
  const f = previewFrame(page)
  const rows = f.locator(".cd-sample")
  await rows.first().waitFor()
  await expect(
    page
      .getByRole("group", { name: "Inspector tabs" })
      .getByRole("button", { name: "Components", exact: true })
  ).toHaveAttribute("aria-pressed", "true")

  // Clicking a Surface/Role button must reveal Foundations -> Colors -> Surface overrides
  // and focus the ColorPanel inspect control once its lazy chunks finish mounting.
  await rows
    .nth(1)
    .getByRole("button", { name: "Options", exact: true })
    .click()
  await expect(page.getByLabel("Color surface", { exact: true })).toHaveText(
    /Dialog/
  )
  await expect(page.getByLabel("Color role", { exact: true })).toHaveText(
    /Control/
  )
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(document.activeElement?.closest(".color-panel .cp-inspect"))
      )
    )
    .toBe(true)

  // 2. #ring token jump in Tokens mode must land inside Foundations -> Colors -> Borders & Inputs
  //    rather than the Focus section's #ring control (even when Focus was open).
  await page
    .getByRole("group", { name: "Color system" })
    .getByRole("button", { name: "Tokens", exact: true })
    .click()
  await openSection(page, "Focus")
  await expect(page.locator("#ring")).toBeVisible()

  const stagePanel = f.locator(".contrast-checks.cc-stage")
  await stagePanel.getByRole("button", { name: /^Contrast checks/ }).click()
  await stagePanel.locator('button[title="Jump to --ring"]').click()

  await expect
    .poll(() =>
      page.evaluate(() => {
        const active = document.activeElement
        if (!(active instanceof HTMLElement)) return null
        return {
          id: active.id,
          section: active
            .closest(".studio-section")
            ?.querySelector(".fold-title")
            ?.textContent?.trim(),
          subsection: active
            .closest(".sub-disclosure")
            ?.querySelector(".sub-trigger > span:first-of-type")
            ?.textContent?.trim(),
        }
      })
    )
    .toEqual({
      id: "ring",
      section: "Colors",
      subsection: "Borders & Inputs",
    })

  // 3. Mobile (<= 820px / <= 600px) /colors boots with inspector closed and scrolls
  //    the selected Surface card into view above the bottom-sheet via ColorDemo refs.
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    baseURL,
  })
  const mobilePage = await mobileCtx.newPage()
  const mobileCollector = attachErrorListeners(mobilePage)
  try {
    await mobilePage.goto("/colors")
    const mf = previewFrame(mobilePage)
    const mobileRows = mf.locator(".cd-sample")
    await mobileRows.first().waitFor()
    await settleFrames(mobilePage)

    await expect(mobilePage.locator(".shell.closed")).toBeVisible()

    await mobileRows
      .nth(2)
      .getByRole("button", { name: "Options", exact: true })
      .click()
    await mobilePage.getByLabel("Color role", { exact: true }).waitFor()
    await settleFrames(mobilePage)

    await expect(mobilePage.locator(".shell:not(.closed)")).toBeVisible()
    await expect(
      mobilePage.getByLabel("Color surface", { exact: true })
    ).toHaveText(/Menu/)
    const sampleBox = (await mobileRows.nth(2).boundingBox())!
    const panelBox = (await mobilePage.locator("aside").boundingBox())!
    expect(sampleBox.y).toBeGreaterThanOrEqual(0)
    expect(sampleBox.y + sampleBox.height).toBeLessThanOrEqual(panelBox.y + 2)
    mobileCollector.assertNoErrors()
  } finally {
    await mobileCtx.close()
  }
})
