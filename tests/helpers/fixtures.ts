import { chromium, expect, test as base, type Page } from "@playwright/test"
import { attachErrorListeners, type ErrorCollector } from "./studio.ts"

interface StudioFixtures {
  errorCollector: ErrorCollector
  scaledPage: Page
}

const pageCollectors = new WeakMap<Page, ErrorCollector>()

export const test = base.extend<StudioFixtures>({
  page: async ({ page }, use, testInfo) => {
    const collector = attachErrorListeners(page)
    pageCollectors.set(page, collector)
    try {
      await use(page)
      if (testInfo.status === "passed") {
        collector.assertNoErrors()
      }
    } finally {
      pageCollectors.delete(page)
    }
  },
  errorCollector: async ({ page }, use) => {
    const collector = pageCollectors.get(page)
    if (!collector) {
      throw new Error(
        "Expected page fixture to register an ErrorCollector before injecting errorCollector"
      )
    }
    await use(collector)
  },
  scaledPage: async (
    { browserName, baseURL, viewport, browser, launchOptions },
    use,
    testInfo
  ) => {
    const pageViewport = viewport ?? { width: 1440, height: 950 }
    if (browserName === "chromium") {
      const scaledBrowser = await chromium.launch({
        ...launchOptions,
        args: [...(launchOptions.args ?? []), "--force-device-scale-factor=2"],
      })
      try {
        const page = await scaledBrowser.newPage({
          viewport: pageViewport,
          deviceScaleFactor: 2,
          baseURL,
        })
        const collector = attachErrorListeners(page)
        await use(page)
        if (testInfo.status === "passed") {
          collector.assertNoErrors()
        }
      } finally {
        await scaledBrowser.close()
      }
      return
    }

    const context = await browser.newContext({
      viewport: pageViewport,
      deviceScaleFactor: 2,
      baseURL,
    })
    try {
      const page = await context.newPage()
      const collector = attachErrorListeners(page)
      await use(page)
      if (testInfo.status === "passed") {
        collector.assertNoErrors()
      }
    } finally {
      await context.close()
    }
  },
})

export { expect }
