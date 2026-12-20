import { chromium, expect, test as base, type Page } from "@playwright/test"
import { attachErrorListeners, type ErrorCollector } from "./studio.ts"

interface StudioFixtures {
  errorCollector: ErrorCollector
  scaledPage: Page
}

export const test = base.extend<StudioFixtures>({
  errorCollector: [
    async ({ page }, use, testInfo) => {
      const collector = attachErrorListeners(page)
      await use(collector)
      if (testInfo.status === "passed") {
        collector.assertNoErrors()
      }
    },
    { auto: true },
  ],
  scaledPage: async (
    { browserName, baseURL, viewport, browser },
    use,
    testInfo
  ) => {
    const pageViewport = viewport ?? { width: 1440, height: 950 }
    if (browserName === "chromium") {
      const scaledBrowser = await chromium.launch({
        args: ["--force-device-scale-factor=2"],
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
