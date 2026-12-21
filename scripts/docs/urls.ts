import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import * as prettier from "prettier"
import { atomicWriteFile } from "../../packages/core/gen/io.mjs"
import { formatError, runGit } from "../lib.ts"
import { createDocsContext } from "./context.ts"
import {
  createReporter,
  redirectsSchema,
  urlInventorySchema,
  type CheckResult,
  type DocsContext,
  type DocViolation,
  type GitRedirectsResult,
  type RedirectsManifest,
  type ReportViolation,
  type UrlInventory,
} from "./types.ts"

const PRETTIER_JSON_OPTIONS: prettier.Options = {
  parser: "json",
  tabWidth: 2,
  printWidth: 80,
  endOfLine: "lf",
}

export function buildUrlInventory(rootDir: string): UrlInventory {
  return createDocsContext(rootDir).getUrlInventory()
}

export async function formatUrlInventory(
  inventory: UrlInventory
): Promise<string> {
  const sortedPages: Record<string, string[]> = {}
  for (const key of Object.keys(inventory.pages).sort()) {
    sortedPages[key] = [...inventory.pages[key]]
  }
  return prettier.format(
    JSON.stringify({ pages: sortedPages }),
    PRETTIER_JSON_OPTIONS
  )
}

export async function writeUrlInventory(
  rootDir: string,
  inventory: UrlInventory = buildUrlInventory(rootDir)
): Promise<string> {
  const formatted = await formatUrlInventory(inventory)
  const targetPath = join(rootDir, "docs/urls.json")
  atomicWriteFile(targetPath, formatted)
  return targetPath
}

export function readRedirectsOptional(
  rootDir: string
): RedirectsManifest | null {
  const redirectsPath = join(rootDir, "docs/redirects.json")
  if (!existsSync(redirectsPath)) return null
  try {
    return redirectsSchema.parse(
      JSON.parse(readFileSync(redirectsPath, "utf8"))
    )
  } catch {
    return null
  }
}

function splitTargetPageAndAnchor(target: string): {
  readonly page: string
  readonly anchor: string | null
} {
  const hashIdx = target.indexOf("#")
  if (hashIdx === -1) return { page: target, anchor: null }
  return {
    page: target.slice(0, hashIdx),
    anchor: target.slice(hashIdx + 1),
  }
}

export function targetExistsInInventory(
  target: string,
  inventory: UrlInventory
): boolean {
  const { page, anchor } = splitTargetPageAndAnchor(target)
  if (!Object.hasOwn(inventory.pages, page)) return false
  if (anchor === null) return true
  if (anchor === "") return false
  return inventory.pages[page].includes(anchor)
}

function isNormalizedDocPageKey(key: string): boolean {
  if (!key.startsWith("docs/") || !key.endsWith(".md")) return false
  if (key.includes("#") || key.includes("\\") || key.includes("//")) {
    return false
  }
  const segments = key.split("/")
  if (segments[segments.length - 1].length <= 3) return false
  return segments.every((seg) => seg !== "" && seg !== "." && seg !== "..")
}

function validateRedirectTarget(
  kind: "Page" | "Anchor",
  fromKey: string,
  toTarget: string,
  pageKeys: ReadonlySet<string>,
  anchorKeys: ReadonlySet<string>,
  inventory: UrlInventory,
  report: ReportViolation
): void {
  if (fromKey === toTarget) {
    report(
      "docs/redirects.json",
      `${kind} redirect "${fromKey}" points to itself.`
    )
    return
  }
  const { page: destPage } = splitTargetPageAndAnchor(toTarget)
  if (
    pageKeys.has(toTarget) ||
    pageKeys.has(destPage) ||
    anchorKeys.has(toTarget)
  ) {
    report(
      "docs/redirects.json",
      `${kind} redirect "${fromKey}" -> "${toTarget}" forms a redirect chain or cycle; point directly to the final destination.`
    )
  }
  if (!targetExistsInInventory(toTarget, inventory)) {
    report(
      "docs/redirects.json",
      `${kind} redirect "${fromKey}" -> "${toTarget}" points to a nonexistent page or anchor.`
    )
  }
}

function validateRedirectsManifest(
  redirects: RedirectsManifest,
  inventory: UrlInventory,
  report: ReportViolation
): void {
  const pageKeys = new Set(Object.keys(redirects.pages))
  const anchorKeys = new Set(Object.keys(redirects.anchors))

  for (const [fromPage, toTarget] of Object.entries(redirects.pages)) {
    if (!isNormalizedDocPageKey(fromPage)) {
      report(
        "docs/redirects.json",
        `Page redirect key "${fromPage}" must be a normalized doc path ("docs/.../*.md" with no "#", "..", or leading "./").`
      )
      continue
    }
    if (Object.hasOwn(inventory.pages, fromPage)) {
      report(
        "docs/redirects.json",
        `Page redirect source "${fromPage}" still exists in current docs/urls.json.`
      )
    }
    validateRedirectTarget(
      "Page",
      fromPage,
      toTarget,
      pageKeys,
      anchorKeys,
      inventory,
      report
    )
  }

  for (const [fromKey, toTarget] of Object.entries(redirects.anchors)) {
    const { page: fromPage, anchor: fromAnchor } =
      splitTargetPageAndAnchor(fromKey)
    if (
      !fromPage ||
      !fromAnchor ||
      !isNormalizedDocPageKey(fromPage) ||
      fromAnchor.includes("#")
    ) {
      report(
        "docs/redirects.json",
        `Anchor redirect key "${fromKey}" must have the format "<docs/.../*.md>#<old-anchor>".`
      )
      continue
    }
    if (
      Object.hasOwn(inventory.pages, fromPage) &&
      inventory.pages[fromPage].includes(fromAnchor)
    ) {
      report(
        "docs/redirects.json",
        `Anchor redirect source "${fromKey}" still exists in current docs/urls.json.`
      )
    }
    validateRedirectTarget(
      "Anchor",
      fromKey,
      toTarget,
      pageKeys,
      anchorKeys,
      inventory,
      report
    )
  }
}

export function checkUrlsAndRedirectsWithContext(
  ctx: DocsContext
): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const reportUrl = createReporter("urls", violations)
  const reportRedirect = createReporter("redirects", violations)
  const expected = ctx.getUrlInventory()

  const urlsPath = join(rootDir, "docs/urls.json")
  if (!existsSync(urlsPath)) {
    reportUrl(
      "docs/urls.json",
      `Missing docs/urls.json; run "node scripts/check-docs.ts --write-urls".`
    )
  } else {
    try {
      const committed = urlInventorySchema.parse(
        JSON.parse(readFileSync(urlsPath, "utf8"))
      )
      const expectedKeys = Object.keys(expected.pages)
      const committedKeys = Object.keys(committed.pages)

      for (const page of expectedKeys) {
        if (!Object.hasOwn(committed.pages, page)) {
          reportUrl(
            "docs/urls.json",
            `docs/urls.json is missing published page "${page}"; run "--write-urls".`
          )
          continue
        }
        const expAnchors = expected.pages[page]
        const curAnchors = committed.pages[page]
        if (
          expAnchors.length !== curAnchors.length ||
          expAnchors.some((a, idx) => a !== curAnchors[idx])
        ) {
          reportUrl(
            "docs/urls.json",
            `docs/urls.json anchors drifted for "${page}"; run "--write-urls".`
          )
        }
      }

      for (const page of committedKeys) {
        if (!Object.hasOwn(expected.pages, page)) {
          reportUrl(
            "docs/urls.json",
            `docs/urls.json contains stale page "${page}"; run "--write-urls" and add a redirect in docs/redirects.json.`
          )
        }
      }

      const sortedCommitted = [...committedKeys].sort()
      if (committedKeys.some((k, idx) => k !== sortedCommitted[idx])) {
        reportUrl(
          "docs/urls.json",
          `docs/urls.json keys are not canonically sorted; run "--write-urls".`
        )
      }
    } catch (err) {
      reportUrl("docs/urls.json", `Invalid docs/urls.json: ${formatError(err)}`)
    }
  }

  const redirectsPath = join(rootDir, "docs/redirects.json")
  if (!existsSync(redirectsPath)) {
    reportRedirect(
      "docs/redirects.json",
      `Missing docs/redirects.json (expected { "pages": {}, "anchors": {} }).`
    )
  } else {
    try {
      const redirects = redirectsSchema.parse(
        JSON.parse(readFileSync(redirectsPath, "utf8"))
      )
      validateRedirectsManifest(redirects, expected, reportRedirect)
    } catch (err) {
      reportRedirect(
        "docs/redirects.json",
        `Invalid docs/redirects.json: ${formatError(err)}`
      )
    }
  }

  return { ok: violations.length === 0, violations }
}

function gitBlobExistsAtRef(
  baseRef: string,
  relPath: string,
  rootDir: string
): boolean {
  const out = runGit(
    ["ls-tree", "--full-tree", baseRef, "--", relPath],
    rootDir,
    `gitBlobExistsAtRef(${baseRef}:${relPath})`
  ).trim()
  if (!out) return false
  const [meta, pathPart] = out.split("\t")
  return meta.includes(" blob ") && pathPart === relPath
}

export function checkGitRedirects(
  baseRef: string,
  rootDir: string
): GitRedirectsResult {
  if (!baseRef.trim() || baseRef.startsWith("-")) {
    throw new Error(`Invalid git base ref: "${baseRef}"`)
  }

  try {
    runGit(
      ["rev-parse", "--verify", "--quiet", `${baseRef}^{commit}`],
      rootDir,
      `checkGitRedirects(${baseRef})`
    )
  } catch (err) {
    throw new Error(
      `Failed to resolve git base ref "${baseRef}": ${formatError(err)}`,
      { cause: err }
    )
  }

  const ctx = createDocsContext(rootDir)
  const baseChecks = checkUrlsAndRedirectsWithContext(ctx)
  const violations: DocViolation[] = [...baseChecks.violations]
  const report = createReporter("redirects", violations)
  const currentInventory = ctx.getUrlInventory()
  const redirects = readRedirectsOptional(rootDir) ?? {
    pages: {},
    anchors: {},
  }

  if (gitBlobExistsAtRef(baseRef, "docs/redirects.json", rootDir)) {
    const baseRedirectsRaw = runGit(
      ["show", `${baseRef}:docs/redirects.json`],
      rootDir,
      `checkGitRedirects(${baseRef}:docs/redirects.json)`
    )
    const baseRedirects = redirectsSchema.parse(JSON.parse(baseRedirectsRaw))

    for (const oldPage of Object.keys(baseRedirects.pages)) {
      if (Object.hasOwn(currentInventory.pages, oldPage)) continue
      if (!Object.hasOwn(redirects.pages, oldPage)) {
        report(
          "docs/redirects.json",
          `Removed committed page redirect "${oldPage}" (present in ${baseRef}:docs/redirects.json#pages; restore the page or keep the redirect).`
        )
      }
    }

    for (const oldAnchorKey of Object.keys(baseRedirects.anchors)) {
      const { page: oldPage, anchor: oldAnchor } =
        splitTargetPageAndAnchor(oldAnchorKey)
      if (
        oldAnchor !== null &&
        Object.hasOwn(currentInventory.pages, oldPage) &&
        currentInventory.pages[oldPage].includes(oldAnchor)
      ) {
        continue
      }
      if (!Object.hasOwn(redirects.anchors, oldAnchorKey)) {
        report(
          "docs/redirects.json",
          `Removed committed anchor redirect "${oldAnchorKey}" (present in ${baseRef}:docs/redirects.json#anchors; restore the heading or keep the alias).`
        )
      }
    }
  }

  if (!gitBlobExistsAtRef(baseRef, "docs/urls.json", rootDir)) {
    return {
      ok: violations.length === 0,
      violations,
      skippedReason: `Base ref "${baseRef}" does not contain docs/urls.json yet.`,
    }
  }

  const baseRaw = runGit(
    ["show", `${baseRef}:docs/urls.json`],
    rootDir,
    `checkGitRedirects(${baseRef}:docs/urls.json)`
  )
  const baseInventory = urlInventorySchema.parse(JSON.parse(baseRaw))

  for (const [oldPage, oldAnchors] of Object.entries(baseInventory.pages)) {
    if (!Object.hasOwn(currentInventory.pages, oldPage)) {
      if (!Object.hasOwn(redirects.pages, oldPage)) {
        report(
          "docs/redirects.json",
          `Removed page "${oldPage}" (present on ${baseRef}) has no redirect in docs/redirects.json#pages.`
        )
      }
      continue
    }

    const currentAnchors = new Set(currentInventory.pages[oldPage])
    for (const oldAnchor of oldAnchors) {
      if (currentAnchors.has(oldAnchor)) continue
      const anchorKey = `${oldPage}#${oldAnchor}`
      if (!Object.hasOwn(redirects.anchors, anchorKey)) {
        report(
          "docs/redirects.json",
          `Removed anchor "${anchorKey}" (present on ${baseRef}) has no alias in docs/redirects.json#anchors.`
        )
      }
    }
  }

  return { ok: violations.length === 0, violations }
}
