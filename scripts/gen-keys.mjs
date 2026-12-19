import {
  arc,
  bars,
  dots,
  frost,
  glass,
  glassScope,
  gradientBars,
  paintTargets,
} from "@themattic/theme"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { isDirectRun, writeOrCheckOutputs } from "../packages/core/gen/io.mjs"

const defaultRepoRoot = resolve(import.meta.dirname, "..")

/**
 * Generate (or `--check`) Studio's `src/generated/keys.json` token catalog.
 *
 * @param {object} [options]
 * @param {string} [options.repoRoot]
 * @param {boolean} [options.check]
 */
export function runGenKeys({ repoRoot = defaultRepoRoot, check = false } = {}) {
  const rulesPath = join(repoRoot, "packages/core/rules.json")
  const coreCssPath = join(repoRoot, "packages/core/core.css")
  const overviewCssPath = join(repoRoot, "src/overview.css")
  const motifsCssPath = join(repoRoot, "src/motifs.css")
  const outPath = join(repoRoot, "src/generated/keys.json")

  const finishValues = [
    dots,
    arc,
    glass,
    bars,
    gradientBars,
    ...Object.values(frost),
  ].join("\n")

  const glassFrostValues = paintTargets
    .map((target) => glassScope(target)?.frost ?? "")
    .join("\n")

  const corpus = [
    readFileSync(rulesPath, "utf8"),
    readFileSync(coreCssPath, "utf8"),
    finishValues,
    glassFrostValues,
    readFileSync(overviewCssPath, "utf8"),
    readFileSync(motifsCssPath, "utf8"),
  ].join("\n")

  const keys = [...new Set(corpus.match(/--tm-[\w-]+/g) ?? [])]
    .filter((key) => !key.startsWith("--tm-zone-"))
    .map((key) => key.slice(2))
    .sort()

  const output = JSON.stringify(keys)
  const io = writeOrCheckOutputs([[outPath, output]], {
    check,
    label: "Studio key catalog",
  })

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
