import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import { syncDirectory } from "../src/sync.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const cliPath = join(coreRoot, "dist/cli.mjs")
const stockDir = join(coreRoot, "stock")
const pkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))

function runCli(args, options = {}) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    encoding: "utf8",
    ...options,
  })
}

function makeTempWorkspace(prefix = "tm-cli-") {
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

describe("themattic CLI shell contract", () => {
  it("supports --help, -h, --version, -v, and exit code 2 without stack traces on usage errors", () => {
    for (const flag of ["--help", "-h"]) {
      const res = runCli([flag])
      assert.equal(res.status, 0, `${flag} should exit 0`)
      assert.match(res.stdout, /themattic sync/)
      assert.match(res.stdout, /--prune/)
      assert.match(res.stdout, /--check/)
    }

    for (const flag of ["--version", "-v"]) {
      const res = runCli([flag])
      assert.equal(res.status, 0, `${flag} should exit 0`)
      assert.equal(res.stdout.trim(), pkg.version)
    }

    const unknownCmd = runCli(["bogus"])
    assert.equal(unknownCmd.status, 2)
    assert.equal(unknownCmd.stderr.includes("    at "), false)

    const unknownFlag = runCli(["sync", "--not-a-flag"])
    assert.equal(unknownFlag.status, 2)
    assert.equal(unknownFlag.stderr.includes("    at "), false)

    const missingSource = runCli([
      "sync",
      "--from",
      join(tmpdir(), "definitely-does-not-exist-themattic"),
    ])
    assert.equal(missingSource.status, 2)
    assert.equal(missingSource.stderr.includes("    at "), false)
  })

  it("maps check, write, replace, prune, and sync errors to documented exit codes and stdout/stderr output", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      // --check on missing output exits 1 with pending summary
      const dry = runCli(["sync", "--from", ws.src, "--out", ws.out, "--check"])
      assert.equal(dry.status, 1)
      assert.match(dry.stdout, /2 adapters, \d+ class lists, 2 pending/)
      assert.equal(existsSync(ws.out), false)

      // write exits 0 with written summary
      const writeRes = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(writeRes.status, 0, writeRes.stderr)
      assert.match(writeRes.stdout, /2 adapters, \d+ class lists, 2 written/)

      // --check reports stale banner-marked orphan alongside token mismatch error (exit 1, zero stack trace)
      const origButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      writeFileSync(
        join(ws.src, "button.tsx"),
        origButton.replace("hover:bg-primary/80", "hover:bg-rose-900")
      )
      rmSync(join(ws.src, "card.tsx"))

      const errAndOrphan = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(errAndOrphan.status, 1)
      assert.equal(errAndOrphan.stdout, "")
      assert.match(errAndOrphan.stderr, /button\.tsx/)
      assert.match(errAndOrphan.stderr, /hover:bg-primary\/80/)
      assert.match(errAndOrphan.stderr, /Stale generated orphan.*card\.tsx/)
      assert.equal(errAndOrphan.stderr.includes("    at "), false)

      // Restore valid button.tsx and verify --prune removes orphan and prints pruned summary
      writeFileSync(join(ws.src, "button.tsx"), origButton)
      const pruneRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
        "--prune",
      ])
      assert.equal(pruneRes.status, 0, pruneRes.stderr)
      assert.match(pruneRes.stdout, /0 written, 1 pruned/)
      assert.equal(existsSync(join(ws.out, "card.tsx")), false)
    } finally {
      ws.cleanup()
    }
  })

  it("syncs all 58 Stock components byte-identically between in-process syncDirectory and bundled dist/cli.mjs", () => {
    const fromModule = makeTempWorkspace("tm-parity-mod-")
    const fromBundle = makeTempWorkspace("tm-parity-cli-")
    try {
      const modRes = syncDirectory({ from: stockDir, out: fromModule.out })
      assert.equal(modRes.exitCode, 0)

      const cliRes = runCli([
        "sync",
        "--from",
        stockDir,
        "--out",
        fromBundle.out,
      ])
      assert.equal(cliRes.status, 0, cliRes.stderr)

      const listFiles = (dir) => readdirSync(dir, { recursive: true }).sort()
      const files = listFiles(fromModule.out)
      assert.deepEqual(files, listFiles(stockDir))
      assert.deepEqual(listFiles(fromBundle.out), files)
      for (const file of files) {
        assert.ok(
          readFileSync(join(fromModule.out, file)).equals(
            readFileSync(join(fromBundle.out, file))
          ),
          `${file} differs between in-process syncDirectory and bundled dist/cli.mjs`
        )
      }
    } finally {
      fromModule.cleanup()
      fromBundle.cleanup()
    }
  })
})
