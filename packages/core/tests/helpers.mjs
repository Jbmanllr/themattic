/**
 * Collect runtime page, console, and HTTP >= 400 errors on a Playwright page.
 * @param {import("@playwright/test").Page} page
 * @returns {string[]}
 */
export function attachErrorListeners(page) {
  const errors = []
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
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${response.url()}`)
    }
  })
  return errors
}
