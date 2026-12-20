import { finishValues, glassScope, paintTargets } from "@themattic/theme"
import { studioOnlyTokens } from "@themattic/theme/export"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun, writeOrCheckOutputs } from "../packages/core/gen/io.mjs"
import { FONT_TOKEN_KEYS } from "../src/fontCatalog.ts"

const defaultRepoRoot = resolve(import.meta.dirname, "..")

export interface GenKeysResult {
  readonly ok: boolean
  readonly missing: string[]
  readonly drifted: string[]
  readonly stale: string[]
  readonly written: string[]
  readonly pruned: string[]
  readonly report: string
  readonly keyCount: number
}

/**
 * Generate (or `--check`) `src/generated/keys.json` from exported
 * `@themattic/theme` runtime values plus serialized `rules.json` and `core.css`.
 */
export function runGenKeys(
  options: { repoRoot?: string; check?: boolean } = {}
): GenKeysResult {
  const { repoRoot = defaultRepoRoot, check = false } = options
  const glassFrostValues = paintTargets
    .map((target) => glassScope(target)?.frost ?? "")
    .join("\n")

  const corpus = [
    readFileSync(join(repoRoot, "packages/core/rules.json"), "utf8"),
    readFileSync(join(repoRoot, "packages/core/core.css"), "utf8"),
    finishValues.join("\n"),
    glassFrostValues,
  ].join("\n")

  const keys = [
    ...new Set([
      ...(corpus.match(/--tm-[\w-]+/g) ?? []).map((key) => key.slice(2)),
      ...studioOnlyTokens,
      ...FONT_TOKEN_KEYS,
      "tracking-normal",
    ]),
  ]
    .filter((key) => !key.startsWith("tm-zone-"))
    .sort()

  const io = writeOrCheckOutputs(
    [[join(repoRoot, "src/generated/keys.json"), JSON.stringify(keys)]],
    {
      check,
      label: "Studio key catalog",
    }
  )

  return {
    ...io,
    keyCount: keys.length,
  }
}

const USAGE = "Usage: node scripts/gen-keys.ts [--check]"

function parseCliArgs(argv: string[]): { readonly check: boolean } {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: { check: { type: "boolean", default: false } },
  })
  return { check: values.check }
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
  const result = runGenKeys({ check: flags.check })
  if (!result.ok) {
    console.error(result.report)
    process.exitCode = 1
    return
  }
  console.log(
    flags.check
      ? `${result.keyCount} keys (check passed)`
      : `${result.keyCount} keys`
  )
}

if (isDirectRun(import.meta.url)) {
  main()
}
