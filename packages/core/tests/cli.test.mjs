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
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join, resolve } from "node:path"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import { parse as parseTsx } from "@babel/parser"
import { compile } from "tailwindcss"
import { applyFileRules } from "../src/tokens.mjs"

const require = createRequire(import.meta.url)
const tailwindThemeCssPath = require.resolve("tailwindcss/theme.css")

const coreRoot = resolve(import.meta.dirname, "..")
const cliPath = join(coreRoot, "dist/cli.mjs")
const sourceCliPath = join(coreRoot, "src/cli.mjs")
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

describe("themattic CLI", () => {
  it("supports --help, -h, --version, -v, and exit code 2 on usage errors", () => {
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

  it("rejects output equal to source and symlinked outputs with exit 2", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))
      const sameDir = runCli(["sync", "--from", ws.src, "--out", ws.src])
      assert.equal(sameDir.status, 2)
      assert.equal(sameDir.stderr.includes("    at "), false)

      mkdirSync(ws.out, { recursive: true })
      const target = join(ws.root, "external.tsx")
      writeFileSync(target, "export const x = 1\n")
      symlinkSync(target, join(ws.out, "card.tsx"))
      const symlinkRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
      ])
      assert.equal(symlinkRes.status, 2)
      assert.equal(symlinkRes.stderr.includes("    at "), false)
    } finally {
      ws.cleanup()
    }
  })

  it("handles dry run, sync write, unknown files, local JSX, idempotency, and protected output", () => {
    const ws = makeTempWorkspace()
    try {
      const original = readFileSync(join(stockDir, "button.tsx"), "utf8")
      const user =
        '\nconst demo = <Button className="h-8 rounded-lg hover:bg-primary/80" />\n'
      const buttonPath = join(ws.src, "button.tsx")
      writeFileSync(buttonPath, original + user)
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))
      writeFileSync(join(ws.src, "user.tsx"), user)

      const dry = runCli(["sync", "--from", ws.src, "--out", ws.out, "--check"])
      assert.equal(dry.status, 1)
      assert.equal(existsSync(ws.out), false)

      const writeRes = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(writeRes.status, 0, writeRes.stderr)
      assert.ok(readFileSync(join(ws.out, "button.tsx"), "utf8").endsWith(user))
      assert.ok(readFileSync(join(ws.out, "user.tsx"), "utf8").endsWith(user))
      assert.equal(readFileSync(buttonPath, "utf8"), original + user)

      const idem = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(idem.status, 0)
      assert.match(idem.stdout, /0 written/)

      const clean = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(clean.status, 0)

      // Hand-authored output file is protected even with --replace and fails --check
      writeFileSync(join(ws.out, "card.tsx"), user)
      const checkProtected = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(checkProtected.status, 1)
      const replaceProtected = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
      ])
      assert.equal(replaceProtected.status, 1)
      assert.equal(readFileSync(join(ws.out, "card.tsx"), "utf8"), user)
    } finally {
      ws.cleanup()
    }
  })

  it("preserves reordered tokens, unrelated utilities, RTL logical utilities, template literals, and arbitrary cn import paths", () => {
    const ws = makeTempWorkspace()
    try {
      const stockButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      // 1. Change cn import path
      // 2. Reorder tokens + add custom unrelated utility in variant/default
      // 3. Convert variant/secondary string literal to NoSubstitutionTemplateLiteral
      // 4. Convert size/default physical pr-2/pl-2 to logical RTL pe-2/ps-2 + extra custom utility
      const modified = stockButton
        .replace('import { cn } from "cn"', 'import { cn } from "@/lib/utils"')
        .replace(
          'default: "bg-primary text-primary-foreground hover:bg-primary/80",',
          'default: "cursor-pointer hover:bg-primary/80 text-primary-foreground bg-primary tracking-tight",'
        )
        .replace(
          '"bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",',
          "`bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground`,"
        )
        .replace(
          '"h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",',
          '"h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 rtl:flex-row-reverse",'
        )
      writeFileSync(join(ws.src, "button.tsx"), modified)

      // Also verify tabs.tsx with all 4 cn() leading literals
      copyFileSync(join(stockDir, "tabs.tsx"), join(ws.src, "tabs.tsx"))

      const res = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(res.status, 0, res.stderr)

      const syncedButton = readFileSync(join(ws.out, "button.tsx"), "utf8")
      assert.ok(syncedButton.includes('import { cn } from "@/lib/utils"'))
      assert.ok(syncedButton.includes("cursor-pointer"))
      assert.ok(syncedButton.includes("tracking-tight"))
      assert.ok(syncedButton.includes("rtl:flex-row-reverse"))
      assert.ok(syncedButton.includes("has-data-[icon=inline-end]:pe-["))
      assert.ok(syncedButton.includes("has-data-[icon=inline-start]:ps-["))
      assert.ok(syncedButton.includes("tm-secondary"))
      assert.ok(syncedButton.includes("--_tm-raised-border"))
      assert.ok(syncedButton.includes("--_tm-action-outer"))

      const syncedTabs = readFileSync(join(ws.out, "tabs.tsx"), "utf8")
      assert.ok(syncedTabs.includes("--tm-tab-active-fill"))
      assert.ok(syncedTabs.includes("--tm-tab-height"))
    } finally {
      ws.cleanup()
    }
  })

  it("fails closed with exit 1 and a concise token-level diff (zero stack trace) when a required token is missing", () => {
    const ws = makeTempWorkspace()
    try {
      const original = readFileSync(join(stockDir, "button.tsx"), "utf8")
      writeFileSync(
        join(ws.src, "button.tsx"),
        original.replace("hover:bg-primary/80", "hover:bg-rose-900")
      )
      writeFileSync(join(ws.src, "extra.tsx"), "export const extra = 1\n")

      const res = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(res.status, 1)
      assert.equal(existsSync(join(ws.out, "extra.tsx")), false)
      assert.match(res.stderr, /button\.tsx/)
      assert.match(res.stderr, /buttonVariants\/variant\/default/)
      assert.match(res.stderr, /hover:bg-primary\/80/)
      assert.equal(res.stderr.includes("    at "), false)
    } finally {
      ws.cleanup()
    }
  })

  it("does not falsely report RTL logicalized tokens matching required physical tokens in formatMismatchDiff", () => {
    const ws = makeTempWorkspace()
    try {
      const original = readFileSync(join(stockDir, "button.tsx"), "utf8")
      // Replace physical pr-2/pl-2 with logical RTL pe-2/ps-2 AND break h-8 -> h-9
      const rtlBroken = original.replace(
        '"h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",',
        '"h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",'
      )
      writeFileSync(join(ws.src, "button.tsx"), rtlBroken)

      const res = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(res.status, 1)
      assert.match(res.stderr, /missing required token\(s\): h-8/)
      assert.match(res.stderr, /found tokens:.*\bh-9\b/)
      assert.equal(
        res.stderr.includes("has-data-[icon=inline-end]:pe-2"),
        false,
        `RTL pe-2 token must not be reported as unexpected:\n${res.stderr}`
      )
      assert.equal(
        res.stderr.includes("has-data-[icon=inline-start]:ps-2"),
        false,
        `RTL ps-2 token must not be reported as unexpected:\n${res.stderr}`
      )
    } finally {
      ws.cleanup()
    }
  })

  it("detects stale banner-marked orphans on --check and deletes only banner-marked orphans on --prune", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      assert.equal(
        runCli(["sync", "--from", ws.src, "--out", ws.out]).status,
        0
      )

      // Add a hand-authored file in out/ that does not exist in stock/
      const handAuthored = join(ws.out, "custom-helper.tsx")
      writeFileSync(handAuthored, "export const custom = true\n")

      // Remove card.tsx from stock/ so out/card.tsx becomes a banner-marked orphan
      rmSync(join(ws.src, "card.tsx"))

      // --check must fail with exit 1 due to banner-marked orphan card.tsx
      const checkOrphan = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(checkOrphan.status, 1)
      assert.match(checkOrphan.stderr, /orphan/i)
      assert.match(checkOrphan.stderr, /card\.tsx/)

      // Sync without --prune leaves orphan untouched
      const syncNoPrune = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
      ])
      assert.equal(syncNoPrune.status, 0)
      assert.equal(existsSync(join(ws.out, "card.tsx")), true)

      // Sync with --prune deletes ONLY banner-marked orphan card.tsx and preserves hand-authored file
      const syncPrune = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
        "--prune",
      ])
      assert.equal(syncPrune.status, 0, syncPrune.stderr)
      assert.equal(existsSync(join(ws.out, "card.tsx")), false)
      assert.equal(existsSync(handAuthored), true)
      assert.equal(
        readFileSync(handAuthored, "utf8"),
        "export const custom = true\n"
      )

      // Now --check passes cleanly (hand-authored file without banner is NOT a generated orphan)
      const checkClean = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(checkClean.status, 0, checkClean.stderr)
    } finally {
      ws.cleanup()
    }
  })

  it("supports bounded alternatives with deduplicated stderr deprecation warnings and exit 0", () => {
    const ws = makeTempWorkspace()
    try {
      const rules = JSON.parse(
        readFileSync(join(coreRoot, "rules.json"), "utf8")
      )
      const secondaryRule = rules.files["button.tsx"].find(
        (r) => r.key === "buttonVariants/variant/secondary"
      )
      assert.ok(secondaryRule)

      // Create a custom rules file with 2 reverse-chronological alternatives
      const legacyHoverKey =
        "hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]"
      const altReplace = { ...secondaryRule.replace }
      const hoverOutput = altReplace[legacyHoverKey]
      delete altReplace[legacyHoverKey]
      altReplace["hover:bg-secondary/80"] = hoverOutput

      secondaryRule.alternatives = [
        {
          deprecatedIn: "0.1.1",
          removeIn: "0.2.0",
          note: "Prior Base Nova secondary hover class",
          replace: altReplace,
        },
        {
          deprecatedIn: "0.1.0",
          removeIn: "0.2.0",
          note: "Older secondary hover class",
          replace: {
            ...altReplace,
            "hover:bg-secondary/70": hoverOutput,
          },
        },
      ]
      // Remove hover:bg-secondary/80 from older alt so only 0.1.0 matches /70
      delete secondaryRule.alternatives[1].replace["hover:bg-secondary/80"]

      // Stage a completely isolated copy of the package (dist/cli.mjs + package.json
      // + custom rules.json) with zero node_modules and zero typescript installed.
      const isolatedPkg = join(ws.root, "isolated-core")
      mkdirSync(join(isolatedPkg, "dist"), { recursive: true })
      copyFileSync(cliPath, join(isolatedPkg, "dist/cli.mjs"))
      copyFileSync(
        join(coreRoot, "package.json"),
        join(isolatedPkg, "package.json")
      )
      writeFileSync(
        join(isolatedPkg, "rules.json"),
        JSON.stringify(rules, null, 2)
      )
      const isolatedCli = join(isolatedPkg, "dist/cli.mjs")
      const runIsolated = (args) =>
        spawnSync(process.execPath, [isolatedCli, ...args], {
          encoding: "utf8",
          cwd: ws.root,
        })

      const stockButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      const legacyButton = stockButton.replace(
        legacyHoverKey,
        "hover:bg-secondary/80"
      )

      // Sync current stock button via primary rule
      const currentWs = makeTempWorkspace("tm-cur-")
      try {
        writeFileSync(join(currentWs.src, "button.tsx"), stockButton)
        const primaryRes = runIsolated([
          "sync",
          "--from",
          currentWs.src,
          "--out",
          currentWs.out,
        ])
        assert.equal(primaryRes.status, 0, primaryRes.stderr)
        assert.equal(primaryRes.stderr.trim(), "")

        // Sync legacy button via alternative rule
        writeFileSync(join(ws.src, "button.tsx"), legacyButton)
        const legacyRes = runIsolated([
          "sync",
          "--from",
          ws.src,
          "--out",
          ws.out,
        ])
        assert.equal(legacyRes.status, 0, legacyRes.stderr)
        assert.match(legacyRes.stderr, /deprecated/i)
        assert.match(legacyRes.stderr, /button\.tsx/)
        assert.match(legacyRes.stderr, /0\.2\.0/)

        // Output equivalence between legacy synced via alternative and current synced via primary
        assert.equal(
          readFileSync(join(ws.out, "button.tsx"), "utf8"),
          readFileSync(join(currentWs.out, "button.tsx"), "utf8")
        )

        // --check on synced legacy output also exits 0 with one deduplicated deprecation warning
        const checkLegacy = runIsolated([
          "sync",
          "--from",
          ws.src,
          "--out",
          ws.out,
          "--check",
        ])
        assert.equal(checkLegacy.status, 0, checkLegacy.stderr)
        const warnLines = checkLegacy.stderr
          .trim()
          .split("\n")
          .filter((l) => /deprecated/i.test(l))
        assert.equal(warnLines.length, 1)
      } finally {
        currentWs.cleanup()
      }
    } finally {
      ws.cleanup()
    }
  })

  it("syncs the full Stock component set byte-identically from src/cli.mjs and the bundled dist/cli.mjs", () => {
    const fromSource = makeTempWorkspace()
    const fromBundle = makeTempWorkspace()
    try {
      for (const [cli, ws] of [
        [sourceCliPath, fromSource],
        [cliPath, fromBundle],
      ]) {
        const res = spawnSync(
          process.execPath,
          [cli, "sync", "--from", stockDir, "--out", ws.out],
          { encoding: "utf8" }
        )
        assert.equal(res.status, 0, res.stderr)
      }

      const listFiles = (dir) => readdirSync(dir, { recursive: true }).sort()
      const files = listFiles(fromSource.out)
      assert.deepEqual(files, listFiles(stockDir))
      assert.deepEqual(listFiles(fromBundle.out), files)
      for (const file of files) {
        assert.ok(
          readFileSync(join(fromSource.out, file)).equals(
            readFileSync(join(fromBundle.out, file))
          ),
          `${file} differs between src/cli.mjs and dist/cli.mjs`
        )
      }
    } finally {
      fromSource.cleanup()
      fromBundle.cleanup()
    }
  })

  it("compiles synced switch.tsx and all rules.json arbitrary utilities cleanly with Tailwind v4", async () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "switch.tsx"), join(ws.src, "switch.tsx"))
      const res = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(res.status, 0, res.stderr)

      const syncedSwitch = readFileSync(join(ws.out, "switch.tsx"), "utf8")
      const thumbClassMatch = syncedSwitch.match(/className="([^"]+)"/)
      assert.ok(
        thumbClassMatch,
        "Expected static thumb className in switch.tsx"
      )
      const thumbCandidates = thumbClassMatch[1].trim().split(/\s+/)

      const compiler = await compile(
        [
          readFileSync(tailwindThemeCssPath, "utf8"),
          readFileSync(join(coreRoot, "core.css"), "utf8"),
          "@tailwind utilities;",
        ].join("\n")
      )

      const switchCss = compiler.build(thumbCandidates)
      assert.equal(
        /var\(--\s/.test(switchCss),
        false,
        "Compiled switch.tsx CSS must not contain corrupted var(-- ...) custom properties"
      )
      assert.ok(
        switchCss.includes(
          "--tw-translate-x: calc(var(--tm-switch-width) - 100% - 2 * var(--_tm-switch-inner-edge) - var(--tm-switch-inset,0px));"
        ),
        "Default checked switch thumb must preserve var(--_tm-switch-inner-edge) in --tw-translate-x"
      )
      assert.ok(
        switchCss.includes(
          "--tw-translate-x: calc(var(--tm-switch-width-sm) - 100% - 2 * var(--_tm-switch-inner-edge) - var(--tm-switch-inset,0px));"
        ),
        "Small checked switch thumb must preserve var(--_tm-switch-inner-edge) in --tw-translate-x"
      )

      // Guard every arbitrary utility emitted by rules.json against Tailwind v4 var(--_...) decoding bugs
      const rules = JSON.parse(
        readFileSync(join(coreRoot, "rules.json"), "utf8")
      )
      const allRuleTokens = new Set()
      for (const list of Object.values(rules.files)) {
        for (const rule of list) {
          for (const value of Object.values(rule.replace ?? {})) {
            for (const token of Array.isArray(value) ? value : [value]) {
              allRuleTokens.add(token)
            }
          }
          for (const token of rule.add ?? []) {
            allRuleTokens.add(token)
          }
        }
      }
      const allRulesCss = compiler.build([...allRuleTokens])
      assert.equal(
        /var\(--\s/.test(allRulesCss),
        false,
        "Compiled rules.json utilities must not contain corrupted var(-- ...) custom properties"
      )
    } finally {
      ws.cleanup()
    }
  })

  it("rejects dangling symlinks in --out and at --out without creating targets (exit 2)", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      // 1. Broken/dangling symlink inside --out pointing to non-existent target
      mkdirSync(ws.out, { recursive: true })
      const missingTarget = join(ws.root, "should-never-be-created.tsx")
      symlinkSync(missingTarget, join(ws.out, "card.tsx"))

      const brokenFileRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--replace",
      ])
      assert.equal(brokenFileRes.status, 2, brokenFileRes.stderr)
      assert.equal(brokenFileRes.stderr.includes("    at "), false)
      assert.equal(
        existsSync(missingTarget),
        false,
        "CLI must never create the target of a broken symlink"
      )

      // 2. Broken/dangling symlink at --out itself
      const brokenOut = join(ws.root, "broken-out-link")
      const missingOutTarget = join(ws.root, "missing-out-dir")
      symlinkSync(missingOutTarget, brokenOut)

      const brokenOutRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        brokenOut,
      ])
      assert.equal(brokenOutRes.status, 2, brokenOutRes.stderr)
      assert.equal(brokenOutRes.stderr.includes("    at "), false)
      assert.equal(existsSync(missingOutTarget), false)

      // 3. Nested path under a dangling symlink at --out (<dangling-symlink>/sub)
      const brokenOutSub = join(brokenOut, "sub")
      const brokenOutSubRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        brokenOutSub,
      ])
      assert.equal(brokenOutSubRes.status, 2, brokenOutSubRes.stderr)
      assert.equal(brokenOutSubRes.stderr.includes("    at "), false)
      assert.equal(existsSync(missingOutTarget), false)

      // 4. ENOTDIR paths (--from <file>/sub, --from <symlink-to-file>/, --out <file>/sub)
      const regularFile = join(ws.root, "plain-file.txt")
      writeFileSync(regularFile, "not a directory\n")
      const linkToFile = join(ws.root, "link-to-file")
      symlinkSync(regularFile, linkToFile)

      const fromNotDirRes = runCli([
        "sync",
        "--from",
        join(regularFile, "sub"),
        "--out",
        join(ws.root, "unused-out-1"),
      ])
      assert.equal(fromNotDirRes.status, 2, fromNotDirRes.stderr)
      assert.equal(fromNotDirRes.stderr.includes("    at "), false)

      const fromTrailingSlashLinkRes = runCli([
        "sync",
        "--from",
        `${linkToFile}/`,
        "--out",
        join(ws.root, "unused-out-2"),
      ])
      assert.equal(
        fromTrailingSlashLinkRes.status,
        2,
        fromTrailingSlashLinkRes.stderr
      )
      assert.equal(fromTrailingSlashLinkRes.stderr.includes("    at "), false)

      const outNotDirRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        join(regularFile, "sub"),
      ])
      assert.equal(outNotDirRes.status, 2, outNotDirRes.stderr)
      assert.equal(outNotDirRes.stderr.includes("    at "), false)

      // 5. Directory named *.tsx inside --out reports non-regular file (exit 2)
      const dirOut = join(ws.root, "dir-out")
      mkdirSync(join(dirOut, "card.tsx"), { recursive: true })
      const dirDestRes = runCli(["sync", "--from", ws.src, "--out", dirOut])
      assert.equal(dirDestRes.status, 2, dirDestRes.stderr)
      assert.match(dirDestRes.stderr, /not a regular file/i)
      assert.equal(dirDestRes.stderr.includes("    at "), false)
    } finally {
      ws.cleanup()
    }
  })

  it("rejects directories and symlinks named *.tsx in --from with UsageError (exit 2)", () => {
    const ws = makeTempWorkspace()
    try {
      mkdirSync(join(ws.src, "foo.tsx"), { recursive: true })
      const dirRes = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(dirRes.status, 2, dirRes.stderr)
      assert.equal(dirRes.stderr.includes("    at "), false)
      assert.equal(dirRes.stderr.includes("EISDIR"), false)

      rmSync(join(ws.src, "foo.tsx"), { recursive: true, force: true })
      const external = join(ws.root, "external.tsx")
      writeFileSync(external, "export const x = 1\n")
      symlinkSync(external, join(ws.src, "bar.tsx"))
      const linkRes = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(linkRes.status, 2, linkRes.stderr)
      assert.equal(linkRes.stderr.includes("    at "), false)
    } finally {
      ws.cleanup()
    }
  })

  it("rejects malformed rules.json structures with UsageError (exit 2) instead of uncaught TypeError", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))

      const isolatedPkg = join(ws.root, "isolated-bad-rules")
      mkdirSync(join(isolatedPkg, "dist"), { recursive: true })
      copyFileSync(cliPath, join(isolatedPkg, "dist/cli.mjs"))
      copyFileSync(
        join(coreRoot, "package.json"),
        join(isolatedPkg, "package.json")
      )
      const isolatedCli = join(isolatedPkg, "dist/cli.mjs")

      const invalidDocs = [
        { schemaVersion: 1, files: [] },
        { schemaVersion: 1, files: { "button.tsx": "not-an-array" } },
        {
          schemaVersion: 1,
          files: { "button.tsx": [{ key: 123, replace: "bad" }] },
        },
        {
          schemaVersion: 1,
          files: {
            "button.tsx": [
              {
                key: "buttonVariants/base",
                replace: { "bg-primary": "not-an-array" },
              },
            ],
          },
        },
        {
          schemaVersion: 1,
          files: {
            "button.tsx": [
              {
                key: "buttonVariants/base",
                alternatives: [
                  { deprecatedIn: "invalid", removeIn: "0.2.0", note: "bad" },
                ],
              },
            ],
          },
        },
        {
          schemaVersion: 1,
          files: {
            "button.tsx": [
              {
                key: "buttonVariants/base",
                alternatives: [
                  {
                    deprecatedIn: ["0.1.1"],
                    removeIn: ["0.2.0"],
                    note: "non-string semver array",
                  },
                ],
              },
            ],
          },
        },
      ]

      for (const badDoc of invalidDocs) {
        writeFileSync(
          join(isolatedPkg, "rules.json"),
          JSON.stringify(badDoc, null, 2)
        )
        const res = spawnSync(
          process.execPath,
          [isolatedCli, "sync", "--from", ws.src, "--out", ws.out],
          { encoding: "utf8", cwd: ws.root }
        )
        assert.equal(
          res.status,
          2,
          `Expected exit 2 for malformed rules.json ${JSON.stringify(badDoc)}, got ${res.status}: ${res.stderr}`
        )
        assert.equal(res.stderr.includes("    at "), false)
      }
    } finally {
      ws.cleanup()
    }
  })

  it("reports stale banner-marked orphans alongside sync errors on --check", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      assert.equal(
        runCli(["sync", "--from", ws.src, "--out", ws.out]).status,
        0
      )

      // Break button.tsx so errors.length > 0 AND remove card.tsx so out/card.tsx is an orphan
      const originalButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      writeFileSync(
        join(ws.src, "button.tsx"),
        originalButton.replace("hover:bg-primary/80", "hover:bg-rose-900")
      )
      rmSync(join(ws.src, "card.tsx"))

      const checkRes = runCli([
        "sync",
        "--from",
        ws.src,
        "--out",
        ws.out,
        "--check",
      ])
      assert.equal(checkRes.status, 1)
      assert.match(checkRes.stderr, /button\.tsx/)
      assert.match(checkRes.stderr, /hover:bg-primary\/80/)
      assert.match(checkRes.stderr, /Stale generated orphan.*card\.tsx/)
    } finally {
      ws.cleanup()
    }
  })

  it("does not collide deprecation warnings across duplicate (file, key) rules", () => {
    const ws = makeTempWorkspace()
    try {
      const rules = JSON.parse(
        readFileSync(join(coreRoot, "rules.json"), "utf8")
      )
      const tabRules = rules.files["tabs.tsx"].filter(
        (r) => r.key === "TabsTrigger/cn"
      )
      assert.equal(tabRules.length, 2)

      // Attach 0.1.1 alternatives to BOTH TabsTrigger/cn rules
      tabRules[0].alternatives = [
        {
          deprecatedIn: "0.1.1",
          removeIn: "0.2.0",
          note: "First TabsTrigger rule legacy token",
          replace: {
            ...tabRules[0].replace,
            "h-[calc(100%-2px)]": tabRules[0].replace["h-[calc(100%-1px)]"],
          },
        },
      ]
      delete tabRules[0].alternatives[0].replace["h-[calc(100%-1px)]"]

      tabRules[1].alternatives = [
        {
          deprecatedIn: "0.1.1",
          removeIn: "0.2.0",
          note: "Second TabsTrigger rule legacy token",
          replace: {
            ...tabRules[1].replace,
            "dark:data-active:bg-input/40":
              tabRules[1].replace["dark:data-active:bg-input/30"],
          },
        },
      ]
      delete tabRules[1].alternatives[0].replace["dark:data-active:bg-input/30"]

      const isolatedPkg = join(ws.root, "isolated-dup-warn")
      mkdirSync(join(isolatedPkg, "dist"), { recursive: true })
      copyFileSync(cliPath, join(isolatedPkg, "dist/cli.mjs"))
      copyFileSync(
        join(coreRoot, "package.json"),
        join(isolatedPkg, "package.json")
      )
      writeFileSync(
        join(isolatedPkg, "rules.json"),
        JSON.stringify(rules, null, 2)
      )

      const stockTabs = readFileSync(join(stockDir, "tabs.tsx"), "utf8")
      const legacyTabs = stockTabs
        .replace("h-[calc(100%-1px)]", "h-[calc(100%-2px)]")
        .replace("dark:data-active:bg-input/30", "dark:data-active:bg-input/40")
      writeFileSync(join(ws.src, "tabs.tsx"), legacyTabs)

      const res = spawnSync(
        process.execPath,
        [
          join(isolatedPkg, "dist/cli.mjs"),
          "sync",
          "--from",
          ws.src,
          "--out",
          ws.out,
        ],
        { encoding: "utf8", cwd: ws.root }
      )
      assert.equal(res.status, 0, res.stderr)
      assert.match(res.stderr, /First TabsTrigger rule legacy token/)
      assert.match(res.stderr, /Second TabsTrigger rule legacy token/)
    } finally {
      ws.cleanup()
    }
  })

  it("does not prepend a second banner when a source file already starts with the banner", () => {
    const ws = makeTempWorkspace()
    try {
      const banner =
        "// Generated by themattic sync. Edit the source directory instead.\n"
      const body = "export const CustomWidget = () => <div />\n"
      const out2 = join(ws.root, "out-second")
      writeFileSync(join(ws.src, "custom-widget.tsx"), body)

      const first = runCli(["sync", "--from", ws.src, "--out", ws.out])
      assert.equal(first.status, 0, first.stderr)
      const firstOut = readFileSync(join(ws.out, "custom-widget.tsx"), "utf8")
      assert.equal(firstOut, banner + body)

      const second = runCli(["sync", "--from", ws.out, "--out", out2])
      assert.equal(second.status, 0, second.stderr)
      const secondOut = readFileSync(join(out2, "custom-widget.tsx"), "utf8")
      assert.equal(secondOut, banner + body)
      assert.equal(secondOut.startsWith(banner + banner), false)

      const check = runCli(["sync", "--from", ws.out, "--out", out2, "--check"])
      assert.equal(check.status, 0, check.stderr)
    } finally {
      ws.cleanup()
    }
  })
})

function extractClassNameAttr(code) {
  const ast = parseTsx(code, {
    sourceType: "module",
    plugins: ["typescript", "jsx"],
    errorRecovery: false,
  })
  const fn = ast.program.body[0].declaration
  const jsx = fn.body.body[0].argument
  const attr = jsx.openingElement.attributes.find(
    (a) => a.type === "JSXAttribute" && a.name.name === "className"
  )
  assert.ok(attr, "Expected className JSXAttribute")
  if (attr.value.type === "StringLiteral") {
    return { kind: "jsx-string", value: attr.value.value }
  }
  if (
    attr.value.type === "JSXExpressionContainer" &&
    attr.value.expression.type === "StringLiteral"
  ) {
    return { kind: "jsx-expr-string", value: attr.value.expression.value }
  }
  if (
    attr.value.type === "JSXExpressionContainer" &&
    attr.value.expression.type === "TemplateLiteral" &&
    attr.value.expression.expressions.length === 0
  ) {
    return {
      kind: "jsx-expr-template",
      value: attr.value.expression.quasis[0].value.cooked,
    }
  }
  assert.fail(`Unexpected className value node: ${attr.value.type}`)
}

describe("JSX and JS class-list literal rewriting", () => {
  it("preserves backslashes verbatim in plain JSX className attributes and stays idempotent", () => {
    const input = `export function Comp() {
  return <div className="bg-red-500 [&_svg]:size-4 foo\\bar" />
}
`
    const first = applyFileRules("comp.tsx", input, [
      { key: "Comp/className", replace: { "bg-red-500": ["tm-bg"] } },
    ])
    assert.deepEqual(first.errors, [])
    assert.equal(first.changed, 1)
    assert.equal(
      first.text,
      `export function Comp() {
  return <div className="tm-bg [&_svg]:size-4 foo\\bar" />
}
`
    )
    assert.deepEqual(extractClassNameAttr(first.text), {
      kind: "jsx-string",
      value: "tm-bg [&_svg]:size-4 foo\\bar",
    })

    const second = applyFileRules("comp.tsx", first.text, [
      { key: "Comp/className", replace: { "tm-bg": ["tm-bg"] } },
    ])
    assert.deepEqual(second.errors, [])
    assert.equal(second.text, first.text)
  })

  it("switches plain JSX attribute quotes when rewritten tokens contain the enclosing quote", () => {
    const doubleInput = `export function Comp() {
  return <div className="bg-red-500 foo\\bar p-2" />
}
`
    const doubleOut = applyFileRules("comp.tsx", doubleInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ['before:content-["*"]'] },
      },
    ])
    assert.deepEqual(doubleOut.errors, [])
    assert.equal(
      doubleOut.text,
      `export function Comp() {
  return <div className='before:content-["*"] foo\\bar p-2' />
}
`
    )
    assert.deepEqual(extractClassNameAttr(doubleOut.text), {
      kind: "jsx-string",
      value: 'before:content-["*"] foo\\bar p-2',
    })
    const doubleRepeat = applyFileRules("comp.tsx", doubleOut.text, [
      { key: "Comp/className", replace: { "p-2": ["p-2"] } },
    ])
    assert.deepEqual(doubleRepeat.errors, [])
    assert.equal(doubleRepeat.text, doubleOut.text)

    const singleInput = `export function Comp() {
  return <div className='bg-red-500 p-2' />
}
`
    const singleOut = applyFileRules("comp.tsx", singleInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ["before:content-['*']"] },
      },
    ])
    assert.deepEqual(singleOut.errors, [])
    assert.equal(
      singleOut.text,
      `export function Comp() {
  return <div className="before:content-['*'] p-2" />
}
`
    )
    assert.deepEqual(extractClassNameAttr(singleOut.text), {
      kind: "jsx-string",
      value: "before:content-['*'] p-2",
    })
  })

  it("promotes plain JSX attributes to JSX expressions when both quotes, newlines, or HTML entities appear", () => {
    const baseInput = `export function Comp() {
  return <div className="bg-red-500 p-2" />
}
`
    // 1. Both quote types + backslash -> {"..."} with JS escaping, and idempotent on repeat
    const bothQuotes = applyFileRules("comp.tsx", baseInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": [`before:content-["it's"]`, "foo\\bar"] },
      },
    ])
    assert.deepEqual(bothQuotes.errors, [])
    assert.equal(
      bothQuotes.text,
      `export function Comp() {
  return <div className={"before:content-[\\"it's\\"] foo\\\\bar p-2"} />
}
`
    )
    assert.deepEqual(extractClassNameAttr(bothQuotes.text), {
      kind: "jsx-expr-string",
      value: `before:content-["it's"] foo\\bar p-2`,
    })
    const bothRepeat = applyFileRules("comp.tsx", bothQuotes.text, [
      { key: "Comp/className", replace: { "p-2": ["p-2"] } },
    ])
    assert.deepEqual(bothRepeat.errors, [])
    assert.equal(bothRepeat.text, bothQuotes.text)

    // 2. Newlines / CR / line separators -> {"..."} with JS escaping
    const withNewline = applyFileRules("comp.tsx", baseInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ["line1\nline2\r\u2028\u2029"] },
      },
    ])
    assert.deepEqual(withNewline.errors, [])
    assert.deepEqual(extractClassNameAttr(withNewline.text), {
      kind: "jsx-expr-string",
      value: "line1\nline2\r\u2028\u2029 p-2",
    })

    // 3. Literal HTML entity sequence -> {"..."} so JSX parser does not decode &amp; -> &
    const withEntity = applyFileRules("comp.tsx", baseInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ['before:content-["a&amp;b"]'] },
      },
    ])
    assert.deepEqual(withEntity.errors, [])
    assert.deepEqual(extractClassNameAttr(withEntity.text), {
      kind: "jsx-expr-string",
      value: 'before:content-["a&amp;b"] p-2',
    })
  })

  it("keeps JS string and template literal escaping exact inside JSX expressions and cn()", () => {
    const exprInput = `export function Comp() {
  return <div className={"bg-red-500 foo\\\\bar"} />
}
`
    const exprOut = applyFileRules("comp.tsx", exprInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ['before:content-["*"]', "a\nb"] },
      },
    ])
    assert.deepEqual(exprOut.errors, [])
    assert.deepEqual(extractClassNameAttr(exprOut.text), {
      kind: "jsx-expr-string",
      value: 'before:content-["*"] a\nb foo\\bar',
    })

    const tplInput =
      "export function Comp() {\n  return <div className={`bg-red-500 p-2`} />\n}\n"
    const tplOut = applyFileRules("comp.tsx", tplInput, [
      {
        key: "Comp/className",
        replace: { "bg-red-500": ["a`b", "${x}", "c\\d", "e\rf"] },
      },
    ])
    assert.deepEqual(tplOut.errors, [])
    assert.deepEqual(extractClassNameAttr(tplOut.text), {
      kind: "jsx-expr-template",
      value: "a`b ${x} c\\d e\rf p-2",
    })

    const cnInput = `export function Comp() {
  return <div className={cn('bg-red-500 [&_svg]:size-4', "p-2")} />
}
`
    const cnOut = applyFileRules("comp.tsx", cnInput, [
      {
        key: "Comp/cn",
        replace: { "bg-red-500": ["content-['x']", "foo\\bar"] },
      },
    ])
    assert.deepEqual(cnOut.errors, [])
    const cnAst = parseTsx(cnOut.text, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
      errorRecovery: false,
    })
    const cnCall =
      cnAst.program.body[0].declaration.body.body[0].argument.openingElement
        .attributes[0].value.expression
    assert.equal(
      cnCall.arguments[0].value,
      "content-['x'] foo\\bar [&_svg]:size-4"
    )
    assert.equal(cnCall.arguments[1].value, "p-2")
  })
})
