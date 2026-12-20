import { finishValues, glassScope, paintTargets } from "@themattic/theme"
import { studioOnlyTokens } from "@themattic/theme/export"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun, writeOrCheckOutputs } from "../packages/core/gen/io.mjs"
import { FONT_TOKEN_KEYS } from "../src/fontCatalog.ts"

const defaultRepoRoot = resolve(import.meta.dirname, "..")

/**
 * Generate (or `--check`) `src/generated/keys.json` from exported
 * `@themattic/theme` runtime values plus serialized `rules.json` and `core.css`.
 *
 * @param {object} [options]
 * @param {string} [options.repoRoot]
 * @param {boolean} [options.check]
 */
export function runGenKeys({ repoRoot = defaultRepoRoot, check = false } = {}) {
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

function main() {
  const { values: flags } = parseArgs({
    options: { check: { type: "boolean", default: false } },
  })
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
