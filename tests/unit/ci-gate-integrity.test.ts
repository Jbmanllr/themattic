import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import {
  inspectGateDiff,
  scanDiffSecrets,
} from "../../scripts/ci-gate-integrity.mjs"

const ROOT = resolve(import.meta.dirname, "../..")
const SCRIPT_PATH = join(ROOT, "scripts/ci-gate-integrity.mjs")

function git(cwd: string, args: string[]) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: "pipe",
    env: {
      ...process.env,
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

describe("ci-gate-integrity seam", () => {
  it("fails closed when git diff fails in scanDiffSecrets and inspectGateDiff", () => {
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

    const repo = createTempRepo()
    try {
      assert.throws(
        () => scanDiffSecrets("nonexistent-base-ref", repo.dir),
        /nonexistent-base-ref|git/i
      )
      assert.throws(
        () => inspectGateDiff("nonexistent-base-ref", repo.dir),
        /nonexistent-base-ref|git/i
      )
    } finally {
      repo.cleanup()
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

  it("flags expanded gate, lint, tsconfig, package, and release workflow files as gate-sensitive", () => {
    const repo = createTempRepo()
    try {
      const sensitivePaths = [
        "package.json",
        "eslint.config.js",
        "tsconfig.json",
        "tsconfig.app.json",
        "tsconfig.node.json",
        "tsconfig.playwright.json",
        "tsconfig.ui.json",
        "tsconfig.worker.json",
        "packages/theme/tsconfig.json",
        "packages/core/tsconfig.json",
        ".github/workflows/publish-core.yml",
      ]
      git(repo.dir, ["checkout", "-b", "gate-edits"])
      for (const relPath of sensitivePaths) {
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
        [...sensitivePaths].sort(),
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

  it("CLI --check-only passes on the repository", () => {
    const stdout = execFileSync(
      process.execPath,
      [SCRIPT_PATH, "--check-only"],
      {
        cwd: ROOT,
        encoding: "utf8",
      }
    )
    assert.match(stdout, /PASS/)
  })
})
