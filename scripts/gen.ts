import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun } from "../packages/core/gen/io.mjs"
import { runPrepare } from "../packages/core/gen/prepare.mjs"
import { runThemes } from "../packages/core/gen/themes.mjs"
import {
  formatSyncOrphan,
  formatSyncSummary,
  formatSyncWarning,
  syncDirectory,
} from "../packages/core/src/sync.mjs"
import { runGenKeys, type GenKeysResult } from "./gen-keys.ts"

const defaultRepoRoot = resolve(import.meta.dirname, "..")

export type PrepareStepResult = ReturnType<typeof runPrepare>
export type ThemesStepResult = ReturnType<typeof runThemes>
export type SyncStepResult = ReturnType<typeof syncDirectory>

export type GenStepName = "prepare" | "themes" | "keys" | "sync"

export type GenResult =
  | {
      readonly ok: true
      readonly failedStep: null
      readonly report: ""
      readonly prepare?: PrepareStepResult
      readonly themes?: ThemesStepResult
      readonly keys?: GenKeysResult
      readonly sync: SyncStepResult
    }
  | {
      readonly ok: false
      readonly failedStep: GenStepName
      readonly report: string
      readonly prepare?: PrepareStepResult
      readonly themes?: ThemesStepResult
      readonly keys?: GenKeysResult
      readonly sync?: SyncStepResult
    }

function formatSyncReport(
  sync: SyncStepResult,
  { check }: { check: boolean }
): string {
  const lines = sync.errors.map((err) => err.detail)
  if (check) {
    for (const file of sync.orphans) {
      lines.push(formatSyncOrphan(file))
    }
    if (sync.errors.length === 0) {
      lines.push(
        `Synced adapters are out of date: ${formatSyncSummary(sync, { check: true })}`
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
 */
export function runGen(
  options: { repoRoot?: string; check?: boolean; syncOnly?: boolean } = {}
): GenResult {
  const {
    repoRoot = defaultRepoRoot,
    check = false,
    syncOnly = false,
  } = options
  const coreRoot = join(repoRoot, "packages/core")
  const metaOut = join(repoRoot, "src/generated")
  const stockDir = join(coreRoot, "stock")
  const uiOut = join(repoRoot, "src/components/ui")
  const rulesPath = join(coreRoot, "rules.json")

  let prepare: PrepareStepResult | undefined
  let themes: ThemesStepResult | undefined
  let keys: GenKeysResult | undefined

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

  const sync: SyncStepResult = syncDirectory({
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

const USAGE = "Usage: node scripts/gen.ts [--check] [--sync-only]"

function parseCliArgs(argv: string[]): {
  readonly check: boolean
  readonly syncOnly: boolean
} {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      check: { type: "boolean", default: false },
      "sync-only": { type: "boolean", default: false },
    },
  })
  return {
    check: values.check,
    syncOnly: values["sync-only"],
  }
}

function main(): void {
  let flags: ReturnType<typeof parseCliArgs>
  try {
    flags = parseCliArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`)
    console.error(USAGE)
    process.exitCode = 2
    return
  }

  const result = runGen({
    check: flags.check,
    syncOnly: flags.syncOnly,
  })

  if (result.sync && result.sync.warnings.length > 0) {
    process.stderr.write(
      result.sync.warnings.map(formatSyncWarning).join("\n") + "\n"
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
  console.log(formatSyncSummary(result.sync, { check: flags.check }))
}

if (isDirectRun(import.meta.url)) {
  main()
}
