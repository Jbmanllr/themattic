import assert from "node:assert/strict"
import legacy from "./legacy.json" with { type: "json" }
import { button, radius } from "./helpers.mjs"

async function open(page, draft, saved) {
  // Seed the previous release's storage after the initial page's exit save.
  await page.addInitScript(
    ({ draft, saved }) => {
      if (sessionStorage.seeded) return
      sessionStorage.seeded = "yes"
      localStorage.setItem("themattic.draft", draft)
      localStorage.setItem("themattic.saved", saved)
      localStorage.setItem("themattic.mode", '"dark"')
    },
    { draft, saved }
  )
  await page.reload()
  await page.getByRole("button", { name: /Theme preset/ }).waitFor()
}

export async function recovery(page) {
  const snapshot = structuredClone(legacy)
  snapshot.light.radius = "0"
  delete snapshot.dark.radius
  const draft = {
    preset: { label: "Archive", styles: snapshot },
    source: {
      light: { ...legacy.light, radius: "0.8125rem", primary: "#ee0066" },
      dark: { ...legacy.dark, radius: "0.8125rem", primary: "#2277ff" },
    },
    adjustments: { hue: 20, saturation: 0.9, lightness: 1.1 },
    synced: true,
  }
  const saved = JSON.stringify([
    { label: "Old", styles: legacy },
    {
      label: "Damaged",
      styles: { ...legacy, dark: { ...legacy.dark, radius: "broken" } },
    },
    { label: "Square", styles: snapshot },
  ])
  await open(page, JSON.stringify(draft), saved)
  const preset = button(page, "Theme preset · Archive")
  assert.equal(await preset.isVisible(), true)
  assert.equal(
    await button(page, "Dark mode").getAttribute("aria-pressed"),
    "true"
  )
  assert.equal(await button(page, "Reset to preset").isEnabled(), true)
  await page
    .getByRole("alert")
    .filter({ hasText: /saved theme/i })
    .waitFor()
  await page.reload()
  await preset.waitFor()
  const restored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("themattic.draft"))
  )
  for (const mode of ["dark", "light"]) {
    for (const [key, value] of Object.entries(draft.source[mode]))
      assert.equal(restored.source[mode][key], value, key)
    assert.equal(await radius(page.locator("[data-slot=card]").first()), 17)
    await button(page, "Dark mode").click()
  }
  assert.deepEqual(restored.adjustments, draft.adjustments)
  assert.equal(restored.synced, true)
  await page.getByRole("tab", { name: "Other", exact: true }).click()
  const scale = page.getByRole("textbox", { name: "Scale", exact: true })
  assert.equal(await scale.inputValue(), "100")
  assert.equal(
    await button(page, "Link X and Y").getAttribute("aria-pressed"),
    "true"
  )
  assert.equal(
    await page
      .getByRole("textbox", { name: "Spacing Y", exact: true })
      .inputValue(),
    "0.25"
  )
  await button(page, "Spacing overrides").click()
  for (const name of [
    "Control size",
    "Padding X",
    "Padding Y",
    "Gap X",
    "Gap Y",
  ]) {
    assert.equal(
      await page.getByRole("textbox", { name, exact: true }).inputValue(),
      "0.25"
    )
  }
  assert.equal(
    await page.getByText("All global", { exact: true }).isVisible(),
    true
  )
  await button(page, "Reset to preset").click()
  assert.equal(await button(page, "Reset to preset").isDisabled(), true)
  assert.equal(await radius(page.locator("[data-slot=card]").first()), 14)
  await preset.click()
  await page.getByRole("option", { name: "Old", exact: true }).waitFor()
  await page.getByRole("option", { name: "Square", exact: true }).click()
  assert.equal(await scale.inputValue(), "100")
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Another")
  await button(page, "Save theme").click()
  await page.reload()
  await button(page, "Theme preset · Another").click()
  await page.getByRole("option", { name: "Old", exact: true }).waitFor()
  assert(
    await page.evaluate(
      (raw) => Object.values(localStorage).includes(raw),
      saved
    )
  )
}

export async function unreadable(page) {
  const draft = "{unreadable"
  await open(page, draft, "[]")
  // Wait for the mode change to flush, then exercise the separate page-exit path.
  await button(page, "Dark mode").click()
  await page.waitForFunction(
    () => localStorage.getItem("themattic.mode") === '"light"'
  )
  assert.equal(
    await page.evaluate(() => localStorage.getItem("themattic.draft")),
    draft
  )
  await page.getByRole("alert").filter({ hasText: /draft/i }).waitFor()
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Fallback")
  await button(page, "Save theme").click()
  await page.reload()
  assert.equal(
    await page.evaluate(() => localStorage.getItem("themattic.draft")),
    draft
  )
  await button(page, "Theme preset · Default").click()
  await page.getByRole("option", { name: "Fallback", exact: true }).waitFor()
}

export async function partial(page) {
  function checkNativeShapes(tokens) {
    for (const key of ["badge", "avatar", "tab", "switch", "trigger"])
      assert.equal(tokens["radius-" + key], "initial", key)
  }
  const snapshot = structuredClone(legacy)
  snapshot.light["radius-input"] = "0"
  const source = structuredClone(legacy)
  source.dark["radius-button"] = "0rem"
  const preset = { label: "Partial", styles: snapshot }
  await open(
    page,
    JSON.stringify({
      preset,
      source,
      synced: false,
      adjustments: { hue: 0, saturation: 1, lightness: 1 },
    }),
    JSON.stringify([preset, { label: "Legacy", styles: legacy }])
  )
  await page.reload()
  const draft = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("themattic.draft"))
  )
  for (const mode of ["light", "dark"]) {
    checkNativeShapes(draft.source[mode])
    checkNativeShapes(draft.preset.styles[mode])
    assert.equal(draft.source[mode]["radius-input"], "initial")
    assert.equal(
      draft.source[mode]["radius-button"],
      mode === "dark" ? "0rem" : "initial"
    )
    assert.equal(
      draft.preset.styles[mode]["radius-input"],
      mode === "dark" ? "initial" : "0"
    )
    assert.equal(draft.preset.styles[mode]["radius-button"], "initial")
  }
  await button(page, "Reset to preset").click()
  assert.equal(await button(page, "Reset to preset").isDisabled(), true)
  await button(page, "Theme preset · Partial").click()
  await page.getByRole("option", { name: "Legacy", exact: true }).click()
  await button(page, "Save").click()
  await page.getByLabel("Theme name").fill("Copy")
  await button(page, "Save theme").click()
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("themattic.saved"))
  )
  assert.deepEqual(
    saved.map(({ label }) => label),
    ["Copy", "Partial", "Legacy"]
  )
  for (const { label, styles } of saved) {
    for (const mode of ["light", "dark"]) {
      checkNativeShapes(styles[mode])
      assert.equal(styles[mode]["radius-button"], "initial")
      assert.equal(
        styles[mode]["radius-input"],
        label === "Partial" && mode === "light" ? "0" : "initial"
      )
    }
  }
}
