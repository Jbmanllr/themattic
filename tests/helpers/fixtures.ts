import { test as base, expect } from "@playwright/test"
import { attachErrorListeners, type ErrorCollector } from "./studio.ts"

export interface StudioFixtures {
  errorCollector: ErrorCollector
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
})

export { expect }
