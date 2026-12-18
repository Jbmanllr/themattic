import type { FrameLocator, Page } from "@playwright/test"

type Scope = Page | FrameLocator

function trigger(scope: Scope, name: string) {
  return scope.getByRole("combobox", { name, exact: true })
}

export async function pick(scope: Scope, name: string, label: string) {
  await trigger(scope, name).click()
  await scope.getByRole("option", { name: label, exact: true }).click()
  await scope.getByRole("listbox").waitFor({ state: "hidden" })
}

export async function options(scope: Scope, name: string): Promise<string[]> {
  await trigger(scope, name).click()
  const list = scope.getByRole("listbox")
  await list.waitFor()
  const labels = await list.getByRole("option").allTextContents()
  await trigger(scope, name).press("Escape")
  await list.waitFor({ state: "hidden" })
  return labels
}
