import { parseArgs } from "node:util"
import { readFileSync } from "node:fs"
import { SyncUsageError, syncDirectory } from "./sync.mjs"

const HELP_TEXT = `Usage: themattic sync [options]

Sync shadcn/ui Base Nova Stock components into Themattic Synced adapters.

Options:
  --from <dir>   Source directory of Stock components (default: "stock")
  --out <dir>    Destination directory for Synced adapters (default: "src/components/ui")
  --check        Check for drift, protected conflicts, or banner-marked orphans without writing
  --replace      Overwrite previously generated (banner-marked) files in --out
  --prune        Remove stale banner-marked orphan files in --out whose Stock component was removed
  -h, --help     Show this help message
  -v, --version  Show the @themattic/core version

Exit codes:
  0  Clean or written successfully (warnings on deprecated transitions still exit 0)
  1  Drift, token mismatch, protected hand-authored output, or stale orphans on --check
  2  Usage, configuration, or unsafe filesystem error
`

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function readPackageVersion() {
  const pkgPath = new URL("../package.json", import.meta.url)
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"))
  return String(pkg.version ?? "0.0.0")
}

function formatWarning(w) {
  return `Warning (deprecated): ${w.file} (${w.key}) matched fallback deprecated in ${w.deprecatedIn} (removed in ${w.removeIn}): ${w.note}`
}

function main() {
  let parsed
  try {
    parsed = parseArgs({
      allowPositionals: true,
      strict: true,
      options: {
        from: { type: "string", default: "stock" },
        out: { type: "string", default: "src/components/ui" },
        check: { type: "boolean", default: false },
        replace: { type: "boolean", default: false },
        prune: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
    })
  } catch (error) {
    throw new SyncUsageError(
      `${errorMessage(error)}\nRun "themattic --help" for usage.`,
      { cause: error }
    )
  }

  const { positionals, values } = parsed
  if (values.help) {
    process.stdout.write(HELP_TEXT)
    return 0
  }
  if (values.version) {
    process.stdout.write(readPackageVersion() + "\n")
    return 0
  }
  if (positionals.length !== 1 || positionals[0] !== "sync") {
    throw new SyncUsageError(
      "Usage: themattic sync [--from stock] [--out src/components/ui] [--check] [--replace] [--prune]"
    )
  }

  const result = syncDirectory({
    from: values.from,
    out: values.out,
    check: values.check,
    replace: values.replace,
    prune: values.prune,
  })

  if (result.warnings.length > 0) {
    process.stderr.write(result.warnings.map(formatWarning).join("\n") + "\n")
  }

  const orphanErrors =
    values.check && result.orphans.length > 0
      ? result.orphans.map(
          (file) =>
            `Stale generated orphan ${file} (re-run with --prune to remove)`
        )
      : []

  if (result.errors.length > 0) {
    process.stderr.write(
      [...result.errors.map((err) => err.detail), ...orphanErrors].join("\n") +
        "\n"
    )
    return result.exitCode
  }

  if (values.check) {
    if (orphanErrors.length > 0) {
      process.stderr.write(orphanErrors.join("\n") + "\n")
    }
    const orphanSummary =
      result.orphans.length > 0 ? `, ${result.orphans.length} orphans` : ""
    process.stdout.write(
      `${result.adapted} adapters, ${result.changed} class lists, ${result.pending.length} pending${orphanSummary}\n`
    )
    return result.exitCode
  }

  const pruneSummary =
    result.pruned.length > 0 ? `, ${result.pruned.length} pruned` : ""
  process.stdout.write(
    `${result.adapted} adapters, ${result.changed} class lists, ${result.written.length} written${pruneSummary}\n`
  )
  return result.exitCode
}

try {
  process.exitCode = main()
} catch (error) {
  process.stderr.write(errorMessage(error) + "\n")
  process.exitCode = error instanceof SyncUsageError ? 2 : 1
}
