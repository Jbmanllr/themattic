import { resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun } from "../packages/core/gen/io.mjs"
import {
  createDocsContext,
  extractCliSpec as extractCliSpecForRoot,
} from "./docs/context.ts"
import { checkReferenceCoverageWithContext } from "./docs/coverage.ts"
import { checkDocExamplesWithContext } from "./docs/examples.ts"
import {
  checkCrossLinksWithContext,
  checkInternalLinksWithContext,
} from "./docs/links.ts"
import { slugifyHeading } from "./docs/markdown.ts"
import {
  type CheckCategory,
  type CheckResult,
  type CliOptionSpec,
  type CliSpec,
  type DocsContext,
  type DocViolation,
  type GitRedirectsResult,
  type RedirectsManifest,
  type UrlInventory,
} from "./docs/types.ts"
import {
  buildUrlInventory as buildUrlInventoryForRoot,
  checkGitRedirects as checkGitRedirectsForRoot,
  checkUrlsAndRedirectsWithContext,
  formatUrlInventory,
  writeUrlInventory as writeUrlInventoryForRoot,
} from "./docs/urls.ts"
import { formatError, relPosix } from "./lib.ts"

export type {
  CheckCategory,
  CheckResult,
  CliOptionSpec,
  CliSpec,
  DocViolation,
  GitRedirectsResult,
  RedirectsManifest,
  UrlInventory,
}

export { formatUrlInventory, slugifyHeading }

const ROOT = resolve(import.meta.dirname, "..")

export function extractCliSpec(rootDir: string = ROOT): CliSpec {
  return extractCliSpecForRoot(rootDir)
}

export function checkDocExamples(rootDir: string = ROOT): CheckResult {
  return checkDocExamplesWithContext(createDocsContext(rootDir))
}

export function checkReferenceCoverage(rootDir: string = ROOT): CheckResult {
  return checkReferenceCoverageWithContext(createDocsContext(rootDir))
}

export function checkCrossLinks(rootDir: string = ROOT): CheckResult {
  return checkCrossLinksWithContext(createDocsContext(rootDir))
}

export function checkInternalLinks(rootDir: string = ROOT): CheckResult {
  return checkInternalLinksWithContext(createDocsContext(rootDir))
}

export function buildUrlInventory(rootDir: string = ROOT): UrlInventory {
  return buildUrlInventoryForRoot(rootDir)
}

export function writeUrlInventory(rootDir: string = ROOT): Promise<string> {
  return writeUrlInventoryForRoot(rootDir)
}

export function checkUrlsAndRedirects(rootDir: string = ROOT): CheckResult {
  return checkUrlsAndRedirectsWithContext(createDocsContext(rootDir))
}

export function checkGitRedirects(
  baseRef: string,
  rootDir: string = ROOT
): GitRedirectsResult {
  return checkGitRedirectsForRoot(baseRef, rootDir)
}

function runAllDocChecksWithContext(ctx: DocsContext): CheckResult {
  const rawViolations: DocViolation[] = [
    ...checkDocExamplesWithContext(ctx).violations,
    ...checkReferenceCoverageWithContext(ctx).violations,
    ...checkCrossLinksWithContext(ctx).violations,
    ...checkInternalLinksWithContext(ctx).violations,
    ...checkUrlsAndRedirectsWithContext(ctx).violations,
  ]

  const seen = new Set<string>()
  const violations: DocViolation[] = []
  for (const v of rawViolations) {
    const key = `${v.file}:${v.line ?? ""}:${v.message}`
    if (seen.has(key)) continue
    seen.add(key)
    violations.push(v)
  }

  return { ok: violations.length === 0, violations }
}

export function runAllDocChecks(rootDir: string = ROOT): CheckResult {
  return runAllDocChecksWithContext(createDocsContext(rootDir))
}

function formatViolation(v: DocViolation): string {
  const loc = v.line !== undefined ? `${v.file}:${v.line}` : v.file
  return `${loc}: [${v.check}] ${v.message}`
}

const USAGE =
  "Usage: node scripts/check-docs.ts [--write-urls | --check-redirects [--base <ref>]]"

type CliMode = "check-all" | "write-urls" | "check-redirects"

function parseCliArgs(argv: string[]): {
  readonly mode: CliMode
  readonly baseRef: string
} {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      "write-urls": { type: "boolean", default: false },
      "check-redirects": { type: "boolean", default: false },
      base: { type: "string" },
    },
  })

  if (values["write-urls"] && values["check-redirects"]) {
    throw new Error(
      "Conflicting flags: --write-urls cannot be combined with --check-redirects."
    )
  }

  const mode: CliMode = values["write-urls"]
    ? "write-urls"
    : values["check-redirects"]
      ? "check-redirects"
      : "check-all"

  if (mode !== "check-redirects" && values.base !== undefined) {
    throw new Error("Option '--base' is only valid with --check-redirects.")
  }

  if (
    values.base !== undefined &&
    (values.base.trim() === "" || values.base.startsWith("-"))
  ) {
    throw new Error("Option '--base' requires a valid git ref argument.")
  }

  return {
    mode,
    baseRef: values.base ?? "origin/main",
  }
}

async function main(): Promise<void> {
  let cli: { readonly mode: CliMode; readonly baseRef: string }
  try {
    cli = parseCliArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`FAIL: ${formatError(err)}`)
    console.error(USAGE)
    process.exit(2)
  }

  try {
    if (cli.mode === "write-urls") {
      const inventory = buildUrlInventoryForRoot(ROOT)
      const writtenPath = await writeUrlInventoryForRoot(ROOT, inventory)
      const pageCount = Object.keys(inventory.pages).length
      const anchorCount = Object.values(inventory.pages).reduce(
        (sum, list) => sum + list.length,
        0
      )
      console.log(
        `Wrote ${relPosix(ROOT, writtenPath)} (${pageCount} pages, ${anchorCount} anchors).`
      )
      return
    }

    if (cli.mode === "check-redirects") {
      const res = checkGitRedirectsForRoot(cli.baseRef, ROOT)
      if (!res.ok) {
        console.error(
          `FAIL: Docs redirect check failed against ${cli.baseRef} (${res.violations.length} issue(s)):`
        )
        for (const v of res.violations) {
          console.error(`  ${formatViolation(v)}`)
        }
        process.exit(1)
      }
      if (res.skippedReason) {
        console.log(`PASS: ${res.skippedReason}`)
      } else {
        console.log(`PASS: Docs redirects verified against ${cli.baseRef}.`)
      }
      return
    }

    const ctx = createDocsContext(ROOT)
    const res = runAllDocChecksWithContext(ctx)
    if (!res.ok) {
      console.error(
        `FAIL: Docs verification failed (${res.violations.length} issue(s)):`
      )
      for (const v of res.violations) {
        console.error(`  ${formatViolation(v)}`)
      }
      process.exit(1)
    }

    const inventory = ctx.getUrlInventory()
    const pageCount = Object.keys(inventory.pages).length
    console.log(
      `PASS: All 5 docs checks passed (${pageCount} published pages verified).`
    )
  } catch (err) {
    console.error(`FAIL: ${formatError(err)}`)
    process.exit(1)
  }
}

if (isDirectRun(import.meta.url)) {
  await main()
}
