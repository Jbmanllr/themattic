import { execFileSync } from "node:child_process"
import { appendFileSync, existsSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun } from "../packages/core/gen/io.mjs"
import { walkFiles } from "./lib.ts"

const ROOT = resolve(import.meta.dirname, "..")
const TEST_ROOTS = ["tests", "packages/core/tests", "packages/theme/tests"]

export const GATE_SENSITIVE_PATHS: readonly string[] = [
  "package.json",
  "packages/core/package.json",
  "packages/theme/package.json",
  "eslint.config.js",
  "tsconfig.json",
  "tsconfig.app.json",
  "tsconfig.node.json",
  "tsconfig.playwright.json",
  "tsconfig.ui.json",
  "tsconfig.worker.json",
  "packages/theme/tsconfig.json",
  "packages/core/tsconfig.json",
  "playwright.config.ts",
  "scripts/check-budgets.ts",
  "scripts/check-docs.ts",
  "scripts/ci-gate-integrity.ts",
  "scripts/gen.ts",
  "scripts/gen-keys.ts",
  "scripts/lib.ts",
  "scripts/test-pack.ts",
  "tests/helpers/fixtures.ts",
  "tests/helpers/studio.ts",
  "packages/core/tests/helpers.mjs",
  ".githooks/pre-push",
  ".github/workflows/ci.yml",
  ".github/workflows/full.yml",
  ".github/workflows/publish-core.yml",
  "docs/testing.md",
]

// The files a runner picks up: the `node --test` globs of the three
// package.json `test` scripts, and `testMatch` in playwright.config.ts.
const RUNNER_TEST_FILES = [
  /^tests\/unit\/[^/]+\.test\.ts$/,
  /^packages\/theme\/tests\/[^/]+\.test\.ts$/,
  /^packages\/core\/tests\/[^/]+\.test\.mjs$/,
  /^(?:packages\/core\/tests|tests\/e2e|tests\/audit)\/(?:.+\/)?[^/]+\.spec\.(?:ts|mjs)$/,
]

const ONLY_RE = /\b(?:test|describe|it)\.only\s*\(/
const SECRET_PATTERNS: readonly {
  readonly name: string
  readonly re: RegExp
}[] = [
  {
    name: "Private key header",
    re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
  },
  { name: "GitHub token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  {
    name: "GitHub fine-grained PAT",
    re: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  },
  { name: "npm token", re: /\bnpm_[A-Za-z0-9]{30,}\b/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: "Cloudflare API token literal",
    re: /\bCLOUDFLARE_API_TOKEN\s*[:=]\s*["'][A-Za-z0-9_-]{30,}["']/,
  },
]

export interface OnlyAnnotationHit {
  file: string
  line: number
  text: string
}

export interface SecretScanHit {
  file: string
  rule: string
}

export interface GateDiffInfo {
  sensitiveFiles: string[]
  removedTests: string[]
  addedSkips: string[]
  hasQualityTrailer: boolean
  needsNotice: boolean
}

export interface ReportValidationResult {
  ok: boolean
  stats: {
    expected?: number
    unexpected?: number
    flaky?: number
    skipped?: number
  } | null
  errors: string[]
}

export function scanForOnly(rootDir: string = ROOT): OnlyAnnotationHit[] {
  const hits: OnlyAnnotationHit[] = []
  for (const relRoot of TEST_ROOTS) {
    const dir = join(rootDir, relRoot)
    for (const filePath of walkFiles(dir).filter((f) =>
      /\.(?:ts|tsx|mjs|js)$/.test(f)
    )) {
      const lines = readFileSync(filePath, "utf8").split("\n")
      for (const [idx, line] of lines.entries()) {
        if (ONLY_RE.test(line)) {
          hits.push({
            file: relative(rootDir, filePath).split("\\").join("/"),
            line: idx + 1,
            text: line.trim(),
          })
        }
      }
    }
  }
  return hits
}

// `git rev-parse --local-env-vars`: git exports these to hooks, where they
// override repository discovery from `cwd`.
const GIT_REPOSITORY_ENV = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_CONFIG",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_COUNT",
  "GIT_OBJECT_DIRECTORY",
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_COMMON_DIR",
]

/** Environment for a git child that must act on the repository at its `cwd`. */
export function gitEnvForCwd(
  env: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const scoped = { ...env }
  for (const name of GIT_REPOSITORY_ENV) delete scoped[name]
  return scoped
}

function runGit(args: string[], rootDir: string, context: string): string {
  try {
    return execFileSync("git", args, {
      cwd: rootDir,
      env: gitEnvForCwd(),
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (err) {
    const stderr =
      typeof err === "object" &&
      err !== null &&
      "stderr" in err &&
      typeof err.stderr === "string"
        ? err.stderr.trim()
        : ""
    const detail = stderr || (err instanceof Error ? err.message : String(err))
    throw new Error(`git ${args[0]} failed in ${context}: ${detail}`, {
      cause: err,
    })
  }
}

export function scanDiffSecrets(
  baseRef: string,
  rootDir: string = ROOT
): SecretScanHit[] {
  const diff = runGit(
    ["diff", "--unified=0", `${baseRef}...HEAD`],
    rootDir,
    `scanDiffSecrets(${baseRef})`
  )

  const hits: SecretScanHit[] = []
  let currentFile = ""
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      currentFile = ""
      continue
    }
    if (line.startsWith("+++ b/")) {
      currentFile = line.slice(6)
      continue
    }
    if (line.startsWith("+++ /dev/null")) {
      currentFile = ""
      continue
    }
    if (!line.startsWith("+") || line.startsWith("+++")) continue
    const added = line.slice(1)
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.re.test(added)) {
        hits.push({ file: currentFile, rule: pattern.name })
      }
    }
  }
  return hits
}

/**
 * Destinations of the renames that move a test file to a path no runner picks
 * up. Left out of the test diff, each such rename reads as the deletion it is.
 */
function testsRenamedOutOfRunners(
  range: string,
  rootDir: string,
  context: string
): string[] {
  const isRunnerTestFile = (file: string): boolean =>
    RUNNER_TEST_FILES.some((re) => re.test(file))
  const fields = runGit(
    [
      "diff",
      "--name-status",
      "--find-renames",
      "-z",
      range,
      "--",
      ...TEST_ROOTS,
    ],
    rootDir,
    context
  ).split("\0")

  const destinations: string[] = []
  let i = 0
  while (i < fields.length - 1) {
    const status = fields[i]
    if (!/^[RC]/.test(status)) {
      i += 2
      continue
    }
    const [from, to] = [fields[i + 1], fields[i + 2]]
    if (
      status.startsWith("R") &&
      isRunnerTestFile(from) &&
      !isRunnerTestFile(to)
    ) {
      destinations.push(to)
    }
    i += 3
  }
  return destinations
}

/**
 * The PR description without its HTML comments, fenced code blocks and
 * blockquotes, where a `Quality-change:` line is hidden or quoted text and not
 * an acknowledgement.
 */
function withoutHiddenOrQuotedMarkdown(body: string): string {
  const kept: string[] = []
  let fence = ""
  let quoted = false
  let commented = false
  for (const raw of body.split(/\r?\n/)) {
    if (fence) {
      const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(raw)
      if (closing?.[1].startsWith(fence)) fence = ""
      continue
    }
    // A comment runs to its `-->`, across lines, or to the end of the body.
    // Inside a fence `<!--` is code; inside a comment a fence marker is hidden.
    let line = raw
    if (commented) {
      const close = line.indexOf("-->")
      if (close < 0) continue
      line = line.slice(close + 3)
      commented = false
    }
    line = line.replace(/<!--.*?-->/g, "")
    const open = line.indexOf("<!--")
    if (open >= 0) {
      line = line.slice(0, open)
      commented = true
    }
    // A line that held only a comment is neither prose nor a blank line.
    if (line !== raw && line.trim() === "") continue
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    // A backtick run with a backtick after it is inline code, not a fence.
    if (marker && !(marker[1].startsWith("`") && marker[2].includes("`"))) {
      fence = marker[1]
      quoted = false
      continue
    }
    // A blockquote runs to the next blank line: unmarked lines continue it.
    quoted = /^ {0,3}>/.test(line) || (quoted && line.trim() !== "")
    if (!quoted) kept.push(line)
  }
  return kept.join("\n")
}

export function inspectGateDiff(
  baseRef: string,
  rootDir: string = ROOT,
  prBody: string = ""
): GateDiffInfo {
  const range = `${baseRef}...HEAD`
  const context = `inspectGateDiff(${baseRef})`

  // `--no-renames` lists a renamed gate file under its old path as well.
  const changedFiles = runGit(
    ["diff", "--name-only", "--no-renames", range],
    rootDir,
    context
  )
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)

  const testDiff = runGit(
    [
      "diff",
      "--unified=0",
      "--find-renames",
      range,
      "--",
      ...TEST_ROOTS,
      ...testsRenamedOutOfRunners(range, rootDir, context).map(
        (file) => `:(exclude,literal)${file}`
      ),
    ],
    rootDir,
    context
  )

  const commitMessages = runGit(
    ["log", "--format=%B", `${baseRef}..HEAD`],
    rootDir,
    context
  )

  const sensitiveFiles = changedFiles.filter((file) =>
    GATE_SENSITIVE_PATHS.includes(file)
  )

  const removedTests: string[] = []
  const addedSkips: string[] = []
  let prevFile = ""
  let currentFile = ""
  for (const line of testDiff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      prevFile = ""
      currentFile = ""
      continue
    }
    if (line.startsWith("--- a/")) {
      prevFile = line.slice(6)
      continue
    }
    if (line.startsWith("--- /dev/null")) {
      prevFile = ""
      continue
    }
    if (line.startsWith("+++ b/")) {
      currentFile = line.slice(6)
      continue
    }
    if (line.startsWith("+++ /dev/null")) {
      currentFile = prevFile
      continue
    }
    if (line.startsWith("-") && !line.startsWith("---")) {
      const removed = line.slice(1)
      if (/^\s*(?:test|it)\s*\(/.test(removed)) {
        removedTests.push(`${currentFile}: ${removed.trim()}`)
      }
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      const added = line.slice(1)
      if (/\b(?:test|describe|it)\.(?:skip|fixme)\s*\(/.test(added)) {
        addedSkips.push(`${currentFile}: ${added.trim()}`)
      }
    }
  }

  // The reason sits on the trailer's own line: `\s*` would run on to the next.
  const trailerRe = /^Quality-change:[ \t]*\S+/m
  const hasQualityTrailer =
    trailerRe.test(commitMessages) ||
    trailerRe.test(withoutHiddenOrQuotedMarkdown(prBody))
  const needsNotice =
    sensitiveFiles.length > 0 ||
    removedTests.length > 0 ||
    addedSkips.length > 0

  return {
    sensitiveFiles,
    removedTests,
    addedSkips,
    hasQualityTrailer,
    needsNotice,
  }
}

export function verifyStructuredReports(
  options: { jsonPath?: string; junitPath?: string } = {}
): ReportValidationResult {
  const {
    jsonPath = join(ROOT, "test-results/results.json"),
    junitPath = join(ROOT, "test-results/junit.xml"),
  } = options
  const errors: string[] = []
  let stats: ReportValidationResult["stats"] = null

  if (!existsSync(jsonPath)) {
    errors.push(`Missing structured JSON report at ${jsonPath}`)
  } else {
    try {
      const parsed = JSON.parse(readFileSync(jsonPath, "utf8")) as {
        stats?: ReportValidationResult["stats"]
      }
      stats = parsed.stats ?? null
      const expected = Number(stats?.expected ?? 0)
      const unexpected = Number(stats?.unexpected ?? 0)
      const flaky = Number(stats?.flaky ?? 0)
      if (expected + flaky <= 0) {
        errors.push(`JSON report recorded 0 passing tests (${jsonPath})`)
      }
      if (unexpected > 0) {
        errors.push(`JSON report recorded ${unexpected} unexpected failure(s)`)
      }
    } catch (err) {
      errors.push(`Failed to parse JSON report ${jsonPath}: ${String(err)}`)
    }
  }

  if (!existsSync(junitPath)) {
    errors.push(`Missing structured JUnit report at ${junitPath}`)
  } else {
    const xml = readFileSync(junitPath, "utf8")
    if (!xml.includes("<testsuites") || !xml.includes("<testcase")) {
      errors.push(`JUnit report ${junitPath} is incomplete or empty`)
    }
  }

  return { ok: errors.length === 0, stats, errors }
}

function writeSummary(markdown: string): void {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY
  if (summaryPath) {
    appendFileSync(summaryPath, `${markdown}\n`)
  }
  console.log(markdown)
}

const USAGE =
  "Usage: node scripts/ci-gate-integrity.ts [--check-only | --check-secrets [--base <ref>] | --check-diff [--base <ref>] | --check-reports]"

type CliMode = "check-only" | "check-secrets" | "check-diff" | "check-reports"

function parseCliArgs(argv: string[]): { mode: CliMode; baseRef: string } {
  const { values } = parseArgs({
    args: argv,
    allowPositionals: false,
    strict: true,
    options: {
      "check-only": { type: "boolean", default: false },
      "check-secrets": { type: "boolean", default: false },
      "check-diff": { type: "boolean", default: false },
      "check-reports": { type: "boolean", default: false },
      base: { type: "string" },
    },
  })

  const modes: CliMode[] = []
  if (values["check-only"]) modes.push("check-only")
  if (values["check-secrets"]) modes.push("check-secrets")
  if (values["check-diff"]) modes.push("check-diff")
  if (values["check-reports"]) modes.push("check-reports")

  if (modes.length !== 1) {
    throw new Error(
      modes.length === 0
        ? "Missing required check mode flag."
        : `Conflicting mode flags: ${modes.map((m) => `--${m}`).join(", ")}.`
    )
  }

  const mode = modes[0]
  const usesBase = mode === "check-secrets" || mode === "check-diff"
  if (!usesBase && values.base !== undefined) {
    throw new Error(`Option '--base' is not valid with --${mode}.`)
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

if (isDirectRun(import.meta.url)) {
  let cli: { mode: CliMode; baseRef: string }
  try {
    cli = parseCliArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    console.error(USAGE)
    process.exit(2)
  }

  try {
    if (cli.mode === "check-only") {
      const hits = scanForOnly()
      if (hits.length > 0) {
        console.error("FAIL: Forbidden .only() annotations found:")
        for (const hit of hits) {
          console.error(`  - ${hit.file}:${hit.line}: ${hit.text}`)
        }
        process.exit(1)
      }
      console.log("PASS: Zero .only() annotations found across test suites.")
    } else if (cli.mode === "check-secrets") {
      const hits = scanDiffSecrets(cli.baseRef)
      if (hits.length > 0) {
        console.error("FAIL: Potential secret detected in diff:")
        for (const hit of hits) {
          console.error(`  - ${hit.file}: ${hit.rule}`)
        }
        process.exit(1)
      }
      console.log(`PASS: Diff secret scan clean against ${cli.baseRef}.`)
    } else if (cli.mode === "check-diff") {
      const prBody = process.env.PR_BODY ?? ""
      const info = inspectGateDiff(cli.baseRef, ROOT, prBody)
      const lines = ["### Gate Integrity Summary", ""]
      if (!info.needsNotice) {
        lines.push(
          "No removed/skipped tests or gate/budget configuration edits detected."
        )
      } else {
        lines.push(
          info.hasQualityTrailer
            ? "Gate or test-floor changes detected with explicit `Quality-change:` trailer."
            : "❌ **Gate or test-floor changes detected without a `Quality-change:` trailer.** Add a `Quality-change: <reason>` trailer to a commit message in this range or to the PR description, then re-run this job."
        )
        if (info.sensitiveFiles.length > 0) {
          lines.push("", "**Gate / threshold / harness files modified:**")
          for (const f of info.sensitiveFiles) lines.push(`- \`${f}\``)
        }
        if (info.removedTests.length > 0) {
          lines.push("", "**Removed test declarations:**")
          for (const item of info.removedTests) lines.push(`- \`${item}\``)
        }
        if (info.addedSkips.length > 0) {
          lines.push("", "**Added `.skip` / `.fixme` declarations:**")
          for (const item of info.addedSkips) lines.push(`- \`${item}\``)
        }
      }
      writeSummary(lines.join("\n"))
      if (info.needsNotice && !info.hasQualityTrailer) {
        const failure =
          "Gate/threshold/test-floor change detected without an explicit Quality-change: trailer."
        if (process.env.GITHUB_ACTIONS) console.log(`::error::${failure}`)
        console.error(`FAIL: ${failure}`)
        process.exit(1)
      }
    } else if (cli.mode === "check-reports") {
      const result = verifyStructuredReports()
      if (!result.ok) {
        console.error("FAIL: Structured Playwright report validation failed:")
        for (const err of result.errors) console.error(`  - ${err}`)
        process.exit(1)
      }
      const s = result.stats
      console.log(
        `PASS: Structured JSON & JUnit reports verified (expected=${s?.expected ?? 0}, flaky=${s?.flaky ?? 0}, skipped=${s?.skipped ?? 0}, unexpected=${s?.unexpected ?? 0}).`
      )
    }
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}
