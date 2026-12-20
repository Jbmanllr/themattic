import { toPaintedSrgb } from "@themattic/theme"
import { expect, test } from "../helpers/fixtures.ts"
import {
  attachErrorListeners,
  previewFrame,
  primaryPreviewButton,
  settleFrames,
} from "../helpers/studio.ts"

type PaintedRgb = NonNullable<ReturnType<typeof toPaintedSrgb>>

function compositeOver(fg: PaintedRgb, bg: PaintedRgb): PaintedRgb {
  const a = fg.alpha ?? 1
  return {
    mode: "rgb",
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    alpha: 1,
  }
}

function linearizeSrgb(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(color: PaintedRgb): number {
  return (
    0.2126 * linearizeSrgb(color.r) +
    0.7152 * linearizeSrgb(color.g) +
    0.0722 * linearizeSrgb(color.b)
  )
}

function contrastOver(
  fgCss: string,
  bgCss: string,
  backdropCss?: string
): number {
  const rawBg = toPaintedSrgb(bgCss)
  const rawFg = toPaintedSrgb(fgCss)
  if (!rawBg || !rawFg) {
    throw new Error(`Could not parse colors: fg=${fgCss}, bg=${bgCss}`)
  }
  const rawBackdrop = backdropCss ? toPaintedSrgb(backdropCss) : undefined
  if (backdropCss && !rawBackdrop) {
    throw new Error(`Could not parse backdrop color: ${backdropCss}`)
  }
  const baseBg =
    rawBackdrop && (rawBg.alpha ?? 1) < 1
      ? compositeOver(rawBg, rawBackdrop)
      : { ...rawBg, alpha: 1 }
  const effFg =
    (rawFg.alpha ?? 1) < 1
      ? compositeOver(rawFg, baseBg)
      : { ...rawFg, alpha: 1 }
  const l1 = relativeLuminance(effFg)
  const l2 = relativeLuminance(baseBg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

test.describe("Studio chrome accessibility, WCAG AA contrast, keyboard UX, and viewports", () => {
  test("Computed Studio chrome text (>= 4.5:1) and focus ring + control border (>= 3:1) contrast in Light, Dark, and Match modes @smoke", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    const selectStudioTheme = async (
      choice: "Light" | "Dark" | "Match preview"
    ) => {
      await page
        .getByRole("button", { name: "Studio theme", exact: true })
        .click()
      await page
        .getByRole("menuitemradio", { name: choice, exact: true })
        .click()
      await settleFrames(page)
    }

    // Enter "Match preview" from "Light" (forcing light -> dark), then toggle
    // preview mode to "light" without re-clicking "Match preview" (proving live
    // dark -> light tracking), before selecting "Dark" over a light preview
    // (proving "Dark" overrides light rather than inheriting prior state).
    for (const [choice, previewMode, expectedResolved, clickChoice] of [
      ["Light", "dark", "light", true],
      ["Match preview", "dark", "dark", true],
      ["Match preview", "light", "light", false],
      ["Dark", "light", "dark", true],
    ] as const) {
      await page.getByRole("button", { name: previewMode, exact: true }).click()
      await settleFrames(page)
      if (clickChoice) await selectStudioTheme(choice)
      expect(
        await page.evaluate(() => document.documentElement.dataset.studioTheme),
        `${choice} with ${previewMode} preview`
      ).toBe(expectedResolved)

      const resolved = await page.evaluate(() => {
        const probe = (expr: string) => {
          const el = document.createElement("span")
          el.style.color = expr
          document.body.appendChild(el)
          const value = getComputedStyle(el).color
          el.remove()
          return value
        }
        return {
          chromeBg: probe("var(--studio-chrome-bg)"),
          controlBg: probe("var(--studio-control-bg)"),
          codeBg: probe("var(--studio-code-bg)"),
          inkPrimary: probe("var(--studio-ink-primary)"),
          inkSecondary: probe("var(--studio-ink-secondary)"),
          inkMuted: probe("var(--studio-ink-muted)"),
          accentInk: probe("var(--studio-accent-ink)"),
          danger: probe("var(--studio-danger)"),
          diffAdd: probe("var(--studio-diff-add)"),
          diffDel: probe("var(--studio-diff-del)"),
          controlBorder: probe("var(--studio-control-border)"),
          sliderTrack: probe("var(--studio-slider-track)"),
          switchOff: probe("var(--studio-switch-off)"),
          focusRing: probe(
            "color-mix(in oklab, var(--ring) var(--tm-focus-opacity, 90%), transparent)"
          ),
          focusWidth: getComputedStyle(document.documentElement)
            .getPropertyValue("--tm-focus-width")
            .trim(),
        }
      })

      // Text contrast >= 4.5:1
      for (const [label, fg, bg, backdrop] of [
        ["inkPrimary on chromeBg", resolved.inkPrimary, resolved.chromeBg],
        ["inkSecondary on chromeBg", resolved.inkSecondary, resolved.chromeBg],
        ["inkMuted on chromeBg", resolved.inkMuted, resolved.chromeBg],
        ["inkPrimary on controlBg", resolved.inkPrimary, resolved.controlBg],
        ["accentInk on chromeBg", resolved.accentInk, resolved.chromeBg],
        ["danger on chromeBg", resolved.danger, resolved.chromeBg],
        [
          "diffAdd on codeBg",
          resolved.diffAdd,
          resolved.codeBg,
          resolved.chromeBg,
        ],
        [
          "diffDel on codeBg",
          resolved.diffDel,
          resolved.codeBg,
          resolved.chromeBg,
        ],
      ] as const) {
        const ratio = contrastOver(fg, bg, backdrop)
        expect(
          ratio,
          `${choice} (${expectedResolved}) ${label}: ${ratio.toFixed(2)}:1 < 4.5`
        ).toBeGreaterThanOrEqual(4.5)
      }

      // Non-text UI controls & focus rings >= 3:1
      expect(parseFloat(resolved.focusWidth)).toBeGreaterThanOrEqual(2)
      for (const [label, fg, bg] of [
        ["focusRing on chromeBg", resolved.focusRing, resolved.chromeBg],
        ["focusRing on controlBg", resolved.focusRing, resolved.controlBg],
        [
          "controlBorder on controlBg",
          resolved.controlBorder,
          resolved.controlBg,
        ],
        ["sliderTrack on chromeBg", resolved.sliderTrack, resolved.chromeBg],
        ["switchOff on chromeBg", resolved.switchOff, resolved.chromeBg],
      ] as const) {
        const ratio = contrastOver(fg, bg)
        expect(
          ratio,
          `${choice} (${expectedResolved}) ${label}: ${ratio.toFixed(2)}:1 < 3.0`
        ).toBeGreaterThanOrEqual(3.0)
      }
    }
  })

  test("Skip links, Export ARIA tabs, 5-level layered Escape, global shortcuts (incl. Ctrl+Y), and live regions @smoke", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // 1. Skip links move focus to #studio-preview and #studio-inspector
    const skipPreview = page.getByRole("link", { name: "Skip to preview" })
    await skipPreview.focus()
    await skipPreview.press("Enter")
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id))
      .toBe("studio-preview")

    const skipInspector = page.getByRole("link", { name: "Skip to inspector" })
    await skipInspector.focus()
    await skipInspector.press("Enter")
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id))
      .toBe("studio-inspector")

    // 2. Export ARIA tabs: role="tablist", role="tab", ArrowRight switching, role="tabpanel"
    await page.getByRole("button", { name: "Export", exact: true }).click()
    const dialog = page.getByRole("dialog")
    await dialog.waitFor()
    const tablist = dialog.getByRole("tablist", { name: "Export tools" })
    await tablist.waitFor()
    const cssTab = tablist.getByRole("tab", { name: "CSS", exact: true })
    const filesTab = tablist.getByRole("tab", { name: "Files", exact: true })
    expect(await cssTab.getAttribute("aria-selected")).toBe("true")
    await cssTab.focus()
    await page.keyboard.press("ArrowRight")
    expect(await filesTab.getAttribute("aria-selected")).toBe("true")
    await expect(dialog.getByRole("tabpanel")).toContainText("Editable project")
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "hidden" })

    // 3. Global shortcuts: Cmd/Ctrl+K, Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, Ctrl+Y, and suppression in inputs
    const undoBtn = page.getByRole("button", { name: "Undo", exact: true })
    const redoBtn = page.getByRole("button", { name: "Redo", exact: true })
    expect(await undoBtn.isDisabled()).toBe(true)

    // Switch preview mode to create an undoable draft entry + verify polite live region
    await page.getByRole("button", { name: "light", exact: true }).click()
    await expect(undoBtn).toBeEnabled()
    const liveStatus = page
      .locator('[role="status"][aria-live="polite"]')
      .first()
    await expect(liveStatus).toContainText(/Switched preview to light mode/i)

    // Blur editable targets and test Ctrl+Z (undo), Ctrl+Y (redo), Shift+Ctrl+Z (redo)
    await page.locator("header.top").click({ position: { x: 4, y: 4 } })
    await page.keyboard.press("Control+z")
    await expect(liveStatus).toContainText(/Undid change/i)
    await expect(redoBtn).toBeEnabled()

    await page.keyboard.press("Control+y")
    await expect(liveStatus).toContainText(/Redid change/i)

    await page.keyboard.press("Control+z")
    await expect(redoBtn).toBeEnabled()
    await page.keyboard.press("Control+Shift+z")
    await expect(liveStatus).toContainText(/Redid change/i)

    // Ctrl+K opens token search and focuses the search box; shortcuts suppressed while editing input
    await page.keyboard.press("Control+k")
    const searchInput = page.getByRole("textbox", { name: "Find a token" })
    await searchInput.waitFor()
    await expect(searchInput).toBeFocused()
    await searchInput.fill("radius")
    await page.keyboard.press("Control+z")
    // Live status should NOT have flipped back to Undid change while typing in input
    await expect(liveStatus).not.toContainText(/Undid change/i)

    // 4. Strict 5-level layered Escape dismissal (one layer per keypress)
    // First prove Level 1 (Export dialog) -> Level 2 (element inspect) -> Level 3 (token search)
    // at desktop width where the topbar and inspector are side by side.
    const inspectBtn = page.getByRole("button", { name: /Inspect element/i })
    await searchInput.blur()
    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "Export", exact: true }).click()
    await dialog.waitFor()

    // Escape #1 -> closes Export dialog only; inspect mode and token search stay open
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "hidden" })
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    await expect(searchInput).toBeVisible()

    // Escape #2 -> exits element inspect mode only; token search stays open
    await page.keyboard.press("Escape")
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(searchInput).toBeVisible()

    // Escape #3 -> closes token search
    await page.keyboard.press("Escape")
    await searchInput.waitFor({ state: "hidden" })

    // Switch to tablet width (768px <= 820px) where the inspector opens as a
    // dismissible overlay drawer above a scrim, and prove Level 2 -> Level 3 -> Level 4 -> Level 5.
    await page.setViewportSize({ width: 768, height: 900 })
    await settleFrames(page)

    const toggleInspector = page.getByRole("button", {
      name: "Toggle inspector",
      exact: true,
    })
    const closeInspector = page.getByRole("button", {
      name: "Close inspector",
      exact: true,
    })
    if (await closeInspector.isVisible()) {
      await closeInspector.click()
    }
    await expect(page.locator(".shell.closed")).toBeVisible()

    // Open Level 2 (element inspect mode) while preview bar is unobstructed
    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")

    // Open Level 4 (mobile drawer) and Level 3 (token search inside drawer)
    await toggleInspector.click()
    await expect(page.locator(".shell:not(.closed)")).toBeVisible()
    const findBtn = page.getByRole("button", {
      name: "Find a token",
      exact: true,
    })
    await findBtn.click()
    await searchInput.waitFor()
    await searchInput.blur()

    // Escape -> exits element inspect mode only; search & drawer remain open
    await page.keyboard.press("Escape")
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(searchInput).toBeVisible()
    await expect(page.locator(".shell:not(.closed)")).toBeVisible()

    // Escape -> closes token search only; drawer remains open
    await page.keyboard.press("Escape")
    await searchInput.waitFor({ state: "hidden" })
    await expect(page.locator(".shell:not(.closed)")).toBeVisible()

    // Escape -> closes mobile drawer and restores focus to Toggle inspector
    await page.keyboard.press("Escape")
    await expect(page.locator(".shell.closed")).toBeVisible()
    await expect(toggleInspector).toBeFocused()

    // Escape #5 -> exits fullscreen preview
    await page.getByRole("button", { name: "Full screen", exact: true }).click()
    await expect(page.locator(".shell.full")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.locator(".shell.full")).toHaveCount(0)

    // 5. Persistent Studio live-region containers (never <button> with status/alert role)
    // and role="alert" live region on invalid import syntax
    const studioLiveRegions = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".studio-live-region"), (el) => ({
        tag: el.tagName,
        role: el.getAttribute("role"),
        live: el.getAttribute("aria-live"),
      }))
    )
    expect(studioLiveRegions).toEqual([
      { tag: "DIV", role: "status", live: "polite" },
      { tag: "DIV", role: "alert", live: "assertive" },
    ])

    await page
      .getByRole("button", { name: "Import theme CSS", exact: true })
      .click()
    const importDialog = page.getByRole("dialog")
    await importDialog.waitFor()
    await importDialog
      .getByRole("textbox", { name: "Paste CSS" })
      .fill(":root { --primary: ")
    await expect(importDialog.getByRole("alert")).toBeVisible()
    await page.keyboard.press("Escape")
    await importDialog.waitFor({ state: "hidden" })
  })

  test("5-viewport zero-overflow matrix, mobile overlay drawer, /colors bottom-sheet, coarse-pointer targets, and assistive media queries @smoke", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const viewports = [
      { width: 1440, height: 900, expectOpen: true },
      { width: 1024, height: 768, expectOpen: true },
      { width: 768, height: 1024, expectOpen: false },
      { width: 390, height: 844, expectOpen: false },
      { width: 320, height: 568, expectOpen: false },
    ] as const

    for (const vp of viewports) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        baseURL,
      })
      const page = await ctx.newPage()
      const collector = attachErrorListeners(page)
      try {
        await page.goto("/")
        await previewFrame(page).locator("#workspace").waitFor()
        await settleFrames(page)

        const shellClosed = await page
          .locator(".shell")
          .evaluate((el) => el.classList.contains("closed"))
        expect(shellClosed, `${vp.width}x${vp.height} boot drawer state`).toBe(
          !vp.expectOpen
        )
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          `${vp.width}x${vp.height} root horizontal overflow`
        ).toBe(true)

        if (!vp.expectOpen) {
          // Verify overlay drawer + scrim + focus restore
          const toggle = page.getByRole("button", {
            name: "Toggle inspector",
            exact: true,
          })
          await toggle.click()
          await expect(page.locator(".drawer-scrim")).toBeVisible()
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth
            ),
            `${vp.width}x${vp.height} drawer open overflow`
          ).toBe(true)
          await page.keyboard.press("Escape")
          await expect(page.locator(".shell.closed")).toBeVisible()
          await expect(toggle).toBeFocused()
        }

        if (vp.width <= 390) {
          // Verify /colors bottom-sheet split on <= 600px
          await page.goto("/colors")
          await previewFrame(page).locator(".cd-sample").first().waitFor()
          await previewFrame(page)
            .locator(".cd-sample")
            .first()
            .getByRole("button", { name: "Options", exact: true })
            .click()
          await page.getByLabel("Color role", { exact: true }).waitFor()
          const sampleBox = (await previewFrame(page)
            .locator(".cd-sample")
            .first()
            .boundingBox())!
          const panelBox = (await page.locator("aside").boundingBox())!
          expect(sampleBox.y + sampleBox.height).toBeLessThanOrEqual(
            panelBox.y + 2
          )
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth
            )
          ).toBe(true)
        }

        collector.assertNoErrors()
      } finally {
        await ctx.close()
      }
    }

    // Coarse-pointer touch target dimensions (>= 36px header/nav/dialog, >= 32px inspector)
    const touchCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: browserName === "chromium",
      baseURL,
    })
    const touchPage = await touchCtx.newPage()
    const touchCollector = attachErrorListeners(touchPage)
    try {
      await touchPage.goto("/")
      await previewFrame(touchPage).locator("#workspace").waitFor()
      const isCoarse = await touchPage.evaluate(
        () => window.matchMedia("(pointer: coarse)").matches
      )
      if (browserName === "chromium") {
        expect(isCoarse).toBe(true)
      }
      if (isCoarse) {
        const exportBox = (await touchPage
          .getByRole("button", { name: "Export", exact: true })
          .boundingBox())!
        expect(exportBox.height).toBeGreaterThanOrEqual(36)

        await touchPage
          .getByRole("button", { name: "Toggle inspector", exact: true })
          .click()
        const foldBox = (await touchPage
          .locator("aside .fold")
          .first()
          .boundingBox())!
        expect(foldBox.height).toBeGreaterThanOrEqual(32)
      }

      // Assistive media preferences: reduced-motion, prefers-contrast: more,
      // prefers-reduced-transparency: reduce, forced-colors: active (computed CSS effects)
      await touchPage.emulateMedia({
        reducedMotion: "reduce",
        contrast: "more",
      })
      await settleFrames(touchPage)
      const reducedDur = await primaryPreviewButton(
        previewFrame(touchPage)
      ).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))
      expect(reducedDur).toBe(0)

      const moreContrast = await touchPage.evaluate(() => {
        const root = getComputedStyle(document.documentElement)
        const probe = document.createElement("span")
        probe.style.color = "var(--studio-ink-muted)"
        document.body.appendChild(probe)
        const mutedRgb = getComputedStyle(probe).color
        probe.remove()
        return {
          inkSecondary: root
            .getPropertyValue("--studio-ink-secondary")
            .trim()
            .toLowerCase(),
          focusOpacity: root.getPropertyValue("--tm-focus-opacity").trim(),
          mutedRgb,
        }
      })
      expect(moreContrast.inkSecondary).toBe("#262626")
      expect(moreContrast.focusOpacity).toBe("100%")
      expect(moreContrast.mutedRgb).toBe("rgb(51, 51, 51)")

      if (browserName === "chromium") {
        const cdp = await touchPage.context().newCDPSession(touchPage)
        await cdp.send("Emulation.setEmulatedMedia", {
          features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
        })
        await settleFrames(touchPage)
        const reducedTransparency = await touchPage.evaluate(() => {
          const root = getComputedStyle(document.documentElement)
          const probe = document.createElement("span")
          probe.style.backgroundColor = "var(--studio-accent-soft)"
          document.body.appendChild(probe)
          const accentSoftRgb = getComputedStyle(probe).backgroundColor
          probe.remove()
          return {
            wellBg: root
              .getPropertyValue("--studio-well-bg")
              .trim()
              .toLowerCase(),
            accentSoftRgb,
          }
        })
        expect(reducedTransparency.wellBg).toBe("#e7e7e7")
        expect(reducedTransparency.accentSoftRgb).toBe("rgb(219, 234, 254)")

        await touchPage.emulateMedia({ forcedColors: "active" })
        await settleFrames(touchPage)
        const forcedColorsEffect = await touchPage.evaluate(() => {
          const swatch = document.querySelector(".themePick i")
          const topBtn = document.querySelector("header.top button")
          return {
            matches: window.matchMedia("(forced-colors: active)").matches,
            swatchForcedColorAdjust: swatch
              ? getComputedStyle(swatch).getPropertyValue("forced-color-adjust")
              : "",
            topBtnBorderWidth: topBtn
              ? parseFloat(getComputedStyle(topBtn).borderTopWidth)
              : 0,
          }
        })
        expect(forcedColorsEffect.matches).toBe(true)
        expect(forcedColorsEffect.swatchForcedColorAdjust).toBe("none")
        expect(forcedColorsEffect.topBtnBorderWidth).toBeGreaterThanOrEqual(1)
      }

      touchCollector.assertNoErrors()
    } finally {
      await touchCtx.close()
    }
  })

  test("PreviewSession channels: capture-phase iframe Escape over open preview popup, element-inspect overlay, Cmd/Ctrl+K & Skip clearing inspect, and Charts previewEpoch reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    const f = previewFrame(page)
    await f.locator("#workspace").waitFor()

    const inspectBtn = page.getByRole("button", { name: /Inspect element/i })
    const searchInput = page.getByRole("textbox", { name: "Find a token" })

    // 1. Capture-phase iframe Escape closes ONLY an open Base UI preview popup
    //    while leaving stacked Studio modes (element inspect + token search) intact.
    await primaryPreviewButton(f).click()
    const previewDialog = f.getByRole("dialog")
    await previewDialog.waitFor()

    await page
      .getByRole("button", { name: "Find a token", exact: true })
      .click()
    await searchInput.waitFor()
    await searchInput.blur()
    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    await expect(previewDialog).toBeVisible()

    // Press Escape on the Cancel button inside the preview dialog so Escape fires inside the iframe
    await previewDialog
      .getByRole("button", { name: "Cancel", exact: true })
      .press("Escape")
    await previewDialog.waitFor({ state: "hidden" })
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    await expect(searchInput).toBeVisible()

    // Subsequent Escape presses dismiss Studio modes one level at a time
    await page.keyboard.press("Escape")
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(searchInput).toBeVisible()
    await page.keyboard.press("Escape")
    await searchInput.waitFor({ state: "hidden" })

    // 2. Element-inspect overlay highlights hovered component and clicking selects its family
    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    const inviteBtn = primaryPreviewButton(f)
    await inviteBtn.hover()
    const overlay = f.locator("[data-tm-inspect-overlay]")
    await expect(overlay).toBeVisible()
    await expect(overlay).toContainText("Button")

    await inviteBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(overlay).toHaveCount(0)
    await expect(
      page
        .getByRole("group", { name: "Inspector tabs" })
        .getByRole("button", { name: "Components", exact: true })
    ).toHaveAttribute("aria-pressed", "true")
    await expect(
      page
        .getByRole("group", { name: "Component family" })
        .getByRole("button", { name: /^Buttons/ })
    ).toHaveAttribute("aria-pressed", "true")

    // 3. Cmd/Ctrl+K and Skip to inspector both clear element-inspect mode
    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("Control+k")
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(overlay).toHaveCount(0)
    await expect(searchInput).toBeFocused()
    await page.keyboard.press("Escape")
    await searchInput.waitFor({ state: "hidden" })

    await inspectBtn.click()
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "true")
    const skipInspector = page.getByRole("link", { name: "Skip to inspector" })
    await skipInspector.focus()
    await skipInspector.press("Enter")
    await expect(inspectBtn).toHaveAttribute("aria-pressed", "false")
    await expect(overlay).toHaveCount(0)
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id))
      .toBe("studio-inspector")

    // 4. Returning to /charts after an in-frame sync-url category switch and /themes visit
    //    bumps previewEpoch and reloads the preview frame cleanly to Area Charts.
    const previewNav = page.getByRole("navigation", {
      name: "Preview navigation",
    })
    await previewNav
      .getByRole("button", { name: "Charts", exact: true })
      .click()
    await page.waitForURL(/\/charts$/)
    const areaTab = f.getByRole("tab", { name: "Area Charts", exact: true })
    const radarTab = f.getByRole("tab", { name: "Radar Charts", exact: true })
    await areaTab.waitFor()
    await expect(areaTab).toHaveAttribute("aria-selected", "true")

    await radarTab.click()
    await page.waitForURL(/\/charts\/radar$/)
    await expect(radarTab).toHaveAttribute("aria-selected", "true")

    await page
      .getByRole("button", { name: "Browse themes", exact: true })
      .click()
    await page.waitForURL(/\/themes$/)

    await previewNav
      .getByRole("button", { name: "Charts", exact: true })
      .click()
    await page.waitForURL(/\/charts$/)
    await expect(areaTab).toHaveAttribute("aria-selected", "true")
  })
})
