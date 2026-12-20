import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * Create an isolated temporary workspace with `stock/` and `out/` paths.
 *
 * @param {string} [prefix]
 */
export function makeTempWorkspace(prefix = "tm-core-") {
  const root = mkdtempSync(join(tmpdir(), prefix))
  const src = join(root, "stock")
  const out = join(root, "out")
  mkdirSync(src, { recursive: true })
  return {
    root,
    src,
    out,
    cleanup() {
      rmSync(root, { recursive: true, force: true })
    },
  }
}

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
