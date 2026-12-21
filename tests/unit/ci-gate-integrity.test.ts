import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import {
  GATE_SENSITIVE_PATHS,
  gitEnvForCwd,
  inspectGateDiff,
  scanDiffSecrets,
  verifyStructuredReports,
} from "../../scripts/ci-gate-integrity.ts"

const ROOT = resolve(import.meta.dirname, "../..")
const SCRIPT_PATH = join(ROOT, "scripts/ci-gate-integrity.ts")
const LIB_PATH = join(ROOT, "scripts/lib.ts")
const CORE_IO_PATH = join(ROOT, "packages/core/gen/io.mjs")

function stageGateScript(dir: string): string {
  mkdirSync(join(dir, "scripts"), { recursive: true })
  mkdirSync(join(dir, "packages/core/gen"), { recursive: true })
  const dest = join(dir, "scripts/ci-gate-integrity.ts")
  copyFileSync(SCRIPT_PATH, dest)
  copyFileSync(LIB_PATH, join(dir, "scripts/lib.ts"))
  copyFileSync(CORE_IO_PATH, join(dir, "packages/core/gen/io.mjs"))
  return dest
}

function git(cwd: string, args: string[]) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: "pipe",
    env: {
      ...gitEnvForCwd(),
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  })
}

function createTempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "themattic-gate-"))
  git(dir, ["init", "-b", "main"])
  mkdirSync(join(dir, "tests/e2e"), { recursive: true })
  writeFileSync(
    join(dir, "tests/e2e/alpha.spec.ts"),
    'test("alpha stays", () => {})\n'
  )
  writeFileSync(
    join(dir, "tests/e2e/deleted.spec.ts"),
    'test("deleted check", () => {})\nit("also deleted", () => {})\n'
  )
  git(dir, ["add", "."])
  git(dir, ["commit", "-m", "Initial commit"])
  return {
    dir,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}

/** Commits a `package.json` edit on a `feat` branch: a gate-sensitive change. */
function commitGateChange(dir: string, message: string) {
  git(dir, ["checkout", "-b", "feat"])
  writeFileSync(join(dir, "package.json"), "{}\n")
  git(dir, ["add", "."])
  git(dir, ["commit", "-m", message])
}

/**
 * Runs `--check-diff --base main` against `dir`. The CLI resolves its
 * repository from its own location, so it runs from a copy inside `dir`,
 * entered through `scriptsDir` when that is a link to the copy's directory.
 */
function runCheckDiff(
  dir: string,
  env: Record<string, string> = {},
  scriptsDir = join(dir, "scripts")
) {
  stageGateScript(dir)
  const childEnv = gitEnvForCwd()
  delete childEnv.PR_BODY
  delete childEnv.GITHUB_ACTIONS
  delete childEnv.GITHUB_STEP_SUMMARY
  return spawnSync(
    process.execPath,
    [
      join(scriptsDir, "ci-gate-integrity.ts"),
      "--check-diff",
      "--base",
      "main",
    ],
    { cwd: dir, encoding: "utf8", env: { ...childEnv, ...env } }
  )
}

describe("ci-gate-integrity seam", () => {
  it("fails closed when git diff fails in a non-git directory", () => {
    const nonGitDir = mkdtempSync(join(tmpdir(), "themattic-nongit-"))
    try {
      assert.throws(
        () => scanDiffSecrets("main", nonGitDir),
        /git|diff|main/i,
        "scanDiffSecrets must throw instead of silently returning []"
      )
      assert.throws(
        () => inspectGateDiff("main", nonGitDir),
        /git|diff|main/i,
        "inspectGateDiff must throw instead of silently returning clean"
      )
    } finally {
      rmSync(nonGitDir, { recursive: true, force: true })
    }
  })

  it("exits non-zero from CLI on invalid --base ref", () => {
    for (const flag of ["--check-secrets", "--check-diff"]) {
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [SCRIPT_PATH, flag, "--base", "definitely-missing-ref-xyz"],
            { cwd: ROOT, encoding: "utf8", stdio: "pipe" }
          ),
        (err: unknown) =>
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          Number((err as { status: unknown }).status) !== 0,
        `${flag} must exit non-zero on invalid git base ref`
      )
    }
  })

  it("attributes removed tests from a deleted test file to that deleted file path", () => {
    const repo = createTempRepo()
    try {
      git(repo.dir, ["checkout", "-b", "feat"])
      // Modify alpha.spec.ts first so currentFile is non-empty before deleted.spec.ts appears
      writeFileSync(
        join(repo.dir, "tests/e2e/alpha.spec.ts"),
        'test("alpha stays", () => {})\n// touched\n'
      )
      unlinkSync(join(repo.dir, "tests/e2e/deleted.spec.ts"))
      git(repo.dir, ["add", "-A"])
      git(repo.dir, ["commit", "-m", "Delete test file"])

      const info = inspectGateDiff("main", repo.dir)
      assert.equal(info.needsNotice, true)
      assert.equal(info.removedTests.length, 2)
      assert.ok(
        info.removedTests.every((entry: string) =>
          entry.startsWith("tests/e2e/deleted.spec.ts: ")
        ),
        `Expected deleted file attribution, got: ${JSON.stringify(info.removedTests)}`
      )
      assert.ok(
        info.removedTests.some((entry: string) =>
          entry.includes('test("deleted check"')
        )
      )
      assert.ok(
        info.removedTests.some((entry: string) =>
          entry.includes('it("also deleted"')
        )
      )
    } finally {
      repo.cleanup()
    }
  })

  it("reads and writes only the repository at its working directory when a git hook exported GIT_DIR", () => {
    const hookRepo = createTempRepo()
    const repo = createTempRepo()
    const inherited = {
      GIT_DIR: process.env.GIT_DIR,
      GIT_INDEX_FILE: process.env.GIT_INDEX_FILE,
    }
    try {
      git(repo.dir, ["checkout", "-b", "feat"])
      unlinkSync(join(repo.dir, "tests/e2e/deleted.spec.ts"))
      git(repo.dir, ["add", "-A"])
      git(repo.dir, ["commit", "-m", "Delete test file"])
      const hookRefs = git(hookRepo.dir, ["for-each-ref"])

      process.env.GIT_DIR = join(hookRepo.dir, ".git")
      process.env.GIT_INDEX_FILE = join(hookRepo.dir, ".git/index")

      assert.equal(inspectGateDiff("main", repo.dir).removedTests.length, 2)
      assert.doesNotThrow(() => scanDiffSecrets("main", repo.dir))

      const other = createTempRepo()
      try {
        git(other.dir, ["checkout", "-b", "feat"])
      } finally {
        other.cleanup()
      }
      assert.equal(git(hookRepo.dir, ["for-each-ref"]), hookRefs)
      assert.equal(
        git(hookRepo.dir, ["rev-parse", "--abbrev-ref", "HEAD"]).trim(),
        "main"
      )
    } finally {
      for (const [key, value] of Object.entries(inherited)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      repo.cleanup()
      hookRepo.cleanup()
    }
  })

  it("flags expanded gate, lint, tsconfig, package, helper, script, and release workflow files as gate-sensitive", () => {
    const repo = createTempRepo()
    try {
      for (const required of [
        "package.json",
        "eslint.config.js",
        "tsconfig.node.json",
        "scripts/check-budgets.ts",
        "scripts/check-docs.ts",
        "scripts/ci-gate-integrity.ts",
        "scripts/docs/context.ts",
        "scripts/docs/coverage.ts",
        "scripts/docs/examples.ts",
        "scripts/docs/links.ts",
        "scripts/docs/markdown.ts",
        "scripts/docs/types.ts",
        "scripts/docs/urls.ts",
        "scripts/gen.ts",
        "scripts/gen-keys.ts",
        "scripts/lib.ts",
        "scripts/test-pack.ts",
        "packages/core/gen/io.mjs",
        "tests/helpers/fixtures.ts",
        "tests/helpers/studio.ts",
        "packages/core/tests/helpers.mjs",
        ".github/workflows/publish-core.yml",
      ]) {
        assert.ok(
          GATE_SENSITIVE_PATHS.includes(required),
          `Expected ${required} in GATE_SENSITIVE_PATHS`
        )
      }
      git(repo.dir, ["checkout", "-b", "gate-edits"])
      for (const relPath of GATE_SENSITIVE_PATHS) {
        const fullPath = join(repo.dir, relPath)
        mkdirSync(join(fullPath, ".."), { recursive: true })
        writeFileSync(fullPath, "// changed\n")
      }
      git(repo.dir, ["add", "."])
      git(repo.dir, ["commit", "-m", "Touch gate-sensitive configs"])

      const info = inspectGateDiff("main", repo.dir)
      assert.equal(info.needsNotice, true)
      assert.equal(info.hasQualityTrailer, false)
      assert.deepEqual(
        [...info.sensitiveFiles].sort(),
        [...GATE_SENSITIVE_PATHS].sort(),
        `Expected all expanded gate-sensitive files to be flagged, got: ${JSON.stringify(info.sensitiveFiles)}`
      )
    } finally {
      repo.cleanup()
    }
  })

  it("CLI exits 2 on unknown, missing, conflicting, or invalid flags", () => {
    const badInvocations: readonly (readonly string[])[] = [
      [],
      ["--unknown-flag"],
      ["--check-only", "--check-reports"],
      ["--check-only", "--base", "main"],
      ["--check-reports", "--base", "main"],
      ["--check-diff", "--base"],
      ["--check-secrets", "--base"],
      ["--check-diff", "--base", ""],
      ["--check-secrets", "--base", "   "],
      ["--check-diff", "--base", "--check-only"],
      ["--check-only", "unexpected-positional"],
    ]
    for (const args of badInvocations) {
      assert.throws(
        () =>
          execFileSync(process.execPath, [SCRIPT_PATH, ...args], {
            cwd: ROOT,
            encoding: "utf8",
            stdio: "pipe",
          }),
        (err: unknown) =>
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          err.status === 2,
        `Expected exit code 2 for args ${JSON.stringify(args)}`
      )
    }
  })

  it("CLI --check-only passes on clean specs and fails with exit 1 when a spec contains .only()", () => {
    const dir = mkdtempSync(join(tmpdir(), "themattic-only-"))
    try {
      mkdirSync(join(dir, "tests/e2e"), { recursive: true })
      const localScript = stageGateScript(dir)
      writeFileSync(
        join(dir, "tests/e2e/clean.spec.ts"),
        'test("clean spec", () => {})\n'
      )

      const cleanRes = spawnSync(
        process.execPath,
        [localScript, "--check-only"],
        { cwd: dir, encoding: "utf8" }
      )
      assert.equal(cleanRes.status, 0, cleanRes.stderr)
      assert.match(cleanRes.stdout, /PASS/)

      writeFileSync(
        join(dir, "tests/e2e/dirty.spec.ts"),
        "test" + '.only("focused spec", () => {})\n'
      )
      const dirtyRes = spawnSync(
        process.execPath,
        [localScript, "--check-only"],
        { cwd: dir, encoding: "utf8" }
      )
      assert.equal(dirtyRes.status, 1)
      assert.match(dirtyRes.stderr, /dirty\.spec\.ts:1/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("accepts a Quality-change trailer from any commit in the range or from the PR body", () => {
    const withCommitTrailer = createTempRepo()
    const withoutTrailer = createTempRepo()
    try {
      commitGateChange(
        withCommitTrailer.dir,
        "Raise a ceiling\n\nQuality-change: owner approved the new ceiling"
      )
      git(withCommitTrailer.dir, [
        "commit",
        "--allow-empty",
        "-m",
        "Later commit without a trailer",
      ])
      assert.equal(
        inspectGateDiff("main", withCommitTrailer.dir).hasQualityTrailer,
        true
      )

      commitGateChange(withoutTrailer.dir, "Raise a ceiling")
      assert.equal(
        inspectGateDiff(
          "main",
          withoutTrailer.dir,
          "## Summary\r\n\r\nQuality-change: owner approved the new ceiling\r\n"
        ).hasQualityTrailer,
        true
      )
    } finally {
      withCommitTrailer.cleanup()
      withoutTrailer.cleanup()
    }
  })

  it("rejects a Quality-change trailer with no reason or one mentioned mid-line", () => {
    const emptyReason = createTempRepo()
    const midLine = createTempRepo()
    try {
      commitGateChange(
        emptyReason.dir,
        "Raise a ceiling\n\nQuality-change:\n\nThe reason is on another line"
      )
      assert.equal(
        inspectGateDiff(
          "main",
          emptyReason.dir,
          "Quality-change:   \r\n\r\nThe reason is on another line"
        ).hasQualityTrailer,
        false
      )

      commitGateChange(
        midLine.dir,
        "Raise a ceiling\n\nThis needs a Quality-change: trailer"
      )
      assert.equal(
        inspectGateDiff(
          "main",
          midLine.dir,
          "Should this carry a Quality-change: trailer?"
        ).hasQualityTrailer,
        false
      )
    } finally {
      emptyReason.cleanup()
      midLine.cleanup()
    }
  })

  it("CLI --check-diff fails a gate change that no Quality-change trailer acknowledges", () => {
    const repo = createTempRepo()
    try {
      commitGateChange(repo.dir, "Raise a ceiling")

      const unacknowledged = runCheckDiff(repo.dir, { GITHUB_ACTIONS: "true" })
      assert.equal(unacknowledged.status, 1, unacknowledged.stderr)
      assert.match(unacknowledged.stdout, /^::error::.*Quality-change:/m)
      assert.match(unacknowledged.stdout, /`package\.json`/)

      const acknowledged = runCheckDiff(repo.dir, {
        PR_BODY: "Quality-change: owner approved the new ceiling",
      })
      assert.equal(acknowledged.status, 0, acknowledged.stderr)
      assert.match(acknowledged.stdout, /`package\.json`/)
    } finally {
      repo.cleanup()
    }
  })

  it("CLI --check-diff passes without a trailer when no gate file or test declaration changed", () => {
    // Proves the check ran: an entry guard that skips it also exits 0.
    const NO_GATE_CHANGE = /No removed\/skipped tests or gate\/budget/
    const untouchedGate = createTempRepo()
    const renamedTest = createTempRepo()
    try {
      git(untouchedGate.dir, ["checkout", "-b", "feat"])
      mkdirSync(join(untouchedGate.dir, "src"))
      writeFileSync(join(untouchedGate.dir, "src/feature.ts"), "export {}\n")
      git(untouchedGate.dir, ["add", "."])
      git(untouchedGate.dir, ["commit", "-m", "Add a feature"])
      const noGateChange = runCheckDiff(untouchedGate.dir)
      assert.equal(noGateChange.status, 0, noGateChange.stderr)
      assert.match(noGateChange.stdout, NO_GATE_CHANGE)

      git(renamedTest.dir, ["checkout", "-b", "feat"])
      git(renamedTest.dir, [
        "mv",
        "tests/e2e/deleted.spec.ts",
        "tests/e2e/renamed.spec.ts",
      ])
      git(renamedTest.dir, ["commit", "-m", "Rename a spec"])
      const pureRename = runCheckDiff(renamedTest.dir)
      assert.equal(pureRename.status, 0, pureRename.stderr)
      assert.match(pureRename.stdout, NO_GATE_CHANGE)
    } finally {
      untouchedGate.cleanup()
      renamedTest.cleanup()
    }
  })

  it("counts a renamed gate file, and a test renamed to a path no runner picks up, as changes", () => {
    const repo = createTempRepo()
    try {
      const tracked = {
        ".githooks/pre-push": "#!/usr/bin/env sh\nexec pnpm check\n",
        ".github/workflows/full.yml": "name: Full\n",
        "tests/unit/alpha.test.ts": 'test("alpha unit", () => {})\n',
        "tests/unit/beta.test.ts": 'it("beta unit", () => {})\n',
      }
      for (const [file, content] of Object.entries(tracked)) {
        mkdirSync(join(repo.dir, file, ".."), { recursive: true })
        writeFileSync(join(repo.dir, file), content)
      }
      git(repo.dir, ["add", "."])
      git(repo.dir, ["commit", "-m", "Add gate files and unit tests"])

      git(repo.dir, ["checkout", "-b", "feat"])
      mkdirSync(join(repo.dir, ".github/off"))
      mkdirSync(join(repo.dir, "tests/unit/off"))
      for (const [from, to] of [
        [".githooks/pre-push", ".githooks/pre-push.off"],
        [".github/workflows/full.yml", ".github/off/full.yml"],
        // Out of `*.test.ts`, and out of the non-recursive `tests/unit/*`.
        ["tests/unit/alpha.test.ts", "tests/unit/alpha.test.ts.off"],
        ["tests/unit/beta.test.ts", "tests/unit/off/beta.test.ts"],
      ]) {
        git(repo.dir, ["mv", from, to])
      }
      git(repo.dir, ["commit", "-m", "Rename gate files and tests"])

      const info = inspectGateDiff("main", repo.dir)
      assert.deepEqual([...info.sensitiveFiles].sort(), [
        ".githooks/pre-push",
        ".github/workflows/full.yml",
      ])
      assert.deepEqual([...info.removedTests].sort(), [
        'tests/unit/alpha.test.ts: test("alpha unit", () => {})',
        'tests/unit/beta.test.ts: it("beta unit", () => {})',
      ])

      const unacknowledged = runCheckDiff(repo.dir)
      assert.equal(unacknowledged.status, 1, unacknowledged.stderr)
    } finally {
      repo.cleanup()
    }
  })

  it("checks only a pull request's own commits when the base is its merge commit's first parent", () => {
    const repo = createTempRepo()
    try {
      commitGateChange(repo.dir, "Raise a ceiling")

      // Another pull request lands on main with its own acknowledged edit.
      git(repo.dir, ["checkout", "main"])
      writeFileSync(join(repo.dir, "eslint.config.js"), "export default []\n")
      git(repo.dir, ["add", "."])
      git(repo.dir, [
        "commit",
        "-m",
        "Relax a lint rule\n\nQuality-change: owner approved the lint change",
      ])

      // What CI checks out for a pull request: main's tip merged with its head.
      git(repo.dir, ["checkout", "--detach", "main"])
      git(repo.dir, ["merge", "--no-ff", "-m", "Merge feat into main", "feat"])

      const info = inspectGateDiff("HEAD^1", repo.dir)
      assert.deepEqual(info.sensitiveFiles, ["package.json"])
      assert.equal(info.hasQualityTrailer, false)
    } finally {
      repo.cleanup()
    }
  })

  it("ignores a Quality-change line that the PR body only quotes", () => {
    const repo = createTempRepo()
    try {
      commitGateChange(repo.dir, "Raise a ceiling")
      const quotedOnly = [
        "```text\nQuality-change: <concise reason>\n```",
        "Template:\r\n\r\n~~~\r\nQuality-change: <concise reason>\r\n~~~\r\n",
        "````\n```\nQuality-change: <concise reason>\n```\n````",
        "> Quality-change: <concise reason>",
        "> Add this trailer:\nQuality-change: <concise reason>",
      ]
      for (const body of quotedOnly) {
        assert.equal(
          inspectGateDiff("main", repo.dir, body).hasQualityTrailer,
          false,
          JSON.stringify(body)
        )
      }

      const quotedThenStated = [
        "```text\nQuality-change: <concise reason>\n```\n\nQuality-change: owner approved the new ceiling",
        "> Add this trailer.\n\nQuality-change: owner approved the new ceiling",
      ]
      for (const body of quotedThenStated) {
        assert.equal(
          inspectGateDiff("main", repo.dir, body).hasQualityTrailer,
          true,
          JSON.stringify(body)
        )
      }
    } finally {
      repo.cleanup()
    }
  })

  it("ignores a Quality-change line inside an HTML comment of the PR body", () => {
    const repo = createTempRepo()
    try {
      commitGateChange(repo.dir, "Raise a ceiling")
      const hiddenOnly = [
        "<!--\nQuality-change: <concise reason>\n-->",
        "Summary\r\n\r\n<!-- Delete if unused:\r\nQuality-change: <concise reason> -->\r\n",
        "<!-- one --> text <!--\nQuality-change: <concise reason>\n-->",
        "<!-- never closed\nQuality-change: <concise reason>\n",
        "<!-- Quality-change: <concise reason> -->",
      ]
      for (const body of hiddenOnly) {
        assert.equal(
          inspectGateDiff("main", repo.dir, body).hasQualityTrailer,
          false,
          JSON.stringify(body)
        )
      }

      const hiddenThenStated = [
        "<!--\nQuality-change: <concise reason>\n-->\n\nQuality-change: owner approved the new ceiling",
        "<!--\n```\n-->\nQuality-change: owner approved the new ceiling",
        "```html\n<!--\n```\n\nQuality-change: owner approved the new ceiling",
      ]
      for (const body of hiddenThenStated) {
        assert.equal(
          inspectGateDiff("main", repo.dir, body).hasQualityTrailer,
          true,
          JSON.stringify(body)
        )
      }
    } finally {
      repo.cleanup()
    }
  })

  it("CLI --check-diff still runs when invoked through a symlinked path", () => {
    const repo = createTempRepo()
    const linkRoot = mkdtempSync(join(tmpdir(), "themattic-gate-link-"))
    try {
      commitGateChange(repo.dir, "Raise a ceiling")
      const linkedScripts = join(linkRoot, "scripts")
      mkdirSync(join(repo.dir, "scripts"))
      symlinkSync(join(repo.dir, "scripts"), linkedScripts, "dir")

      // Exit 1 proves the check ran: an entry guard that skips it exits 0.
      const unacknowledged = runCheckDiff(repo.dir, {}, linkedScripts)
      assert.equal(unacknowledged.status, 1, unacknowledged.stderr)
      assert.match(unacknowledged.stdout, /`package\.json`/)
    } finally {
      repo.cleanup()
      rmSync(linkRoot, { recursive: true, force: true })
    }
  })

  it("verifyStructuredReports and CLI --check-reports validate JSON and JUnit Playwright outputs", () => {
    const dir = mkdtempSync(join(tmpdir(), "themattic-reports-"))
    try {
      const resultsDir = join(dir, "test-results")
      mkdirSync(resultsDir, { recursive: true })
      const jsonPath = join(resultsDir, "results.json")
      const junitPath = join(resultsDir, "junit.xml")
      const localScript = stageGateScript(dir)

      // 1. Both missing -> fails with both errors
      const missing = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(missing.ok, false)
      assert.equal(missing.stats, null)
      assert.equal(missing.errors.length, 2)
      assert.match(missing.errors[0], /Missing structured JSON report/)
      assert.match(missing.errors[1], /Missing structured JUnit report/)

      const cliMissing = spawnSync(
        process.execPath,
        [localScript, "--check-reports"],
        { cwd: dir, encoding: "utf8" }
      )
      assert.equal(cliMissing.status, 1)
      assert.match(cliMissing.stderr, /Missing structured JSON report/)

      // 2. Valid JSON + valid JUnit -> passes (unit + CLI)
      const validJunit =
        '<?xml version="1.0"?><testsuites><testsuite><testcase name="smoke"/></testsuite></testsuites>\n'
      writeFileSync(
        jsonPath,
        JSON.stringify({
          stats: { expected: 12, unexpected: 0, flaky: 0, skipped: 0 },
        })
      )
      writeFileSync(junitPath, validJunit)

      const valid = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(valid.ok, true)
      assert.deepEqual(valid.errors, [])
      assert.equal(valid.stats?.expected, 12)

      const cliValid = spawnSync(
        process.execPath,
        [localScript, "--check-reports"],
        { cwd: dir, encoding: "utf8" }
      )
      assert.equal(cliValid.status, 0, cliValid.stderr)
      assert.match(cliValid.stdout, /PASS:.*expected=12.*unexpected=0/)

      // 3. Flaky-only passing run with 0 unexpected -> passes
      writeFileSync(
        jsonPath,
        JSON.stringify({
          stats: { expected: 0, unexpected: 0, flaky: 2, skipped: 0 },
        })
      )
      const flakyOnly = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(flakyOnly.ok, true)

      // 4. Zero passing tests -> fails
      writeFileSync(
        jsonPath,
        JSON.stringify({
          stats: { expected: 0, unexpected: 0, flaky: 0, skipped: 3 },
        })
      )
      const zeroPass = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(zeroPass.ok, false)
      assert.match(zeroPass.errors[0], /0 passing tests/)

      // 5. Unexpected failure -> fails (unit + CLI)
      writeFileSync(
        jsonPath,
        JSON.stringify({
          stats: { expected: 10, unexpected: 2, flaky: 0, skipped: 0 },
        })
      )
      const unexpectedFail = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(unexpectedFail.ok, false)
      assert.match(unexpectedFail.errors[0], /2 unexpected failure/)

      const cliFail = spawnSync(
        process.execPath,
        [localScript, "--check-reports"],
        { cwd: dir, encoding: "utf8" }
      )
      assert.equal(cliFail.status, 1)
      assert.match(cliFail.stderr, /2 unexpected failure/)

      // 6. Corrupt JSON -> fails cleanly
      writeFileSync(jsonPath, "{not valid json")
      const corrupt = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(corrupt.ok, false)
      assert.match(corrupt.errors[0], /Failed to parse JSON report/)

      // 7. Incomplete JUnit XML -> fails cleanly
      writeFileSync(
        jsonPath,
        JSON.stringify({
          stats: { expected: 1, unexpected: 0, flaky: 0, skipped: 0 },
        })
      )
      writeFileSync(junitPath, "<testsuites></testsuites>\n")
      const emptyJunit = verifyStructuredReports({ jsonPath, junitPath })
      assert.equal(emptyJunit.ok, false)
      assert.match(emptyJunit.errors[0], /incomplete or empty/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
