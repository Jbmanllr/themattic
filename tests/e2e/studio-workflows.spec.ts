import { readFile } from "node:fs/promises"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
} from "../../src/storage.ts"
import { expect, test } from "../helpers/fixtures.ts"
import { options, pick } from "../helpers/pickers.ts"
import {
  openFoundations,
  importCssPasteViaDialog,
  importFileViaDialog,
  importInvalidFileViaDialog,
  openImportDialog,
  previewFrame,
  primaryPreviewButton,
  readStoredDraft,
  sectionTrigger,
  settleFrames,
} from "../helpers/studio.ts"

test.use({
  viewport: { width: 1440, height: 920 },
})

test.describe("Studio import/export, persistence recovery, and unified WCAG contrast workbench", () => {
  test("File + paste CSS import dry-run, skipped disclosure, syntax error alert, Replace vs Merge, and atomic undo @smoke", async ({
    page,
  }) => {
    const frame = previewFrame(page)
    const primary = primaryPreviewButton(frame)
    const themeCombo = page.getByRole("combobox", {
      name: "Theme",
      exact: true,
    })

    await page.goto("/")
    await primary.waitFor()

    // 1. Open Import dialog, test PostCSS syntax error alert disables submit
    const dialog = await openImportDialog(page)
    const textarea = dialog.getByRole("textbox", { name: "Paste CSS" })
    await textarea.fill(":root {\n  --primary: #112233;\n  --broken: ")
    await expect(dialog.getByRole("alert")).toBeVisible()
    await expect(
      dialog.getByRole("button", { name: "Import CSS", exact: true })
    ).toBeDisabled()

    // 2. Paste valid shadcn/tweakcn CSS with recognized tokens + skipped legacy --themattic-* keys
    await textarea.fill(`/* tweakcn sample */
@import "tailwindcss";
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: #1a56db;
  --primary-foreground: #ffffff;
  --themattic-legacy-foo: 12px;
  --custom-unrelated: 4px;
}
.dark {
  --background: #0b0f19;
  --primary: #3b82f6;
}`)
    await expect(dialog.getByRole("status")).toContainText(
      /Ready:\s*\d+\s*tokens\s*\(\d+\s*light,\s*\d+\s*dark\)\s*·\s*\d+\s*skipped/i
    )

    // Expandable skipped declarations disclosure
    const skippedTrigger = dialog.getByRole("button", {
      name: /Skipped declarations/i,
    })
    await skippedTrigger.click()
    await expect(dialog.locator(".import-skipped-list")).toContainText(
      "--themattic-legacy-foo"
    )

    // Replace import commits fresh Imported theme in Tokens mode + status confirmation
    await dialog
      .getByRole("button", { name: "Import CSS", exact: true })
      .click()
    await dialog.waitFor({ state: "hidden" })
    await expect(themeCombo).toContainText("Imported")
    await expect(
      page.locator('[role="status"][aria-live="polite"]').first()
    ).toContainText(/Imported/i)

    // Never stores dead legacy --themattic-* keys
    const storedAfterReplace = await readStoredDraft(page)
    expect(JSON.stringify(storedAfterReplace)).not.toContain("themattic-legacy")

    // Atomic undo reverts back to Linear
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect(themeCombo).toContainText("Linear")

    // 3. Merge into current theme overlays tokens onto Linear while preserving Preset name
    await importCssPasteViaDialog(
      page,
      ":root { --primary: #0f766e; } .dark { --primary: #14b8a6; }",
      { merge: true }
    )
    await expect(themeCombo).toContainText("Linear")
    await expect
      .poll(() =>
        primary.evaluate((el) => getComputedStyle(el).backgroundColor)
      )
      .toBe("rgb(20, 184, 166)")

    // Atomic undo removes merged override
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect
      .poll(() =>
        primary.evaluate((el) => getComputedStyle(el).backgroundColor)
      )
      .not.toBe("rgb(20, 184, 166)")
  })

  test("Shared OKLCH/HEX/HSL/RGB format selector, Gamut-mapped to sRGB, theme.css/shadcn.css/DTCG/themattic.json round-trips @smoke", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // Inject a wide-gamut OKLCH color so sRGB gamut-mapping indicator triggers
    await importCssPasteViaDialog(
      page,
      `:root {
        --background: #ffffff;
        --foreground: #111111;
        --primary: oklch(0.68 0.31 145);
        --primary-foreground: #052e16;
      }
      .dark {
        --background: #0a0a0a;
        --foreground: #f5f5f5;
        --primary: oklch(0.75 0.30 145);
        --primary-foreground: #052e16;
      }`
    )

    // Open Export modal and switch shared Color format across CSS & Files tabs
    await page.getByRole("button", { name: "Export", exact: true }).click()
    const dialog = page.getByRole("dialog")
    await dialog.waitFor()

    const pre = dialog.locator("pre.export-css-preview")
    await expect(pre).toContainText("oklch(")

    // Switch to HEX -> triggers "Gamut-mapped to sRGB" badge and formats colors as #rrggbb
    await dialog.getByRole("button", { name: "HEX", exact: true }).click()
    await expect(dialog.locator(".gamut-badge")).toContainText(
      /Gamut-mapped to sRGB/
    )
    const hexSheet = await pre.innerText()
    expect(hexSheet).toMatch(/--primary:\s*#[0-9a-f]{6}/i)

    // Switch to HSL & RGB and verify syntax
    await dialog.getByRole("button", { name: "HSL", exact: true }).click()
    await expect(pre).toContainText("hsl(")
    await dialog.getByRole("button", { name: "RGB", exact: true }).click()
    await expect(pre).toContainText("rgb(")

    // Verify shared format persists onto Files tab (RGB selected) and downloads shadcn.css
    await dialog.getByRole("tab", { name: "Files", exact: true }).click()
    await expect(
      dialog.getByRole("button", { name: "RGB", exact: true })
    ).toHaveAttribute("aria-pressed", "true")
    const shadcnDl = page.waitForEvent("download")
    await dialog.getByRole("link", { name: "shadcn.css", exact: true }).click()
    const shadcnCss = await readFile((await (await shadcnDl).path())!, "utf8")
    expect(shadcnCss).not.toContain("--tm-")
    expect(shadcnCss).toContain("rgb(")
    expect(shadcnCss).toContain(".dark")

    // Download lossless themattic.json Project file
    const projDl = page.waitForEvent("download")
    await dialog
      .getByRole("link", { name: "themattic.json", exact: true })
      .click()
    const projectText = await readFile((await (await projDl).path())!, "utf8")
    const project = JSON.parse(projectText) as {
      format: string
      version: number
      draft: Record<string, unknown>
    }
    expect(project.format).toBe("themattic.project")
    expect(project.version).toBe(1)

    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "hidden" })

    // Reimport themattic.json + reject malformed/unsafe atomically
    await pick(page, "Theme", "Nova")
    await importFileViaDialog(page, {
      name: "themattic.json",
      mimeType: "application/json",
      content: projectText,
    })
    expect(await readStoredDraft(page)).toEqual(project.draft)

    await importInvalidFileViaDialog(page, {
      name: "bad.json",
      mimeType: "application/json",
      content: '{"format":"themattic.project","version":999,"draft":{}}',
    })
    expect(await readStoredDraft(page)).toEqual(project.draft)

    // Round-trip theme.css (HEX) back cleanly
    await importFileViaDialog(page, {
      name: "theme.css",
      mimeType: "text/css",
      content: hexSheet,
    })
    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toContainText("Imported")

    // Switch to Linear (Generated mode) and validate 105-token DTCG JSON in both modes
    await pick(page, "Theme", "Linear")
    await page.getByRole("button", { name: "Export", exact: true }).click()
    await dialog.waitFor()
    await dialog.getByRole("tab", { name: "Files", exact: true }).click()

    const lightDl = page.waitForEvent("download")
    await dialog
      .getByRole("link", { name: "Light.tokens.json", exact: true })
      .click()
    const lightDtcg = JSON.parse(
      await readFile((await (await lightDl).path())!, "utf8")
    ) as Record<
      string,
      Record<
        string,
        { $type: string; $value: { colorSpace: string; hex: string } }
      >
    >
    const lightTokens = Object.values(lightDtcg).flatMap(Object.values)
    expect(lightTokens).toHaveLength(105)
    expect(lightTokens[0]!.$type).toBe("color")
    expect(lightTokens[0]!.$value.colorSpace).toBe("srgb")

    const darkDl = page.waitForEvent("download")
    await dialog
      .getByRole("link", { name: "Dark.tokens.json", exact: true })
      .click()
    const darkDtcg = JSON.parse(
      await readFile((await (await darkDl).path())!, "utf8")
    ) as typeof lightDtcg
    expect(Object.values(darkDtcg).flatMap(Object.values)).toHaveLength(105)

    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "hidden" })
  })

  test("An unreadable draft stays in storage until its recovery copy is written", async ({
    page,
  }) => {
    // Recovery writes throw, as on a full quota, while the session flag is set.
    await page.addInitScript((recoveryKey) => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (
          key === recoveryKey &&
          sessionStorage.getItem("block-recovery") === "1"
        ) {
          throw new DOMException("Quota exceeded", "QuotaExceededError")
        }
        setItem.call(this, key, value)
      }
    }, STUDIO_DRAFT_RECOVERY_KEY)
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    const corruptRaw = "{not-valid-json!!!"
    await page.evaluate(
      ([draftKey, recoveryKey, raw]) => {
        localStorage.removeItem(recoveryKey!)
        localStorage.setItem(draftKey!, raw!)
        sessionStorage.setItem("block-recovery", "1")
      },
      [STUDIO_DRAFT_STORAGE_KEY, STUDIO_DRAFT_RECOVERY_KEY, corruptRaw]
    )
    await page.reload()
    await previewFrame(page).locator("#workspace").waitFor()
    const stored = (key: string) =>
      page.evaluate((k) => localStorage.getItem(k), key)

    // No copy was written, so the notice must not claim one.
    const notice = page.locator(".studio-notice-status")
    await expect(notice).toContainText(/could not/i)
    await expect(notice).not.toContainText(/saved to recovery storage/i)
    expect(await stored(STUDIO_DRAFT_RECOVERY_KEY)).toBeNull()

    // An edit while the copy still fails must not overwrite the only payload.
    await page.getByRole("button", { name: "light", exact: true }).click()
    await expect(
      page.getByRole("button", { name: "light", exact: true })
    ).toHaveAttribute("aria-pressed", "true")
    await settleFrames(page)
    expect(await stored(STUDIO_DRAFT_STORAGE_KEY)).toBe(corruptRaw)
    expect(await stored(STUDIO_DRAFT_RECOVERY_KEY)).toBeNull()

    // Once the copy can be written, the next edit backs up, then autosaves.
    await page.evaluate(() => sessionStorage.removeItem("block-recovery"))
    await page.getByRole("button", { name: "dark", exact: true }).click()
    await expect.poll(() => stored(STUDIO_DRAFT_RECOVERY_KEY)).toBe(corruptRaw)
    expect(await readStoredDraft(page)).toMatchObject({ mode: "dark" })
    await expect(notice).toContainText(/saved to recovery storage/i)
  })

  test("Corrupt draft recovery into themattic.studio.draft.recovery and unified Tokens + Generated Contrast checks with Fix/Fix all + undo @smoke", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // 1. Corrupt draft recovery: pause autosave until first edit, back up raw payload once
    const corruptRaw = "{not-valid-json!!!"
    await page.evaluate(
      ([draftKey, recoveryKey, raw]) => {
        localStorage.removeItem(recoveryKey!)
        localStorage.setItem(draftKey!, raw!)
      },
      [STUDIO_DRAFT_STORAGE_KEY, STUDIO_DRAFT_RECOVERY_KEY, corruptRaw]
    )
    await page.reload()
    await previewFrame(page).locator("#workspace").waitFor()

    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toContainText("Linear")
    await expect(page.locator(".studio-notice-status")).toContainText(
      /recovery storage/i
    )
    // Live-region wrapper is a non-button container with a real dismiss button inside
    const statusRegion = page.locator(
      '.studio-live-region[role="status"][aria-live="polite"]'
    )
    expect(await statusRegion.evaluate((el) => el.tagName)).toBe("DIV")
    const dismissStatusBtn = statusRegion.getByRole("button", {
      name: "Dismiss status notice",
      exact: true,
    })
    await expect(dismissStatusBtn).toBeVisible()
    expect(
      await dismissStatusBtn.evaluate((el) => ({
        tag: el.tagName,
        role: el.getAttribute("role"),
      }))
    ).toEqual({ tag: "BUTTON", role: null })
    await dismissStatusBtn.click()
    // The dismissed button is gone: focus moves to the Theme picker, not <body>
    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toBeFocused()
    await expect(page.locator(".studio-notice-status")).toHaveCount(0)
    await expect(statusRegion).toHaveCount(1)

    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        STUDIO_DRAFT_RECOVERY_KEY
      )
    ).toBe(corruptRaw)
    // Draft key remains untouched (autosave paused) until first edit
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        STUDIO_DRAFT_STORAGE_KEY
      )
    ).toBe(corruptRaw)

    // First edit resumes autosave cleanly without losing recovery slot
    await page.getByRole("button", { name: "light", exact: true }).click()
    await expect
      .poll(() =>
        page.evaluate(
          (key) => localStorage.getItem(key),
          STUDIO_DRAFT_STORAGE_KEY
        )
      )
      .not.toBe(corruptRaw)
    expect(await readStoredDraft(page)).toMatchObject({ mode: "light" })
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        STUDIO_DRAFT_RECOVERY_KEY
      )
    ).toBe(corruptRaw)

    // Undo back to initial.draft after corrupt recovery MUST persist undone state across reload
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect
      .poll(async () => (await readStoredDraft(page))?.mode)
      .toBe("dark")
    await page.reload()
    await previewFrame(page).locator("#workspace").waitFor()
    expect(await readStoredDraft(page)).toMatchObject({ mode: "dark" })
    await expect(
      page.getByRole("button", { name: "dark", exact: true })
    ).toHaveAttribute("aria-pressed", "true")
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        STUDIO_DRAFT_RECOVERY_KEY
      )
    ).toBe(corruptRaw)

    // 2. Unified Contrast checks in Tokens mode + hover-override jump + Fix & Fix all + atomic undo
    await importCssPasteViaDialog(
      page,
      `:root {
        --background: #ffffff;
        --foreground: #cccccc;
        --card: #ffffff;
        --card-foreground: #bbbbbb;
        --primary: #e5e7eb;
        --primary-foreground: #f3f4f6;
      }
      .dark {
        --background: #111111;
        --foreground: #222222;
        --primary: #222222;
        --primary-foreground: #333333;
      }`
    )
    await importCssPasteViaDialog(
      page,
      `:root {
        --tm-button-outline-hover: #dddddd;
        --tm-button-ghost-hover: #dddddd;
      }
      .dark {
        --tm-button-outline-hover: #222222;
        --tm-button-ghost-hover: #222222;
      }`,
      { merge: true }
    )
    await openFoundations(page, "Colors")

    const contrastTrigger = page.getByRole("button", {
      name: /^Contrast checks/,
    })
    await expect(contrastTrigger).toContainText(/below target/i)
    await contrastTrigger.click()

    // Click-to-jump focuses hover override fields (tm-button-outline-hover & tm-button-ghost-hover)
    for (const [labelRe, tokenId] of [
      [/outline hover/i, "tm-button-outline-hover"],
      [/ghost hover/i, "tm-button-ghost-hover"],
    ] as const) {
      await page
        .locator(".cc-pair-jump")
        .filter({ hasText: labelRe })
        .first()
        .click()
      await expect(page.locator(`#${tokenId}`)).toBeVisible()
      await expect(page.locator(`#${tokenId}`)).toBeFocused()
    }

    // An invalid value raises the error notice; its Dismiss removes itself, so
    // focus moves to the Theme picker, not <body>
    await page.locator("#tm-button-ghost-hover").fill("not-a-color(")
    await page.locator("#tm-button-ghost-hover").press("Enter")
    const errorNotice = page.locator(
      '.studio-live-region[role="alert"] .studio-notice-alert'
    )
    await expect(errorNotice.locator(".studio-notice-text")).toHaveText(
      "Invalid CSS value for --tm-button-ghost-hover"
    )
    await errorNotice
      .getByRole("button", { name: "Dismiss error notice", exact: true })
      .click()
    await expect(errorNotice).toHaveCount(0)
    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toBeFocused()

    // Preview single Fix does not mutate draft until Apply fix
    const beforeFixDraft = await readStoredDraft(page)
    await page
      .locator(".cc-pair")
      .getByRole("button", { name: /^Fix / })
      .first()
      .click()
    await expect(
      page.getByRole("region", { name: "Contrast fix preview" })
    ).toBeVisible()
    expect(await readStoredDraft(page)).toEqual(beforeFixDraft)
    await page.getByRole("button", { name: "Apply fix", exact: true }).click()
    await expect.poll(() => readStoredDraft(page)).not.toEqual(beforeFixDraft)

    // Atomic undo reverts single Fix
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect.poll(() => readStoredDraft(page)).toEqual(beforeFixDraft)

    // Fix all previews and applies batch fix atomically, reversible with single Undo
    await page.getByRole("button", { name: /^Fix all \(/ }).click()
    await expect(
      page.getByRole("region", { name: "Contrast fix preview" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Apply all", exact: true }).click()
    await expect(contrastTrigger).toContainText(/All passed/i)

    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect(contrastTrigger).toContainText(/below target/i)

    // 3. Generated mode Contrast checks (Linear dark) also work with Fix + atomic undo
    await pick(page, "Theme", "Linear")
    await page.getByRole("button", { name: "dark", exact: true }).click()
    await settleFrames(page)
    const genTrigger = page.getByRole("button", { name: /^Contrast checks/ })
    if ((await genTrigger.getAttribute("aria-expanded")) !== "true") {
      await genTrigger.click()
    }
    const genFix = page
      .locator(".cc-pair")
      .getByRole("button", { name: /^Fix / })
      .first()
    await expect(genFix).toBeVisible()
    const beforeGenDraft = await readStoredDraft(page)
    await genFix.click()
    await page.getByRole("button", { name: "Apply fix", exact: true }).click()
    await expect.poll(() => readStoredDraft(page)).not.toEqual(beforeGenDraft)
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect.poll(() => readStoredDraft(page)).toEqual(beforeGenDraft)
  })

  test("A slider moved away and back in one step leaves nothing to undo", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()
    const slider = page
      .getByRole("group")
      .filter({ hasText: "Contrast %" })
      .locator('input[type="range"]')
    const undo = page.getByRole("button", { name: "Undo", exact: true })
    const redo = page.getByRole("button", { name: "Redo", exact: true })

    await slider.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(slider).toHaveValue("99")
    await expect(undo).toBeEnabled()
    await page.keyboard.press("ArrowRight")
    await expect(slider).toHaveValue("100")
    await expect(undo).toBeDisabled()
    await expect(redo).toBeDisabled()

    // The next move in the same run of key presses is a step of its own.
    await page.keyboard.press("ArrowLeft")
    await expect(slider).toHaveValue("99")
    await undo.click()
    await expect(slider).toHaveValue("100")
    await expect(undo).toBeDisabled()
  })

  test("Preset switch is one Undo step, always applies the Preset pristine, and lists Imported only for an imported Draft @smoke", async ({
    page,
  }) => {
    const primary = primaryPreviewButton(previewFrame(page))
    const primaryColor = () =>
      primary.evaluate((el) => getComputedStyle(el).backgroundColor)
    const themeCombo = page.getByRole("combobox", {
      name: "Theme",
      exact: true,
    })
    const undo = page.getByRole("button", { name: "Undo", exact: true })
    const reset = page.locator(".reset-btn")
    const announcement = page.locator('.sr-only[role="status"]')
    const switchNotice = page.locator(
      '.studio-live-region[role="status"] .studio-notice-status'
    )
    const restoreEdits = switchNotice.getByRole("button", {
      name: "Restore edits",
      exact: true,
    })
    const undoRestores = "Applied Luma. Undo restores your previous edits."
    const editedPrimary = "rgb(20, 184, 166)"

    await page.goto("/")
    await primary.waitFor()

    // Switching from a pristine Draft discards nothing: no visible notice
    await pick(page, "Theme", "Nova")
    await expect(announcement).toHaveText("Applied Nova.")
    await expect(switchNotice).toHaveCount(0)

    await importCssPasteViaDialog(
      page,
      ":root { --primary: #0f766e; } .dark { --primary: #14b8a6; }",
      { merge: true }
    )
    await expect.poll(primaryColor).toBe(editedPrimary)
    await expect(reset).toBeEnabled()

    // Switching away says, visibly and once, that Undo brings the edits back
    await pick(page, "Theme", "Luma")
    await expect(switchNotice.locator(".studio-notice-text")).toHaveText(
      undoRestores
    )
    await expect(announcement).toHaveText("")
    await expect(themeCombo).toContainText("Luma")
    await expect(reset).toBeDisabled()

    // One Undo restores the previous Draft with its edits, and ends the notice
    await undo.click()
    await expect(themeCombo).toContainText("Nova")
    await expect.poll(primaryColor).toBe(editedPrimary)
    await expect(switchNotice).toHaveCount(0)

    // The notice's own action is that same one Undo step
    await pick(page, "Theme", "Luma")
    await expect(themeCombo).toContainText("Luma")
    await restoreEdits.click()
    await expect(themeCombo).toContainText("Nova")
    await expect.poll(primaryColor).toBe(editedPrimary)
    await expect(switchNotice).toHaveCount(0)
    await expect(announcement).toHaveText("Restored your previous edits.")
    // The clicked button is gone: focus moves to the Theme picker, not <body>
    await expect(themeCombo).toBeFocused()

    // Dismissing the notice keeps the switch, and Undo still restores
    await pick(page, "Theme", "Luma")
    await expect(switchNotice.locator(".studio-notice-text")).toHaveText(
      undoRestores
    )
    await switchNotice
      .getByRole("button", {
        name: "Dismiss Preset switch notice",
        exact: true,
      })
      .click()
    await expect(switchNotice).toHaveCount(0)
    await expect(themeCombo).toBeFocused()
    await expect(themeCombo).toContainText("Luma")
    await undo.click()
    await expect(themeCombo).toContainText("Nova")
    await expect.poll(primaryColor).toBe(editedPrimary)

    // Undo the edit and the first switch, then reselect Nova: no edits return
    await undo.click()
    await expect(themeCombo).toContainText("Nova")
    await expect(reset).toBeDisabled()
    await undo.click()
    await expect(themeCombo).toContainText("Linear")
    await pick(page, "Theme", "Nova")
    await expect(themeCombo).toContainText("Nova")
    await expect(reset).toBeDisabled()
    await expect.poll(primaryColor).not.toBe(editedPrimary)

    // "Imported" is offered only while the Draft itself is imported
    await importCssPasteViaDialog(
      page,
      ":root { --primary: #1a56db; } .dark { --primary: #3b82f6; }"
    )
    await expect(themeCombo).toContainText("Imported")
    await expect.poll(() => options(page, "Theme")).toContain("Imported")
    await pick(page, "Theme", "Luma")
    await expect(themeCombo).toContainText("Luma")
    await expect(switchNotice.locator(".studio-notice-text")).toHaveText(
      undoRestores
    )
    await expect.poll(() => options(page, "Theme")).not.toContain("Imported")
    await undo.click()
    await expect(themeCombo).toContainText("Imported")
    await expect.poll(() => options(page, "Theme")).toContain("Imported")
    await undo.click()
    await expect(themeCombo).toContainText("Nova")
    await expect.poll(() => options(page, "Theme")).not.toContain("Imported")

    // A slider drag whose pointerup has not reached the window (still held
    // here; lost outside the window in the field) must not absorb a Preset
    // switch made from the keyboard: Undo still lands on the dragged edit
    await expect(reset).toBeDisabled()
    await openFoundations(page, "Scale & Radius")
    const line = page.locator("#tm-control-height").locator("..")
    await line.scrollIntoViewIfNeeded()
    const knob = (await line.locator("[data-slot=slider-thumb]").boundingBox())!
    const x = knob.x + knob.width / 2
    const y = knob.y + knob.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 24, y)
    await expect(reset).toBeEnabled()
    await themeCombo.focus()
    await page.keyboard.press("Enter")
    await page.getByRole("option", { name: "Luma", exact: true }).press("Enter")
    await page.mouse.up()
    await expect(themeCombo).toContainText("Luma")
    await expect(switchNotice.locator(".studio-notice-text")).toHaveText(
      undoRestores
    )
    await restoreEdits.click()
    await expect(themeCombo).toContainText("Nova")
    await expect(reset).toBeEnabled()

    // Nor may it absorb any other action made from the keyboard: one Undo
    // takes back the action alone, the next takes back the drag alone
    const stored = () => readStoredDraft(page)
    const heldDragThen = async (act: () => Promise<void>) => {
      await openFoundations(page, "Scale & Radius")
      await line.scrollIntoViewIfNeeded()
      const beforeDrag = await stored()
      const thumb = (await line
        .locator("[data-slot=slider-thumb]")
        .boundingBox())!
      const tx = thumb.x + thumb.width / 2
      const ty = thumb.y + thumb.height / 2
      await page.mouse.move(tx, ty)
      await page.mouse.down()
      await page.mouse.move(tx + 12, ty)
      await expect.poll(stored).not.toEqual(beforeDrag)
      const dragged = await stored()
      await act()
      await page.mouse.up()
      await expect.poll(stored).not.toEqual(dragged)
      await undo.click()
      await expect.poll(stored).toEqual(dragged)
      await undo.click()
      await expect.poll(stored).toEqual(beforeDrag)
    }
    await heldDragThen(async () => {
      await page.locator(".mode [aria-pressed=false]").focus()
      await page.keyboard.press("Enter")
    })
    await heldDragThen(async () => {
      await reset.focus()
      await page.keyboard.press("Enter")
    })
    await heldDragThen(async () => {
      await sectionTrigger(page, "Colors").focus()
      await page.keyboard.press("Enter")
      await page.getByRole("combobox", { name: "Palette", exact: true }).focus()
      await page.keyboard.press("Enter")
      await page
        .getByRole("option", { name: "Bubblegum", exact: true })
        .press("Enter")
    })
  })

  test("Palette preset rule reset leaves no phantom Reset 1, negative shadow tokens import, and dark-merged shared tokens stay editable and resettable", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // 1. Clay palette preset: adding then resetting a Color rule leaves zero phantom edits
    await pick(page, "Theme", "Clay")
    await page.getByRole("button", { name: /Surface overrides/ }).click()
    await pick(page, "Color rule", "Fixed")
    const resetBtn = page.locator(".reset-btn")
    await expect(resetBtn).toBeEnabled()
    await expect(resetBtn.locator(".edit-pill")).toHaveText("1")
    await page
      .getByRole("button", { name: "Reset color rule", exact: true })
      .click()
    await expect(resetBtn).toBeDisabled()
    await expect(resetBtn.locator(".edit-pill")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Reset dark", exact: true })
    ).toBeDisabled()

    // 2. Negative shadow offsets and spread are accepted by real browser CSS.supports
    const dialog = await openImportDialog(page)
    await dialog.getByRole("textbox", { name: "Paste CSS" }).fill(`:root {
      --background: #ffffff;
      --foreground: #111111;
      --shadow-spread: -1px;
      --shadow-offset-x: -2px;
    }`)
    await expect(dialog.locator(".import-ready")).toContainText(/4 tokens/i)
    await expect(dialog.locator(".import-ready")).not.toContainText(/skipped/i)
    await dialog
      .getByRole("button", { name: "Import CSS", exact: true })
      .click()
    await dialog.waitFor({ state: "hidden" })
    await expect
      .poll(async () => {
        const draft = await readStoredDraft<{
          source: { kind: string; theme?: { light: Record<string, string> } }
        }>(page)
        return {
          spread: draft?.source.theme?.light["shadow-spread"],
          offsetX: draft?.source.theme?.light["shadow-offset-x"],
        }
      })
      .toEqual({ spread: "-1px", offsetX: "-2px" })

    // 3. Merging `.dark { --radius: 1rem; }` stays editable and resettable in Dark mode
    await pick(page, "Theme", "Linear")
    await page.getByRole("button", { name: "dark", exact: true }).click()
    await importCssPasteViaDialog(page, ".dark { --radius: 1rem; }", {
      merge: true,
    })
    await openFoundations(page, "Scale & Radius")
    const radius = page.locator("#radius")
    await expect(radius).toHaveValue("1rem")
    await radius.click()
    await radius.fill("20px")
    await radius.press("Enter")
    await expect(radius).toHaveValue("20px")
    await expect
      .poll(async () => {
        const draft = await readStoredDraft<{
          edits: { light: Record<string, string>; dark: Record<string, string> }
        }>(page)
        return {
          dark: draft?.edits.dark.radius,
          light: draft?.edits.light.radius,
        }
      })
      .toEqual({ dark: "20px", light: undefined })

    await page
      .getByRole("button", { name: "Reset --radius", exact: true })
      .click()
    await expect(
      page.getByRole("button", { name: "Reset --radius", exact: true })
    ).toHaveCount(0)
    await expect
      .poll(async () => {
        const draft = await readStoredDraft<{
          edits: { light: Record<string, string>; dark: Record<string, string> }
        }>(page)
        return draft?.edits.dark.radius
      })
      .toBeUndefined()
  })

  test("ContrastChecks clears stale unsolvable alerts, /colors Original toggle clears on mutations, and Primitives size pick exits fullscreen", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // 1. ContrastChecks unsolvable alert clears when mode changes
    await page.getByRole("button", { name: "Tokens", exact: true }).click()
    const bg = page.locator("#background")
    await bg.click()
    await bg.fill("#000000")
    await bg.press("Enter")
    const card = page.locator("#card")
    await card.click()
    await card.fill("#ffffff")
    await card.press("Enter")
    await page.getByRole("button", { name: /Brand & States/ }).click()
    const destructive = page.locator("#destructive")
    await destructive.click()
    await destructive.fill("#222222")
    await destructive.press("Enter")
    await page.getByRole("button", { name: /^Contrast checks/ }).click()
    await page
      .getByRole("button", { name: /^Fix Destructive on .* tint$/i })
      .first()
      .click()
    await expect(page.locator(".cc-error")).toBeVisible()
    await page.getByRole("button", { name: "light", exact: true }).click()
    await expect(page.locator(".cc-error")).toHaveCount(0)

    // 2. /colors Original compare switch clears on direct edit, Undo, palette pick, and Reset
    await page.evaluate(() => localStorage.clear())
    await page.goto("/colors")
    const colorsFrame = previewFrame(page)
    const origSwitch = colorsFrame.getByRole("switch", {
      name: "Original",
      exact: true,
    })
    await origSwitch.waitFor()
    await origSwitch.click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "true")

    await page
      .getByRole("button", { name: /Advanced · Direct overrides/ })
      .click()
    const primaryInput = page.locator("#primary")
    await primaryInput.click()
    await primaryInput.fill("#ff00ff")
    await primaryInput.press("Enter")
    await expect(origSwitch).toHaveAttribute("aria-checked", "false")
    await expect
      .poll(() =>
        colorsFrame
          .locator(":root")
          .evaluate((el) =>
            getComputedStyle(el).getPropertyValue("--primary").trim()
          )
      )
      .toBe("#ff00ff")

    await origSwitch.click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "true")
    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "false")

    await origSwitch.click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "true")
    await pick(page, "Palette", "Bubblegum")
    await expect(origSwitch).toHaveAttribute("aria-checked", "false")

    await origSwitch.click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "true")
    await page.locator(".reset-btn").click()
    await expect(origSwitch).toHaveAttribute("aria-checked", "false")

    // 3. Primitives button size pick exits fullscreen so the inspector is visible
    await page.goto("/primitives")
    const editSmBtn = previewFrame(page)
      .getByRole("button", { name: "Edit sm button", exact: true })
      .first()
    await editSmBtn.waitFor()
    await page.getByRole("button", { name: "Full screen", exact: true }).click()
    await expect(page.locator(".shell.full")).toHaveCount(1)
    await editSmBtn.click()
    await expect(page.locator(".shell.full")).toHaveCount(0)
    await expect(page.locator("#studio-inspector")).toBeVisible()
  })

  test("Timeline invariants: no-op re-import preserves Redo, separate and focus-split drags stay isolated across Undos, and rapid slider keys coalesce separately from a Preset switch @smoke", async ({
    page,
  }) => {
    await page.goto("/")
    await previewFrame(page).locator("#workspace").waitFor()

    // 1. Export current default themattic.json, toggle mode + Undo (Undo off, Redo on),
    //    then re-import the identical project: Undo must stay off and Redo must stay on.
    const exportBtn = page.getByRole("button", { name: "Export", exact: true })
    await exportBtn.click()
    const exportDialog = page.getByRole("dialog")
    await exportDialog.waitFor()
    await exportDialog.getByRole("tab", { name: "Files", exact: true }).click()
    const projDl = page.waitForEvent("download")
    await exportDialog
      .getByRole("link", { name: "themattic.json", exact: true })
      .click()
    const projectJson = await readFile((await (await projDl).path())!, "utf8")
    expect(projectJson).toBeTruthy()
    await page.keyboard.press("Escape")
    await exportDialog.waitFor({ state: "hidden" })

    const undoBtn = page.getByRole("button", { name: "Undo", exact: true })
    const redoBtn = page.getByRole("button", { name: "Redo", exact: true })
    await page.getByRole("button", { name: "light", exact: true }).click()
    await expect(undoBtn).toBeEnabled()
    await undoBtn.click()
    await expect(undoBtn).toBeDisabled()
    await expect(redoBtn).toBeEnabled()

    await importFileViaDialog(page, {
      name: "identical.themattic.json",
      mimeType: "application/json",
      content: projectJson!,
    })
    await expect(undoBtn).toBeDisabled()
    await expect(redoBtn).toBeEnabled()

    // 2. Held slider drag on Layer opacity + focus move to live Layer Blur input +
    //    typing + continued held drag must keep all 3 steps strictly isolated across Undos.
    await page.goto("/?panel=surfaces")
    await previewFrame(page).locator("#workspace").waitFor()
    const blurInput = page.getByRole("textbox", { name: "Layer Blur" })
    const opacityThumb = page.getByRole("slider", { name: "Layer opacity" })
    await opacityThumb.waitFor()
    const blurInitial = await blurInput.inputValue()
    const opacityInitial = await opacityThumb.getAttribute("aria-valuenow")
    const opacityControl = opacityThumb.locator(
      'xpath=ancestor::*[@data-slot="slider"][1]'
    )
    const box = await opacityControl.boundingBox()
    expect(box).not.toBeNull()
    const y = box!.y + box!.height / 2

    await page.mouse.move(box!.x + box!.width * 0.3, y)
    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width * 0.45, y)
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .not.toBe(opacityInitial)
    const opacityAfterFirstMove =
      await opacityThumb.getAttribute("aria-valuenow")

    await blurInput.focus()
    await blurInput.fill("33")
    await expect(blurInput).toHaveValue("33")

    await page.mouse.move(box!.x + box!.width * 0.85, y)
    await page.mouse.up()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .not.toBe(opacityAfterFirstMove)

    // Undo #1 reverts only the post-split drag segment; Layer Blur stays "33"
    await undoBtn.click()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(opacityAfterFirstMove)
    await expect(blurInput).toHaveValue("33")

    // Undo #2 reverts Layer Blur without reverting the first drag segment
    await undoBtn.click()
    await expect(blurInput).toHaveValue(blurInitial)
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(opacityAfterFirstMove)

    // Undo #3 reverts the first drag segment back to initial opacity
    await undoBtn.click()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(opacityInitial)
    await expect(undoBtn).toBeDisabled()

    // 2b. Consecutive rapid separate pointer drags (< 650ms apart) must stay
    //     two distinct Undo steps (each pointerdown starts a fresh gesture symbol).
    await page.mouse.move(box!.x + box!.width * 0.3, y)
    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width * 0.5, y)
    await page.mouse.up()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .not.toBe(opacityInitial)
    const afterDrag1 = await opacityThumb.getAttribute("aria-valuenow")

    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width * 0.85, y)
    await page.mouse.up()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .not.toBe(afterDrag1)

    await undoBtn.click()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(afterDrag1)
    await undoBtn.click()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(opacityInitial)
    await expect(undoBtn).toBeDisabled()

    // 3. Rapid keyboard edits on a focused slider coalesce within 650ms
    //    (step=0.5), while a Preset switch stays isolated between edits before
    //    and after it.
    await opacityThumb.focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect
      .poll(async () =>
        Number(await opacityThumb.getAttribute("aria-valuenow"))
      )
      .toBe(Number(opacityInitial) + 1)
    await pick(page, "Theme", "Luma")
    await opacityThumb.waitFor()
    const lumaBeforeArrow = await opacityThumb.getAttribute("aria-valuenow")
    expect(lumaBeforeArrow).not.toBeNull()
    await opacityThumb.focus()
    await page.keyboard.press("ArrowRight")
    await expect
      .poll(async () =>
        Number(await opacityThumb.getAttribute("aria-valuenow"))
      )
      .toBe(Number(lumaBeforeArrow) + 0.5)

    // Undo #1 reverts only the post-switch ArrowRight, keeping Luma selected
    await undoBtn.click()
    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toContainText("Luma")
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(lumaBeforeArrow)

    // Undo #2 reverts the Preset switch back to Linear at the grouped +1 opacity
    await undoBtn.click()
    await expect(
      page.getByRole("combobox", { name: "Theme", exact: true })
    ).toContainText("Linear")
    await expect
      .poll(async () =>
        Number(await opacityThumb.getAttribute("aria-valuenow"))
      )
      .toBe(Number(opacityInitial) + 1)

    // Undo #3 reverts both coalesced ArrowRight presses in one step
    await undoBtn.click()
    await expect
      .poll(() => opacityThumb.getAttribute("aria-valuenow"))
      .toBe(opacityInitial)
    await expect(undoBtn).toBeDisabled()
  })
})
