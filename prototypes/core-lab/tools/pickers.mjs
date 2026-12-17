function trigger(page, name) {
  return page.getByRole("combobox", { name, exact: true });
}

export async function pick(page, name, label) {
  await trigger(page, name).click();
  await page.getByRole("option", { name: label, exact: true }).click();
  await page.getByRole("listbox").waitFor({ state: "hidden" });
}

export async function options(page, name) {
  await trigger(page, name).click();
  const list = page.getByRole("listbox");
  await list.waitFor();
  const labels = await list.getByRole("option").allTextContents();
  await page.keyboard.press("Escape");
  await list.waitFor({ state: "hidden" });
  return labels;
}
