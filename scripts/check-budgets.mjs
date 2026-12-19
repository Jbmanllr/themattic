import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs"
import { extname, join, posix, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { gzipSync } from "node:zlib"

const KiB = 1024
const MiB = 1024 * 1024

export const DEFAULT_BUDGETS = Object.freeze({
  maxInitialJsGzipBytes: 250 * KiB,
  maxEntryCssGzipBytes: 65 * KiB,
  maxFontsBytes: Math.round(1.4 * MiB),
  maxScreensTotalBytes: 14 * MiB,
  maxScreenFileBytes: 2 * MiB,
})

const HTML_ENTRIES = ["index.html", "preview.html", "consumer.html"]
const FONT_EXT_RE = /\.(woff2?|ttf|otf|eot)$/i
const NON_LATIN_SUBSET_RE =
  /(?:^|[-_.])(latin-ext|cyrillic(?:-ext)?|greek(?:-ext)?|vietnamese|hebrew|arabic|devanagari|thai|math|symbols|khmer|bengali|gujarati|gurmukhi|kannada|malayalam|myanmar|oriya|sinhala|tamil|telugu|tibetan)(?:[-_.]|$)/i
const LATIN_SUBSET_RE = /(?:^|[-_.])latin(?:[-_.]|$)/i

function walkFiles(dir) {
  const results = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath))
    } else if (entry.isFile()) {
      results.push(fullPath)
    }
  }
  return results.sort()
}

function extractEntryRefs(html) {
  const jsRefs = new Set()
  const cssRefs = new Set()

  for (const match of html.matchAll(
    /<script\b[^>]*\bsrc="([^"]+\.js(?:\?[^"]*)?)"[^>]*>/gi
  )) {
    jsRefs.add(match[1].split("?")[0])
  }

  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0]
    const relMatch = /\brel="([^"]+)"/i.exec(tag)
    const hrefMatch = /\bhref="([^"]+)"/i.exec(tag)
    if (!relMatch || !hrefMatch) continue
    const rel = relMatch[1].toLowerCase()
    const href = hrefMatch[1].split("?")[0]
    if (rel === "modulepreload" && href.endsWith(".js")) {
      jsRefs.add(href)
    } else if (rel === "stylesheet" && href.endsWith(".css")) {
      cssRefs.add(href)
    }
  }

  return { jsRefs: [...jsRefs].sort(), cssRefs: [...cssRefs].sort() }
}

function resolveAssetPath(assetsRoot, href) {
  const trimmed = href.replace(/^\/+/, "")
  return join(assetsRoot, trimmed)
}

function formatKiB(bytes) {
  return `${(bytes / KiB).toFixed(2)} KB`
}

function formatMiB(bytes) {
  return `${(bytes / MiB).toFixed(2)} MB`
}

export function evaluateBudgets({
  outputDir = resolve(import.meta.dirname, "../.cloudflare/output/v1"),
  screensDir = resolve(import.meta.dirname, "../public/screens"),
  budgets = DEFAULT_BUDGETS,
} = {}) {
  const mergedBudgets = { ...DEFAULT_BUDGETS, ...budgets }
  const failures = []
  const assetsRoot = join(outputDir, "workers/default/assets")

  const entries = []
  let initialJsGzipBytes = 0
  let initialJsFiles = []
  const fontFiles = []
  let fontsTotalBytes = 0

  if (!existsSync(assetsRoot)) {
    failures.push(
      `Missing Cloudflare build output directory at ${assetsRoot}. Run \`pnpm build\` first.`
    )
  } else {
    for (const entryName of HTML_ENTRIES) {
      const entryPath = join(assetsRoot, entryName)
      if (!existsSync(entryPath)) {
        failures.push(`Missing built HTML entry: ${entryName}`)
        continue
      }
      const html = readFileSync(entryPath, "utf8")
      const { jsRefs, cssRefs } = extractEntryRefs(html)

      let jsGzipBytes = 0
      for (const ref of jsRefs) {
        const filePath = resolveAssetPath(assetsRoot, ref)
        if (!existsSync(filePath)) {
          failures.push(`Missing JS asset referenced by ${entryName}: ${ref}`)
          continue
        }
        jsGzipBytes += gzipSync(readFileSync(filePath)).length
      }

      let cssGzipBytes = 0
      for (const ref of cssRefs) {
        const filePath = resolveAssetPath(assetsRoot, ref)
        if (!existsSync(filePath)) {
          failures.push(`Missing CSS asset referenced by ${entryName}: ${ref}`)
          continue
        }
        cssGzipBytes += gzipSync(readFileSync(filePath)).length
      }

      entries.push({
        entry: entryName,
        jsFiles: jsRefs,
        jsGzipBytes,
        cssFiles: cssRefs,
        cssGzipBytes,
      })

      if (entryName === "index.html") {
        initialJsGzipBytes = jsGzipBytes
        initialJsFiles = jsRefs
        if (jsGzipBytes > mergedBudgets.maxInitialJsGzipBytes) {
          failures.push(
            `index.html initial JS gzipped size ${formatKiB(jsGzipBytes)} exceeds ceiling ${formatKiB(mergedBudgets.maxInitialJsGzipBytes)}`
          )
        }
      }

      if (cssGzipBytes > mergedBudgets.maxEntryCssGzipBytes) {
        failures.push(
          `${entryName} CSS gzipped size ${formatKiB(cssGzipBytes)} exceeds ceiling ${formatKiB(mergedBudgets.maxEntryCssGzipBytes)}`
        )
      }
    }

    for (const filePath of walkFiles(assetsRoot)) {
      const rel = relative(assetsRoot, filePath).split("\\").join("/")
      if (!FONT_EXT_RE.test(rel)) continue
      const size = statSync(filePath).size
      const ext = extname(rel).toLowerCase()
      const base = posix.basename(rel)
      fontFiles.push({ file: rel, size })
      fontsTotalBytes += size

      if (ext !== ".woff2") {
        failures.push(
          `Forbidden legacy/non-woff2 font emitted: ${rel} (${ext}; only .woff2 is allowed)`
        )
      }
      if (NON_LATIN_SUBSET_RE.test(base) || !LATIN_SUBSET_RE.test(base)) {
        failures.push(
          `Forbidden non-Latin font subset emitted: ${rel} (only Latin .woff2 subsets are allowed)`
        )
      }
    }

    if (fontsTotalBytes > mergedBudgets.maxFontsBytes) {
      failures.push(
        `Total emitted fonts size ${formatMiB(fontsTotalBytes)} exceeds ceiling ${formatMiB(mergedBudgets.maxFontsBytes)}`
      )
    }
  }

  let screensTotalBytes = 0
  let largestScreen = null
  const screenFiles = []

  if (!existsSync(screensDir)) {
    failures.push(`Missing demo media directory at ${screensDir}`)
  } else {
    for (const filePath of walkFiles(screensDir)) {
      const rel = relative(screensDir, filePath).split("\\").join("/")
      const size = statSync(filePath).size
      screenFiles.push({ file: rel, size })
      screensTotalBytes += size
      if (!largestScreen || size > largestScreen.size) {
        largestScreen = { file: rel, size }
      }
      if (size > mergedBudgets.maxScreenFileBytes) {
        failures.push(
          `Demo media file public/screens/${rel} (${formatMiB(size)}) exceeds single-file ceiling ${formatMiB(mergedBudgets.maxScreenFileBytes)}`
        )
      }
    }

    if (screensTotalBytes > mergedBudgets.maxScreensTotalBytes) {
      failures.push(
        `Total public/screens/ size ${formatMiB(screensTotalBytes)} exceeds ceiling ${formatMiB(mergedBudgets.maxScreensTotalBytes)}`
      )
    }
  }

  return {
    ok: failures.length === 0,
    budgets: mergedBudgets,
    entries,
    initialJsGzipBytes,
    initialJsFiles,
    fonts: {
      count: fontFiles.length,
      totalBytes: fontsTotalBytes,
      files: fontFiles,
    },
    screens: {
      count: screenFiles.length,
      totalBytes: screensTotalBytes,
      largest: largestScreen,
    },
    failures,
  }
}

function parseCliArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    allowPositionals: false,
    strict: true,
    options: {
      "output-dir": { type: "string" },
      "screens-dir": { type: "string" },
    },
  })
  const outputDir = values["output-dir"]
  const screensDir = values["screens-dir"]
  if (outputDir !== undefined && outputDir.trim() === "") {
    throw new Error("Option '--output-dir' requires a non-empty path")
  }
  if (screensDir !== undefined && screensDir.trim() === "") {
    throw new Error("Option '--screens-dir' requires a non-empty path")
  }
  return { outputDir, screensDir }
}

export function formatBudgetReport(report) {
  const lines = []
  lines.push("Asset budget report:")
  lines.push(
    `  index.html initial JS (gz): ${formatKiB(report.initialJsGzipBytes)} / ${formatKiB(report.budgets.maxInitialJsGzipBytes)} (${report.initialJsFiles.length} chunks)`
  )
  for (const entry of report.entries) {
    lines.push(
      `  ${entry.entry} CSS (gz): ${formatKiB(entry.cssGzipBytes)} / ${formatKiB(report.budgets.maxEntryCssGzipBytes)} (${entry.cssFiles.length} sheets)`
    )
  }
  lines.push(
    `  Emitted fonts: ${formatMiB(report.fonts.totalBytes)} / ${formatMiB(report.budgets.maxFontsBytes)} (${report.fonts.count} files)`
  )
  lines.push(
    `  public/screens/: ${formatMiB(report.screens.totalBytes)} / ${formatMiB(report.budgets.maxScreensTotalBytes)} (${report.screens.count} files${report.screens.largest ? `, largest ${report.screens.largest.file} ${formatKiB(report.screens.largest.size)}` : ""})`
  )
  if (report.ok) {
    lines.push("PASS all asset budgets within ceilings.")
  } else {
    lines.push("FAIL asset budget violations:")
    for (const failure of report.failures) {
      lines.push(`  - ${failure}`)
    }
  }
  return lines.join("\n")
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  let args
  try {
    args = parseCliArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    console.error(
      "Usage: node scripts/check-budgets.mjs [--output-dir <dir>] [--screens-dir <dir>]"
    )
    process.exit(2)
  }
  const report = evaluateBudgets(args)
  const text = formatBudgetReport(report)
  if (report.ok) {
    console.log(text)
  } else {
    console.error(text)
    process.exit(1)
  }
}
