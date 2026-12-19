import { test as base, expect, type Response } from "@playwright/test"
import { attachErrorListeners, type ErrorCollector } from "./studio.ts"

export type AllowResponsePredicate = (response: Response) => boolean

export interface StudioFixtures {
  allowResponse: AllowResponsePredicate | undefined
  errorCollector: ErrorCollector
}

export const test = base.extend<StudioFixtures>({
  allowResponse: [undefined, { option: true }],
  errorCollector: [
    async ({ page, allowResponse }, use, testInfo) => {
      const collector = attachErrorListeners(
        page,
        allowResponse ? { allowResponse } : undefined
      )
      await use(collector)
      if (testInfo.status === "passed") {
        collector.assertNoErrors()
      }
    },
    { auto: true },
  ],
})

export { expect }
