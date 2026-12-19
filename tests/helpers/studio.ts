import {
  expect,
  type FrameLocator,
  type Locator,
  type Page,
  type Response,
} from "@playwright/test"
import { rgb } from "culori"
import { STUDIO_DRAFT_STORAGE_KEY } from "../../src/storage.ts"

export interface ErrorCollector {
  readonly errors: string[]
  assertNoErrors(): void
}

export function attachErrorListeners(
  page: Page,
  options?: {
    allowResponse?: (response: Response) => boolean
  }
): ErrorCollector {
  const errors: string[] = []
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`)
  })
  page.on("console", (msg) => {
    const text = msg.text()
    if (msg.type() === "error") {
      errors.push(`console.error: ${text}`)
    } else if (msg.type() === "warning" && /Base UI/i.test(text)) {
      errors.push(`console.warn(Base UI): ${text}`)
    }
  })
  page.on("response", (response) => {
    if (response.status() >= 400 && !options?.allowResponse?.(response)) {
      errors.push(`http ${response.status()}: ${response.url()}`)
    }
  })

  return {
    errors,
    assertNoErrors() {
      expect(
        errors,
        `Unexpected runtime errors:\n${errors.join("\n")}`
      ).toEqual([])
    },
  }
}

export function expectColorWithinRgb(
  actual: string,
  expected: string,
  label: string,
  maxChannelDelta = 1
) {
  const parsedActual = rgb(actual)
  const parsedExpected = rgb(expected)
  expect(
    parsedActual,
    `${label}: could not parse actual color "${actual}"`
  ).toBeDefined()
  expect(
    parsedExpected,
    `${label}: could not parse expected color "${expected}"`
  ).toBeDefined()
  if (!parsedActual || !parsedExpected) return

  const limit = maxChannelDelta / 255 + 1e-6
  const dr = Math.abs((parsedActual.r ?? 0) - (parsedExpected.r ?? 0))
  const dg = Math.abs((parsedActual.g ?? 0) - (parsedExpected.g ?? 0))
  const db = Math.abs((parsedActual.b ?? 0) - (parsedExpected.b ?? 0))
  const maxDiff = Math.max(dr, dg, db) * 255
  expect(
    maxDiff,
    `${label}: RGB channel diff ${maxDiff.toFixed(3)}/255 > ${maxChannelDelta}/255 (actual=${actual}, expected=${expected})`
  ).toBeLessThanOrEqual(limit * 255)
}

export async function settleFrames(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  )
}

export async function settleNode(locator: Locator) {
  await locator.evaluate(async (node) => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    await document.fonts.ready
    const finite = node
      .getAnimations({ subtree: true })
      .filter((animation) =>
        Number.isFinite(animation.effect?.getComputedTiming().endTime)
      )
    await Promise.allSettled(finite.map((animation) => animation.finished))
  })
}

export async function readStoredDraft<T = Record<string, unknown>>(
  page: Page
): Promise<T | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { version?: number; draft?: unknown }
    return (parsed.draft ?? null) as T | null
  }, STUDIO_DRAFT_STORAGE_KEY)
}

export async function openImportDialog(page: Page): Promise<Locator> {
  await page
    .getByRole("button", { name: "Import theme CSS", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await dialog.waitFor()
  return dialog
}

export async function importFileViaDialog(
  page: Page,
  {
    name,
    mimeType,
    content,
    merge = false,
  }: {
    name: string
    mimeType: string
    content: string | Buffer
    merge?: boolean
  }
) {
  const dialog = await openImportDialog(page)
  await dialog.locator('input[type="file"]').setInputFiles({
    name,
    mimeType,
    buffer: typeof content === "string" ? Buffer.from(content) : content,
  })
  const isJson = name.toLowerCase().endsWith(".json")
  if (!isJson && merge) {
    const toggle = dialog.getByRole("switch", {
      name: "Merge into current theme",
    })
    if ((await toggle.getAttribute("aria-checked")) !== "true") {
      await toggle.click()
    }
  }
  const submitLabel = isJson
    ? "Import project"
    : merge
      ? "Merge CSS"
      : "Import CSS"
  const submit = dialog.getByRole("button", { name: submitLabel, exact: true })
  await expect(submit).toBeEnabled()
  await submit.click()
  await dialog.waitFor({ state: "hidden" })
  await settleFrames(page)
}

export async function importInvalidFileViaDialog(
  page: Page,
  {
    name,
    mimeType,
    content,
  }: {
    name: string
    mimeType: string
    content: string | Buffer
  }
): Promise<string> {
  const dialog = await openImportDialog(page)
  await dialog.locator('input[type="file"]').setInputFiles({
    name,
    mimeType,
    buffer: typeof content === "string" ? Buffer.from(content) : content,
  })
  const alert = dialog.getByRole("alert")
  await alert.waitFor()
  const text = (await alert.textContent()) ?? ""
  const isJson = name.toLowerCase().endsWith(".json")
  const submit = dialog.getByRole("button", {
    name: isJson ? "Import project" : "Import CSS",
    exact: true,
  })
  await expect(submit).toBeDisabled()
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click()
  await dialog.waitFor({ state: "hidden" })
  return text
}

export async function importCssPasteViaDialog(
  page: Page,
  cssText: string,
  { merge = false }: { merge?: boolean } = {}
) {
  const dialog = await openImportDialog(page)
  await dialog.locator("textarea.import-textarea").fill(cssText)
  if (merge) {
    const toggle = dialog.getByRole("switch", {
      name: "Merge into current theme",
    })
    if ((await toggle.getAttribute("aria-checked")) !== "true") {
      await toggle.click()
    }
  }
  const submit = dialog.getByRole("button", {
    name: merge ? "Merge CSS" : "Import CSS",
    exact: true,
  })
  await expect(submit).toBeEnabled()
  await submit.click()
  await dialog.waitFor({ state: "hidden" })
  await settleFrames(page)
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function previewFrame(page: Page): FrameLocator {
  return page.frameLocator("iframe")
}

export async function openSection(page: Page, title: string): Promise<void> {
  const trigger = page.locator("aside .fold").filter({
    has: page.locator(".fold-title", {
      hasText: new RegExp(`^${escapeRegExp(title)}$`),
    }),
  })
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click()
  }
}

export async function openFoundations(
  page: Page,
  title?: string
): Promise<void> {
  await page.getByRole("button", { name: "Foundations", exact: true }).click()
  if (title) await openSection(page, title)
}

export async function openComponent(
  page: Page,
  family: string,
  title?: string
): Promise<void> {
  await page.getByRole("button", { name: "Components", exact: true }).click()
  await page.locator(".component-pill").filter({ hasText: family }).click()
  if (title) await openSection(page, title)
}

export async function openRawCss(page: Page, scope?: Locator): Promise<void> {
  const trigger = (scope ?? page).locator(".raw-css-trigger").first()
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click()
  }
}
