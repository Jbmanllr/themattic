import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun } from "../packages/core/gen/io.mjs"
import { runPrepare } from "../packages/core/gen/prepare.mjs"
import { runThemes } from "../packages/core/gen/themes.mjs"
import { syncDirectory } from "../packages/core/src/sync.mjs"
import { runGenKeys } from "./gen-keys.mjs"

const defaultRepoRoot = resolve(import.meta.dirname, "..")

function formatWarning(w) {
  return `Warning (deprecated): ${w.file} (${w.key}) matched fallback deprecated in ${w.deprecatedIn} (removed in ${w.removeIn}): ${w.note}`
}

function formatSyncReport(sync, { check }) {
  const lines = sync.errors.map((err) => err.detail)
  if (check) {
    for (const file of sync.orphans) {
      lines.push(
        `Stale generated orphan ${file} (re-run with --prune to remove)`
      )
    }
    if (sync.errors.length === 0) {
      const orphanSummary =
        sync.orphans.length > 0 ? `, ${sync.orphans.length} orphans` : ""
      lines.push(
        `Synced adapters are out of date: ${sync.adapted} adapters, ${sync.changed} class lists, ${sync.pending.length} pending${orphanSummary}`
      )
    }
  }
  return lines.join("\n")
}

/**
 * Run the unified root codegen pipeline:
 *   1. `runPrepare` (`packages/core/rules.json`, `packages/core/core.css`)
 *   2. `runThemes` (`packages/core/themes/*.css`, `src/generated/{themes,collection,profiles}.json`)
 *   3. `runGenKeys` (`src/generated/keys.json`)
 *   4. `syncDirectory` (`packages/core/stock/*.tsx` -> `src/components/ui/*.tsx`)
 *
 * Fails fast on step 1–3 drift during `--check` so downstream steps never emit
 * cascading noise against stale `rules.json` or `core.css`.
 *
 * @param {object} [options]
 * @param {string} [options.repoRoot]
 * @param {boolean} [options.check]
 * @param {boolean} [options.syncOnly]
 */
export function runGen({
  repoRoot = defaultRepoRoot,
  check = false,
  syncOnly = false,
} = {}) {
  const coreRoot = join(repoRoot, "packages/core")
  const metaOut = join(repoRoot, "src/generated")
  const stockDir = join(coreRoot, "stock")
  const uiOut = join(repoRoot, "src/components/ui")
  const rulesPath = join(coreRoot, "rules.json")

  let prepare
  let themes
  let keys

  if (!syncOnly) {
    prepare = runPrepare({ coreRoot, check })
    if (!prepare.ok) {
      return {
        ok: false,
        failedStep: "prepare",
        report: prepare.report,
        prepare,
      }
    }

    themes = runThemes({ coreRoot, metaOut, check })
    if (!themes.ok) {
      return {
        ok: false,
        failedStep: "themes",
        report: themes.report,
        prepare,
        themes,
      }
    }

    keys = runGenKeys({ repoRoot, check })
    if (!keys.ok) {
      return {
        ok: false,
        failedStep: "keys",
        report: keys.report,
        prepare,
        themes,
        keys,
      }
    }
  }

  const sync = syncDirectory({
    from: stockDir,
    out: uiOut,
    check,
    replace: !check,
    prune: !check,
    rulesPath,
  })

  if (sync.exitCode !== 0) {
    return {
      ok: false,
      failedStep: "sync",
      report: formatSyncReport(sync, { check }),
      ...(prepare ? { prepare } : {}),
      ...(themes ? { themes } : {}),
      ...(keys ? { keys } : {}),
      sync,
    }
  }

  return {
    ok: true,
    failedStep: null,
    report: "",
    ...(prepare ? { prepare } : {}),
    ...(themes ? { themes } : {}),
    ...(keys ? { keys } : {}),
    sync,
  }
}

function main() {
  const { values: flags } = parseArgs({
    strict: true,
    options: {
      check: { type: "boolean", default: false },
      "sync-only": { type: "boolean", default: false },
    },
  })

  const result = runGen({
    check: flags.check,
    syncOnly: flags["sync-only"],
  })

  if (result.sync && result.sync.warnings.length > 0) {
    process.stderr.write(
      result.sync.warnings.map(formatWarning).join("\n") + "\n"
    )
  }

  if (!result.ok) {
    console.error(result.report)
    process.exitCode = 1
    return
  }

  if (result.prepare) {
    console.log(
      flags.check
        ? `${result.prepare.fileCount} files (check passed)`
        : `${result.prepare.fileCount} files`
    )
  }
  if (result.themes) {
    console.log(
      flags.check
        ? `${result.themes.themeCount} themes (check passed)`
        : `${result.themes.themeCount} themes`
    )
  }
  if (result.keys) {
    console.log(
      flags.check
        ? `${result.keys.keyCount} keys (check passed)`
        : `${result.keys.keyCount} keys`
    )
  }
  if (flags.check) {
    console.log(
      `${result.sync.adapted} adapters, ${result.sync.changed} class lists, ${result.sync.pending.length} pending`
    )
  } else {
    const pruneSummary =
      result.sync.pruned.length > 0
        ? `, ${result.sync.pruned.length} pruned`
        : ""
    console.log(
      `${result.sync.adapted} adapters, ${result.sync.changed} class lists, ${result.sync.written.length} written${pruneSummary}`
    )
  }
}

if (isDirectRun(import.meta.url)) {
  main()
}
