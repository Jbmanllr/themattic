import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parse as parseTsx } from "@babel/parser"
import { compile } from "tailwindcss"
import {
  BANNER,
  SyncUsageError,
  syncDirectory,
  validateRulesDoc,
} from "../src/sync.mjs"
import { applyFileRules } from "../src/tokens.mjs"
import { makeTempWorkspace as createTempWorkspace } from "./helpers.mjs"

const tailwindThemeCssPath = fileURLToPath(
  import.meta.resolve("tailwindcss/theme.css")
)

const coreRoot = resolve(import.meta.dirname, "..")
const stockDir = join(coreRoot, "stock")

const makeTempWorkspace = (prefix = "tm-sync-") => createTempWorkspace(prefix)

describe("Core sync module (sync.mjs)", () => {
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

      const dry = syncDirectory({ from: ws.src, out: ws.out, check: true })
      assert.equal(dry.exitCode, 1)
      assert.equal(dry.pending.length, 3)
      assert.deepEqual(dry.written, [])
      assert.equal(existsSync(ws.out), false)

      const writeRes = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(writeRes.exitCode, 0)
      assert.equal(writeRes.written.length, 3)
      assert.deepEqual(writeRes.pending, [])
      assert.ok(readFileSync(join(ws.out, "button.tsx"), "utf8").endsWith(user))
      assert.ok(readFileSync(join(ws.out, "user.tsx"), "utf8").endsWith(user))
      assert.equal(readFileSync(buttonPath, "utf8"), original + user)

      const idem = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(idem.exitCode, 0)
      assert.deepEqual(idem.written, [])

      const clean = syncDirectory({ from: ws.src, out: ws.out, check: true })
      assert.equal(clean.exitCode, 0)
      assert.deepEqual(clean.pending, [])
      assert.deepEqual(clean.orphans, [])

      // Banner-marked drift requires --replace in write mode, but is pending (no error) in --check
      writeFileSync(join(ws.out, "card.tsx"), BANNER + "// drifted\n")
      const checkDrifted = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
      })
      assert.equal(checkDrifted.exitCode, 1)
      assert.deepEqual(checkDrifted.errors, [])
      assert.deepEqual(checkDrifted.pending, [join(ws.out, "card.tsx")])

      const noReplace = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(noReplace.exitCode, 1)
      assert.equal(noReplace.errors.length, 1)
      assert.equal(noReplace.errors[0].file, "card.tsx")
      assert.equal(noReplace.errors[0].kind, "protected-replace-required")

      const withReplace = syncDirectory({
        from: ws.src,
        out: ws.out,
        replace: true,
      })
      assert.equal(withReplace.exitCode, 0)
      assert.deepEqual(withReplace.written, [join(ws.out, "card.tsx")])

      // Hand-authored output file is protected even with --replace and fails --check
      writeFileSync(join(ws.out, "card.tsx"), user)
      const checkProtected = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
      })
      assert.equal(checkProtected.exitCode, 1)
      assert.equal(checkProtected.errors[0].file, "card.tsx")
      assert.equal(checkProtected.errors[0].kind, "protected-hand-authored")

      const replaceProtected = syncDirectory({
        from: ws.src,
        out: ws.out,
        replace: true,
      })
      assert.equal(replaceProtected.exitCode, 1)
      assert.equal(replaceProtected.errors[0].kind, "protected-hand-authored")
      assert.deepEqual(replaceProtected.written, [])
      assert.equal(readFileSync(join(ws.out, "card.tsx"), "utf8"), user)
    } finally {
      ws.cleanup()
    }
  })

  it("preserves reordered tokens, unrelated utilities, RTL logical utilities, template literals, and arbitrary cn import paths", () => {
    const ws = makeTempWorkspace()
    try {
      const stockButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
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
      copyFileSync(join(stockDir, "tabs.tsx"), join(ws.src, "tabs.tsx"))

      const res = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(res.exitCode, 0)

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

  it("fails closed with structured errors (zero writes, zero mkdir, zero prunes) on token mismatch and parse errors", () => {
    const ws = makeTempWorkspace()
    try {
      const original = readFileSync(join(stockDir, "button.tsx"), "utf8")
      writeFileSync(
        join(ws.src, "button.tsx"),
        original.replace("hover:bg-primary/80", "hover:bg-rose-900")
      )
      writeFileSync(join(ws.src, "extra.tsx"), "export const extra = 1\n")

      const res = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(res.exitCode, 1)
      assert.equal(existsSync(ws.out), false)
      assert.deepEqual(res.written, [])
      assert.equal(res.errors.length, 1)
      assert.equal(res.errors[0].file, "button.tsx")
      assert.equal(res.errors[0].key, "buttonVariants/variant/default")
      assert.equal(res.errors[0].kind, "token-mismatch")
      assert.match(res.errors[0].detail, /hover:bg-primary\/80/)

      // Invalid TSX syntax produces structured kind: "parse"
      writeFileSync(
        join(ws.src, "button.tsx"),
        "export const Button = () => <\n"
      )
      const parseRes = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(parseRes.exitCode, 1)
      assert.equal(parseRes.errors.length, 1)
      assert.equal(parseRes.errors[0].file, "button.tsx")
      assert.equal(parseRes.errors[0].kind, "parse")
      assert.match(parseRes.errors[0].detail, /button\.tsx is not valid TSX:/)
    } finally {
      ws.cleanup()
    }
  })

  it("does not falsely report RTL logicalized tokens matching required physical tokens in formatMismatchDiff", () => {
    const ws = makeTempWorkspace()
    try {
      const original = readFileSync(join(stockDir, "button.tsx"), "utf8")
      const rtlBroken = original.replace(
        '"h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",',
        '"h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",'
      )
      writeFileSync(join(ws.src, "button.tsx"), rtlBroken)

      const res = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(res.exitCode, 1)
      assert.equal(res.errors[0].kind, "token-mismatch")
      const detail = res.errors[0].detail
      assert.match(detail, /missing required token\(s\): h-8/)
      assert.match(detail, /found tokens:.*\bh-9\b/)
      assert.equal(detail.includes("has-data-[icon=inline-end]:pe-2"), false)
      assert.equal(detail.includes("has-data-[icon=inline-start]:ps-2"), false)
    } finally {
      ws.cleanup()
    }
  })

  it("detects stale banner-marked orphans on check, prunes only banner-marked orphans on prune, and refuses to prune when errors exist", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      assert.equal(syncDirectory({ from: ws.src, out: ws.out }).exitCode, 0)

      const handAuthored = join(ws.out, "custom-helper.tsx")
      writeFileSync(handAuthored, "export const custom = true\n")
      rmSync(join(ws.src, "card.tsx"))

      // check detects banner-marked orphan card.tsx (not hand-authored custom-helper.tsx)
      const checkOrphan = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
      })
      assert.equal(checkOrphan.exitCode, 1)
      assert.deepEqual(checkOrphan.orphans, [join(ws.out, "card.tsx")])

      // write without prune leaves orphan untouched
      const syncNoPrune = syncDirectory({
        from: ws.src,
        out: ws.out,
        replace: true,
      })
      assert.equal(syncNoPrune.exitCode, 0)
      assert.deepEqual(syncNoPrune.pruned, [])
      assert.deepEqual(syncNoPrune.orphans, [join(ws.out, "card.tsx")])
      assert.equal(existsSync(join(ws.out, "card.tsx")), true)

      // Fail-closed: if button.tsx has an error, --prune must NOT unlink orphan card.tsx
      const origButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      writeFileSync(
        join(ws.src, "button.tsx"),
        origButton.replace("hover:bg-primary/80", "hover:bg-rose-900")
      )
      const checkWithBoth = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
      })
      assert.equal(checkWithBoth.exitCode, 1)
      assert.equal(checkWithBoth.errors.length, 1)
      assert.deepEqual(checkWithBoth.orphans, [join(ws.out, "card.tsx")])

      const failedPrune = syncDirectory({
        from: ws.src,
        out: ws.out,
        replace: true,
        prune: true,
      })
      assert.equal(failedPrune.exitCode, 1)
      assert.deepEqual(failedPrune.pruned, [])
      assert.equal(existsSync(join(ws.out, "card.tsx")), true)

      // Restore valid button.tsx and prune cleanly
      writeFileSync(join(ws.src, "button.tsx"), origButton)
      const syncPrune = syncDirectory({
        from: ws.src,
        out: ws.out,
        replace: true,
        prune: true,
      })
      assert.equal(syncPrune.exitCode, 0)
      assert.deepEqual(syncPrune.pruned, [join(ws.out, "card.tsx")])
      assert.deepEqual(syncPrune.orphans, [])
      assert.equal(existsSync(join(ws.out, "card.tsx")), false)
      assert.equal(existsSync(handAuthored), true)
      assert.equal(
        readFileSync(handAuthored, "utf8"),
        "export const custom = true\n"
      )

      const checkClean = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
      })
      assert.equal(checkClean.exitCode, 0)
    } finally {
      ws.cleanup()
    }
  })

  it("rejects contradictory --check with --replace or --prune with SyncUsageError before any filesystem access", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))
      assert.equal(syncDirectory({ from: ws.src, out: ws.out }).exitCode, 0)

      // Create both a drifted banner-marked file and a stale banner-marked orphan
      const driftedContent = BANNER + "// drifted\n"
      writeFileSync(join(ws.out, "button.tsx"), driftedContent)
      rmSync(join(ws.src, "card.tsx"))

      const missingFrom = join(ws.root, "does-not-exist")
      const missingOut = join(ws.root, "should-not-be-created")

      assert.throws(
        () =>
          syncDirectory({
            from: ws.src,
            out: ws.out,
            check: true,
            prune: true,
          }),
        (err) =>
          err instanceof SyncUsageError &&
          /--check/.test(err.message) &&
          /--prune/.test(err.message)
      )
      assert.throws(
        () =>
          syncDirectory({
            from: ws.src,
            out: ws.out,
            check: true,
            replace: true,
          }),
        (err) =>
          err instanceof SyncUsageError &&
          /--check/.test(err.message) &&
          /--replace/.test(err.message)
      )
      assert.throws(
        () =>
          syncDirectory({
            from: ws.src,
            out: ws.out,
            check: true,
            replace: true,
            prune: true,
          }),
        (err) =>
          err instanceof SyncUsageError &&
          /--check/.test(err.message) &&
          /--replace/.test(err.message) &&
          /--prune/.test(err.message)
      )

      // Rejects before validating source/output directories
      assert.throws(
        () =>
          syncDirectory({
            from: missingFrom,
            out: missingOut,
            check: true,
            prune: true,
          }),
        (err) =>
          err instanceof SyncUsageError &&
          /--check/.test(err.message) &&
          /--prune/.test(err.message) &&
          !/does not exist/i.test(err.message)
      )

      // Zero writes, zero deletions, zero created directories
      assert.equal(
        readFileSync(join(ws.out, "button.tsx"), "utf8"),
        driftedContent
      )
      assert.equal(existsSync(join(ws.out, "card.tsx")), true)
      assert.equal(existsSync(missingOut), false)
    } finally {
      ws.cleanup()
    }
  })

  it("supports bounded alternatives with deduplicated deprecation warnings and output equivalence via inline rules", () => {
    const ws = makeTempWorkspace()
    const currentWs = makeTempWorkspace("tm-cur-")
    try {
      const rules = JSON.parse(
        readFileSync(join(coreRoot, "rules.json"), "utf8")
      )
      const secondaryRule = rules.files["button.tsx"].find(
        (r) => r.key === "buttonVariants/variant/secondary"
      )
      assert.ok(secondaryRule)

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
      delete secondaryRule.alternatives[1].replace["hover:bg-secondary/80"]

      const stockButton = readFileSync(join(stockDir, "button.tsx"), "utf8")
      const legacyButton = stockButton.replace(
        legacyHoverKey,
        "hover:bg-secondary/80"
      )

      writeFileSync(join(currentWs.src, "button.tsx"), stockButton)
      const primaryRes = syncDirectory({
        from: currentWs.src,
        out: currentWs.out,
        rules,
      })
      assert.equal(primaryRes.exitCode, 0)
      assert.deepEqual(primaryRes.warnings, [])

      writeFileSync(join(ws.src, "button.tsx"), legacyButton)
      const legacyRes = syncDirectory({ from: ws.src, out: ws.out, rules })
      assert.equal(legacyRes.exitCode, 0)
      assert.equal(legacyRes.warnings.length, 1)
      assert.equal(legacyRes.warnings[0].file, "button.tsx")
      assert.equal(legacyRes.warnings[0].removeIn, "0.2.0")

      assert.equal(
        readFileSync(join(ws.out, "button.tsx"), "utf8"),
        readFileSync(join(currentWs.out, "button.tsx"), "utf8")
      )

      const checkLegacy = syncDirectory({
        from: ws.src,
        out: ws.out,
        check: true,
        rules,
      })
      assert.equal(checkLegacy.exitCode, 0)
      assert.equal(checkLegacy.warnings.length, 1)
    } finally {
      currentWs.cleanup()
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

      const stockTabs = readFileSync(join(stockDir, "tabs.tsx"), "utf8")
      const legacyTabs = stockTabs
        .replace("h-[calc(100%-1px)]", "h-[calc(100%-2px)]")
        .replace("dark:data-active:bg-input/30", "dark:data-active:bg-input/40")
      writeFileSync(join(ws.src, "tabs.tsx"), legacyTabs)

      const res = syncDirectory({ from: ws.src, out: ws.out, rules })
      assert.equal(res.exitCode, 0)
      assert.deepEqual(
        res.warnings.map((w) => w.note),
        [
          "First TabsTrigger rule legacy token",
          "Second TabsTrigger rule legacy token",
        ]
      )
    } finally {
      ws.cleanup()
    }
  })

  it("does not prepend a second banner when a source file already starts with the banner", () => {
    const ws = makeTempWorkspace()
    try {
      const body = "export const CustomWidget = () => <div />\n"
      const out2 = join(ws.root, "out-second")
      writeFileSync(join(ws.src, "custom-widget.tsx"), body)

      assert.equal(syncDirectory({ from: ws.src, out: ws.out }).exitCode, 0)
      const firstOut = readFileSync(join(ws.out, "custom-widget.tsx"), "utf8")
      assert.equal(firstOut, BANNER + body)

      assert.equal(syncDirectory({ from: ws.out, out: out2 }).exitCode, 0)
      const secondOut = readFileSync(join(out2, "custom-widget.tsx"), "utf8")
      assert.equal(secondOut, BANNER + body)
      assert.equal(secondOut.startsWith(BANNER + BANNER), false)

      assert.equal(
        syncDirectory({ from: ws.out, out: out2, check: true }).exitCode,
        0
      )
    } finally {
      ws.cleanup()
    }
  })

  it("rejects unsafe filesystem paths (same dir, symlinks, hardlinks, dangling symlinks, ENOTDIR, non-regular *.tsx) with SyncUsageError", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "card.tsx"), join(ws.src, "card.tsx"))

      // Missing source directory
      assert.throws(
        () =>
          syncDirectory({
            from: join(ws.root, "definitely-missing"),
            out: ws.out,
          }),
        SyncUsageError
      )

      // Output equal to source (including through a symlinked --from directory)
      assert.throws(
        () => syncDirectory({ from: ws.src, out: ws.src }),
        SyncUsageError
      )
      const linkedFrom = join(ws.root, "linked-from")
      symlinkSync(ws.src, linkedFrom)
      assert.throws(
        () => syncDirectory({ from: linkedFrom, out: ws.src }),
        SyncUsageError
      )
      // Symlinked --from to a distinct --out IS allowed
      const linkedOut = join(ws.root, "linked-out")
      assert.equal(
        syncDirectory({ from: linkedFrom, out: linkedOut }).exitCode,
        0
      )

      // Symlinked file in --out
      mkdirSync(ws.out, { recursive: true })
      const externalTarget = join(ws.root, "external.tsx")
      writeFileSync(externalTarget, "export const x = 1\n")
      symlinkSync(externalTarget, join(ws.out, "card.tsx"))
      assert.throws(
        () => syncDirectory({ from: ws.src, out: ws.out, replace: true }),
        SyncUsageError
      )
      rmSync(join(ws.out, "card.tsx"))

      // Hardlinked file in --out
      linkSync(externalTarget, join(ws.out, "card.tsx"))
      assert.throws(
        () => syncDirectory({ from: ws.src, out: ws.out, replace: true }),
        SyncUsageError
      )
      rmSync(join(ws.out, "card.tsx"))

      // Dangling symlink inside --out must never create its target
      const missingTarget = join(ws.root, "should-never-be-created.tsx")
      symlinkSync(missingTarget, join(ws.out, "card.tsx"))
      assert.throws(
        () => syncDirectory({ from: ws.src, out: ws.out, replace: true }),
        SyncUsageError
      )
      assert.equal(existsSync(missingTarget), false)

      // Dangling symlink at --out and <dangling>/sub
      const brokenOut = join(ws.root, "broken-out-link")
      const missingOutTarget = join(ws.root, "missing-out-dir")
      symlinkSync(missingOutTarget, brokenOut)
      assert.throws(
        () => syncDirectory({ from: ws.src, out: brokenOut }),
        SyncUsageError
      )
      assert.throws(
        () => syncDirectory({ from: ws.src, out: join(brokenOut, "sub") }),
        SyncUsageError
      )
      assert.equal(existsSync(missingOutTarget), false)

      // ENOTDIR paths
      const regularFile = join(ws.root, "plain-file.txt")
      writeFileSync(regularFile, "not a directory\n")
      const linkToFile = join(ws.root, "link-to-file")
      symlinkSync(regularFile, linkToFile)

      assert.throws(
        () =>
          syncDirectory({
            from: join(regularFile, "sub"),
            out: join(ws.root, "unused-out-1"),
          }),
        SyncUsageError
      )
      assert.throws(
        () =>
          syncDirectory({
            from: `${linkToFile}/`,
            out: join(ws.root, "unused-out-2"),
          }),
        SyncUsageError
      )
      assert.throws(
        () =>
          syncDirectory({
            from: ws.src,
            out: join(regularFile, "sub"),
          }),
        SyncUsageError
      )

      // Directory named *.tsx inside --out
      const dirOut = join(ws.root, "dir-out")
      mkdirSync(join(dirOut, "card.tsx"), { recursive: true })
      assert.throws(
        () => syncDirectory({ from: ws.src, out: dirOut }),
        (err) =>
          err instanceof SyncUsageError &&
          /not a regular file/i.test(err.message)
      )

      // Directory and symlink named *.tsx inside --from
      const badSrc = join(ws.root, "bad-src")
      mkdirSync(join(badSrc, "foo.tsx"), { recursive: true })
      assert.throws(
        () => syncDirectory({ from: badSrc, out: join(ws.root, "unused-3") }),
        (err) =>
          err instanceof SyncUsageError && !err.message.includes("EISDIR")
      )
      rmSync(join(badSrc, "foo.tsx"), { recursive: true, force: true })
      symlinkSync(externalTarget, join(badSrc, "bar.tsx"))
      assert.throws(
        () => syncDirectory({ from: badSrc, out: join(ws.root, "unused-4") }),
        SyncUsageError
      )
    } finally {
      ws.cleanup()
    }
  })

  it("rejects malformed rules.json structures with SyncUsageError", () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "button.tsx"), join(ws.src, "button.tsx"))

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
        assert.throws(() => validateRulesDoc(badDoc), SyncUsageError)
        assert.throws(
          () => syncDirectory({ from: ws.src, out: ws.out, rules: badDoc }),
          SyncUsageError
        )
      }
    } finally {
      ws.cleanup()
    }
  })

  it("compiles synced switch.tsx and all rules.json arbitrary utilities cleanly with Tailwind v4", async () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(join(stockDir, "switch.tsx"), join(ws.src, "switch.tsx"))
      const res = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(res.exitCode, 0)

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

  it("syncs context-menu.tsx ContextMenuSubContent with the submenu shadow cascade and compiles it cleanly with Tailwind v4", async () => {
    const ws = makeTempWorkspace()
    try {
      copyFileSync(
        join(stockDir, "context-menu.tsx"),
        join(ws.src, "context-menu.tsx")
      )
      const res = syncDirectory({ from: ws.src, out: ws.out })
      assert.equal(res.exitCode, 0)

      const syncedMenu = readFileSync(join(ws.out, "context-menu.tsx"), "utf8")
      const submenuShadowToken =
        "shadow-[shadow:var(--tm-submenu-shadow,var(--tm-menu-shadow,var(--tm-surface-shadow,var(--shadow-lg))))]"
      assert.ok(
        syncedMenu.includes(`className="${submenuShadowToken}"`),
        "Expected ContextMenuSubContent to emit a plain double-quoted JSX attribute with the submenu shadow cascade and no duplicate tm-menu"
      )
      assert.equal(
        syncedMenu.includes('className="shadow-lg"'),
        false,
        "Synced context-menu.tsx must not retain stock shadow-lg on ContextMenuSubContent"
      )

      const compiler = await compile(
        [
          readFileSync(tailwindThemeCssPath, "utf8"),
          readFileSync(join(coreRoot, "core.css"), "utf8"),
          "@tailwind utilities;",
        ].join("\n")
      )
      const submenuCss = compiler.build([submenuShadowToken])
      assert.equal(
        /var\(--\s/.test(submenuCss),
        false,
        "Compiled ContextMenuSubContent CSS must not contain corrupted var(-- ...) custom properties"
      )
      assert.ok(
        submenuCss.includes(
          "--tw-shadow: var(--tm-submenu-shadow,var(--tm-menu-shadow,var(--tm-surface-shadow,var(--shadow-lg))));"
        ),
        "Compiled ContextMenuSubContent shadow utility must preserve the full submenu fallback cascade"
      )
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

describe("JSX and JS class-list literal rewriting (applyFileRules)", () => {
  it("emits structured missing-site, ambiguous-site, token-mismatch, and parse errors", () => {
    const valid = `export function Comp() {
  return <div className="bg-red-500 p-2" />
}
`
    const missing = applyFileRules("comp.tsx", valid, [
      { key: "Other/className", match: ["bg-red-500"] },
    ])
    assert.equal(missing.errors.length, 1)
    assert.equal(missing.errors[0].file, "comp.tsx")
    assert.equal(missing.errors[0].key, "Other/className")
    assert.equal(missing.errors[0].kind, "missing-site")

    const duplicate = `export function Comp() {
  return <><div className="bg-red-500" /><span className="bg-red-500" /></>
}
`
    const ambiguous = applyFileRules("comp.tsx", duplicate, [
      { key: "Comp/className", match: ["bg-red-500"] },
    ])
    assert.equal(ambiguous.errors.length, 1)
    assert.equal(ambiguous.errors[0].kind, "ambiguous-site")

    const mismatch = applyFileRules("comp.tsx", valid, [
      { key: "Comp/className", match: ["bg-blue-500"] },
    ])
    assert.equal(mismatch.errors.length, 1)
    assert.equal(mismatch.errors[0].kind, "token-mismatch")

    const invalid = applyFileRules("comp.tsx", "export const X = () => <\n", [
      { key: "X/className", match: ["bg-red-500"] },
    ])
    assert.equal(invalid.errors.length, 1)
    assert.equal(invalid.errors[0].file, "comp.tsx")
    assert.equal(invalid.errors[0].kind, "parse")
    assert.match(invalid.errors[0].detail, /comp\.tsx is not valid TSX:/)
  })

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
